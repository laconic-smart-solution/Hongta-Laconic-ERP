// @ts-nocheck
/* eslint-disable */
/**
 * Legacy predicates/helpers — VERBATIM port of Hongta-Laconic-Testing client/app.js (+ shared/*.js),
 * extracted mechanically with an AST walk. Do not hand-edit: they must stay identical to Testing
 * so the numbers match. Regenerate from Testing instead.
 */
const EVENT_LABEL = {
  "": "",
  credit: "ลดหนี้ (CN) · 减债",
  debit:  "เพิ่มหนี้ (DR) · 增债",
  return: "คืนสินค้า (SR) · 退货",
  cancel: "ยกเลิก · 取消",
  issue:  "ติดปัญหา · 有问题",
  waitmerge: "รอบวก (รอนำไปรวม SO อื่น) · 待合并(并进别的SO)"
};

const SUPER_ADMINS = ["thanapornxie@gmail.com"];

function isoDate(d) {
  if (!d) return "";
  // 🔧 Firestore Timestamp / Date 对象 → 先转成 ISO 字符串 (owner 2026-09-15: 有单 soReleasedAt 存成 Timestamp, 下游 .slice 崩 → 设计档案卡打不开)
  //    全系统通用加固: 绝不把非字符串对象往下传, 免任何地方 isoDate(...).slice 崩
  if (typeof d === "object") {
    try {
      if (typeof d.toDate === "function") return isoDate(d.toDate().toISOString());
      if (typeof d.seconds === "number") return isoDate(new Date(d.seconds * 1000).toISOString());
      if (d instanceof Date) return isoDate(d.toISOString());
    } catch (e) {}
    return "";   // 未知对象 → 空字符串, 不返回原对象
  }
  const m = String(d).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return typeof d === "string" ? d : "";   // 没匹配也只返回字符串, 数字/其它一律空(防 .slice 崩)
  const fy = fixYear(Number(m[1]));
  if (!fy) return typeof d === "string" ? d : "";
  return `${fy}-${m[2].padStart(2,"0")}-${m[3].padStart(2,"0")}`;
}

function fixYear(y) {
  const n = Number(y);
  if (!n) return null;
  if (n >= 2400 && n < 2700) return n - 543;       // พ.ศ. 4 หลัก → ค.ศ.
  if (n >= 1900 && n < 2000) return n + 57;        // เลข 2 หลักที่ Excel mis-parse
  if (n >= 50 && n < 100) return 1957 + n;         // 🆕 ปี พ.ศ. 2 หลัก (69→2026, 68→2025, 67→2024, 66→2023) → ค.ศ. 统一公历
  return n;                                          // ค.ศ. หรือค่าอื่น ๆ
}

function displayDate(d) {
  const iso = isoDate(d);
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function displayYear(y) {
  const fixed = fixYear(y);
  return fixed || "";
}

const STAGES = [
  { key: "QT",    label: "QT — ใบเสนอราคา · 报价单",                 short: "QT",       optional: false },
  { key: "PO",    label: "PO — ใบสั่งซื้อจากลูกค้า · 客户订单",        short: "PO",       optional: true,  flag: "poNeeded" },
  { key: "SO",    label: "SO/SN — ใบสั่งขาย/เลขอ้างอิงงาน · 销售单",  short: "SO/SN",    optional: false },
  { key: "AI",    label: "AI — ใบแจ้งหนี้มัดจำ (เก็บเงินมัดจำก่อน) · 预收款单(订金)", short: "AI", optional: true, flag: "aiNeeded" },
  { key: "STEP",  label: "ติดตั้งงาน · 安装",                        short: "ติดตั้ง", optional: true,  flag: "stepNeeded" },
  { key: "CM",    label: "ใบส่งมอบ — เอกสารส่งมอบงาน (สถานะ + ชื่อ + รูป) · 送货单", short: "ใบส่งมอบ",  optional: true,  flag: "cmNeeded" },
  { key: "CAPEX", label: "Capex/GR — งบลงทุน/ใบรับสินค้า · 投资预算/收货单",  short: "Capex/GR", optional: true,  flag: "capexNeeded" },
  { key: "IV",    label: "IV — ใบแจ้งหนี้/ใบกำกับภาษี · 发票",      short: "IV",       optional: false },
  { key: "BI",    label: "BI — ใบวางบิล · 账单",                   short: "BI",       optional: true,  flag: "billingNeeded" },
  { key: "PAID",  label: "RE — ใบเสร็จรับเงิน/รับชำระเงิน · 收据", short: "RE",       optional: false },
];

let currentUser = null;

let projects = [];

let customers = [];

let groups = [];

let allUsers = [];

function permIsSuper(email) {
  return (SUPER_ADMINS || []).map(e => (e || "").toLowerCase()).includes((email || "").toLowerCase());
}

const EMAIL_ONLY_EMAILS = ["hongta.sales@gmail.com"];

function isEmailOnlyAccount() {
  const e = (currentUser?.email || "").toLowerCase();
  return !permIsSuper(currentUser?.email) && EMAIL_ONLY_EMAILS.includes(e);
}

let _impDept = "", _realDept = null, _viewKey = "", _impFloor = false;

function _myDepts() {
  const pr = currentUser?.profile || {};
  const main = String(pr.department || "").trim();
  if (_impDept) return main ? [main] : [];
  const ex = Array.isArray(pr.extraDepts) ? pr.extraDepts.map(x => String(x || "").trim()).filter(Boolean) : [];
  return [...new Set([main, ...ex].filter(Boolean))];
}

function _inDept(d) { return _myDepts().includes(d); }

function _inAnyDept(arr) { return (Array.isArray(arr) ? arr : []).some(d => _inDept(d)); }

function _realIsAdmin() {
  if (isEmailOnlyAccount()) return false;
  return permIsSuper(currentUser?.email) || currentUser?.profile?.role === "admin";
}

function permIsAdmin() {
  if (_impDept) return false;   // 👁 部门视角期间 → 以该部门(非管理员)身份
  return _realIsAdmin();
}

function permHasPerms() { return isEmailOnlyAccount() || !!currentUser?.profile?.perms; }

function canSeeCommission() {
  if (permIsAdmin()) return true;
  if (typeof isPaulApprover === "function" && isPaulApprover()) return true;
  return _inAnyDept(["ฝ่ายขาย", "ผู้บริหาร"]);
}

function canSeeCommissionSummary() {
  if (permIsAdmin()) return true;
  if (typeof isPaulApprover === "function" && isPaulApprover()) return true;
  const _ds = _myDepts();   // 🏢➕ ทุกแผนก (หลัก+เสริม)
  if (_ds.length && _ds.every(d => ["ฝ่ายผลิต/หน้างาน", "ฝ่ายออกแบบ", "ฝ่ายจัดซื้อ"].includes(d))) return false;   // 🏭 生产/设计/采购 无佣金(即使有 editAllOrders)
  if (_inDept("ผู้บริหาร")) return true;
  return permCan("editAllOrders") === true;   // 业务经理: 能管所有单
}

function _commPeriodDefault() {
  const t = new Date(); const y = t.getFullYear(), m = t.getMonth();
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const offset = t.getDate() >= 26 ? 0 : -1;   // 今天≥26 → 本月26起; 否则上月26起
  return { start: iso(new Date(y, m + offset, 26)), end: iso(new Date(y, m + offset + 1, 25)) };
}

function permCan(capKey) {
  if (isEmailOnlyAccount()) return false;   // 🔒 中心邮箱: 不能 create/edit/delete/export... (发邮件/上传按钮本就不受此限)
  if (permIsAdmin()) return true;
  if (!permHasPerms()) return true;
  return currentUser.profile.perms.caps?.[capKey] === true;
}

const STAGE_DEPT = {
  QT: ["ฝ่ายขาย"], SO: ["ฝ่ายขาย"], EDITSO: ["ฝ่ายขาย"], PO: ["ฝ่ายขาย"], CM: ["ฝ่ายขาย"],
  STEP: ["ฝ่ายผลิต/หน้างาน"], FIXWORK: ["ฝ่ายผลิต/หน้างาน"],
  CAPEX: ["ฝ่ายจัดซื้อ"], WAITCAPEX: ["ฝ่ายจัดซื้อ"],
  AI: ["ฝ่ายบัญชี"],   // 💰 มัดจำ — เฉพาะฝ่ายบัญชีคีย์ (owner สั่ง 2026-07-17: แค่ฝ่ายบัญชี ไม่รวมการเงิน) · 订金:仅会计
  IVWAIT: ["ฝ่ายบัญชี", "ฝ่ายการเงิน"],   // 🕓 รอเปิด IV — บัญชีเป็นคนเปิด · 等待开发票:会计
  IV: ["ฝ่ายบัญชี", "ฝ่ายการเงิน"], BI: ["ฝ่ายบัญชี", "ฝ่ายการเงิน"],
  SR: ["ฝ่ายบัญชี", "ฝ่ายการเงิน"], DR: ["ฝ่ายบัญชี", "ฝ่ายการเงิน"], PAID: ["ฝ่ายบัญชี", "ฝ่ายการเงิน"],
};

const _NO_AMOUNT_DEPTS = ["ฝ่ายผลิต/หน้างาน", "ฝ่ายออกแบบ", "ฝ่ายจัดซื้อ", "ฝ่ายไอที"];

function canSeeAmount() {
  if (_impDept) return !_NO_AMOUNT_DEPTS.includes(_impDept);   // 👁 部门视角预览: 严格按该部门默认(生产/设计/采购 藏金额), 不因你是老板而放行→预览=真员工所见
  // 🔒 กฎบริษัท (เจ้าของสั่ง 2026-08-04): แผนกในลิสต์นี้ **ทั้งแผนก ห้ามเห็นยอดเงิน ไม่มีข้อยกเว้น**
  //    ต้องเช็คก่อนทุกอย่าง — ของเดิมเช็คช่องติ๊ก `seeAmount` ก่อน ⇒ ถ้ามีใครติ๊กให้ (หรือติดมาจากพรีเซ็ตเก่า)
  //    พนักงานฝ่ายผลิตจะเห็นยอดเงินทันที · และบัญชีที่ยังไม่ตั้งสิทธิ์ (permHasPerms=false) ก็เคยหลุดเห็นทั้งหมด
  //    ยกเว้นเฉพาะ super (เจ้าของระบบ) ไว้กันล็อกตัวเองออกตอนตรวจงาน · 该部门整体禁看金额, 勾选也无效
  if (!permIsSuper(currentUser?.email) && (_myDepts().length > 0 && _myDepts().every(d => _NO_AMOUNT_DEPTS.includes(d)))) return false;
  if (permIsAdmin() || (typeof permHasPerms === "function" && !permHasPerms())) return true;
  const caps = currentUser?.profile?.perms?.caps || {};
  // 🆕 打勾控制: 有「seeAmount」这个键 → 按它 (新账号/套过预设的)
  if ("seeAmount" in caps) return caps.seeAmount === true;
  // 🕰 旧账号(没这个勾) → 沿用部门逻辑保底 (生产/设计/采购 隐藏)
  if ((_myDepts().length > 0 && _myDepts().every(d => _NO_AMOUNT_DEPTS.includes(d)))) return false;
  const ed = currentUser?.profile?.perms?.editDepts;
  if (Array.isArray(ed) && ed.some(d => _NO_AMOUNT_DEPTS.includes(d))) return false;
  if (caps.editDesign && !caps.editData) return false;   // 设计专权
  return true;
}

function _money(n) { return canSeeAmount() ? "฿" + (Number(n) || 0).toLocaleString() : "🔒"; }

function _myOwnerName() {
  const u = currentUser?.profile || {};
  const full = [u.firstName, u.lastName].filter(Boolean).join(" ").trim();
  const nick = (u.nickname || "").trim();
  return full ? (full + (nick ? ` (${nick})` : "")) : (nick || currentUser?.email || "");
}

function _ownerIsMe(owner) {
  owner = (owner || "").trim().toLowerCase(); if (!owner) return true;
  const u = currentUser?.profile || {};
  const full = [u.firstName, u.lastName].filter(Boolean).join(" ").trim().toLowerCase();
  const nick = (u.nickname || "").trim().toLowerCase();
  const email = (currentUser?.email || "").trim().toLowerCase();
  if ([_myOwnerName().toLowerCase(), full, nick, email].filter(Boolean).includes(owner)) return true;
  if (nick && owner.includes(nick)) return true;
  if (full && owner.includes(full)) return true;
  return false;
}

const PAUL_APPROVER_EMAILS = ["paul.bkk.hd@gmail.com"];

function isPaulApprover() {
  if (_impDept) return false;   // 👁 部门视角期间: 以部门身份, 不当 Paul/超级管理员
  const e = (currentUser?.email || "").toLowerCase();
  return permIsSuper(currentUser?.email) || PAUL_APPROVER_EMAILS.map(x => x.toLowerCase()).includes(e);
}

const COMMISSION_MONTHS = 3;

const COMM_WARN_DAYS = 20;

function _soOpenDate(p) {
  return isoDate(p.startDate) || isoDate(p.stages?.SO?.completedDate) || isoDate(p.stages?.SO?.startDate) ||
    (p.createdAt?.toDate ? p.createdAt.toDate().toISOString().slice(0, 10) : "");
}

function commissionStatus(p) {
  if (!(p.orderType === "SO" || p.orderType === "SN" || !p.orderType)) return null;   // 只算销售单
  if (p.status === "cancelled") return null;
  const soIso = _soOpenDate(p); if (!soIso) return null;
  const dl = new Date(soIso); if (isNaN(dl)) return null;
  dl.setMonth(dl.getMonth() + COMMISSION_MONTHS); dl.setHours(0, 0, 0, 0);   // 截止 = 开SO + 3月
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const daysLeft = Math.round((dl - today) / 86400000);
  const ivNum = (p.stages?.IV?.docNumber || "").trim();
  const ivIso = ivNum ? (isoDate(p.stages?.IV?.completedDate) || isoDate(p.stages?.IV?.startDate) || "") : "";
  let state;
  if (ivNum) {
    if (ivIso) { const ivd = new Date(ivIso); ivd.setHours(0, 0, 0, 0); state = (ivd <= dl) ? "ok" : "late"; }
    else state = "ok";   // 有IV没日期 → 当达标
  } else {
    state = daysLeft < 0 ? "overdue" : (daysLeft <= COMM_WARN_DAYS ? "warn" : "ontrack");
  }
  return { state, soIso, deadline: dl.toISOString().slice(0, 10), ivNum, ivIso, daysLeft };
}

const COMM_META = {
  ok:      { t: "✅ ออก IV ทันเวลา · 已达标",   c: "#16a34a", bg: "#f0fdf4" },
  late:    { t: "⛔ ออก IV ช้าไป · IV超时",     c: "#9333ea", bg: "#faf5ff" },
  overdue: { t: "❌ เกิน 3 เดือน · 已超时",      c: "#dc2626", bg: "#fef2f2" },
  warn:    { t: "⚠ ใกล้ครบ · 快超时",          c: "#d97706", bg: "#fffbeb" },
  ontrack: { t: "🟢 ยังอยู่ในเวลา · 在期内",     c: "#2563eb", bg: "#eff6ff" },
};

function _userOwnerName(u) {
  const full = [u?.firstName, u?.lastName].filter(Boolean).join(" ").trim();
  const nick = (u?.nickname || "").trim();
  return full ? (full + (nick ? ` (${nick})` : "")) : (nick || u?.email || "");
}

function _teamCreditResolver() {
  const byKey = {}, byEmail = {};
  (allUsers || []).forEach(u => {
    if (u.email) byEmail[u.email.toLowerCase()] = u;
    [_userOwnerName(u), u.nickname, [u.firstName, u.lastName].filter(Boolean).join(" "), u.email]
      .concat(_ownerAliasesOf(u))   // 🏷 ชื่ออื่นที่เคยใช้ก็ต้องรู้จัก ไม่งั้นใบที่เขียนสะกดเก่าไม่เข้าหัวหน้าทีม
      .forEach(k => { k = String(k || "").trim().toLowerCase(); if (k && !(k in byKey)) byKey[k] = u; });
  });
  return (ownerStr) => {
    const u = byKey[String(ownerStr || "").trim().toLowerCase()];
    if (!u || !u.teamLeader) return ownerStr;                 // ไม่มีหัวหน้า → เข้าตัวเอง
    const lead = byEmail[String(u.teamLeader).toLowerCase()];
    return (lead && lead.email !== u.email) ? _userOwnerName(lead) : ownerStr;   // หาไม่เจอ/ชี้ตัวเอง → คงเดิม
  };
}

function _ownerAliasesOf(u) {
  return (Array.isArray(u && u.ownerAliases) ? u.ownerAliases : []).map(s => String(s || "").trim()).filter(Boolean);
}

function _userByOwnerName(ownerStr) {
  const s = String(ownerStr || "").trim().toLowerCase(); if (!s) return null;
  return (allUsers || []).find(u => [_userOwnerName(u), u.nickname, [u.firstName, u.lastName].filter(Boolean).join(" "), u.email]
    .concat(_ownerAliasesOf(u))
    .some(k => String(k || "").trim().toLowerCase() === s)) || null;
}

function _ownerKey(s) {
  const raw = String(s || "").trim();
  if (!raw) return "";
  if (!_ownerKey._c || _ownerKey._c.src !== allUsers) _ownerKey._c = { src: allUsers, m: new Map() };
  const m = _ownerKey._c.m;
  if (m.has(raw)) return m.get(raw);
  const u = _userByOwnerName(raw);
  const k = u ? "u:" + String(u.email || u.uid || raw).toLowerCase() : "?" + raw.toLowerCase();
  m.set(raw, k);
  return k;
}

function _ownerLabel(s) { const u = _userByOwnerName(s); return u ? _userOwnerName(u) : String(s || "").trim(); }

function _ownerMatch(ownerStr, sel) {
  const b = String(sel || "").trim();
  if (!b) return true;                                  // ไม่ได้เลือก = ผ่านหมด
  const a = String(ownerStr || "").trim();
  if (a === b) return true;
  const ka = _ownerKey(a);
  return !!ka && ka === _ownerKey(b);
}

function _ownerGroups(rawNames) {
  const m = new Map();
  (rawNames || []).forEach(s => {
    const raw = String(s || "").trim(); if (!raw) return;
    const k = _ownerKey(raw); if (!k) return;
    if (!m.has(k)) m.set(k, { key: k, label: _ownerLabel(raw), raws: [], known: k.startsWith("u:") });
    const g = m.get(k);
    if (!g.raws.includes(raw)) g.raws.push(raw);
  });
  const arr = [...m.values()];
  const byTh = (a, b) => String(a.label).localeCompare(String(b.label), "th");
  return arr.filter(g => g.known).sort(byTh).concat(arr.filter(g => !g.known).sort(byTh));
}

function _commMonthlyData(start, end) {
  const byOwner = {};
  const _credit = _teamCreditResolver();   // 👥 ค่าคอมเข้าหัวหน้าทีม
  projects.forEach(p => {
    if (p.closeStatus === "ยกเลิก") return;
    const s = commissionStatus(p); if (!s || s.state !== "ok") return;   // 只算达标
    if (!s.ivIso || s.ivIso < start || s.ivIso > end) return;            // IV日期须在本周期
    const raw = (p.primaryOwner || "").trim();
    const owner = (raw ? _credit(raw) : "") || "— ไม่ระบุ·未指定 —";   // 👥 ผู้ช่วย→หัวหน้าทีม
    // 👤 คนเดียวที่ถูกเขียนไว้หลายสะกด (ชื่อเต็ม / ชื่อเล่น / ชื่อนำเข้าเก่า) → รวมเป็นบรรทัดเดียว
    //    เดิมจัดกลุ่มด้วยสตริงดิบ ⇒ แตกเป็น 2-3 บรรทัด ยอดกระจาย อันดับเพี้ยน (เจ้าของแจ้ง 2026-08-07)
    const k = _ownerKey(owner) || owner;
    const g = byOwner[k] || (byOwner[k] = { owner: _ownerLabel(owner) || owner, n: 0, amt: 0, raws: [] });
    g.n++; g.amt += Number(p.value) || 0;
    if (!g.raws.includes(owner)) g.raws.push(owner);
  });
  return Object.values(byOwner).sort((a, b) => b.amt - a.amt);
}

const GR_PHASES = [
  {
    num: 1, title: "เตรียมเอกสาร · 备文件", owner: "ฝ่ายขาย",
    items: [
      { id: "photo", label: "รูปภาพติดตั้งงาน · 安装照片" },
      { id: "qt", label: "QT (ใบเสนอราคา) · 报价单" },
      { id: "delivery", label: "ใบส่งมอบ · 签收单" },
      { id: "cm", label: "CM เซ็น · CM 签字", type: "counter" },
      { id: "po", label: "PO จากลูกค้า · 客户订单", type: "withInput", placeholder: "เลข PO · PO 号" }
    ]
  },
  {
    num: 2, title: "คุณพอลเซ็นอนุมัติ · Paul 签字批准", owner: "คุณพอล",
    items: [
      { id: "paulSigned", label: "คุณพอลเซ็นอนุมัติ (ตรวจเอกสารครบ) · Paul 签字批准（文件齐全）" }
    ]
  },
  {
    num: 3, title: "ติ๊กส่ง GR ในระบบ VRM · 在 VRM 系统勾选送 GR", owner: "โอ๋ (ฝ่ายขาย)",
    items: [
      { id: "vrmSubmitted", label: "ติ๊กส่ง GR เข้าระบบ VRM · 勾选送 GR 进 VRM 系统" },
      { id: "vrmSentDate", label: "วันที่ส่ง VRM · 送 VRM 日期", type: "date" }
    ]
  },
  {
    num: 4, title: "รอ GR กลับ (3-7 วัน ทางอีเมล) · 等 GR 回复（3-7 天，邮件）", owner: "ระบบ VRM",
    items: [
      { id: "grReceived", label: "ได้รับเลข GR จากอีเมล · 从邮件收到 GR 号", type: "withInput", placeholder: "เลข GR · GR 号" },
      { id: "grReceivedDate", label: "วันที่ได้รับ · 收到日期", type: "date" }
    ]
  },
  {
    num: 5, title: "ฝ่ายบัญชีเปิดใบกำกับ + วางบิล · 会计开发票 + 放单", owner: "ฝ่ายบัญชี",
    items: [
      { id: "invoice", label: "เปิดใบกำกับ · 开发票", type: "withInput", placeholder: "เลขใบกำกับ · 发票号" },
      { id: "billing", label: "เปิดใบวางบิล · 开账单", type: "withInput", placeholder: "เลขใบวางบิล · 账单号" },
      { id: "billingDate", label: "วันที่วางบิล (ตรงรอบลูกค้า) · 放单日期（对准客户周期）", type: "date" }
    ]
  }
];

const CAPEX_PHASES = [
  {
    num: 1, title: "เอกสารฝ่ายลูกค้า (ในระบบ minorfood-gbs/capex) · 客户方文件（在 minorfood-gbs/capex 系统）", owner: "ลูกค้า Minor",
    items: [
      { id: "qa", label: "QA" },
      { id: "minorPO", label: "PO" },
      { id: "asBuilt", label: "AS-Built" }
      // 🗑 ตัดขั้น "QT (minorQT)" ออก — QA ก็คือ QT อยู่แล้ว ซ้ำซ้อน (owner 2026-07-18)
      //    ข้อมูลเก่าที่เคยติ๊ก (workflow.capex.minorQT) ยังอยู่ในฐานข้อมูล แค่ไม่แสดง · QA就是QT, 删除重复步骤, 旧数据仍在库
    ]
  },
  {
    num: 2, title: "เราอัพโหลดเอกสารในระบบ Minor · 我们在 Minor 系统上传文件", owner: "ฝ่ายขาย",
    items: [
      { id: "invoice", label: "ใบแจ้งหนี้ · 发票" },
      { id: "delivery", label: "ใบส่งของ · 送货单" },
      { id: "photo", label: "รูปถ่าย · 照片" }
    ]
  },
  {
    // 🗑 ลบขั้น "กรอกข้อมูล Central Bangna (Express)" ออกแล้ว — owner บอกไม่เกี่ยวกับอะไรเลย (2026-07-17)
    //    ข้อมูลเก่าที่เคยติ๊ก (workflow.capex.centralBangna) ยังอยู่ในฐานข้อมูล แค่ไม่แสดง — ไม่ได้ลบทิ้ง
    //    已删除"填写 Central Bangna 数据"步骤(owner说无关); 旧数据仍在库里, 只是不显示
    num: 3, title: "ฝ่ายบัญชีดำเนินการ · 会计处理", owner: "ฝ่ายบัญชี",
    items: [
      { id: "certPayment", label: "ได้รับใบ Certificate Payment · 收到 Certificate Payment 单", type: "withInput", placeholder: "ยอดเงินตาม PO · 按 PO 金额" },
      { id: "check1", label: "ติ๊กถูกผู้รับผิดชอบ 1 (เจ้าหน้าที่) · 勾选负责人 1（专员）" },
      { id: "check2", label: "ติ๊กถูกผู้รับผิดชอบ 2 · 勾选负责人 2" },
      { id: "check3", label: "ติ๊กถูกผู้รับผิดชอบ 3 · 勾选负责人 3" },
      { id: "check4", label: "ติ๊กถูกผู้รับผิดชอบ 4 (ถ้ามี) · 勾选负责人 4（若有）" },
      { id: "dueDate", label: "Due Date", type: "date" }
    ]
  },
  {
    num: 4, title: "วันที่รับเงิน · 收款日期", owner: "ฝ่ายบัญชี",
    items: [
      { id: "received", label: "ได้รับเงินตามวันที่ใบ Certificate Payment · 按 Certificate Payment 日期收款", type: "date" }
    ]
  },
  {
    num: 5, title: "ออกเอกสารสุดท้าย · 开最终文件", owner: "ฝ่ายบัญชี",
    items: [
      { id: "taxInvoice", label: "ออกใบกำกับภาษี · 开税务发票", type: "withInput", placeholder: "เลขใบกำกับ · 发票号" },
      { id: "receipt", label: "ออกใบเสร็จรับเงิน · 开收据", type: "withInput", placeholder: "เลขใบเสร็จ · 收据号" }
    ]
  }
];

const MAIL_PHASES = [
  {
    num: 1, title: "ส่งเมลก่อนเปิดบิล/IV · 开账单/IV 前先发邮件", owner: "ฝ่ายขาย",
    items: [
      { id: "mailSent", label: "ส่งเมลแจ้ง/ขออนุมัติลูกค้าแล้ว · 已发邮件通知/请客户批准", type: "withInput", placeholder: "หัวข้อ/เลขอ้างอิงเมล · 邮件主题/参考号" },
      { id: "mailSentDate", label: "วันที่ส่งเมล · 发邮件日期", type: "date" }
    ]
  },
  {
    num: 2, title: "ลูกค้าตอบรับ/อนุมัติ · 客户回复/批准", owner: "ลูกค้า",
    items: [
      { id: "mailApproved", label: "ลูกค้าตอบรับ/อนุมัติให้เปิดบิลได้ · 客户回复/批准可以开账单" },
      { id: "mailApprovedDate", label: "วันที่ตอบรับ · 回复日期", type: "date" }
    ]
  },
  {
    num: 3, title: "เปิด IV / วางบิล · 开 IV / 放单", owner: "ฝ่ายบัญชี",
    items: [
      { id: "invoice", label: "เปิดใบกำกับ/IV · 开发票/IV", type: "withInput", placeholder: "เลข IV · IV 号" },
      { id: "billing", label: "วางบิล · 放单", type: "withInput", placeholder: "เลขใบวางบิล · 账单号" }
    ]
  }
];

function wfPhasesOf(type) {
  return type === "gr" ? GR_PHASES : type === "capex" ? CAPEX_PHASES : MAIL_PHASES;
}

const WF_META = {
  gr:    { short: "GR",    icon: "📦", label: "GR Workflow · GR 流程",    tag: `<span class="wf-card-type">📦 GR</span>` },
  capex: { short: "Capex", icon: "💰", label: "Capex Workflow · Capex 流程", tag: `<span class="wf-card-type capex">💰 Capex</span>` },
  mail:  { short: "Mail",  icon: "📧", label: "Mail Workflow · 邮件流程",   tag: `<span class="wf-card-type mail">📧 Mail</span>` },
};

function findCustomerByCode(code) {
  if (!code) return null;
  return customers.find(c => c.customerCode === code || c.id === code);
}

function getOwnerName(role, project) {
  // 👤 ขั้นของฝ่ายขาย — โชว์แค่ "ฝ่ายขาย" ไม่ผูกชื่อคน เหมือนฝ่ายบัญชี (owner สั่ง 2026-07-18)
  //    销售的步骤只显示"销售部", 不绑定个人名字 — 跟会计部一样
  if (role === "ฝ่ายขาย") return "ฝ่ายขาย · 销售部";
  // 👤 ขั้นของบัญชี — โชว์เป็น "ฝ่ายบัญชี" ไม่ผูกชื่อคน เพราะบางทีบัญชีคนอื่นเป็นคนทำ (owner สั่ง 2026-07-17)
  //    (ยังรับค่าเดิม "พี่แนน" ที่บันทึกไว้ในข้อมูลเก่าได้ แค่เปลี่ยนคำที่แสดง)
  //    会计的步骤显示"会计部", 不绑定个人名字 — 有时是别的会计做; 仍兼容旧数据里的"พี่แนน"
  if (role === "พี่แนน (บัญชี)" || role === "พี่แนน" || role === "ฝ่ายบัญชี") {
    return "ฝ่ายบัญชี · 会计部";
  }
  if (role === "คุณพอล") return "คุณพอล (อนุมัติ) · Paul(审批)";
  if (role === "โอ๋ (ฝ่ายขาย)") return "โอ๋ (ฝ่ายขาย — ส่ง VRM) · Oh(销售—送 VRM)";
  if (role === "ระบบ VRM") return "ระบบ VRM (รอ Email) · VRM 系统(等邮件)";
  if (role === "ลูกค้า Minor") return "ลูกค้า Minor (ในระบบ minorfood-gbs) · Minor 客户(在 minorfood-gbs 系统)";
  return role;
}

function getAllSalespeople() {
  const set = new Set();
  customers.forEach(c => {
    if ((c.salesperson || "").trim()) set.add(c.salesperson.trim());
  });
  return [...set].sort();
}

function _custWantsFlow(p, custField, groupField) {
  const c = findCustomerByCode(p.customerCode);
  if (c) {
    if (c[custField]) return true;                                   // ลูกค้าตั้งไว้ว่าต้องใช้ → ใช้
    // ตั้ง "วิธีวางบิล" ไว้ชัดเจนแล้ว (เช่น ทั่วไป/จ่ายตรง) → ยึดตามนั้น ไม่ต้องดูกลุ่ม ไม่ต้องดูธงเก่าที่ตัวงาน
    // 已明确选过放单方式 → 以它为准, 不看分组也不看工单上的旧标记
    if ((c.billingMethod || "").trim()) return false;
    // ยังไม่เคยตั้งวิธีวางบิล → ใช้กลุ่ม "ปัจจุบัน" ของลูกค้าเป็นค่าตั้งต้น (ไม่ใช่ p.group ที่แช่แข็งไว้)
    const g = groups.find(x => (x.groupCode || x.id) === c.group);
    return !!g?.[groupField];
  }
  // 🕰 ไม่รู้จักลูกค้า (ยังไม่เลือก / ลูกค้าถูกลบ) → ใช้ตรรกะเดิม กันงานเก่าพัง
  //    不认识的客户 → 沿用旧逻辑
  if (p.capexNeeded && (p.wfType === (groupField === "requiresGR" ? "gr" : "capex") || p.wfType === "both")) return true;
  const g = groups.find(x => (x.groupCode || x.id) === p.group);
  return !!g?.[groupField];
}

function projectNeedsGR(p)    { return _custWantsFlow(p, "requiresGR", "requiresGR"); }

function projectNeedsCapex(p) { return _custWantsFlow(p, "requiresCapex", "requiresCapex"); }

function projectNeedsMail(p) {
  const c = findCustomerByCode(p.customerCode);
  if (c?.requiresMail || c?.requiresBillEmail) return true;
  const g = groups.find(x => (x.groupCode || x.id) === (p.group || c?.group));
  return !!(g?.requiresMail || g?.requiresBillEmail);
}

function wfHasBI(p) {
  if (!p) return false;
  if (p.stages?.BI?.docNumber || p.stages?.BI?.completedDate) return true;   // มีเอกสาร BI
  if (p.currentStage === "BI" || p.currentStage === "PAID") return true;      // วิ่งถึง BI / RE แล้ว
  if (p.closeStatus === "รับชำระเรียบร้อย" || p.status === "paid") return true;
  return false;
}

function wfIsDone(p, type) {
  return calcWFProgress(p, type).percent === 100 || wfHasBI(p);
}

function calcWFProgress(p, type) {
  const phases = wfPhasesOf(type);
  const wf = p.workflow?.[type] || {};
  let totalItems = 0;
  let doneItems = 0;
  let firstUnfinishedPhase = phases.length;
  const phaseDetails = [];
  phases.forEach((phase, pi) => {
    let phaseDone = 0, phaseTotal = 0;
    const missingItems = [];
    phase.items.forEach(item => {
      phaseTotal++;
      const v = wf[item.id];
      const done = item.type === "counter"
        ? (v?.count >= (v?.required || 1))
        : (v === true || v?.done === true || (typeof v === "string" && v.length > 0));
      if (done) { doneItems++; phaseDone++; }
      else missingItems.push(item.label);
    });
    totalItems += phaseTotal;
    phaseDetails.push({ phase, done: phaseDone, total: phaseTotal, missing: missingItems });
    if (phaseDone < phaseTotal && pi < firstUnfinishedPhase) firstUnfinishedPhase = pi;
  });
  // นับวันค้าง (อิงจาก updatedAt หรือ startDate)
  let stuckDays = 0;
  const lastUpdate = p.workflow?.[type + "_lastUpdate"] || p.updatedAt;
  if (lastUpdate?.toDate) {
    stuckDays = Math.floor((Date.now() - lastUpdate.toDate().getTime()) / 86400000);
  } else if (p.startDate) {
    const d = new Date(isoDate(p.startDate));
    if (!isNaN(d)) stuckDays = Math.floor((Date.now() - d.getTime()) / 86400000);
  }
  return {
    done: doneItems, total: totalItems,
    percent: Math.round((doneItems / Math.max(1, totalItems)) * 100),
    currentPhase: firstUnfinishedPhase,
    phases, phaseDetails, stuckDays
  };
}

function wfSearchHaystack(p) {
  const parts = [p.customer, p.docNumber, p.title, p.customerCode, p.branch, p.group, p.poNumber, p.statusText];
  const cust = findCustomerByCode(p.customerCode);
  if (cust?.salesperson) parts.push(cust.salesperson);
  if (p.stages) {
    for (const k in p.stages) {
      const st = p.stages[k];
      if (st && st.docNumber) parts.push(st.docNumber);
    }
  }
  if (p.workflow) {
    for (const type of ["gr", "capex", "mail"]) {
      const wf = p.workflow[type];
      if (wf) for (const id in wf) {
        const v = wf[id];
        if (v && typeof v === "object" && v.value) parts.push(v.value);
      }
    }
  }
  return parts.filter(Boolean).join(" ").toLowerCase();
}

function _orderRefDate(p) {
  for (const d of [p?.startDate, p?.soDate, p?.qtDate]) {
    const iso = isoDate(d);
    if (/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso;
  }
  return "";
}

function workYear(p) {
  const ref = _orderRefDate(p);
  return displayYear(p.year) || (ref ? fixYear(Number(ref.slice(0, 4))) : "") || "";
}

function monthOf(p) {
  const iso = _orderRefDate(p);
  if (iso && iso.length >= 7) return Number(iso.slice(5, 7));
  return Number(p?.month) || 0;
}

function passYearMonth(p, fYear, fMonth) {
  if (fYear && String(workYear(p)) !== String(fYear)) return false;
  if (fMonth && String(monthOf(p)) !== String(fMonth)) return false;
  return true;
}

function docLabel(p) { return (p?.docNumber || "").trim() || (p?.stages?.QT?.docNumber || "").trim() || "-"; }

function _debtGotAmt(p) {
  const dep = _aiDeposit(p), re = p?.stages?.PAID || {};
  const reTarget = (typeof computeRERemaining === "function" ? computeRERemaining(p) : (Number(p?.value) || 0)) - dep;
  return _gotWithWht(Number(re.paidAmount) || 0, Number(re.whtAmount) || 0, reTarget) + dep;
}

function _gotWithWht(gross, wht, target) {
  gross = Number(gross) || 0; wht = Number(wht) || 0; target = Number(target) || 0;
  if (wht > 0 && gross > 0 && target > 0 && Math.abs(gross - target) > 0.5) {
    const t = gross + wht;
    if (Math.abs(t - target) <= Math.max(1, target * 0.01)) return Math.round(t * 100) / 100;
  }
  return gross;
}

function _aiDepositRaw(p) {
  const a = p?.stages?.AI; if (!a) return 0;   // ⚠️ ไม่ดู status=skipped — มีใบที่ติ๊กข้าม AI แต่มีมัดจำจริง (สูตรเดิมก็นับ)
  return _gotWithWht(Number(a.paidAmount) || 0, Number(a.whtAmount) || 0, Number(a.amount) || 0) || (Number(a.amount) || 0);
}

function _aiDepositBad(p) { const v = _aiDepositRaw(p), so = Number(p?.value) || 0; return v > 0 && so > 0 && v > so + 0.5; }

function _aiDeposit(p) { return _aiDepositBad(p) ? 0 : _aiDepositRaw(p); }

function _isPartialPaid(p) {
  if (!p) return false;
  // 🧾 หลักฐานว่ามีเงินเข้าจริง = ตารางรับเงิน RE/AI (ยอดมัดจำที่คีย์บนใบ AI อย่างเดียวไม่นับเป็นหลักฐาน — ใบเก่าที่กรอกแค่เลข RE ไม่กรอกยอด ยังถือว่าจ่ายครบเหมือนเดิม)
  if ((Number(p?.stages?.PAID?.paidAmount) || 0) + (Number(p?.stages?.AI?.paidAmount) || 0) <= 0) return false;
  const got = _debtGotAmt(p);
  if (got <= 0) return false;
  const need = (typeof computeRERemaining === "function") ? computeRERemaining(p) : (Number(p.value) || 0);
  if (need <= 0) return false;
  const owed = need - got;
  return owed > 50 && owed > need * 0.08;
}

const _srIsPending = p => !!(p?.stages?.SR?.pending) && (Number(p?.stages?.SR?.amount) || 0) > 0;

const _drIsPending = p => !!(p?.stages?.DR?.pending) && (Number(p?.stages?.DR?.amount) || 0) > 0;

function computeRERemaining(p) {
  const so = Number(p?.value) || 0;
  // ⛔ SR แบบ「รอตัดตอนรับชำระ」ไม่หักจากใบนี้ — ไปหักที่บิล RE ตอนรับเงิน (เลือกเองเหมือน Express)
  const sr = (p?.srNeeded && !_srIsPending(p) ? (Number(p?.stages?.SR?.amount) || 0) : 0);
  // ⛔ DR แบบ「รอเก็บเพิ่มตอนรับชำระ」ก็ยังไม่บวกเข้าใบนี้ — ไปบวกที่บิล RE ตอนรับเงิน (ทิศกลับกันกับ SR)
  const dr = (p?.drNeeded && !_drIsPending(p) ? (Number(p?.stages?.DR?.amount) || 0) : 0);
  // 🛠 ค่าซ่อม SX เข้ายอด RE เฉพาะเมื่อ "เก็บเงิน" (repairType==="paid") — สอดคล้องกับ updateRECalc ในหน้ารายละเอียด
  const sx = (p?.sxNeeded && p?.stages?.SX?.repairType === "paid") ? (Number(p?.stages?.SX?.amount) || 0) : 0;
  return so - sr + dr + sx;
}

function _isParkedTracking(p) {
  return !!(p && (p.cancelPending || p.cancelCollect || p.parkPending || p.closeStatus === "รอเก็บเงิน"));
}

function isOutstandingTracking(p) {
  if (!p) return true;
  // ปิดสถานะแล้ว → ไม่อยู่ในหน้ารายการ
  if (p.closeStatus === "รับชำระเรียบร้อย") return false;
  if (p.closeStatus === "ยกเลิก") return false;
  if (p.closeStatus === "หนี้เสีย") return false;
  // ลดหนี้ (CN/SR) เต็มจำนวน — ไม่เหลือยอดที่ต้องเก็บ (SO − SR + DR ≤ 0)
  if (p.closeStatus === "ลดหนี้" && computeRERemaining(p) <= 0) return false;
  // สถานะรวม = paid/cancelled (แต่จ่ายมาบางส่วนยังต้องตาม) · 部分付款的即使status=paid也还要追
  if (p.status === "paid" && !_isPartialPaid(p)) return false;
  if (p.status === "cancelled") return false;
  // อยู่ใน stage PAID (RE) แล้ว — ปิดงานเรียบร้อย (แต่ถ้ารับเงินมาแค่บางส่วน ยังต้องตามต่อ) · 在PAID阶段=收款完成, 但明确只付一部分的仍要继续追 (owner 2026-10-12)
  if (p.currentStage === "PAID" && !_isPartialPaid(p)) return false;
  return true;
}

function _outDocNo(p, key) {
  let v = String(p?.stages?.[key]?.docNumber || "").trim();
  if (!v && key === "SO") v = String(p?.docNumber || "").trim();
  return v;
}

function daysInCurrentStage(p) {
  const st = p.stages?.[p.currentStage];
  let start = st?.startDate || p.startDate;
  if (!start) {
    const u = p.updatedAt;
    if (u?.toDate) return Math.floor((Date.now() - u.toDate().getTime()) / 86400000);
    return 0;
  }
  // แก้ปีให้เป็น ค.ศ. ก่อนคำนวณ (กันกรณีเก็บเป็น พ.ศ. หรือถูก Excel mis-parse)
  start = isoDate(start);
  const d = new Date(start);
  if (isNaN(d)) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
}

function setViewData(d) { if (d.projects) projects = d.projects; if (d.users) allUsers = d.users; if (d.currentUser) currentUser = d.currentUser; if (d.customers) customers = d.customers; if (d.groups) groups = d.groups; }

/** Sync Testing `_setViewDept` into this module's `_impDept` / profile.department. */
const _DEPT_VIEW_MAP = { sales: "ฝ่ายขาย", purchasing: "ฝ่ายจัดซื้อ", production: "ฝ่ายผลิต/หน้างาน", accounting: "ฝ่ายบัญชี", design: "ฝ่ายออกแบบ", it: "ฝ่ายไอที" };
function setViewDeptImpersonation(viewKey) {
  if (!currentUser) currentUser = { profile: {} };
  if (!currentUser.profile) currentUser.profile = {};
  if (_realDept === null) _realDept = currentUser.profile.department || "";
  if (viewKey === "floor") {
    currentUser.profile.department = "ฝ่ายผลิต/หน้างาน";
    _impDept = "ฝ่ายผลิต/หน้างาน";
    _impFloor = true;
    _viewKey = "floor";
    return;
  }
  _impFloor = false;
  const th = _DEPT_VIEW_MAP[viewKey] || "";
  if (th) {
    currentUser.profile.department = th;
    _impDept = th;
    _viewKey = viewKey;
  } else {
    currentUser.profile.department = _realDept;
    _impDept = "";
    _realDept = null;
    _viewKey = "";
  }
}

export { COMM_META, COMM_WARN_DAYS, WF_META, STAGES, STAGE_DEPT, EVENT_LABEL, _commMonthlyData, _commPeriodDefault, _isParkedTracking, _myDepts, _ownerGroups, _ownerIsMe, _ownerMatch, calcWFProgress, canSeeAmount, canSeeCommission, canSeeCommissionSummary, commissionStatus, daysInCurrentStage, displayDate, displayYear, docLabel, findCustomerByCode, getAllSalespeople, getOwnerName, isOutstandingTracking, monthOf, passYearMonth, permIsAdmin, projectNeedsCapex, projectNeedsGR, projectNeedsMail, wfHasBI, wfIsDone, wfPhasesOf, wfSearchHaystack, workYear, setViewData, setViewDeptImpersonation };
