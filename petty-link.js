// 💵 petty-link.js — หน้าลิงก์เงินสดย่อยสำหรับคนที่ไม่มีบัญชีในเว็บ (รอบ 3) · 备用金外部链接页(第3轮)
//   URL: /petty-link.html#<token>  ·  ไม่ต้องล็อกอิน · 免登录
//   ทุกอย่างวิ่งผ่าน Cloud Function pettyLink ตัวเดียว หน้านี้ไม่อ่าน/เขียน Firestore เอง · 只调用 pettyLink
//   ลิงก์ขอเบิก (request): ขอใหม่ / ใบของฉัน / แก้แล้วส่งใหม่ / ยกเลิก / เคลียร์
//   ลิงก์อนุมัติ (approve): ตั้ง PIN → อนุมัติ / ตีกลับ (PIN ตรวจที่เซิร์ฟเวอร์ หน้านี้ไม่เก็บ PIN ไว้ที่ไหนเลย)
//   ⚠️ ข้อความทุกตัวผ่าน esc() ก่อนลง HTML · 所有文字先转义
const API_BASE = (typeof localStorage !== "undefined" && localStorage.getItem("hongta_api")) || "http://127.0.0.1:8088";
async function pettyLinkFn(payload) {
  const res = await fetch(API_BASE + "/api/v1/petty-link", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload || {})
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) throw new Error(body.message || "petty link failed");
  return { data: body.data };
}

let TOKEN = "";
try { TOKEN = decodeURIComponent(String(location.hash || "").replace(/^#/, "")).trim(); } catch (e) { TOKEN = ""; }

// ---------- ค่าคงที่ (ตรงกับ app.js) · 常量(与 app.js 一致) ----------
const PC_ST = {
  head:      { t: "📝 รอหัวหน้าอนุมัติ · 待主管审批", c: "y" },
  owner:     { t: "⭐ เกินเพดาน รอผู้บริหารอนุมัติ · 超额待老板批", c: "y" },
  rejected:  { t: "↩ ถูกตีกลับ · 被退回", c: "r" },
  pay:       { t: "💸 รอบัญชีโอน · 待财务转账", c: "y" },
  clear:     { t: "🧾 โอนแล้ว รอเคลียร์ · 已转账待核销", c: "y" },
  change:    { t: "🪙 รอบัญชียืนยันรับเงินทอน · 待财务确认余款", c: "y" },
  diffHead:  { t: "📝 ใช้เกิน รอหัวหน้าอนุมัติส่วนต่าง · 超支待主管批差额", c: "y" },
  diff:      { t: "💸 รอบัญชีโอนส่วนต่าง · 待财务转差额", c: "y" },
  cleared:   { t: "✅ เคลียร์แล้ว · 已核销", c: "g" },
  cancelled: { t: "✖ ยกเลิก · 已取消", c: "k" },
  // รอบ 2 (เว็บ) — แสดงอย่างเดียว · 第2轮状态, 只读
  batch:         { t: "📦 รอผู้บริหารตรวจเบิกคืน · 待老板审核", c: "y" },
  refill:        { t: "✅ อนุมัติแล้ว รอบริษัทเติมเงิน · 已批待补充", c: "g" },
  reimbursed:    { t: "🟢 เบิกคืนแล้ว ปิดใบ · 已报销", c: "g" },
  ownerRejected: { t: "↩ ผู้บริหารตีกลับ ขอเอกสารเพิ่ม · 老板退回补资料", c: "r" },
};
const PC_DOC = [
  ["full", "🧾 ใบกำกับภาษีเต็มรูป · 正式税票", "ร้านออกในนามบริษัทได้ ขอคืน VAT ได้ · 公司抬头, 可抵扣"],
  ["abbr", "🧾 ใบกำกับภาษีอย่างย่อ · 简易税票", "เช่น ร้านสะดวกซื้อ ปั๊มน้ำมัน ขอคืน VAT ไม่ได้ · 不可抵扣"],
  ["rcpt", "🧾 ใบเสร็จรับเงิน / บิลเงินสด · 收据/现金单", "ร้านที่ไม่ได้จด VAT · 无增值税"],
  ["none", "📝 ร้านไม่มีบิล ใช้ใบรับรองแทนใบเสร็จ · 无票·替代证明", "เช่น ค่าวินมอเตอร์ไซค์ ของตลาดนัด · 如摩的/市场"],
  ["later", "⏳ ร้านให้เอกสารทีหลัง · 商家后补票据", "เวลาเคลียร์ขยายไปถึงวันที่บอก · 核销期限延到约定日"],
];
const PC_DOC_SHORT = { full: "เต็มรูป · 正式税票", abbr: "อย่างย่อ · 简易", rcpt: "ใบเสร็จ · 收据", none: "ใบรับรองแทน · 替代证明", later: "ร้านให้ทีหลัง · 后补" };
const PC_CAT = ["วัสดุสิ้นเปลือง · 耗材", "ค่าน้ำมัน / เดินทาง · 油费/交通", "ค่าส่งของ / พัสดุ · 快递运费", "ค่าอาหาร / รับรอง · 餐费/招待", "ซ่อมบำรุง · 维修", "ค่าใช้จ่ายสำนักงาน · 办公费用", "อื่น ๆ · 其他"];
const COMPANY_TXT = "บริษัท หงต๋า อินทีเรีย จำกัด · เลขที่ 65/88 หมู่ที่ 6 ตำบลพันท้ายนรสิงห์ อำเภอเมืองสมุทรสาคร จ.สมุทรสาคร 74000 · เลขผู้เสียภาษี 0-1055-42063-60-7 (สำนักงานใหญ่)";
const COMPANY_COPY = "บริษัท หงต๋า อินทีเรีย จำกัด\nเลขที่ 65/88 หมู่ที่ 6 ตำบลพันท้ายนรสิงห์ อำเภอเมืองสมุทรสาคร จ.สมุทรสาคร 74000\nเลขประจำตัวผู้เสียภาษี 0-1055-42063-60-7 (สำนักงานใหญ่)";
const WEB_APPROVER = "คุณเจสซี่ / คุณพอล";
const ACT = {
  create: "สร้างใบ · 新建", edit: "แก้ใบ · 修改", resubmit: "แก้แล้วส่งใหม่ · 重交", cancel: "ยกเลิก · 取消", pay: "โอนจ่าย · 转账",
  paydiff: "โอนส่วนต่าง · 转差额", clear: "เคลียร์ · 核销", changeOk: "รับเงินทอน · 收余款", changeNo: "ยังไม่ได้รับเงินทอน · 未收余款",
  bill: "แนบบิล · 补票", express: "เลข Express", revise: "เปลี่ยนแปลงเอกสาร · 变更单据", editReapprove: "แก้หลังอนุมัติ ต้องอนุมัติใหม่ · 批后修改需重批",
};
const SLOTS_REQ = [
  ["item", "📦 รูปของที่จะซื้อ / หน้างาน · 实物/现场", "itemFiles"],
  ["quote", "🧾 ใบเสนอราคา / บิลจากร้าน (ถ้ามี) · 报价/票据", "quoteFiles"],
  ["other", "📎 เอกสารอื่น · 其他文件", "otherFiles"],
];
const FILE_ROWS = [
  ["itemFiles", "📦 ของ / หน้างาน · 实物"], ["quoteFiles", "🧾 ใบเสนอราคา / บิล · 报价"], ["otherFiles", "📎 อื่น ๆ · 其他"],
  ["paySlip", "🏦 สลิปโอน · 转账回单"], ["billFiles", "🧾 บิลจริง · 实际票据"], ["changeSlip", "🪙 สลิปคืนเงินทอน · 退款回单"], ["diffSlip", "🏦 สลิปโอนส่วนต่าง · 差额回单"],
];
const MAX_NEW_IMGS = 8;          // ต่อครั้ง (ฟังก์ชันรับไม่เกิน 8) · 每次最多8张
const IMG_MAX_CHARS = 900000;    // dataUrl ต่อรูป (ฟังก์ชันรับ < 950,000) · 每张上限
const PDF_NOTE = "ไฟล์ PDF ให้แคปหน้าจอแล้วแนบเป็นรูป · PDF请截图上传";

// ---------- สถานะหน้า · 页面状态 ----------
const st = { link: null, cfg: { capAmount: 3000, clearDays: 7, overTol: 200 }, reqs: [], tab: "", form: null, done: null, loadedAt: 0 };
const app = document.getElementById("app");
const $ = (id) => document.getElementById(id);

// ---------- ตัวช่วย · 工具 ----------
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function num(v) { const n = Number(String(v ?? "").replace(/[,\s฿]/g, "")); return isFinite(n) ? Math.round(n * 100) / 100 : 0; }
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const fmt = (n) => (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const baht = (n) => `${fmt(n)} บาท`;
const has = (v) => v !== undefined && v !== null && v !== "";
const bkkToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
function dDate(iso) { const m = String(iso || "").slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : "—"; }
function dTime(iso) {
  const t = Date.parse(String(iso || "")); if (!t) return "";
  const b = new Date(t + 7 * 3600e3).toISOString();
  return `${dDate(b)} ${b.slice(11, 16)}`;
}
function lineUrl(msg) { return "https://line.me/R/share?text=" + encodeURIComponent(msg); }
let _toastT = 0;
function toast(msg, kind) {
  const t = $("toast"); if (!t) return;
  t.textContent = String(msg || "");
  t.className = "toast" + (kind ? " " + kind : "");
  t.hidden = false;
  clearTimeout(_toastT);
  _toastT = setTimeout(() => { t.hidden = true; }, kind === "error" ? 6000 : 3500);
}
function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spin"></span> ${esc(label || "กำลังบันทึก · 保存中…")}`; }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}
function errText(e) {
  const m = String((e && e.message) || e || "");
  if (m.includes(" · ")) return m;   // ข้อความจากฟังก์ชัน (2 ภาษาอยู่แล้ว) · 函数返回的双语信息
  return "เชื่อมต่อไม่สำเร็จ ลองใหม่อีกครั้ง · 网络错误, 请重试" + (m ? ` (${m})` : "");
}
const errCode = (e) => String((e && e.code) || "").replace(/^functions\//, "");

async function api(action, payload) {
  const res = await pettyLinkFn({ action, token: TOKEN, ...(payload || {}) });
  return res.data || {};
}

// ---------- รูป: ย่อในเครื่องก่อนส่ง · 图片本地压缩 ----------
function readImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("decode")); };
    img.src = url;
  });
}
// ด้านยาวสุด 1600px · JPEG 0.72 → ลดคุณภาพ/ขนาดลงจนต่ำกว่า 900KB · 最长边1600, 质量0.72起, 超过就降
async function compressImage(file) {
  const img = await readImage(file);
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  if (!w || !h) throw new Error("size");
  let scale = Math.min(1, 1600 / Math.max(w, h));
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
  for (let round = 0; round < 6; round++) {
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (let q = 0.72; q >= 0.35; q -= 0.12) {
      const out = canvas.toDataURL("image/jpeg", q);
      if (out.startsWith("data:image/jpeg;base64,") && out.length < IMG_MAX_CHARS) return out;
    }
    scale *= 0.75;
  }
  throw new Error("toolarge");
}
let _picker = null, _pickerAt = 0;
function pickImages(onFiles) {
  if (!_picker) {
    _picker = document.createElement("input");
    _picker.type = "file"; _picker.accept = "image/*"; _picker.multiple = true; _picker.hidden = true;
    document.body.appendChild(_picker);
  }
  _picker.value = ""; _pickerAt = Date.now();
  _picker.onchange = () => { const files = [..._picker.files || []]; _picker.value = ""; if (files.length) onFiles(files); };
  _picker.click();
}
// ช่องแนบรูป (ยังไม่ส่ง) — ภาพย่อ + ✕ · 待上传图片栏
function mountSlot(el, arr, total, onChange) {
  const draw = () => {
    el.innerHTML = arr.map((u, i) => `<div class="th"><img alt="" data-i="${i}"><button type="button" class="x" data-rm="${i}" aria-label="เอาออก · 移除">✕</button></div>`).join("")
      + `<button type="button" class="add" data-add="1">＋ แนบรูป<br>上传图片</button>`;
    el.querySelectorAll("img[data-i]").forEach((img) => { img.src = arr[+img.dataset.i]; });   // ใส่ src ผ่าน property · 用属性赋值
    el.querySelectorAll("img[data-i]").forEach((img) => img.addEventListener("click", () => openViewer(arr.map((v) => ({ t: "data", v })), +img.dataset.i)));
    el.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { arr.splice(+b.dataset.rm, 1); draw(); onChange && onChange(); }));
    el.querySelector("[data-add]").addEventListener("click", () => {
      if (total() >= MAX_NEW_IMGS) { toast(`แนบได้ไม่เกิน ${MAX_NEW_IMGS} รูปต่อครั้ง · 每次最多${MAX_NEW_IMGS}张`, "error"); return; }
      pickImages(async (files) => {
        let added = 0, failed = 0;
        toast("กำลังย่อรูป · 正在压缩图片…");
        for (const f of files) {
          if (total() >= MAX_NEW_IMGS) { toast(`แนบได้ไม่เกิน ${MAX_NEW_IMGS} รูปต่อครั้ง · 每次最多${MAX_NEW_IMGS}张`, "error"); break; }
          try { arr.push(await compressImage(f)); added++; } catch (e) { failed++; }
        }
        // ระหว่างเลือกรูป หน้าอาจวาดใหม่ → วาดลงช่องตัวปัจจุบัน · 选图期间页面可能重绘, 画到当前的栏
        if (!el.isConnected && el.id && document.getElementById(el.id)) mountSlot(document.getElementById(el.id), arr, total, onChange);
        else draw();
        onChange && onChange();
        if (failed) toast(`อ่านรูปไม่ได้ ${failed} รูป (ถ้าเป็น PDF ให้แคปหน้าจอแล้วแนบเป็นรูป) · ${failed}张无法读取(PDF请截图)`, "error");
        else if (added) toast(`✅ แนบแล้ว ${added} รูป · 已添加${added}张`, "success");
      });
    });
  };
  draw();
}

// ---------- รูปที่ส่งแล้ว: Drive / pshot (โหลดทีละรูปเมื่อเลื่อนมาถึง) · 已上传图片(懒加载) ----------
const shotCache = new Map();
let shotActive = 0; const shotQueue = [];
function getShot(id) {
  if (!shotCache.has(id)) {
    shotCache.set(id, new Promise((resolve, reject) => {
      shotQueue.push({ id, resolve, reject });
      pumpShots();
    }).catch((e) => { shotCache.delete(id); throw e; }));
  }
  return shotCache.get(id);
}
function pumpShots() {
  while (shotActive < 3 && shotQueue.length) {
    const j = shotQueue.shift(); shotActive++;
    api("shot", { id: j.id }).then((d) => {
      const u = String(d.dataUrl || "");
      if (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,/.test(u)) throw new Error("bad image");
      j.resolve(u);
    }).catch(j.reject).finally(() => { shotActive--; pumpShots(); });
  }
}
function driveId(u) {
  const s = String(u || "");
  if (!/^https:\/\/(drive|docs)\.google\.com\//.test(s)) return "";
  const m = s.match(/\/file\/d\/([A-Za-z0-9_-]+)/) || s.match(/[?&]id=([A-Za-z0-9_-]+)/) || s.match(/\/d\/([A-Za-z0-9_-]+)/);
  return m ? m[1] : "";
}
function srcOf(ref) {
  const s = String(ref || "");
  if (s.startsWith("pshot:")) { const id = s.slice(6); return /^[A-Za-z0-9]{1,40}$/.test(id) ? { t: "pshot", v: id } : null; }
  const d = driveId(s);
  if (d) return { t: "drive", v: d };
  if (/^https:\/\//.test(s)) return { t: "url", v: s };
  return null;
}
const galleries = [];
function thumbsHTML(arr) {
  const srcs = (arr || []).map(srcOf).filter(Boolean);
  if (!srcs.length) return "";
  const g = galleries.push(srcs) - 1;
  return srcs.map((s, i) => {
    if (s.t === "pshot") return `<div class="th ld"><img alt="" data-pshot="${esc(s.v)}" data-g="${g}" data-i="${i}"></div>`;
    if (s.t === "drive") return `<div class="th"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="https://drive.google.com/thumbnail?id=${esc(s.v)}&amp;sz=w800" data-g="${g}" data-i="${i}"></div>`;
    return `<a class="th" href="${esc(s.v)}" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;justify-content:center;text-decoration:none">📄</a>`;
  }).join("");
}
let _io = null;
function wireImages(root) {
  root.querySelectorAll("img[data-g]").forEach((img) => {
    img.addEventListener("click", () => openViewer(galleries[+img.dataset.g] || [], +img.dataset.i));
  });
  const lazy = [...root.querySelectorAll("img[data-pshot]")];
  if (!lazy.length) return;
  const load1 = (img) => {
    const id = img.dataset.pshot; img.removeAttribute("data-pshot");
    getShot(id).then((u) => { img.src = u; img.parentElement?.classList.remove("ld"); })
      .catch(() => { img.parentElement?.classList.remove("ld"); img.parentElement?.classList.add("err"); });
  };
  if (!("IntersectionObserver" in window)) { lazy.forEach(load1); return; }
  if (!_io) _io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { _io.unobserve(en.target); load1(en.target); } }), { rootMargin: "200px" });
  lazy.forEach((img) => _io.observe(img));
}
// ดูรูปเต็มจอ · 全屏看图
function openViewer(srcs, start) {
  if (!srcs || !srcs.length) return;
  let i = Math.max(0, Math.min(srcs.length - 1, start || 0));
  const ov = document.createElement("div");
  ov.className = "viewer";
  ov.innerHTML = `<img alt=""><button type="button" class="vx" aria-label="ปิด · 关闭">✕</button>${srcs.length > 1 ? `<button type="button" class="vp" aria-label="ก่อนหน้า · 上一张">‹</button><button type="button" class="vn" aria-label="ถัดไป · 下一张">›</button>` : ""}<div class="vc"></div>`;
  document.body.appendChild(ov);
  const img = ov.querySelector("img"), cap = ov.querySelector(".vc");
  const show = () => {
    const s = srcs[i]; cap.textContent = srcs.length > 1 ? `${i + 1} / ${srcs.length}` : "";
    img.removeAttribute("src");
    if (s.t === "data") img.src = s.v;
    else if (s.t === "drive") img.src = `https://drive.google.com/thumbnail?id=${encodeURIComponent(s.v)}&sz=w1600`;
    else if (s.t === "pshot") { cap.textContent = "กำลังโหลด · 加载中…"; const want = i; getShot(s.v).then((u) => { if (want === i) { img.src = u; cap.textContent = srcs.length > 1 ? `${i + 1} / ${srcs.length}` : ""; } }).catch(() => { cap.textContent = "โหลดรูปไม่ได้ · 图片加载失败"; }); }
    else if (s.t === "url") { window.open(s.v, "_blank", "noopener"); }
  };
  const close = () => { ov.remove(); document.removeEventListener("keydown", onKey); };
  const go = (d) => { i = (i + d + srcs.length) % srcs.length; show(); };
  const onKey = (e) => { if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") go(-1); else if (e.key === "ArrowRight") go(1); };
  document.addEventListener("keydown", onKey);
  ov.querySelector(".vx").addEventListener("click", close);
  ov.querySelector(".vp")?.addEventListener("click", (e) => { e.stopPropagation(); go(-1); });
  ov.querySelector(".vn")?.addEventListener("click", (e) => { e.stopPropagation(); go(1); });
  ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
  let x0 = null;
  ov.addEventListener("touchstart", (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  ov.addEventListener("touchend", (e) => { if (x0 === null || srcs.length < 2) return; const dx = (e.changedTouches[0]?.clientX || 0) - x0; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); x0 = null; });
  show();
}

// ---------- หน้าต่าง · 弹窗 ----------
function sheet(titleHTML, bodyHTML) {
  const ov = document.createElement("div");
  ov.className = "ov";
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-h"><b>${titleHTML}</b><button type="button" class="sheet-x" aria-label="ปิด · 关闭">×</button></div><div class="sheet-b">${bodyHTML}</div></div>`;
  document.body.appendChild(ov);
  const close = () => { ov.remove(); document.removeEventListener("keydown", onKey); };
  const onKey = (e) => { if (e.key === "Escape" && !document.querySelector(".viewer")) close(); };
  document.addEventListener("keydown", onKey);
  ov.querySelector(".sheet-x").addEventListener("click", close);
  ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
  ov.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", close));
  return { ov, close };
}
function askReason(titleHTML, label, okLabel) {
  return new Promise((resolve) => {
    let done = false;
    const s = sheet(titleHTML, `<label class="f">${esc(label)} <span class="req">*</span><textarea id="ask-v" rows="3" maxlength="500"></textarea></label>
      <div class="btns"><button type="button" class="btn gh" data-close>ยกเลิก · 取消</button><button type="button" class="btn ro" id="ask-ok">${esc(okLabel)}</button></div>`);
    const ta = s.ov.querySelector("#ask-v");
    try { ta.focus(); } catch (e) { /* ignore */ }
    s.ov.querySelector("#ask-ok").addEventListener("click", () => {
      const v = String(ta.value || "").trim();
      if (!v) { toast("ต้องพิมพ์เหตุผล · 必须填写原因", "error"); return; }
      done = true; s.close(); resolve(v);
    });
    new MutationObserver((_, mo) => { if (!document.body.contains(s.ov)) { mo.disconnect(); if (!done) resolve(null); } }).observe(document.body, { childList: true });
  });
}

// ---------- ชิ้นส่วนแสดงผล · 显示组件 ----------
function chipsHTML(r) {
  const s = PC_ST[r.status] || { t: esc(r.status || "—"), c: "k" };
  let h = `<span class="chip ${s.c}">${s.t}</span>`;
  if (r.status === "clear" && r.clearDue && r.clearDue < bkkToday()) h += ` <span class="chip r">⏰ เลยกำหนดเคลียร์ ${dDate(r.clearDue)} · 逾期</span>`;
  if (r.docPending) h += ` <span class="chip r">📎 รอบิลจากร้าน · 待补票</span>`;
  if (num(r.revCount) > 0) h += ` <span class="chip p">📝 เปลี่ยนแปลงเอกสาร ครั้งที่ ${num(r.revCount)} · 第${num(r.revCount)}次变更</span>`;
  return h;
}
function docChip(t) {
  if (!t) return `<span class="muted">—</span>`;
  return `<span class="chip ${t === "full" ? "g" : t === "later" ? "y" : t === "none" ? "p" : "b"}">${PC_DOC_SHORT[t] || esc(t)}</span>`;
}
function amtHTML(r) {
  if (r.status === "diff" || r.status === "diffHead") {
    return `<div class="amt">${esc(baht(r.diffAmount))}</div><div class="small muted">ส่วนต่าง · 差额 — ใช้จริง · 实际 ${esc(fmt(r.actualAmount))} · โอนไปแล้ว · 已转 ${esc(fmt(r.paidAmount))}</div>`;
  }
  if (!r.paidDate) return `<div class="amt">${esc(baht(r.reqAmount))}</div><div class="small muted">ยอดที่ขอ · 申请金额</div>`;
  const real = has(r.actualAmount) && r.status !== "clear" ? ` · ใช้จริง · 实际 ${esc(fmt(r.actualAmount))}` : "";
  return `<div class="amt">${esc(baht(r.paidAmount))}</div><div class="small muted">โอนแล้ว · 已转账${real}</div>`;
}
function filesHTML(r, keys) {
  return FILE_ROWS.filter(([k]) => !keys || keys.includes(k)).map(([k, label]) => {
    const t = thumbsHTML(r[k]);
    return t ? `<div class="sec small" style="margin-top:8px">${label}</div><div class="ths">${t}</div>` : "";
  }).join("");
}
function logHTML(r) {
  const log = (r.log || []).slice().reverse();
  if (!log.length) return "";
  const actName = (a) => { const s = String(a || ""); if (s.startsWith("approve")) return "อนุมัติ · 批准"; if (s.startsWith("reject")) return "ตีกลับ · 退回"; return ACT[s] || esc(s); };
  return `<details class="log"><summary>📜 ประวัติ · 记录 (${log.length})</summary>${log.map((l) => `<div>${esc(dTime(l.at))} · <b>${esc(l.by)}</b> · ${actName(l.act)}${l.note ? " — " + esc(l.note) : ""}</div>`).join("")}</details>`;
}
function reqNotesHTML(r) {
  const out = [];
  if (r.status === "rejected") out.push(`<div class="rej">↩ ถูกตีกลับ · 被退回:「${esc(r.rejectReason || "")}」${r.rejectBy ? " — " + esc(r.rejectBy) : ""}<br><span class="small">แก้แล้วกด ✏️ ส่งใหม่ หรือ ✖ ยกเลิกใบนี้ · 请修改后重交或取消</span></div>`);
  if (r.status === "ownerRejected") out.push(`<div class="rej">↩ ผู้บริหารตีกลับ ขอเอกสารเพิ่ม — ติดต่อฝ่ายบัญชี · 老板退回补资料, 请联系财务${r.ownerRejectReason ? `<br>「${esc(r.ownerRejectReason)}」` : ""}</div>`);
  if (r.status === "clear" && r.changeRejectReason) out.push(`<div class="rej">🪙 บัญชียังไม่ได้รับเงินทอน · 财务未收到余款:「${esc(r.changeRejectReason)}」 — เคลียร์ใหม่อีกครั้ง · 请重新核销</div>`);
  if (r.status === "clear") out.push(`<div class="note">🧾 ได้รับเงินแล้ว ซื้อเสร็จกด「เคลียร์ใบเบิก」แนบบิลจริง + ยอดที่ใช้จริง ใช้ไม่หมดต้องคืนเงินทอน · 买完请核销, 余款要退回</div>`);
  if (r.diffRejected) out.push(`<div class="rej">ส่วนต่างไม่อนุมัติ · 差额未批:「${esc(r.diffRejectReason || "")}」</div>`);
  if (r.status === "cancelled" && r.cancelReason) out.push(`<div class="note">✖ ยกเลิก · 已取消:「${esc(r.cancelReason)}」</div>`);
  if (r.docPending && r.status !== "clear") out.push(`<div class="note">📎 ร้านยังไม่ให้บิล ได้บิลแล้วส่งให้ฝ่ายบัญชีแนบให้ · 票据到了请交给财务补上</div>`);
  return out.join("");
}
function whoHTML(extra) {
  const L = st.link;
  return `<section class="card who">
    <div class="row"><b>👤 ${esc(L.name || "—")}</b><span class="muted">${esc(L.dept || "")}</span></div>
    ${extra || ""}
    <div class="lock">🔒 ลิงก์นี้ของคุณคนเดียว ห้ามส่งต่อ · 仅限本人使用</div>
  </section>`;
}
function pillsHTML(tabs) {
  return `<nav class="pills">${tabs.map(([k, label]) => `<button type="button" class="pill" data-tab="${k}" aria-pressed="${st.tab === k ? "true" : "false"}">${label}</button>`).join("")}</nav>`;
}
function wirePills() {
  app.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => {
    saveDraft(); st.tab = b.dataset.tab; render(); window.scrollTo(0, 0);
  }));
}

// ═════════════════════ ลิงก์ขอเบิก · 申请链接 ═════════════════════
function renderRequest() {
  const L = st.link, n = st.reqs.length;
  const todo = st.reqs.filter((r) => r.status === "rejected" || r.status === "clear" || r.status === "ownerRejected").length;
  if (!st.tab) st.tab = todo ? "mine" : "new";
  app.innerHTML = whoHTML(`<div class="small">ผู้อนุมัติ · 审批人: <b>${esc(L.approverName || WEB_APPROVER)}</b></div>`)
    + pillsHTML([["new", "➕ ขอใหม่ · 新申请"], ["mine", `🧾 ใบของฉัน · 我的单 (${n})${todo ? ` <span class="chip r">${todo}</span>` : ""}`]])
    + `<div id="pane"></div>`;
  wirePills();
  const pane = $("pane");
  galleries.length = 0;
  if (st.tab === "mine") {
    pane.innerHTML = st.reqs.length ? st.reqs.map(reqCardHTML).join("") : `<div class="card empty">— ยังไม่มีใบ กด ➕ ขอใหม่ เพื่อเริ่ม · 还没有申请 —</div>`;
    wireReqCards(pane);
  } else if (st.done) {
    pane.innerHTML = doneHTML();
    pane.querySelector("[data-act=gomine]")?.addEventListener("click", () => { st.done = null; st.tab = "mine"; render(); window.scrollTo(0, 0); });
    pane.querySelector("[data-act=newreq]")?.addEventListener("click", () => { st.done = null; st.form = null; render(); window.scrollTo(0, 0); });
  } else {
    if (!st.form) st.form = { editId: "", imgs: { item: [], quote: [], other: [] }, draft: null };
    const r = st.form.editId ? st.reqs.find((x) => x.id === st.form.editId) : null;
    if (st.form.editId && !r) st.form = { editId: "", imgs: { item: [], quote: [], other: [] }, draft: null };
    pane.innerHTML = formHTML(r || null);
    wireForm(pane, r || null);
  }
  wireImages(pane);
}

function reqCardHTML(r) {
  const acts = [];
  if (r.status === "rejected" || r.status === "head") {
    acts.push(`<button type="button" class="btn gh" data-act="edit" data-id="${esc(r.id)}">✏️ แก้แล้วส่งใหม่ · 修改重交</button>`);
    acts.push(`<button type="button" class="btn ro" data-act="cancel" data-id="${esc(r.id)}">✖ ยกเลิก · 取消</button>`);
  }
  if (r.status === "clear") acts.push(`<button type="button" class="btn p" data-act="clear" data-id="${esc(r.id)}">🧾 เคลียร์ใบเบิก · 核销</button>`);
  if (r.status === "head" || r.status === "diffHead") {
    const msg = r.status === "head"
      ? `มีใบขออนุมัติจ่ายเงินสดย่อย ${r.no || ""} ยอด ${fmt(r.reqAmount)} บาท รออนุมัติค่ะ\n备用金付款申请 ${r.no || ""} 金额 ${fmt(r.reqAmount)} 泰铢 待审批`
      : `ใบเงินสดย่อย ${r.no || ""} ใช้เกิน ส่วนต่าง ${fmt(r.diffAmount)} บาท รออนุมัติส่วนต่างค่ะ\n备用金 ${r.no || ""} 超支差额 ${fmt(r.diffAmount)} 泰铢 待审批`;
    acts.push(`<a class="btn line" href="${esc(lineUrl(msg))}" target="_blank" rel="noopener noreferrer">💬 แจ้งหัวหน้าทางไลน์ · LINE通知主管</a>`);
  }
  return `<article class="card">
    <div class="rq-h"><span class="no">${esc(r.no || "—")}</span><span class="chips">${chipsHTML(r)}</span></div>
    <div class="what">${esc(r.what || "")}</div>
    <div class="small muted">📍 ${esc(r.where || "")}${r.why ? " · " + esc(r.why) : ""}</div>
    <div style="margin-top:6px">${amtHTML(r)}</div>
    <dl class="kv">
      <dt>วันที่ขอ · 申请日</dt><dd>${dDate(r.createdDate || r.createdIso)}</dd>
      <dt>ต้องใช้เงิน · 用款日</dt><dd>${dDate(r.needDate)}</dd>
      <dt>เอกสาร · 票据</dt><dd>${docChip(r.actualDocType || r.docType)}${r.docType === "later" && r.docDue ? ` <span class="small muted">ร้านให้ภายใน · 前 ${dDate(r.docDue)}${r.docVendor ? " · " + esc(r.docVendor) : ""}</span>` : ""}</dd>
      ${r.payToText ? `<dt>โอนเข้า · 收款</dt><dd>${esc(r.payToText)}</dd>` : ""}
      ${r.headBy ? `<dt>อนุมัติ · 审批</dt><dd>${esc(r.headBy)} · ${dDate(r.headAt)}</dd>` : ""}
      ${r.ownerBy ? `<dt>ผู้บริหาร · 老板</dt><dd>${esc(r.ownerBy)} · ${dDate(r.ownerAt)}</dd>` : ""}
      ${r.paidDate ? `<dt>โอนแล้ว · 已转账</dt><dd>${esc(baht(r.paidAmount))} · ${dDate(r.paidDate)}</dd>` : ""}
      ${r.status === "clear" && r.clearDue ? `<dt>เคลียร์ภายใน · 核销期限</dt><dd><b>${dDate(r.clearDue)}</b></dd>` : ""}
      ${has(r.actualAmount) && !["clear", "diff", "diffHead"].includes(r.status) ? `<dt>ใช้จริง · 实际</dt><dd>${esc(baht(r.actualAmount))}${num(r.changeAmount) ? ` · คืนทอน · 余款 ${esc(fmt(r.changeAmount))}` : ""}</dd>` : ""}
    </dl>
    ${reqNotesHTML(r)}
    ${filesHTML(r)}
    ${acts.length ? `<div class="btns">${acts.join("")}</div>` : ""}
    ${logHTML(r)}
  </article>`;
}
function wireReqCards(pane) {
  pane.querySelectorAll("[data-act=edit]").forEach((b) => b.addEventListener("click", () => {
    st.form = { editId: b.dataset.id, imgs: { item: [], quote: [], other: [] }, draft: null };
    st.done = null; st.tab = "new"; render(); window.scrollTo(0, 0);
  }));
  pane.querySelectorAll("[data-act=cancel]").forEach((b) => b.addEventListener("click", async () => {
    const r = st.reqs.find((x) => x.id === b.dataset.id); if (!r) return;
    const reason = await askReason(`✖ ยกเลิก · 取消 ${esc(r.no || "")}`, "เหตุผลที่ยกเลิก · 取消原因", "✖ ยกเลิกใบนี้ · 取消此单");
    if (!reason) return;
    busy(b, true, "กำลังยกเลิก · 取消中…");
    try {
      await api("cancel", { reqId: r.id, reason });
      if (st.form && st.form.editId === r.id) st.form = null;
      toast("✖ ยกเลิกใบแล้ว · 已取消", "success");
      await load();
    } catch (e) { toast(errText(e), "error"); busy(b, false); }
  }));
  pane.querySelectorAll("[data-act=clear]").forEach((b) => b.addEventListener("click", () => {
    const r = st.reqs.find((x) => x.id === b.dataset.id); if (r) openClear(r);
  }));
}

// ---------- ฟอร์มขอเบิก · 申请表 ----------
function formHTML(r) {
  const dr = st.form.draft;   // ค่าที่พิมพ์ค้างไว้ (ถ้ามี) ชนะค่าเดิมเสมอ แม้จะลบจนว่าง · 暂存值优先(即使清空)
  const pick = (k, def) => (dr ? (dr[k] ?? "") : r && has(r[k]) ? r[k] : (def ?? ""));
  const val = (k, def) => esc(pick(k, def));
  const docT = String(pick("docType"));
  const cat = String(pick("cat"));
  const bank = dr ? (dr.payToText ?? "") : r ? (r.payToText || st.link.bank || "") : (st.link.bank || "");
  return `<section class="card">
    <div class="sec">${r ? `✏️ แก้แล้วส่งใหม่ · 修改重交 <span class="no">${esc(r.no || "")}</span>` : "➕ ขออนุมัติจ่ายเงินสดย่อย · 备用金付款申请"}</div>
    ${r && r.status === "rejected" ? `<div class="rej">↩ ถูกตีกลับ · 被退回:「${esc(r.rejectReason || "")}」${r.rejectBy ? " — " + esc(r.rejectBy) : ""}</div>` : ""}
    <div class="note p">👤 ผู้เบิก · 申请人: <b>${esc(st.link.name || "")}</b> · ผู้อนุมัติ · 审批人: <b>${esc(st.link.approverName || WEB_APPROVER)}</b></div>
    <label class="f">เบิกค่าอะไร · 申请事项 <span class="req">*</span><input id="f-what" type="text" maxlength="500" value="${val("what")}" placeholder="เช่น ซิลิโคน 3 หลอด + เทปกาว 2 ม้วน · 例: 硅胶3支+胶带2卷"></label>
    <label class="f">ใช้ที่ไหน · 使用地点 <span class="req">*</span><input id="f-where" type="text" maxlength="500" value="${val("where")}" placeholder="เช่น หน้างานติดตั้ง สาขา... / สำนักงาน · 例: 安装现场/办公室"></label>
    <label class="f">ใช้ยังไง · 使用说明 <span class="req">*</span><textarea id="f-how" rows="2" maxlength="500">${val("how")}</textarea></label>
    <label class="f">เพื่ออะไร · 用途 <span class="req">*</span><input id="f-why" type="text" maxlength="500" value="${val("why")}"></label>
    <div class="grid2">
      <label class="f">หมวดค่าใช้จ่าย · 费用类别<select id="f-cat"><option value="">— ไม่ระบุ · 不填 —</option>${PC_CAT.map((c) => `<option value="${esc(c)}"${cat === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
      <label class="f">วันที่ต้องใช้เงิน · 用款日期 <span class="req">*</span><input id="f-need" type="date" value="${val("needDate", bkkToday())}"></label>
    </div>
    <label class="f">จำนวนเงินที่ขอ (บาท รวม VAT) · 申请金额(含税) <span class="req">*</span><input id="f-amt" type="text" inputmode="decimal" value="${val("reqAmount")}" placeholder="0.00"></label>
    <div id="f-capnote"></div>
    <div class="f" style="margin-bottom:12px"><span class="sec">ร้านจะให้เอกสารแบบไหน · 商家将开的票据 <span class="req">*</span></span>
      ${PC_DOC.map((d) => `<label class="radio"><input type="radio" name="f-doc" value="${d[0]}"${docT === d[0] ? " checked" : ""}><span>${esc(d[1])}<small>${esc(d[2])}</small></span></label>`).join("")}
    </div>
    <div id="f-docnote"></div>
    <div class="grid2" id="f-laterbox" hidden>
      <label class="f">ร้านจะให้เอกสารภายในวันที่ · 商家补票日期 <span class="req">*</span><input id="f-due" type="date" value="${val("docDue")}"></label>
      <label class="f">ชื่อร้าน · 商家<input id="f-vendor" type="text" maxlength="200" value="${val("docVendor")}"></label>
    </div>
    <label class="f">โอนเข้าบัญชี · 收款账户 <span class="req">*</span><input id="f-bank" type="text" maxlength="300" value="${esc(bank)}" placeholder="ธนาคาร · เลขบัญชี · ชื่อบัญชี · 银行/账号/户名"></label>
    <div class="sec">รูปประกอบการขอเบิก · 附图 <span class="small muted">(ไม่เกิน ${MAX_NEW_IMGS} รูปต่อครั้ง · 每次最多${MAX_NEW_IMGS}张)</span></div>
    ${SLOTS_REQ.map(([k, label, field]) => {
      const old = r ? thumbsHTML(r[field]) : "";
      return `<div class="slot"><div class="slot-h">${esc(label)}</div>${old ? `<div class="small muted">รูปเดิม (ยังอยู่) · 原有图片</div><div class="ths" style="margin-bottom:6px">${old}</div><div class="small muted">เพิ่มรูปใหม่ · 新增图片</div>` : ""}<div class="ths" id="slot-${k}"></div></div>`;
    }).join("")}
    <div class="small muted">${PDF_NOTE}</div>
    <div class="btns">
      ${r ? `<button type="button" class="btn gh" id="f-drop">ยกเลิกการแก้ · 放弃修改</button>` : ""}
      <button type="button" class="btn g" id="f-save">${r ? "📤 ส่งใหม่ให้หัวหน้า · 重新提交" : "📤 ขออนุมัติจ่าย · 提交付款审批"}</button>
    </div>
  </section>`;
}
function wireForm(pane, r) {
  const imgs = st.form.imgs;
  const total = () => imgs.item.length + imgs.quote.length + imgs.other.length;
  SLOTS_REQ.forEach(([k]) => mountSlot($("slot-" + k), imgs[k], total));
  const upd = () => {
    const t = (pane.querySelector("input[name=f-doc]:checked") || {}).value || "";
    const notes = {
      full: `🧾 ตอนเคลียร์ต้องแนบใบกำกับเต็มรูปที่ออกในนามบริษัท ระบบแยก VAT ให้ · 核销时上传公司抬头税票<div class="company">${esc(COMPANY_TXT)}</div><div class="btns"><button type="button" class="btn gh" data-copyco="1">📋 คัดลอกข้อมูลบริษัทส่งให้ร้าน · 复制开票资料</button></div>`,
      abbr: "ℹ️ ระบบลงยอดเป็นค่าใช้จ่ายเต็มจำนวน ไม่แยก VAT · 简易税票不可抵扣, 全额计费用",
      none: "📝 ตอนเคลียร์ ให้เขียนใบรับรองแทนใบเสร็จ ผู้เบิกเซ็น แล้วถ่ายรูปแนบ · 核销时写替代证明, 签字拍照上传",
      later: "⏳ เคลียร์ยอดเงินและเงินทอนได้ก่อน ส่วนบิลแนบเมื่อร้านส่งมา · 可先核销金额, 票据到了再补",
    };
    $("f-docnote").innerHTML = notes[t] ? `<div class="note">${notes[t]}</div>` : "";
    $("f-docnote").querySelector("[data-copyco]")?.addEventListener("click", copyCompany);
    $("f-laterbox").hidden = t !== "later";
    const amt = num($("f-amt").value), cap = num(st.cfg.capAmount);
    $("f-capnote").innerHTML = cap > 0 && amt > cap ? `<div class="note">⭐ เกินเพดาน ${esc(fmt(cap))} — หัวหน้าอนุมัติแล้วต้องผ่านคุณเจสซี่/คุณพอลด้วย · 超额需老板/Paul再批</div>` : "";
  };
  pane.querySelectorAll("input[name=f-doc]").forEach((x) => x.addEventListener("change", upd));
  $("f-amt").addEventListener("input", upd);
  upd();
  $("f-drop")?.addEventListener("click", () => { st.form = null; st.tab = "mine"; render(); window.scrollTo(0, 0); });
  $("f-save").addEventListener("click", () => submitForm($("f-save"), r));
}
function readForm() {
  const g = (id) => String($(id)?.value ?? "").trim();
  return {
    what: g("f-what"), where: g("f-where"), how: g("f-how"), why: g("f-why"), cat: g("f-cat"),
    needDate: g("f-need"), reqAmountText: g("f-amt"), reqAmount: num(g("f-amt")),
    docType: (app.querySelector("input[name=f-doc]:checked") || {}).value || "",
    docDue: g("f-due"), docVendor: g("f-vendor"), payToText: g("f-bank"),
  };
}
// เก็บค่าที่พิมพ์ไว้ก่อนสลับแท็บ/โหลดใหม่ (อยู่ในหน่วยความจำเท่านั้น) · 切换前暂存(仅内存)
function saveDraft() {
  if (!st.form || !$("f-what")) return;
  const d = readForm();
  st.form.draft = { ...d, reqAmount: d.reqAmountText };
}
function validateReq(d) {
  if (!d.what || !d.where || !d.how || !d.why) return "กรอกให้ครบ: ค่าอะไร / ที่ไหน / ยังไง / เพื่ออะไร · 请填写完整";
  if (!(d.reqAmount > 0)) return "ใส่จำนวนเงินที่ขอ · 请填金额";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.needDate)) return "ใส่วันที่ต้องใช้เงิน · 请填用款日期";
  if (!d.docType) return "เลือกว่าร้านจะให้เอกสารแบบไหน · 请选择票据类型";
  if (d.docType === "later" && !/^\d{4}-\d{2}-\d{2}$/.test(d.docDue)) return "ใส่วันที่ร้านจะให้เอกสาร · 请填补票日期";
  if (!d.payToText) return "กรอกบัญชีที่ให้โอนเข้า · 请填收款账户";
  return "";
}
async function submitForm(btn, r) {
  const d = readForm(), err = validateReq(d);
  if (err) { toast(err, "error"); return; }
  const payload = {
    what: d.what, where: d.where, how: d.how, why: d.why, cat: d.cat, needDate: d.needDate, reqAmount: d.reqAmount,
    docType: d.docType, docDue: d.docType === "later" ? d.docDue : "", docVendor: d.docType === "later" ? d.docVendor : "", payToText: d.payToText,
    images: { item: st.form.imgs.item.slice(), quote: st.form.imgs.quote.slice(), other: st.form.imgs.other.slice() },
  };
  busy(btn, true, "กำลังส่ง · 提交中…");
  try {
    const res = r ? await api("resubmit", { reqId: r.id, ...payload }) : await api("submit", payload);
    st.done = { no: res.no || (r && r.no) || "", amount: d.reqAmount, what: d.what, resub: !!r };
    st.form = null; st.tab = "new";
    st.link.bank = d.payToText;
    window.scrollTo(0, 0);
    await load();
  } catch (e) { toast(errText(e), "error"); busy(btn, false); }
}
function doneHTML() {
  const x = st.done, what = String(x.what || "").slice(0, 60);
  const msg = `มีใบขออนุมัติจ่ายเงินสดย่อย ${x.no}${x.resub ? " (แก้แล้วส่งใหม่)" : ""} ${what ? "「" + what + "」 " : ""}ยอด ${fmt(x.amount)} บาท รออนุมัติค่ะ\n备用金付款申请 ${x.no}${x.resub ? " (已修改重交)" : ""} 金额 ${fmt(x.amount)} 泰铢 待审批`;
  return `<section class="card center">
    <div class="big-ico">✅</div>
    <div class="what">${x.resub ? "ส่งใหม่แล้ว · 已重新提交" : "ส่งใบขออนุมัติแล้ว · 已提交"} <span class="no">${esc(x.no)}</span></div>
    <div class="amt">${esc(baht(x.amount))}</div>
    <div class="small muted">รอ ${esc(st.link.approverName || WEB_APPROVER)} อนุมัติ · 等待审批</div>
    <div class="btns"><a class="btn line wide" href="${esc(lineUrl(msg))}" target="_blank" rel="noopener noreferrer">💬 แจ้งหัวหน้าทางไลน์ · LINE通知主管</a></div>
    <div class="btns"><button type="button" class="btn gh" data-act="gomine">🧾 ดูใบของฉัน · 我的单</button><button type="button" class="btn p" data-act="newreq">➕ ขอใบใหม่ · 再申请</button></div>
  </section>`;
}
function copyCompany() {
  const ok = () => toast("📋 คัดลอกข้อมูลบริษัทแล้ว ส่งให้ร้านได้เลย · 已复制公司开票资料", "success");
  try { navigator.clipboard.writeText(COMPANY_COPY).then(ok, () => toast(COMPANY_TXT)); } catch (e) { toast(COMPANY_TXT); }
}

// ---------- เคลียร์ใบเบิก · 核销 ----------
function openClear(r) {
  const paid = num(r.paidAmount), tol = num(st.cfg.overTol);
  const imgs = { bill: [], change: [] };
  const total = () => imgs.bill.length + imgs.change.length;
  const oldBills = thumbsHTML(r.billFiles);
  const s = sheet(`🧾 เคลียร์ใบเบิก · 核销 · ${esc(r.no || "")}`, `
    <div class="note p">💸 ได้รับโอน · 已收 <b>${esc(baht(paid))}</b> เมื่อ · 于 ${dDate(r.paidDate)} · ${esc(r.what || "")}</div>
    ${r.changeRejectReason ? `<div class="rej">🪙 บัญชียังไม่ได้รับเงินทอน · 财务未收到余款:「${esc(r.changeRejectReason)}」</div>` : ""}
    <label class="f">ใช้จริง (บาท รวม VAT) · 实际花费(含税) <span class="req">*</span><input id="c-real" type="text" inputmode="decimal" value="${esc(String(paid))}"></label>
    <label class="f">เอกสารที่ได้จริง · 实际票据 <span class="req">*</span><select id="c-doc">${PC_DOC.map((d) => `<option value="${d[0]}"${(r.docType || "") === d[0] ? " selected" : ""}>${esc(d[1])}</option>`).join("")}</select></label>
    <div id="c-fullbox">
      <label class="f">เลขที่ใบกำกับภาษี · 税票号码 <span class="req">*</span><input id="c-taxno" type="text" maxlength="100"></label>
      <div class="small" id="c-vat" style="margin:-6px 0 8px"></div>
      <label class="radio" style="margin-bottom:10px"><input type="checkbox" id="c-taxok"><span>ตรวจแล้ว ชื่อบริษัท ที่อยู่ เลขผู้เสียภาษี 13 หลัก และสาขา ในใบกำกับถูกต้อง · 已核对公司名称·地址·税号·分支<div class="company">${esc(COMPANY_TXT)}</div></span></label>
    </div>
    <div id="c-note"></div>
    <div class="slot"><div class="slot-h">🧾 รูปบิลจริง · 实际票据照片 <span class="req" id="c-billreq">*</span></div>${oldBills ? `<div class="small muted">แนบไว้แล้ว · 已上传</div><div class="ths" style="margin-bottom:6px">${oldBills}</div>` : ""}<div class="ths" id="cslot-bill"></div></div>
    <div class="tiles" id="c-tiles"></div>
    <div id="c-changebox" hidden><div class="slot"><div class="slot-h">🪙 สลิปคืนเงินทอน · 退还余款回单 <span class="req">*</span></div><div class="small muted" style="margin-bottom:6px">โอนเงินทอนคืนเข้าบัญชีเงินสดย่อยตามที่ฝ่ายบัญชีแจ้ง แล้วแนบสลิป · 按财务告知的账户退回余款并上传回单</div><div class="ths" id="cslot-change"></div></div></div>
    <div id="c-diffnote"></div>
    <div class="small muted">${PDF_NOTE}</div>
    <div class="btns"><button type="button" class="btn gh" data-close>ยกเลิก · 取消</button><button type="button" class="btn g" id="c-save">✅ ส่งเคลียร์ · 提交核销</button></div>`);
  const q = (sel) => s.ov.querySelector(sel);
  wireImages(s.ov);
  mountSlot(q("#cslot-bill"), imgs.bill, total);
  mountSlot(q("#cslot-change"), imgs.change, total);
  const calc = () => {
    const real = num(q("#c-real").value), t = q("#c-doc").value, change = r2(paid - real), diff = r2(real - paid);
    q("#c-fullbox").hidden = t !== "full";
    const base = r2(real / 1.07);
    q("#c-vat").innerHTML = `แยก VAT ให้อัตโนมัติ · 自动拆税: ก่อน VAT · 未税 <b>${esc(fmt(base))}</b> · VAT 7% <b>${esc(fmt(r2(real - base)))}</b>`;
    const note = t === "later" ? "⏳ ร้านยังไม่ให้เอกสาร เคลียร์ยอดได้ก่อน ใบจะติดป้าย 📎 รอบิลจากร้าน · 票据未到可先核销金额"
      : t === "none" ? "📝 เขียนใบรับรองแทนใบเสร็จ เซ็นชื่อ แล้วถ่ายรูปแนบในช่องรูปบิล · 写替代证明签字拍照上传"
      : t === "abbr" ? "ℹ️ ใบกำกับอย่างย่อขอคืน VAT ไม่ได้ · 简易税票不可抵扣" : "";
    q("#c-note").innerHTML = note ? `<div class="note">${note}</div>` : "";
    q("#c-billreq").hidden = t === "later";
    q("#c-tiles").innerHTML = `<div class="tile"><div class="k">ได้รับโอน · 已收</div><div class="v">${esc(fmt(paid))}</div></div><div class="tile"><div class="k">ใช้จริง · 实际</div><div class="v">${esc(fmt(real))}</div></div>`
      + (change > 0 ? `<div class="tile hot"><div class="k">🪙 ต้องคืนเงินทอน · 需退余款</div><div class="v">${esc(fmt(change))}</div></div>`
        : diff > 0 ? `<div class="tile hot"><div class="k">💸 ขอเบิกส่วนต่าง · 申请补差额</div><div class="v">${esc(fmt(diff))}</div></div>`
        : `<div class="tile ok"><div class="k">✅ พอดี · 刚好</div><div class="v">0.00</div></div>`);
    q("#c-changebox").hidden = !(change > 0);
    q("#c-diffnote").innerHTML = diff > 0 ? `<div class="note">${diff <= tol ? `💸 ส่วนต่างไม่เกิน ${esc(fmt(tol))} บัญชีโอนเพิ่มให้ได้เลย · 差额在免批范围, 财务直接补` : `📝 ส่วนต่างเกิน ${esc(fmt(tol))} ต้องให้หัวหน้าอนุมัติก่อน แล้วบัญชีถึงโอนเพิ่ม · 差额超出, 需主管先批`}</div>` : "";
  };
  q("#c-real").addEventListener("input", calc);
  q("#c-doc").addEventListener("change", calc);
  calc();
  q("#c-save").addEventListener("click", async () => {
    const btn = q("#c-save");
    const real = num(q("#c-real").value), t = q("#c-doc").value, taxNo = String(q("#c-taxno").value || "").trim(), taxOk = !!q("#c-taxok").checked;
    const change = r2(paid - real);
    if (!(real > 0)) { toast("ใส่ยอดที่ใช้จริง · 请填实际花费", "error"); return; }
    if (t === "full" && (!taxNo || !taxOk)) { toast("ใบกำกับเต็มรูป: ใส่เลขที่ และติ๊กว่าตรวจข้อมูลบริษัทแล้ว · 请填税票号并勾选已核对", "error"); return; }
    if (t !== "later" && !imgs.bill.length && !(r.billFiles || []).length) { toast("แนบรูปบิลจริงก่อน · 请上传实际票据", "error"); return; }
    if (change > 0 && !imgs.change.length) { toast("แนบสลิปคืนเงินทอนก่อน · 请上传退款回单", "error"); return; }
    busy(btn, true, "กำลังส่ง · 提交中…");
    try {
      const res = await api("clear", {
        reqId: r.id, actualAmount: real, actualDocType: t, taxNo: t === "full" ? taxNo : "", taxCheck: t === "full" ? taxOk : false,
        images: { bill: imgs.bill.slice(), change: change > 0 ? imgs.change.slice() : [] },
      });
      s.close();
      const m = res.status === "change" ? "✅ ส่งเคลียร์แล้ว รอบัญชียืนยันรับเงินทอน · 已提交, 待财务确认余款"
        : res.status === "cleared" ? "✅ เคลียร์ใบเบิกแล้ว · 已核销"
        : res.status === "diffHead" ? "✅ ส่งเคลียร์แล้ว ส่วนต่างรอหัวหน้าอนุมัติ · 已提交, 差额待主管批"
        : "✅ ส่งเคลียร์แล้ว รอบัญชีโอนส่วนต่าง · 已提交, 待财务转差额";
      toast(m, "success");
      st.tab = "mine";
      await load();
    } catch (e) { toast(errText(e), "error"); busy(btn, false); }
  });
}

// ═════════════════════ ลิงก์อนุมัติ · 审批链接 ═════════════════════
const DECISION = {
  approve: ["✅ คุณอนุมัติ · 你已批准", "g"], diffApprove: ["✅ คุณอนุมัติส่วนต่าง · 你已批差额", "g"],
  reject: ["↩ คุณตีกลับ · 你已退回", "r"], diffReject: ["↩ คุณไม่อนุมัติส่วนต่าง · 你未批差额", "r"],
};
function renderApprove() {
  const L = st.link;
  galleries.length = 0;
  if (L.needPin) { renderSetPin(); return; }
  const pend = st.reqs.filter((r) => r.pending), hist = st.reqs.filter((r) => !r.pending);
  if (!st.tab || (st.tab !== "pending" && st.tab !== "history")) st.tab = "pending";
  const lockMs = Date.parse(L.lockedUntil || "") || 0;
  app.innerHTML = whoHTML(`<div class="small">🔑 ลิงก์อนุมัติเงินสดย่อย ต้องใส่ PIN ทุกครั้งที่กด · 审批链接, 每次操作需输入PIN</div>`)
    + (lockMs > Date.now() ? `<div class="note r">⛔ ใส่ PIN ผิดหลายครั้ง ล็อกไว้ถึง ${esc(dTime(L.lockedUntil).slice(11))} น. · PIN错误次数过多, 暂时锁定</div>` : "")
    + pillsHTML([["pending", `⏳ รออนุมัติ · 待审批 (${pend.length})`], ["history", `📜 ที่ผ่านมา · 历史 (${hist.length})`]])
    + `<div id="pane"></div>`;
  wirePills();
  const pane = $("pane");
  if (st.tab === "pending") {
    pane.innerHTML = pend.length ? pend.map(apprCardHTML).join("") : `<div class="card empty">— ไม่มีใบรออนุมัติ · 没有待审批 —</div>`;
    wireApprCards(pane);
  } else {
    pane.innerHTML = hist.length ? hist.map(histCardHTML).join("") : `<div class="card empty">— ยังไม่มีใบที่ผ่านมา · 暂无记录 —</div>`;
  }
  wireImages(pane);
}
function reqDetailKV(r) {
  return `<dl class="kv">
    <dt>ใช้ที่ไหน · 地点</dt><dd>${esc(r.where || "")}</dd>
    <dt>ใช้ยังไง · 说明</dt><dd>${esc(r.how || "")}</dd>
    <dt>เพื่ออะไร · 用途</dt><dd>${esc(r.why || "")}</dd>
    ${r.cat ? `<dt>หมวด · 类别</dt><dd>${esc(r.cat)}</dd>` : ""}
    <dt>วันที่ขอ · 申请日</dt><dd>${dDate(r.createdDate || r.createdIso)}</dd>
    <dt>ต้องใช้เงิน · 用款日</dt><dd>${dDate(r.needDate)}</dd>
    <dt>เอกสาร · 票据</dt><dd>${docChip(r.status === "diffHead" ? (r.actualDocType || r.docType) : r.docType)}${r.docType === "later" && r.docDue ? ` <span class="small muted">ภายใน · 前 ${dDate(r.docDue)}${r.docVendor ? " · " + esc(r.docVendor) : ""}</span>` : ""}</dd>
    ${r.payToText ? `<dt>โอนเข้า · 收款</dt><dd>${esc(r.payToText)}</dd>` : ""}
  </dl>`;
}
function apprCardHTML(r) {
  const isDiff = r.status === "diffHead";
  const cap = num(st.cfg.capAmount), over = !isDiff && cap > 0 && num(r.reqAmount) > cap;
  return `<article class="card" data-card="${esc(r.id)}">
    <div class="rq-h"><span class="no">${esc(r.no || "—")}</span><span class="chips">${chipsHTML(r)}</span></div>
    <div class="small" style="margin-top:4px"><b>👤 ${esc(r.name || "—")}</b> · ${esc(r.dept || "")}${num(r.requesterOverdue) ? ` <span class="chip r">⏰ ค้างเคลียร์ ${num(r.requesterOverdue)} ใบ · 有未核销</span>` : ""}</div>
    <div class="what">${esc(r.what || "")}</div>
    <div style="margin-top:4px">${amtHTML(r)}</div>
    ${over ? `<div class="note">⭐ เกินเพดาน ${esc(fmt(cap))} — อนุมัติแล้วต้องผ่านคุณเจสซี่/คุณพอลอีกขั้น · 超额, 批后还需老板/Paul审批</div>` : ""}
    ${isDiff ? `<div class="note">📝 ผู้เบิกใช้เกินยอดที่โอน ขออนุมัติส่วนต่าง · 申请人超支, 申请补差额</div>` : ""}
    ${reqDetailKV(r)}
    ${filesHTML(r, isDiff ? null : ["itemFiles", "quoteFiles", "otherFiles"])}
    <div class="pinrow"><label class="f">PIN 6 หลัก · 6位PIN<input class="inp pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" data-pin></label></div>
    <div class="btns">
      <button type="button" class="btn g" data-act="approve" data-id="${esc(r.id)}">${isDiff ? "✅ อนุมัติส่วนต่าง · 批差额" : "✅ อนุมัติ · 批准"}</button>
      <button type="button" class="btn ro" data-act="reject" data-id="${esc(r.id)}">${isDiff ? "↩ ไม่อนุมัติส่วนต่าง · 不批差额" : "↩ ตีกลับ · 退回"}</button>
    </div>
    ${logHTML(r)}
  </article>`;
}
function histCardHTML(r) {
  const d = DECISION[r.myDecision] || ["—", "k"];
  return `<article class="card">
    <div class="rq-h"><span class="no">${esc(r.no || "—")}</span><span class="chips"><span class="chip ${d[1]}">${d[0]}</span> <span class="small muted">${esc(dTime(r.decidedAt))}</span></span></div>
    <div class="small" style="margin-top:4px"><b>👤 ${esc(r.name || "—")}</b> · ${esc(r.dept || "")}</div>
    <div class="what">${esc(r.what || "")}</div>
    <div style="margin-top:4px">${amtHTML(r)}</div>
    <div class="chips" style="margin-top:6px"><span class="small muted">สถานะตอนนี้ · 当前状态</span> ${chipsHTML(r)}</div>
    ${r.myDecision === "reject" && r.rejectReason ? `<div class="rej">「${esc(r.rejectReason)}」</div>` : ""}
    ${r.myDecision === "diffReject" && r.diffRejectReason ? `<div class="rej">「${esc(r.diffRejectReason)}」</div>` : ""}
    ${reqDetailKV(r)}
    ${filesHTML(r)}
    ${logHTML(r)}
  </article>`;
}
function wireApprCards(pane) {
  const pinOf = (b) => b.closest("[data-card]")?.querySelector("[data-pin]");
  const okMsg = { pay: "✅ อนุมัติแล้ว ใบไปที่บัญชี · 已批, 转财务", owner: "✅ อนุมัติแล้ว ยอดเกินเพดาน รอคุณเจสซี่/คุณพอล · 已批, 超额待老板", diff: "✅ อนุมัติส่วนต่างแล้ว · 已批差额", rejected: "↩ ตีกลับแล้ว · 已退回", cleared: "↩ ไม่อนุมัติส่วนต่างแล้ว · 已不批差额" };
  const run = async (b, action) => {
    const inp = pinOf(b), pin = String(inp?.value || "").trim();
    if (!/^\d{6}$/.test(pin)) { toast("ใส่ PIN 6 หลักก่อนกด · 请先输入6位PIN", "error"); inp?.focus(); return; }
    const r = st.reqs.find((x) => x.id === b.dataset.id); if (!r) return;
    let reason = "";
    if (action === "reject") {
      reason = await askReason(`↩ ${r.status === "diffHead" ? "ไม่อนุมัติส่วนต่าง · 不批差额" : "ตีกลับ · 退回"} ${esc(r.no || "")}`,
        r.status === "diffHead" ? "เหตุผลที่ไม่อนุมัติส่วนต่าง (ผู้เบิกจะเห็น) · 原因(申请人可见)" : "เหตุผลที่ตีกลับ (ผู้เบิกจะเห็น) · 退回原因(申请人可见)",
        "↩ ส่งกลับ · 退回");
      if (!reason) return;
    }
    if (inp) inp.value = "";   // ไม่เก็บ PIN ไว้ที่ไหน · 不保留PIN
    busy(b, true, "กำลังบันทึก · 保存中…");
    try {
      const res = await api(action, { reqId: r.id, pin, ...(reason ? { reason } : {}) });
      toast(okMsg[res.status] || "✅ บันทึกแล้ว · 已保存", "success");
      await load();
    } catch (e) {
      toast(errText(e), "error"); busy(b, false);
      if (errCode(e) === "resource-exhausted" || errCode(e) === "failed-precondition") await load();
    }
  };
  pane.querySelectorAll("[data-act=approve]").forEach((b) => b.addEventListener("click", () => run(b, "approve")));
  pane.querySelectorAll("[data-act=reject]").forEach((b) => b.addEventListener("click", () => run(b, "reject")));
}
function renderSetPin() {
  app.innerHTML = whoHTML(`<div class="small">🔑 ลิงก์อนุมัติเงินสดย่อย · 备用金审批链接</div>`) + `
    <section class="card">
      <div class="sec">🔑 ตั้ง PIN 6 หลัก · 设置6位PIN</div>
      <div class="note p">ใช้ PIN นี้ทุกครั้งที่กดอนุมัติหรือตีกลับ จำไว้ให้ดี ระบบไม่แสดง PIN ให้ดูอีก ถ้าลืมให้ติดต่อฝ่ายบัญชีเพื่อรีเซ็ต · 每次审批/退回都要输入此PIN, 系统不会再显示; 忘记请联系财务重置</div>
      <label class="f">PIN ใหม่ · 新PIN<input id="p1" class="inp pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></label>
      <label class="f">ใส่ PIN อีกครั้ง · 再输入一次<input id="p2" class="inp pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></label>
      <div class="small muted" style="margin-bottom:10px">ห้ามใช้เลขเรียง/เลขซ้ำ เช่น 123456 หรือ 111111 · 不可用连号或重复数字</div>
      <button type="button" class="btn p wide" id="p-save">💾 ตั้ง PIN · 设置PIN</button>
    </section>`;
  $("p-save").addEventListener("click", async () => {
    const a = $("p1"), b = $("p2"), p1 = String(a.value || "").trim(), p2 = String(b.value || "").trim();
    if (!/^\d{6}$/.test(p1)) { toast("PIN ต้องเป็นตัวเลข 6 หลัก · PIN须为6位数字", "error"); return; }
    if (p1 !== p2) { toast("PIN 2 ช่องไม่ตรงกัน · 两次PIN不一致", "error"); b.value = ""; return; }
    a.value = ""; b.value = "";
    const btn = $("p-save"); busy(btn, true);
    try {
      await api("setPin", { pin: p1 });
      toast("✅ ตั้ง PIN แล้ว · PIN已设置", "success");
      st.tab = "pending";
      await load();
    } catch (e) { toast(errText(e), "error"); busy(btn, false); }
  });
}

// ═════════════════════ โหลด / หน้าจอผิดพลาด · 加载/错误页 ═════════════════════
function render() {
  if (!st.link) return;
  if (st.link.kind === "approve") renderApprove(); else renderRequest();
}
function deadScreen() {
  $("reload-btn").hidden = true;
  app.innerHTML = `<section class="card center" style="margin-top:20px">
    <div class="big-ico">🔒</div>
    <div class="what">ลิงก์นี้ใช้ไม่ได้แล้ว · 链接已失效</div>
    <p class="muted">ลิงก์อาจถูกปิด หรือคัดลอกมาไม่ครบ ติดต่อฝ่ายบัญชีเพื่อขอลิงก์ใหม่ · 链接可能已关闭或不完整, 请联系财务获取新链接</p>
  </section>`;
}
function errorScreen(e) {
  app.innerHTML = `<section class="card center" style="margin-top:20px">
    <div class="big-ico">📡</div>
    <div class="what">โหลดข้อมูลไม่สำเร็จ · 加载失败</div>
    <p class="muted">${esc(errText(e))}</p>
    <div class="btns"><button type="button" class="btn p wide" id="retry">🔄 ลองใหม่ · 重试</button></div>
  </section>`;
  $("retry").addEventListener("click", () => { app.innerHTML = `<div class="loading"><span class="spin dk"></span><div>กำลังโหลด · 加载中…</div></div>`; load(); });
}
let _loading = null;
async function load() {
  if (_loading) return _loading;
  _loading = (async () => {
    try {
      const g = await api("get");
      st.link = g.link || null; st.cfg = { ...st.cfg, ...(g.cfg || {}) }; st.reqs = Array.isArray(g.requests) ? g.requests : [];
      st.loadedAt = Date.now();
      if (!st.link) { deadScreen(); return; }
      $("reload-btn").hidden = false;
      saveDraft();
      render();
    } catch (e) {
      if (errCode(e) === "permission-denied") deadScreen();
      else if (st.link) toast(errText(e), "error");
      else errorScreen(e);
    } finally { _loading = null; }
  })();
  return _loading;
}
$("reload-btn").addEventListener("click", () => { saveDraft(); load(); });
// กลับมาจากไลน์/แอปอื่น → โหลดใหม่ (ถ้าไม่มีหน้าต่างเปิดค้าง) · 从其他App回来自动刷新
document.addEventListener("visibilitychange", () => {
  if (document.hidden || !st.link || Date.now() - st.loadedAt < 60000) return;
  if (document.querySelector(".ov, .viewer") || $("f-what") || Date.now() - _pickerAt < 600000) return;   // กำลังกรอกฟอร์ม/เลือกรูป ไม่โหลดทับ · 填表/选图中不刷新
  saveDraft(); load();
});

// เปลี่ยนลิงก์ในแท็บเดิม (#token ใหม่) → เริ่มหน้าใหม่ทั้งหมด · 同一标签换链接 → 整页重载
window.addEventListener("hashchange", () => location.reload());
if (!/^[A-Za-z0-9]{24}$/.test(TOKEN)) deadScreen();
else load();
