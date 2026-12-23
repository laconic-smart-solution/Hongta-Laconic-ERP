/**
 * 💵 pettyLink — เงินสดย่อย รอบ 3: ลิงก์ส่วนตัวให้คนที่ไม่มีบัญชีในเว็บ (เช่น ฝ่ายบุคคล) · 备用金外部个人链接
 * ────────────────────────────────────────────────────────────
 * ทำไมต้องเป็น Cloud Function:
 *   คนถือลิงก์ไม่ได้ล็อกอิน ⇒ เขียน Firestore ตรงจากเบราว์เซอร์ไม่ได้ (กฎปิดไว้)
 *   ทุกอย่างที่คนนอกทำ วิ่งผ่านฟังก์ชันนี้ตัวเดียว ตรวจลิงก์ + ตรวจข้อมูลทุกช่องฝั่งเซิร์ฟเวอร์
 *   外部人员没有登录 ⇒ 不能直接写 Firestore; 所有操作只走这一个函数, 服务端校验链接和每个字段
 *
 * 🔗 ลิงก์ 2 แบบ (pettyLinks/{token} — อั้งสร้างในเว็บ, doc id = รหัสลับ 24 ตัวใน URL):
 *   request  → ขอเบิก / ดูใบตัวเอง / แก้แล้วส่งใหม่ / ยกเลิก / เคลียร์
 *   approve  → หัวหน้า (เช่น หัวหน้าฝ่ายบุคคล) อนุมัติ/ตีกลับ — ต้องใส่ PIN 6 หลัก ตรวจที่เซิร์ฟเวอร์
 *              PIN เก็บเป็น sha256(salt+pin) ใน pettyLinkSecrets/{token} (ไคลเอนต์อ่านไม่ได้) · 不回传给前端
 *              ผิด 5 ครั้งติดกัน → ล็อก 15 นาที · 连错5次锁15分钟
 *
 * 🖼 รูปที่แนบ → pettyShots/{id} (dataUrl ≤ 950,000 ตัวอักษร) แล้วใบเก็บเป็น "pshot:<id>"
 *
 * 🚀 deploy (คุณเจสซี่):  firebase deploy --only functions:pettyLink
 *    ⚠️ ไม่ใช้ defineSecret → deploy ไม่ล้มเพราะกุญแจที่ยังไม่ได้ตั้ง (แพตเทิร์นเดียวกับ authAdmin)
 */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const crypto = require("crypto");

try { admin.app(); } catch (e) { admin.initializeApp(); }
const db = () => admin.firestore();
const FV = () => admin.firestore.FieldValue;

// ---------- ค่าคงที่ · 常量 ----------
const MSG_DEAD = "ลิงก์นี้ใช้ไม่ได้แล้ว ติดต่อฝ่ายบัญชี · 链接已失效, 请联系财务";
const MSG_KIND = "ลิงก์นี้ทำรายการนี้ไม่ได้ · 此链接不能执行此操作";
const MSG_NOREQ = "ไม่พบใบนี้ หรือไม่ใช่ใบของลิงก์นี้ · 找不到此单或不属于此链接";
const MSG_CHANGED = "สถานะใบเปลี่ยนไปแล้ว กดโหลดใหม่ · 状态已变, 请刷新";
const WEB_APPROVER = "คุณเจสซี่ / คุณพอล";
const VIA_NOTE = "ผ่านลิงก์ · 通过链接";
const TOKEN_RE = /^[A-Za-z0-9]{24}$/;
const ID_RE = /^[A-Za-z0-9]{1,40}$/;                 // id ของ pettyCash / pettyShots (Firestore auto-id)
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const IMG_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_TXT = 500;
const MAX_IMG_LEN = 950000;                         // ต่อรูป · 每张
const MAX_IMGS = 8;                                 // ต่อครั้ง · 每次
const MAX_FILES_PER_ARR = 30;                       // ต่อช่องในใบ (แก้แล้วส่งใหม่ซ้ำ ๆ ไม่ให้โตไม่สิ้นสุด)
const MAX_AMT = 10000000;
const MAX_SUBMIT_PER_DAY = 20;                      // กันลิงก์หลุดแล้วโดนยิงใบรัว ๆ · 防链接泄露被刷单
const PIN_MAX_FAILS = 5;
const PIN_LOCK_MS = 15 * 60 * 1000;
const PC_DEF = { capAmount: 3000, clearDays: 7, overTol: 200 };
// ⚠️ ต้องตรงกับ PC_CAT / PC_DOC ใน app.js · 必须与 app.js 一致
const PC_CAT = ["วัสดุสิ้นเปลือง · 耗材", "ค่าน้ำมัน / เดินทาง · 油费/交通", "ค่าส่งของ / พัสดุ · 快递运费", "ค่าอาหาร / รับรอง · 餐费/招待", "ซ่อมบำรุง · 维修", "ค่าใช้จ่ายสำนักงาน · 办公费用", "อื่น ๆ · 其他"];
const DOC_TYPES = ["full", "abbr", "rcpt", "none", "later"];
const IMG_FIELD = { item: "itemFiles", quote: "quoteFiles", other: "otherFiles", bill: "billFiles", change: "changeSlip" };

// ฟิลด์ที่ส่งกลับให้หน้าลิงก์ (whitelist) — ห้ามมี uid / linkId / approverLinkId / headLinkId (= รหัสลับของลิงก์อื่น)
// 只回传白名单字段 — 绝不回传 uid/linkId/approverLinkId 等(其他链接的密钥)
const OUT_FIELDS = [
  "no", "status", "name", "dept", "createdIso", "createdDate",
  "what", "where", "how", "why", "cat", "needDate", "reqAmount", "docType", "docDue", "docVendor", "payTo", "payToText",
  "itemFiles", "quoteFiles", "otherFiles",
  "headBy", "headAt", "headVia", "ownerBy", "ownerAt",
  "rejectStage", "rejectReason", "rejectBy", "rejectAt",
  "cancelReason", "cancelBy", "cancelAt",
  "paidAmount", "paidDate", "paySlip", "clearDue", "docsDone",
  "actualAmount", "actualDocType", "taxNo", "taxCheck", "vatBase", "vat", "billFiles", "docPending",
  "changeAmount", "changeSlip", "changeBack", "changeOkAt", "changeRejectReason",
  "diffAmount", "diffPaid", "diffPaidDate", "diffSlip", "diffApprovedBy", "diffApprovedAt",
  "diffRejected", "diffRejectReason", "diffRejectBy", "diffRejectAt",
  "clearSubmittedAt", "clearedAt", "revCount", "reimbursed", "viaLink",
  "ownerRejectReason", "ownerRejectBy", "ownerRejectAt",
];

// ---------- ตัวช่วย · 工具 ----------
const bad = (m) => new HttpsError("invalid-argument", m);
const deny = (m) => new HttpsError("permission-denied", m);
const nowIso = () => new Date().toISOString();
const bkkToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
function num(v) { const n = Number(String(v ?? "").replace(/[,\s฿]/g, "")); return isFinite(n) ? Math.round(n * 100) / 100 : 0; }
function fmt(n) { return (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
const sha256 = (s) => crypto.createHash("sha256").update(String(s), "utf8").digest("hex");
function hashEq(a, b) {
  const A = Buffer.from(String(a || ""), "hex"), B = Buffer.from(String(b || ""), "hex");
  return A.length === B.length && A.length > 0 && crypto.timingSafeEqual(A, B);
}
function isoOf(v) {
  if (!v) return "";
  if (typeof v === "string") return v;
  if (typeof v.toDate === "function") { try { return v.toDate().toISOString(); } catch (e) { return ""; } }
  if (v instanceof Date) return v.toISOString();
  return String(v);
}
const bkkHM = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(11, 16);

// ข้อความ: ตัดช่องว่างหัวท้าย ตัดอักขระควบคุม (เก็บขึ้นบรรทัดใหม่) · 去控制字符
function txt(v, th, zh, opt) {
  const o = opt || {}, max = o.max || MAX_TXT;
  if (v === undefined || v === null) v = "";
  if (typeof v !== "string" && typeof v !== "number") throw bad(`${th}: รูปแบบไม่ถูกต้อง · ${zh}格式错误`);
  const s = String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if (s.length > max) throw bad(`${th}: ยาวเกิน ${max} ตัวอักษร · ${zh}超过${max}字`);
  if (o.req && !s) throw bad(`กรอก「${th}」ด้วย · 请填写「${zh}」`);
  return s;
}
function amount(v, th, zh) {
  if (typeof v !== "number" && typeof v !== "string") throw bad(`ใส่${th}ให้ถูกต้อง · 请填写正确的${zh}`);
  const n = num(v);
  if (!(n > 0)) throw bad(`ใส่${th} (มากกว่า 0) · 请填写${zh}(大于0)`);
  if (n > MAX_AMT) throw bad(`${th}สูงเกินไป · ${zh}过大`);
  return n;
}
function dateArg(v, th, zh, req) {
  const s = txt(v, th, zh, { max: 10 });
  if (!s) { if (req) throw bad(`ใส่${th} · 请填写${zh}`); return ""; }
  const m = s.match(DATE_RE);
  const ok = m && +m[1] >= 2000 && +m[1] <= 2200 && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toISOString().slice(0, 10) === s;
  if (!ok) throw bad(`${th}: วันที่ไม่ถูกต้อง (YYYY-MM-DD) · ${zh}日期格式错误`);
  return s;
}
function idArg(v) {
  if (typeof v !== "string" || !ID_RE.test(v)) throw bad("รหัสใบไม่ถูกต้อง · 单据编号无效");
  return v;
}
function pinArg(v) {
  if (typeof v !== "string" || !/^\d{6}$/.test(v)) throw bad("PIN ต้องเป็นตัวเลข 6 หลัก · PIN须为6位数字");
  return v;
}
// รูป: { kind:[dataUrl] } — ทุกรูปต้องเป็น data:image/(jpeg|png|webp|gif);base64 และยาว < 950,000 · 图片校验
function images(obj, kinds) {
  if (obj === undefined || obj === null) obj = {};
  if (typeof obj !== "object" || Array.isArray(obj)) throw bad("รูปแบบรูปไม่ถูกต้อง · 图片格式错误");
  for (const k of Object.keys(obj)) if (!kinds.includes(k)) throw bad("ประเภทรูปไม่ถูกต้อง · 图片类别错误");
  const out = {}; let total = 0;
  for (const k of kinds) {
    const a = obj[k] === undefined || obj[k] === null ? [] : obj[k];
    if (!Array.isArray(a)) throw bad("รูปแบบรูปไม่ถูกต้อง · 图片格式错误");
    out[k] = a.map((s) => {
      if (typeof s !== "string" || !s.startsWith("data:image/") || s.length >= MAX_IMG_LEN || !IMG_RE.test(s)) {
        throw bad("รูปไม่ถูกต้องหรือใหญ่เกินไป ลองแนบใหม่ · 图片格式错误或过大, 请重新上传");
      }
      return s;
    });
    total += out[k].length;
  }
  if (total > MAX_IMGS) throw bad(`แนบรูปได้ไม่เกิน ${MAX_IMGS} รูปต่อครั้ง · 每次最多${MAX_IMGS}张图`);
  return out;
}
const strArr = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === "string" && x) : []);

// ---------- อ่านลิงก์ / ตั้งค่า / รหัสลับ · 读链接/设置/密钥 ----------
async function loadLink(token) {
  if (typeof token !== "string" || !TOKEN_RE.test(token)) throw deny(MSG_DEAD);
  const s = await db().collection("pettyLinks").doc(token).get();
  if (!s.exists) throw deny(MSG_DEAD);
  const L = s.data() || {};
  if (!L.active || (L.kind !== "request" && L.kind !== "approve")) throw deny(MSG_DEAD);
  return L;
}
function needKind(L, kind) { if (L.kind !== kind) throw deny(MSG_KIND); }
async function loadCfg() {
  const s = await db().collection("pettyConfig").doc("main").get();
  const c = s.exists ? (s.data() || {}) : {};
  // เหมือนเว็บ: { ...PC_DEF, ...pettyConfig } แล้ว _pcNum · 与网页一致
  const pick = (k) => (Object.prototype.hasOwnProperty.call(c, k) ? num(c[k]) : PC_DEF[k]);
  return { capAmount: pick("capAmount"), clearDays: num(c.clearDays) || 7, overTol: pick("overTol") };
}
async function loadSecret(token) {
  const s = await db().collection("pettyLinkSecrets").doc(token).get();
  return s.exists ? (s.data() || {}) : null;
}
// ต้องตั้ง PIN ไหม: ยังไม่มี หรือ อั้งกดรีเซ็ต (pinResetAt ใหม่กว่า setAt และยังไม่เคยตั้งหลังรีเซ็ตครั้งนั้น)
// resetAck = pinResetAt ตอนตั้ง PIN — กันนาฬิกาเครื่องอั้งเดินเร็วกว่าเซิร์ฟเวอร์แล้วต้องตั้ง PIN วนไม่จบ
function needPinOf(L, S) {
  if (!S || !S.pinHash || !S.salt) return true;
  const reset = isoOf(L.pinResetAt);
  return !!reset && reset > isoOf(S.setAt) && reset !== isoOf(S.resetAck);
}
function linkName(L) { return String(L.name || "").slice(0, 120); }
function logEntry(act, by, note) { return { act, by, at: nowIso(), ...(note ? { note } : {}) }; }
function addLog(r, entry) { return (Array.isArray(r.log) ? r.log : []).concat([entry]); }

// ---------- รูป → pettyShots · 写图片 ----------
async function writeShots(token, reqId, imgs) {
  const col = db().collection("pettyShots"), at = nowIso();
  const refs = {}, jobs = [];
  for (const [kind, arr] of Object.entries(imgs)) {
    refs[kind] = [];
    for (const dataUrl of arr) {
      const ref = col.doc();
      refs[kind].push("pshot:" + ref.id);
      jobs.push({ ref, data: { dataUrl, linkId: token, reqId, kind, at } });
    }
  }
  try { await Promise.all(jobs.map((j) => j.ref.set(j.data))); }
  catch (e) { await dropShots(jobs.map((j) => j.ref)); throw e; }
  return { refs, docs: jobs.map((j) => j.ref) };
}
async function dropShots(refs) { await Promise.all((refs || []).map((r) => r.delete().catch(() => {}))); }

// ---------- ใบเบิก → ส่งกลับเฉพาะที่จำเป็น · 回传字段 ----------
function cleanVal(v) {
  if (v === null || v === undefined) return v;
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
  if (Array.isArray(v)) return v.filter((x) => typeof x === "string" || typeof x === "number").map(String);
  if (typeof v.toDate === "function") return isoOf(v);
  return undefined;
}
function pub(id, r, extra) {
  const o = { id };
  for (const k of OUT_FIELDS) { const v = cleanVal(r[k]); if (v !== undefined) o[k] = v; }
  o.log = (Array.isArray(r.log) ? r.log : []).slice(-40).map((l) => ({
    act: String((l && l.act) || ""), by: String((l && l.by) || ""), at: String((l && l.at) || ""), note: String((l && l.note) || ""),
  }));
  return Object.assign(o, extra || {});
}
const byCreatedDesc = (a, b) => String(b.r.createdIso || "").localeCompare(String(a.r.createdIso || ""));

// ช่องข้อมูลของใบขอเบิก (submit / resubmit) — ตรวจเหมือน _pcSaveForm ในเว็บ · 与网页校验一致
function readReqFields(d) {
  const what = txt(d.what, "เบิกค่าอะไร", "申请事项", { req: true });
  const where = txt(d.where, "ใช้ที่ไหน", "使用地点", { req: true });
  const how = txt(d.how, "ใช้ยังไง", "使用说明", { req: true });
  const why = txt(d.why, "เพื่ออะไร", "用途", { req: true });
  const cat = txt(d.cat, "หมวดค่าใช้จ่าย", "费用类别", { max: 100 });
  if (cat && !PC_CAT.includes(cat)) throw bad("หมวดค่าใช้จ่ายไม่ถูกต้อง · 费用类别无效");
  const needDate = dateArg(d.needDate, "วันที่ต้องใช้เงิน", "用款日期", true);
  const reqAmount = amount(d.reqAmount, "จำนวนเงินที่ขอ", "申请金额");
  const docType = txt(d.docType, "ประเภทเอกสาร", "票据类型", { max: 10 });
  if (!DOC_TYPES.includes(docType)) throw bad("เลือกว่าร้านจะให้เอกสารแบบไหน · 请选择票据类型");
  const docDue = docType === "later" ? dateArg(d.docDue, "วันที่ร้านจะให้เอกสาร", "补票日期", true) : "";
  const docVendor = docType === "later" ? txt(d.docVendor, "ชื่อร้าน", "商家", { max: 200 }) : "";
  const payToText = txt(d.payToText, "บัญชีที่ให้โอนเข้า", "收款账户", { req: true, max: 300 });
  return { what, where, how, why, cat, needDate, reqAmount, docType, docDue, docVendor, payTo: "other", payToText };
}
async function getOwnReq(token, reqId) {
  const ref = db().collection("pettyCash").doc(reqId);
  const s = await ref.get();
  if (!s.exists || (s.data() || {}).linkId !== token) throw new HttpsError("not-found", MSG_NOREQ);
  return { ref, r: s.data() || {} };
}

// ═════════════════════════ actions ═════════════════════════
async function actGet(token, L) {
  const cfg = await loadCfg();
  if (L.kind === "request") {
    let approverName = WEB_APPROVER;
    const aid = String(L.approverLinkId || "");
    if (aid && TOKEN_RE.test(aid)) {
      const a = await db().collection("pettyLinks").doc(aid).get();
      if (a.exists && (a.data() || {}).name) approverName = String(a.data().name);
    }
    const snap = await db().collection("pettyCash").where("linkId", "==", token).get();
    const requests = snap.docs.map((d) => ({ id: d.id, r: d.data() || {} })).sort(byCreatedDesc).slice(0, 200).map((x) => pub(x.id, x.r));
    return {
      link: { kind: "request", name: linkName(L), dept: String(L.dept || ""), approverName, needPin: false, bank: String(L.bank || "") },
      cfg, requests,
    };
  }
  // ---- approve ----
  const S = await loadSecret(token);
  const needPin = needPinOf(L, S);
  const col = db().collection("pettyCash");
  const [q1, q2, q3] = await Promise.all([
    col.where("approverLinkId", "==", token).get(),
    col.where("headLinkId", "==", token).get(),
    col.where("diffApprovedLinkId", "==", token).get(),
  ]);
  const map = new Map();
  [q1, q2, q3].forEach((q) => q.docs.forEach((d) => map.set(d.id, d.data() || {})));
  const all = [...map.entries()].map(([id, r]) => ({ id, r }));
  const isPend = (r) => r.approverLinkId === token && (r.status === "head" || r.status === "diffHead");
  const decision = (r) => {
    const c = [];
    if (r.headLinkId === token && r.headAt) c.push(["approve", isoOf(r.headAt)]);
    if (r.diffApprovedLinkId === token && r.diffApprovedAt) c.push(["diffApprove", isoOf(r.diffApprovedAt)]);
    if (r.rejectLinkId === token && r.rejectAt) c.push(["reject", isoOf(r.rejectAt)]);
    if (r.diffRejectLinkId === token && r.diffRejectAt) c.push(["diffReject", isoOf(r.diffRejectAt)]);
    c.sort((a, b) => b[1].localeCompare(a[1]));
    return c[0] || null;
  };
  const pend = all.filter((x) => isPend(x.r)).sort((a, b) => String(a.r.createdIso || "").localeCompare(String(b.r.createdIso || "")));
  const hist = all.filter((x) => !isPend(x.r)).map((x) => ({ ...x, dec: decision(x.r) })).filter((x) => x.dec)
    .sort((a, b) => b.dec[1].localeCompare(a.dec[1])).slice(0, 30);
  // ⏰ ผู้เบิกมีใบเลยกำหนดเคลียร์ค้างกี่ใบ (เหมือนป้ายแดงในเว็บ) · 申请人逾期未核销数
  const today = bkkToday(), overdue = {};
  const lids = [...new Set(pend.map((x) => String(x.r.linkId || "")).filter((x) => TOKEN_RE.test(x)))].slice(0, 10);
  await Promise.all(lids.map(async (lid) => {
    const s = await col.where("linkId", "==", lid).get();
    overdue[lid] = s.docs.filter((d) => { const r = d.data() || {}; return r.status === "clear" && r.clearDue && r.clearDue < today; }).length;
  }));
  const requests = pend.map((x) => pub(x.id, x.r, { pending: true, requesterOverdue: overdue[x.r.linkId] || 0 }))
    .concat(hist.map((x) => pub(x.id, x.r, { pending: false, myDecision: x.dec[0], decidedAt: x.dec[1] })));
  return {
    link: {
      kind: "approve", name: linkName(L), dept: String(L.dept || ""), approverName: "", needPin, bank: "",
      lockedUntil: S && isoOf(S.lockedUntil) > nowIso() ? isoOf(S.lockedUntil) : "",
    },
    cfg, requests,
  };
}

async function actShot(token, L, d) {
  const id = idArg(d.id);
  const s = await db().collection("pettyShots").doc(id).get();
  const NO = "ไม่พบรูปนี้ หรือไม่มีสิทธิ์ดู · 找不到图片或无权查看";
  if (!s.exists) throw new HttpsError("not-found", NO);
  const sh = s.data() || {};
  let ok = sh.linkId === token;
  if (!ok && L.kind === "approve" && typeof sh.reqId === "string" && ID_RE.test(sh.reqId)) {
    const rs = await db().collection("pettyCash").doc(sh.reqId).get();
    const r = rs.exists ? (rs.data() || {}) : {};
    ok = rs.exists && (r.approverLinkId === token || r.headLinkId === token || r.diffApprovedLinkId === token);
  }
  if (!ok) throw deny(NO);
  return { dataUrl: String(sh.dataUrl || "") };
}

async function actSubmit(token, L, d) {
  needKind(L, "request");
  const f = readReqFields(d);
  const imgs = images(d.images, ["item", "quote", "other"]);
  const linkRef = db().collection("pettyLinks").doc(token);
  const today = bkkToday();
  // 🛡 กันยิงใบรัว ๆ · 防刷单
  const mine = await db().collection("pettyCash").where("linkId", "==", token).get();
  if (mine.docs.filter((x) => (x.data() || {}).createdDate === today).length >= MAX_SUBMIT_PER_DAY) {
    throw new HttpsError("resource-exhausted", `วันนี้ส่งใบครบ ${MAX_SUBMIT_PER_DAY} ใบแล้ว ติดต่อฝ่ายบัญชี · 今天已提交${MAX_SUBMIT_PER_DAY}张, 请联系财务`);
  }
  const ref = db().collection("pettyCash").doc();
  const shots = await writeShots(token, ref.id, imgs);
  const name = linkName(L), at = nowIso();
  const yy = String((new Date(Date.now() + 7 * 3600e3).getUTCFullYear() + 543) % 100).padStart(2, "0");   // ปี พ.ศ. 2 หลัก · 泰历年
  let no;
  try {
    no = await db().runTransaction(async (tx) => {
      const cref = db().collection("pettyConfig").doc("counter");
      const cs = await tx.get(cref);
      const c = cs.exists ? (cs.data() || {}) : {};
      const next = (c.yy === yy ? (Number(c.seq) || 0) : 0) + 1;
      const pcNo = `PC${yy}-${String(next).padStart(4, "0")}`;
      tx.set(cref, { yy, seq: next }, { merge: true });
      tx.set(ref, {
        ...f,
        itemFiles: shots.refs.item || [], quoteFiles: shots.refs.quote || [], otherFiles: shots.refs.other || [],
        status: "head", rejectStage: "", rejectReason: "", rejectBy: "", rejectAt: "",
        no: pcNo, uid: "link:" + token, linkId: token, viaLink: true, approverLinkId: String(L.approverLinkId || ""),
        email: "", name, dept: String(L.dept || ""),
        createdAt: FV().serverTimestamp(), createdIso: at, createdDate: today, updatedAt: FV().serverTimestamp(),
        log: [{ act: "create", by: name, at, note: VIA_NOTE }],
      });
      return pcNo;
    });
  } catch (e) { await dropShots(shots.docs); throw e; }
  try { await linkRef.set({ bank: f.payToText }, { merge: true }); } catch (e) { console.warn("pettyLink bank", String((e && e.message) || e)); }
  return { id: ref.id, no };
}

async function actResubmit(token, L, d) {
  needKind(L, "request");
  const reqId = idArg(d.reqId);
  const f = readReqFields(d);
  const imgs = images(d.images, ["item", "quote", "other"]);
  const { ref, r: r0 } = await getOwnReq(token, reqId);
  if (r0.status !== "head" && r0.status !== "rejected") throw new HttpsError("failed-precondition", "ใบนี้แก้ไม่ได้แล้ว · 此单不能再改");
  for (const k of ["item", "quote", "other"]) {
    if (strArr(r0[IMG_FIELD[k]]).length + imgs[k].length > MAX_FILES_PER_ARR) throw bad(`รูปในช่องนี้เกิน ${MAX_FILES_PER_ARR} รูปแล้ว · 此栏图片已超过${MAX_FILES_PER_ARR}张`);
  }
  const shots = await writeShots(token, reqId, imgs);
  const name = linkName(L);
  let res;
  try {
    res = await db().runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const r = s.exists ? (s.data() || {}) : {};
      if (!s.exists || r.linkId !== token) throw new HttpsError("not-found", MSG_NOREQ);
      if (r.status !== "head" && r.status !== "rejected") throw new HttpsError("failed-precondition", MSG_CHANGED);
      const act = r.status === "rejected" ? "resubmit" : "edit";
      tx.set(ref, {
        ...f,
        itemFiles: strArr(r.itemFiles).concat(shots.refs.item || []),
        quoteFiles: strArr(r.quoteFiles).concat(shots.refs.quote || []),
        otherFiles: strArr(r.otherFiles).concat(shots.refs.other || []),
        status: "head", rejectStage: "", rejectReason: "", rejectBy: "", rejectAt: "", rejectLinkId: "",
        approverLinkId: String(L.approverLinkId || ""),   // อั้งเปลี่ยนคนอนุมัติของลิงก์ → ใบที่ส่งใหม่ไปหาคนใหม่ · 跟随链接当前审批人
        updatedAt: FV().serverTimestamp(),
        log: addLog(r, logEntry(act, name, VIA_NOTE)),
      }, { merge: true });
      return { no: String(r.no || "") };
    });
  } catch (e) { await dropShots(shots.docs); throw e; }
  try { await db().collection("pettyLinks").doc(token).set({ bank: f.payToText }, { merge: true }); } catch (e) { console.warn("pettyLink bank", String((e && e.message) || e)); }
  return { ok: true, id: reqId, no: res.no };
}

async function actCancel(token, L, d) {
  needKind(L, "request");
  const reqId = idArg(d.reqId);
  const reason = txt(d.reason, "เหตุผลที่ยกเลิก", "取消原因", { req: true });
  const ref = db().collection("pettyCash").doc(reqId), name = linkName(L);
  await db().runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const r = s.exists ? (s.data() || {}) : {};
    if (!s.exists || r.linkId !== token) throw new HttpsError("not-found", MSG_NOREQ);
    if (r.status !== "head" && r.status !== "rejected") throw new HttpsError("failed-precondition", "ใบนี้ยกเลิกไม่ได้แล้ว · 此单不能取消");
    tx.set(ref, {
      status: "cancelled", cancelReason: reason, cancelBy: name, cancelAt: nowIso(),
      updatedAt: FV().serverTimestamp(), log: addLog(r, logEntry("cancel", name, reason)),
    }, { merge: true });
  });
  return { ok: true, status: "cancelled" };
}

// เคลียร์ใบเบิก — ตรวจเหมือน _pcClearForm ในเว็บ · 核销, 与网页一致
function clearCalc(paid, real, tol) {
  const change = r2(paid - real), diff = r2(real - paid);
  const status = change > 0 ? "change" : diff > 0 ? (diff <= tol ? "diff" : "diffHead") : "cleared";
  return { change, diff, status };
}
async function actClear(token, L, d) {
  needKind(L, "request");
  const reqId = idArg(d.reqId);
  const real = amount(d.actualAmount, "ยอดที่ใช้จริง", "实际花费");
  const t = txt(d.actualDocType, "เอกสารที่ได้จริง", "实际票据", { max: 10 });
  if (!DOC_TYPES.includes(t)) throw bad("เลือกเอกสารที่ได้จริง · 请选择实际票据");
  const taxNo = txt(d.taxNo, "เลขที่ใบกำกับภาษี", "税票号码", { max: 100 });
  const taxCheck = d.taxCheck === true;
  if (t === "full" && (!taxNo || !taxCheck)) throw bad("ใบกำกับเต็มรูป: ใส่เลขที่ และติ๊กว่าตรวจข้อมูลบริษัทแล้ว · 请填税票号并勾选已核对");
  const imgs = images(d.images, ["bill", "change"]);
  const cfg = await loadCfg();
  const { ref, r: r0 } = await getOwnReq(token, reqId);
  if (r0.status !== "clear") throw new HttpsError("failed-precondition", "ใบนี้ยังไม่ถึงขั้นเคลียร์ · 未到核销步骤");
  const paid0 = num(r0.paidAmount);
  const c0 = clearCalc(paid0, real, cfg.overTol);
  if (t !== "later" && !strArr(r0.billFiles).length && !imgs.bill.length) throw bad("แนบรูปบิลจริงก่อน · 请上传实际票据");
  if (c0.change > 0 && !imgs.change.length) throw bad("แนบสลิปคืนเงินทอนก่อน · 请上传退款回单");
  if (!(c0.change > 0)) imgs.change = [];   // ไม่มีเงินทอน → ไม่เก็บสลิปทอน · 无余款不存回单
  if (strArr(r0.billFiles).length + imgs.bill.length > MAX_FILES_PER_ARR || strArr(r0.changeSlip).length + imgs.change.length > MAX_FILES_PER_ARR) {
    throw bad(`รูปในช่องนี้เกิน ${MAX_FILES_PER_ARR} รูปแล้ว · 此栏图片已超过${MAX_FILES_PER_ARR}张`);
  }
  const shots = await writeShots(token, reqId, imgs);
  const name = linkName(L);
  let out;
  try {
    out = await db().runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const r = s.exists ? (s.data() || {}) : {};
      if (!s.exists || r.linkId !== token) throw new HttpsError("not-found", MSG_NOREQ);
      if (r.status !== "clear" || num(r.paidAmount) !== paid0) throw new HttpsError("failed-precondition", MSG_CHANGED);
      const { change, diff, status } = clearCalc(paid0, real, cfg.overTol);
      const bills = strArr(r.billFiles).concat(shots.refs.bill || []);
      const now = nowIso(), base = r2(real / 1.07), full = t === "full";
      const upd = {
        actualAmount: real, actualDocType: t, taxNo: full ? taxNo : "", taxCheck: full ? taxCheck : false,
        vatBase: full ? base : 0, vat: full ? r2(real - base) : 0,
        billFiles: bills, docPending: t === "later" && !bills.length,
        changeAmount: change > 0 ? change : 0, changeSlip: strArr(r.changeSlip).concat(shots.refs.change || []),
        diffAmount: diff > 0 ? diff : 0,
        clearSubmittedAt: now, clearSubmittedBy: name, status,
        ...(status === "cleared" ? { clearedAt: now, clearedBy: name } : {}),
        updatedAt: FV().serverTimestamp(),
        log: addLog(r, logEntry("clear", name, `ใช้จริง ${fmt(real)}${change > 0 ? " · คืนทอน " + fmt(change) : diff > 0 ? " · ส่วนต่าง " + fmt(diff) : ""} · ${VIA_NOTE}`)),
      };
      tx.set(ref, upd, { merge: true });
      return { status, changeAmount: upd.changeAmount, diffAmount: upd.diffAmount, docPending: upd.docPending };
    });
  } catch (e) { await dropShots(shots.docs); throw e; }
  return { ok: true, ...out };
}

const WEAK_PINS = new Set(["123456", "654321", "012345", "543210", "123123", "112233"]);
async function actSetPin(token, L, d) {
  needKind(L, "approve");
  const pin = pinArg(d.pin);
  if (/^(\d)\1{5}$/.test(pin) || WEAK_PINS.has(pin)) throw bad("PIN นี้เดาง่ายเกินไป ตั้งใหม่ · PIN太简单, 请换一个");
  const linkRef = db().collection("pettyLinks").doc(token), sref = db().collection("pettyLinkSecrets").doc(token);
  await db().runTransaction(async (tx) => {
    const ls = await tx.get(linkRef), ss = await tx.get(sref);
    const L2 = ls.exists ? (ls.data() || {}) : {};
    if (!ls.exists || !L2.active || L2.kind !== "approve") throw deny(MSG_DEAD);
    if (!needPinOf(L2, ss.exists ? ss.data() : null)) throw new HttpsError("failed-precondition", "ตั้ง PIN ไว้แล้ว ถ้าลืม ให้ติดต่อฝ่ายบัญชีเพื่อรีเซ็ต · PIN已设置, 忘记请联系财务重置");
    const salt = crypto.randomBytes(16).toString("hex");
    tx.set(sref, { pinHash: sha256(salt + pin), salt, setAt: nowIso(), resetAck: isoOf(L2.pinResetAt), fails: 0, lockedUntil: "" });
  });
  return { ok: true };
}

// ตรวจ PIN — ผิดครบ 5 ครั้งติดกัน ล็อก 15 นาที (นับใน transaction ยิงพร้อมกันก็นับครบ) · 校验PIN
async function verifyPin(token, L, pin) {
  const sref = db().collection("pettyLinkSecrets").doc(token);
  const res = await db().runTransaction(async (tx) => {
    const ss = await tx.get(sref);
    const S = ss.exists ? (ss.data() || {}) : null;
    if (needPinOf(L, S)) return { err: "needPin" };
    const now = Date.now(), lock = Date.parse(isoOf(S.lockedUntil)) || 0;
    if (lock > now) return { err: "locked", until: lock };
    if (hashEq(sha256(String(S.salt) + pin), S.pinHash)) {
      if (Number(S.fails) || S.lockedUntil) tx.set(sref, { fails: 0, lockedUntil: "" }, { merge: true });
      return { ok: true };
    }
    const fails = (Number(S.fails) || 0) + 1;
    if (fails >= PIN_MAX_FAILS) {
      const until = now + PIN_LOCK_MS;
      tx.set(sref, { fails: 0, lockedUntil: new Date(until).toISOString(), lastLockAt: new Date(now).toISOString() }, { merge: true });
      return { err: "lockedNow", until };
    }
    tx.set(sref, { fails, lockedUntil: "" }, { merge: true });
    return { err: "wrong", left: PIN_MAX_FAILS - fails };
  });
  if (res.ok) return;
  if (res.err === "needPin") throw new HttpsError("failed-precondition", "ยังไม่ได้ตั้ง PIN หรือ PIN ถูกรีเซ็ต ตั้ง PIN ก่อน · 请先设置PIN");
  if (res.err === "locked") throw new HttpsError("resource-exhausted", `ใส่ PIN ผิดหลายครั้ง ล็อกไว้ถึง ${bkkHM(res.until)} น. · PIN错误次数过多, 锁定至 ${bkkHM(res.until)}`);
  if (res.err === "lockedNow") throw new HttpsError("resource-exhausted", `ใส่ PIN ผิด ${PIN_MAX_FAILS} ครั้ง ล็อก 15 นาที ถึง ${bkkHM(res.until)} น. · PIN连错${PIN_MAX_FAILS}次, 锁定15分钟至 ${bkkHM(res.until)}`);
  throw deny(`PIN ไม่ถูกต้อง เหลืออีก ${res.left} ครั้งก่อนถูกล็อก 15 นาที · PIN错误, 还剩${res.left}次, 之后锁定15分钟`);
}

async function actDecide(token, L, d, isReject) {
  needKind(L, "approve");
  const reqId = idArg(d.reqId);
  const reason = txt(d.reason, isReject ? "เหตุผลที่ตีกลับ" : "หมายเหตุ", isReject ? "退回原因" : "备注", { req: isReject });
  const pin = pinArg(d.pin);
  await verifyPin(token, L, pin);
  const cfg = await loadCfg();
  const ref = db().collection("pettyCash").doc(reqId);
  const by = linkName(L) + " (ลิงก์)";
  const status = await db().runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const r = s.exists ? (s.data() || {}) : {};
    if (!s.exists || r.approverLinkId !== token) throw new HttpsError("not-found", "ไม่พบใบนี้ หรือไม่ได้อยู่ในความดูแลของคุณ · 找不到此单或不归你审批");
    if (r.status !== "head" && r.status !== "diffHead") throw new HttpsError("failed-precondition", "ใบนี้มีคนกดไปแล้ว หรือสถานะเปลี่ยนแล้ว · 此单已处理或状态已变");
    const now = nowIso();
    let upd;
    if (!isReject && r.status === "head") {
      const over = cfg.capAmount > 0 && num(r.reqAmount) > cfg.capAmount;
      upd = { status: over ? "owner" : "pay", headBy: by, headLinkId: token, headAt: now, headVia: "link" };
    } else if (!isReject) {
      upd = { status: "diff", diffApprovedBy: by, diffApprovedLinkId: token, diffApprovedAt: now };
    } else if (r.status === "head") {
      upd = { status: "rejected", rejectStage: "head", rejectReason: reason, rejectBy: by, rejectAt: now, rejectLinkId: token };
    } else {
      upd = { status: "cleared", diffRejected: true, diffRejectReason: reason, diffRejectBy: by, diffRejectAt: now, diffRejectLinkId: token, clearedAt: now };
    }
    const act = (isReject ? "reject:" : "approve:") + r.status;
    tx.set(ref, { ...upd, updatedAt: FV().serverTimestamp(), log: addLog(r, logEntry(act, by, reason ? reason + " · " + VIA_NOTE : VIA_NOTE)) }, { merge: true });
    return upd.status;
  });
  return { ok: true, status };
}

// ═════════════════════════ entry ═════════════════════════
async function handle(data) {
  const d = data && typeof data === "object" && !Array.isArray(data) ? data : {};
  const action = typeof d.action === "string" ? d.action : "";
  const token = d.token;
  const L = await loadLink(token);
  switch (action) {
    case "get": return actGet(token, L);
    case "shot": return actShot(token, L, d);
    case "submit": return actSubmit(token, L, d);
    case "resubmit": return actResubmit(token, L, d);
    case "cancel": return actCancel(token, L, d);
    case "clear": return actClear(token, L, d);
    case "setPin": return actSetPin(token, L, d);
    case "approve": return actDecide(token, L, d, false);
    case "reject": return actDecide(token, L, d, true);
    default: throw bad("คำสั่งไม่ถูกต้อง · 无效指令");
  }
}

exports.pettyLink = onCall({ region: "asia-southeast1" }, async (req) => {
  try {
    return await handle(req.data);
  } catch (e) {
    if (e instanceof HttpsError) throw e;
    console.error("pettyLink", String((e && e.stack) || e));
    throw new HttpsError("internal", "ระบบขัดข้อง ลองใหม่อีกครั้ง · 系统出错, 请重试");
  }
});
// สำหรับทดสอบในเครื่อง (ไม่ได้ export ผ่าน index.js) · 仅供本地测试
exports._test = { handle, clearCalc, needPinOf, images, readReqFields, sha256 };
