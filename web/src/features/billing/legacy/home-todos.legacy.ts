// @ts-nocheck
/* eslint-disable */
/**
 * Legacy home-dashboard card engine — a VERBATIM port of Hongta-Laconic-Testing client/app.js
 * (renderHomeTodos → `defs`, plus every helper/constant it references, extracted mechanically
 * with an AST walk). Do not hand-edit the predicates: they must stay byte-identical to Testing so
 * the dashboard counts match. Regenerate from Testing instead.
 */
export interface LegacyCtx {
  projects: any[]; currentUser: any; customers?: any[]; groups?: any[]; allUsers?: any[];
  creditNoteWait?: any[]; filters?: { year?: string; month?: string; owner?: string }; viewDept?: string;
  /** When true, skip jobIds/itemIds (and the API skips rowInfo) so /summary stays cheap. */
  summaryOnly?: boolean;
}
export interface LegacyTile { key: string; rowBreak?: boolean; docFlowLink?: boolean; emoji?: string; title?: string; color?: string; all?: boolean; dim?: boolean; kind?: "default" | "meeting" | "approval" | "mail" | "rush" | "wht"; count?: number; amount?: number; sub?: number | null; late?: number; reqN?: number; tileNote?: string; jobIds?: string[]; itemIds?: string[] }
export interface LegacyHomeResult { rows: { dep: string; hidden: boolean; tiles: LegacyTile[] }[]; sysTotal: { count: number; amount: number; closed: number }; canSeeAmount: boolean }
export function computeLegacyHomeTodos(ctx: LegacyCtx): LegacyHomeResult {
  const __f = ctx.filters || {};
  const __dom = { "dash-filter-year": __f.year || "", "dash-filter-month": __f.month || "", "dash-filter-owner": __f.owner || "" };
  const $ = (id) => (id in __dom ? { value: __dom[id] } : null);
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

function _todayStr() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

const CLOSE_STATUSES = ["รับชำระเรียบร้อย", "ลดหนี้", "ยกเลิก", "หนี้เสีย"];

function custName(c) {
  return (c?.customerName || c?.name || "").trim();
}

function thBare(s) {
  return normTH(s).toLowerCase()
    .replace(/[ัำ-ฺ็-๎]/g, "")
    .replace(/\s+/g, "");
}

function normTH(s) {
  return String(s || "")
    .normalize("NFC")                      // จัดเรียงสระ/วรรณยุกต์ให้เป็นมาตรฐานเดียว
    .replace(/[​-‍﻿]/g, "") // ลบอักขระล่องหน (zero-width)
    .replace(/\s+/g, " ")                  // ช่องว่างซ้ำ → ช่องเดียว
    .trim();
}

function _viewImgUrls(raw) {
  return String(raw || "").split(/[\n,;\s]+/).map(s => s.trim()).filter(s => /^https?:\/\//i.test(s));
}

const DOC_WAIT_DAYS = 7;

const MAIL_WAIT_DAYS = 2;

const QT_FOLLOW_DAYS = 3;

function _ymd(v) {
  if (!v) return "";
  if (typeof v === "string") return v.slice(0, 10);
  try {
    if (typeof v.toDate === "function") return v.toDate().toISOString().slice(0, 10);   // Firestore Timestamp
    if (typeof v.seconds === "number") return new Date(v.seconds * 1000).toISOString().slice(0, 10);   // {seconds,nanoseconds}
    if (typeof v === "number") return new Date(v).toISOString().slice(0, 10);   // epoch ms
    if (v instanceof Date) return v.toISOString().slice(0, 10);
  } catch (e) {}
  return "";
}

function escapeHTML(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

const VAT_RATE = 0.07;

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

function effectiveInstallDate(p) {
  const revs = p?.installRevisions;
  if (Array.isArray(revs) && revs.length) return revs[revs.length - 1].date || p?.installDate || "";
  return p?.installDate || "";
}

function _instOverdue(p) {
  if (!p || p.status === "cancelled" || p.closeStatus) return false;
  if (p.stages?.STEP?.installApproved) return false;                 // 已标完成
  if (!p.stepNeeded) return false;                                   // 不需安装的不算
  const d = (typeof isoDate === "function") ? isoDate(effectiveInstallDate(p) || p.installDate || "") : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && d < _todayStr();           // 有真实安装日 且 已过
}

let currentUser = null;

let projects = [];

let customers = [];

let creditNoteWait = [];

let groups = [];

let allUsers = [];

function _printOsItems(p) {
  const out = [];
  (Array.isArray(p?.qtItems) ? p.qtItems : []).forEach((it, idx) => {
    const ps = it.prodSteps || {};
    // 🖨 只收「真·外送喷绘」= 有【喷绘尺寸(长宽) 或 email截图】的 — 设计外送印弹窗强制填这些; 只有分包商名没尺寸没截图的=误标(钢架/灯箱字等非喷绘)→排除 (owner 2026-10-24「不是喷绘就不该加进来」)
    Object.keys(ps).forEach(sid => {
      const step = ps[sid];
      if (!step?.osOut || !(step.osShotId || Number(step.osPw) > 0 || Number(step.osPh) > 0)) return;
      const part = sid.match(/__print_(\d+)$/)?.[1];
      const itemTag = idx < 26 ? String.fromCharCode(65 + idx) : "#" + (idx + 1);
      out.push({ idx, sid, step, desc: it.desc || it.productName || "", size: it.size || "", tag: part ? itemTag + "." + part : itemTag });
    });
  });
  return out;
}

function _printOsNeedSettle(p) { return _printOsItems(p).some(x => !x.step.osPaid && !x.step.osSettled); }

function _printOsSettledUnpaid(p) { return _printOsItems(p).some(x => x.step.osSettled && !x.step.osPaid); }

function _installRounds(p) { return Array.isArray(p?.installRounds) ? p.installRounds : []; }

function _instAsgReady(p, a) {
  if (a && a.roundSeq != null) {
    const r = _installRounds(p).find(x => x.seq === a.roundSeq);
    if (r && r.type === "wiring") return !!r.done;
  }
  return !!(p && p.stages && p.stages.STEP && p.stages.STEP.installApproved);
}

function findCustomersByName(name) {
  const n = normTH(name);
  if (!n) return [];
  // 1) เทียบตรง (normalize แล้ว)
  const exact = customers.filter(c => normTH(custName(c)) === n);
  if (exact.length) return exact;
  // 2) เทียบแบบตัดสระ/วรรณยุกต์ — ช่วยเคสสะกดต่างกันนิดเดียว
  const bare = thBare(name);
  if (!bare) return [];
  return customers.filter(c => thBare(custName(c)) === bare);
}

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

function permCan(capKey) {
  if (isEmailOnlyAccount()) return false;   // 🔒 中心邮箱: 不能 create/edit/delete/export... (发邮件/上传按钮本就不受此限)
  if (permIsAdmin()) return true;
  if (!permHasPerms()) return true;
  return currentUser.profile.perms.caps?.[capKey] === true;
}

function isFloorWorker() { if (_impFloor) return true; return !permIsAdmin() && (currentUser?.profile?.perms?.caps?.floorOnly === true); }

function _isPaulEmail() { return (typeof PAUL_APPROVER_EMAILS !== "undefined") && PAUL_APPROVER_EMAILS.map(x => x.toLowerCase()).includes((currentUser?.email || "").toLowerCase()); }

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

function _billDocsReadyP(p) {
  if (!p) return false;
  return !!p.docQT && !!p.hasPhoto && !!p.deliveryDone && !!((p.poFileUrl || "").trim() || p.docPO);
}

function _ogNumYr(n) { const m = String(n || "").match(/^(?:QT|SO|SN|SX|SF|SS)(\d{2})/); return m ? Number(m[1]) : null; }

function _isOldByNumber(p) {
  const d = _ogNumYr(p?.docNumber);
  if (d != null) return d < 69;
  const q = _ogNumYr(p?.stages?.QT?.docNumber); if (q != null) return q < 69;
  const q2 = _ogNumYr(p?.qtNumber); return q2 != null && q2 < 69;
}

function _runBouncedAfterApprove(p) {
  return !!(p && !p.qtApproved && p.runApprovedAt && (p.soReleased || p.productionSkipped));
}

const ACCOUNTING_ACCEPT_EMAILS = ["thanyarat.trichrphrn@gmail.com"];

const PAUL_APPROVER_EMAILS = ["paul.bkk.hd@gmail.com"];

function isPaulApprover() {
  if (_impDept) return false;   // 👁 部门视角期间: 以部门身份, 不当 Paul/超级管理员
  const e = (currentUser?.email || "").toLowerCase();
  return permIsSuper(currentUser?.email) || PAUL_APPROVER_EMAILS.map(x => x.toLowerCase()).includes(e);
}

function _recSoOK(s) { return /^(SO|SN)\d{5,}$/i.test(String(s || "").replace(/[\s\-_.]/g, "")); }

function _recSoNo(p) {
  const st = String(p?.stages?.SO?.docNumber || "").trim();
  return _recSoOK(st) ? st : "";
}

function _recNoVat(p) {
  if (typeof p?.noVat === "boolean") return p.noVat;
  const no = _recSoNo(p);
  if (/^SN/i.test(no)) return true;
  return (typeof _orderTypeOf === "function") && _orderTypeOf(p) === "SN";
}

function _preVatOf(p, incl) { const n = Number(incl) || 0; return Math.round((_recNoVat(p) ? n : n / (1 + VAT_RATE)) * 100) / 100; }

function _inclVatOf(p, pre) { const n = Number(pre) || 0; return Math.round((_recNoVat(p) ? n : n * (1 + VAT_RATE)) * 100) / 100; }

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

function _userOwnerName(u) {
  const full = [u?.firstName, u?.lastName].filter(Boolean).join(" ").trim();
  const nick = (u?.nickname || "").trim();
  return full ? (full + (nick ? ` (${nick})` : "")) : (nick || u?.email || "");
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

function findCustomerByCode(code) {
  if (!code) return null;
  return customers.find(c => c.customerCode === code || c.id === code);
}

function _creditDaysOf(c) {
  if (!c) return 0;
  const n = Number(c.creditDays);
  if (Number.isFinite(n) && n > 0) return n;
  const m = String(c.creditTerm || "").match(/\d+/);
  return m ? Number(m[0]) : 0;
}

function _addDays(iso, n) {
  const s = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const days = Number(n);
  if (!Number.isFinite(days)) return "";
  const d = new Date(s + "T00:00:00");
  if (isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + days);
  const z = x => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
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

function projectNeedsCapex(p) { return _custWantsFlow(p, "requiresCapex", "requiresCapex"); }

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

function isProductionStaff() {
  return permIsAdmin() || (_inDept("ฝ่ายผลิต/หน้างาน")) || (typeof permCan === "function" && permCan("prodOps"));   // 🏭 prodOps: 跨部门主管(如oh)可操作生产(接收/派工/生产完成/退回业务); 没这个cap的人完全不变 (owner 2026-10-23)
}

let _prodPayLockOn = false;

const OG_ALLSO_FROM = "2026-09-04";

function _ogIsSoSn(p) { const t = String(p?.orderType || "SO"); return t === "SO" || t === "SN"; }

function _ogHasPO(p) { return !!(String(p?.poNumber || "").trim() || String(p?.poFileUrl || "").trim() || p?.docPO); }

function _ogDepositOK(p) { return !!String(p?.qtSign1Date || "").trim() && Number(p?.stages?.AI?.paidAmount) > 0 && !!String(p?.stages?.AI?.docNumber || "").trim() && !!p?.depositPaulOK; }

function _ogHasSignedQt(p) { return String(p?.poStatus || "") === "qtsigned" || !!String(p?.qtSign1Date || "").trim(); }

function _ogCustOfOrder(p) {
  if (!p) return null;
  const code = String(p.customerCode || "").trim(), name = String(p.customer || "").trim();
  let rec = null;
  if (code && typeof findCustomerByCode === "function") { try { rec = findCustomerByCode(code); } catch (e) {} }
  if (!rec && name && typeof findCustomersByName === "function") { try { rec = (findCustomersByName(name) || [])[0] || null; } catch (e) {} }
  return rec;
}

function _ogCustDepositWaived(p) { const c = _ogCustOfOrder(p); return !!(c && c.depositWaived); }

function _ogCompliant(p) { return _ogHasPO(p) || _ogDepositOK(p) || (_ogHasSignedQt(p) && _ogCustDepositWaived(p)); }

const OG_NEWFLOW_FROM = "2026-10-07";

const OG_SENDSO_FROM = "2026-10-25";

function _ogIsNewFlow(p) { return String(p?.startDate || "").slice(0, 10) >= OG_NEWFLOW_FROM; }

function _hasSoNo(p) { return /^(?:SO|SN)\d/i.test(String(p?.docNumber || "").trim()) || /^(?:SO|SN)\d/i.test(String(p?.stages?.SO?.docNumber || "").trim()); }

function _ogStatus(p) { return String(p?.openGate?.status || ""); }

function _ogPending(p) { return _ogStatus(p) === "pending"; }

function _ogApproved(p) { return _ogStatus(p) === "approved"; }

function _minorGroupOf(p) { const g = String(p?.group || "").trim(); return /^minor$/i.test(g) || /ไมเนอร์|มินอร์/.test(g); }

function _uploadPlus(d, n) { if (!/^\d{4}-\d{2}-\d{2}/.test(String(d || ""))) return ""; const x = new Date(d); if (isNaN(x)) return ""; x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }

function _uploadMissing(p) {
  if (!p) return [];
  const today = _todayStr();
  const open = String((typeof isoDate === "function" ? isoDate(p.startDate) : "") || (typeof _soOpenDate === "function" ? _soOpenDate(p) : "") || "").slice(0, 10) || today;
  const idt = String(p.installDate || "").slice(0, 10);
  const _has = tag => Array.isArray(p.files) && p.files.some(f => f && f.tags && f.tags[tag] && String(f.url || "").trim());
  const hasQT = !!String(p.qtDocUrl || "").trim() || _has("qt");
  const hasPO = (typeof _ogHasPO === "function") ? _ogHasPO(p) : !!(String(p.poNumber || "").trim() || String(p.poFileUrl || "").trim());
  const hasDesign = !!String(p.designDraftUrl || "").trim() || _has("design") || !!p.noDesign;
  const hasPhoto = (typeof _hasInstallPhoto === "function") ? _hasInstallPhoto(p) : /https?:\/\//.test(String(p.photoUrl || ""));
  const hasRE = !!String(p.deliveryUrl || "").trim() || _has("re");
  const rec = (typeof _ogCustOfOrder === "function") ? _ogCustOfOrder(p) : null;
  const needPO = rec ? !!rec.requirePO : false;
  const isMinor = (typeof _minorGroupOf === "function") && _minorGroupOf(p);
  const installed = !!(p.stages && p.stages.STEP && p.stages.STEP.installApproved);
  const miss = [];
  if (!hasQT) miss.push({ th: "QT", zh: "报价单QT", due: open });
  if (!hasDesign) miss.push({ th: "แบบ", zh: "设计图", due: open });
  if (needPO && !hasPO) miss.push({ th: "PO", zh: "采购单PO", due: (isMinor ? (_uploadPlus(idt, 7) || open) : open) });   // Minor=安装后7天, 普通=开单日
  if (installed && !hasPhoto) miss.push({ th: "รูปติดตั้ง", zh: "安装图", due: (_uploadPlus(idt, 1) || today), urgent: true });   // 安装后第2天
  if (installed && !hasRE) miss.push({ th: "ใบตรวจรับ", zh: "验收单", due: (_uploadPlus(idt, 7) || today) });   // 安装后7天
  return miss;
}

const _UPLOAD_TODO_FROM = "2026-09-01";

function _instFeePaidDone(p) { try { const a = _instAssigns(p).filter(x => _instAsgAmt(x) > 0); return a.length > 0 && a.every(x => x.paid); } catch (e) { return false; } }

function _uploadTodo(p) {
  if (!p || p.status === "cancelled" || p.closeStatus) return false;   // 已取消/已结账 → 不进
  if (!p.stepNeeded || p.installNoFee) return false;
  const t = String(p.orderType || "SO"); if (t !== "SO" && t !== "SN") return false;
  const sod = String(p.soDate || (typeof isoDate === "function" ? isoDate(p.startDate) : "") || "").slice(0, 10);   // 🗓 SO日期(ISO)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sod) || sod < _UPLOAD_TODO_FROM) return false;   // 只 9/1 之后的单
  if (_instFeePaidDone(p)) return false;   // 💸 师傅费已付清 → 不再提醒上传
  const soon = _uploadPlus(_todayStr(), 2);
  return _uploadMissing(p).some(m => !m.due || m.due <= soon);
}

function _ogCanApprove() { return permIsAdmin() || (typeof permIsSuper === "function" && permIsSuper(currentUser?.email)); }

function _ogCanApproveOpen() { return _ogCanApprove() || (typeof isPaulApprover === "function" && isPaulApprover()); }

function _ogAllsoDated(p) { const d = (typeof _soOpenDate === "function") ? _soOpenDate(p) : (isoDate(p?.startDate) || ""); return /^\d{4}-\d{2}-\d{2}/.test(d) && d >= OG_ALLSO_FROM; }

const SO_AMOUNT_EDITOR_EMAILS = ["thitikaka@gmail.com", "paul.bkk.hd@gmail.com", "thanapornxie@gmail.com"];

function _soEdits(p) { return Array.isArray(p?.soEdits) ? p.soEdits : []; }

function _soEditIsOpen(e) { return e && e.status !== "done" && e.status !== "rejected"; }

function _soEditAmounts(p, e) {
  if (!p || !e) return null;
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  // 📌 ใบที่ระบบแก้ยอดให้ไปแล้ว → ใช้ภาพนิ่งตอนอนุมัติ (ยอดงานตอนนี้ = ยอดใหม่แล้ว ถ้าคิดสดจะกลายเป็น「ใหม่→ใหม่กว่า」ผิดหมด)
  //    已应用的申请用当时的快照, 不再拿现值重算
  if (e.applied) {
    const oP = Number(e.appliedFromPre) || 0, nP = Number(e.appliedToPre) || 0;
    const oI = Number(e.appliedFromValue) || 0, nI = Number(e.appliedToValue) || 0;
    return { kind: e.kind, noVat: _recNoVat(p), applied: true, oldPre: oP, oldIncl: oI, diffPre: r2(nP - oP), diffIncl: r2(nI - oI), newPre: nP, newIncl: nI, vat: r2(nI - nP) };
  }
  const oldIncl = Number(p.value) || 0, oldPre = _preVatOf(p, oldIncl);
  const isPre = e.costBasis === "pre";
  let diffPre = 0, newPre = 0;
  if (e.kind === "addcost") {
    diffPre = isPre ? (Number(e.addCostPre) || 0) : _preVatOf(p, Number(e.addCost) || 0);
    if (!diffPre) return null;
    newPre = r2(oldPre + diffPre);
  } else if (e.kind === "fixerror") {
    newPre = isPre ? (Number(e.correctAmountPre) || 0) : _preVatOf(p, Number(e.correctAmount) || 0);
    if (!newPre) return null;
    diffPre = r2(newPre - oldPre);
  } else return null;
  const newIncl = _inclVatOf(p, newPre);
  return { kind: e.kind, noVat: _recNoVat(p), oldPre, oldIncl, diffPre, diffIncl: r2(newIncl - oldIncl), newPre, newIncl, vat: r2(newIncl - newPre) };
}

function soOpenEdit(p) { return _soEdits(p).find(_soEditIsOpen) || null; }

function _soVars(p) { return Array.isArray(p?.soVariations) ? p.soVariations : []; }

function _varOpenForPaul(v) { return v && (v.status === "pending" || v.status === "editpending" || v.status === "fillpending"); }

function _varOpen(p) { return _soVars(p).find(_varOpenForPaul) || null; }

function _varHasAmount(v) { return v && v.amountPre != null && v.amountPre !== "" && Number.isFinite(Number(v.amountPre)); }

function _afterSales(p) { return Array.isArray(p?.afterSales) ? p.afterSales : []; }

function _asOpen(a) { return a && a.status !== "done" && a.status !== "cancelled"; }

function afterSalesOpen(p) { return _afterSales(p).filter(_asOpen); }

const CAPEX_TABLE_STEPS = [
  { id: "qa",            h: "QA",                g: 1 },
  { id: "minorPO",       h: "PO",                g: 1 },
  { id: "asBuilt",       h: "AS-Built",          g: 1 },
  // 🗑 เดิมมีคอลัมน์ "QT (minorQT)" ตรงนี้ — ตัดออกเพราะ QA คือ QT ซ้ำกัน (owner 2026-07-18); ข้อมูลเก่ายังอยู่ในฐาน

  { id: "invoice",       h: "ใบแจ้งหนี้<br>发票",  g: 2 },
  { id: "delivery",      h: "ใบส่งของ<br>送货",   g: 2 },
  { id: "photo",         h: "รูปถ่าย<br>照片",     g: 2 },
  // 🗑 เดิมมีขั้น "Central Bangna" ตรงนี้ — ลบออกทั้งระบบแล้ว (owner บอกไม่เกี่ยวกับอะไรเลย 2026-07-17)
  { id: "certPayment",   h: "Cert<br>Payment",   g: 3 },
  { id: "check1",        h: "ผู้ฯ1<br>确认1",     g: 3 },
  { id: "check2",        h: "ผู้ฯ2<br>确认2",     g: 3 },
  { id: "check3",        h: "ผู้ฯ3<br>确认3",     g: 3 },
  { id: "check4",        h: "ผู้ฯ4<br>确认4",     g: 3 },
  { id: "dueDate",       h: "Due<br>Date",       g: 3 },
  // ⚠️ "วันที่รับเงิน" = แค่วันที่ลูกค้าแจ้งมาว่าจะจ่ายวันไหน (ตามใบ Certificate Payment) — ไม่ใช่เงินเข้าจริง!
  //    เงินเข้าจริงดูที่ขั้น RE เท่านั้น (ดู flag `paid` ข้างล่าง) · owner ย้ำ 2026-07-17
  //    "收款日期"只是客户通知的预定付款日, 不代表钱到账; 实际到账只看 RE 阶段
  //    📌 อัปเดตที่ประชุมบัญชี 2026-07-29: วันที่นี้ถูกใช้เพิ่ม 1 อย่าง คือดันงานเข้าการ์ด「รอออก IV」(ดู _capexIvReady)
  //       แต่กฎเดิมยังอยู่ครบ: ไม่ใช่เงินเข้าจริง / ห้ามใช้ตัดสิน paid / ห้ามเขียนลง stages.PAID — ยังรอ owner ยืนยันเป็นลายลักษณ์อักษร
  //       2026-07-29会计会议新增: 此日期只多了一个用途=把单推进「待开IV」卡; 旧规则(不代表到账/不能写PAID)全部照旧
  { id: "received",      h: "วันที่รับเงิน<br>收款日期", g: 4 },
];

function _capexSteps(p) {
  const wf = p.workflow?.capex || {};
  const wd = id => { const v = wf[id]; return v === true || v?.done === true || (typeof v === "string" && v.length > 0); };
  // ✋ ถอนติ๊กมือไว้ (done:false ชัดเจน) = ปิดจริง — ห้ามให้ข้อมูลดิบจากฟอร์ม OR กลับมาติ๊ก
  //    ไม่งั้นถอนติ๊กในโมดัลแล้วตารางข้างนอกยังโชว์ ✅ ตลอด → มองไม่ออกว่างานจริงขาดอะไร (บั๊กที่ user เจอ 2026-07-18)
  //    手动取消勾选(done:false)优先 — 不然表单原始数据会把外面表格又OR回✅, 看不出实际缺什么
  const offd = id => { const v = wf[id]; return !!v && typeof v === "object" && v.done === false; };
  const cc = Array.isArray(p.capexConfirms) ? p.capexConfirms : [];
  const sp = p.stages?.PAID || {};
  // ค่าดิบจากตัวงาน — ทำให้ไม่ขึ้นกับ "ด่าน" ตอนเซฟ · 原始字段, 不受保存门槛影响
  const raw = {
    minorPO:  !!(p.poNumber || p.stages?.PO?.docNumber),                                     // มีเลข PO
    // 🐛 เดิมอ่านแค่ capexImageUrl → ช่องที่ชื่อ "🧾 ใบแจ้งหนี้/ใบส่งของ" (invoiceUrl/invoiceDone) ไม่ถูกอ่านเลย
    invoice:  !!(p.capexImageUrl || p.invoiceUrl || p.invoiceDone || p.stages?.IV?.docNumber),
    delivery: !!(p.deliveryUrl || p.deliveryDone),
    // 🐛 เดิมอ่านแค่ photoUrl แต่ช่อง URL ถูกซ่อน (hideDocLinks) → วิธีใช้จริงคือติ๊ก "มีรูปประกอบงาน"
    photo:    !!(p.photoUrl || p.hasPhoto || p.cmHasPhoto),
    check1: !!cc[0], check2: !!cc[1], check3: !!cc[2], check4: !!cc[3],
  };
  // 💵 เงินเข้าจริงหรือยัง — ดูจาก **ขั้น RE เท่านั้น** (ยอดที่ได้รับ / วันที่ได้รับ / เลขใบเสร็จ RE)
  //    ⚠️ ห้ามใช้ช่อง "วันที่รับเงิน" ในเฟส 4 มาตัดสิน! อันนั้นเป็นแค่วันที่ลูกค้าแจ้งว่าจะจ่าย (owner ย้ำ 2026-07-17)
  //       ถ้าเผลอเอามาใช้ → บัญชีกรอกวันนัดจ่าย งานจะหายจากการ์ดทันทีทั้งที่เงินยังไม่เข้า = ตกงานตามเงิน
  //    是否真收到钱: 只看RE阶段。绝不能用第4阶段的"收款日期"判断 — 那只是客户通知的预定付款日
  //    📌 หมายเหตุ 2026-07-29: กฎนี้ยังบังคับใช้กับ `paid` ตรงนี้เหมือนเดิมทุกตัวอักษร — ที่ประชุมบัญชีเพิ่มเฉพาะ
  //       「กรอกวันที่รับเงินแล้ว → โผล่การ์ดรอออก IV เพิ่ม」(_capexIvReady) โดยงานไม่หายจากการ์ด Capex (อยู่จนมีเลข RE)
  //       2026-07-29注: 本处 paid 判定规则不变; 会计会议只加了「填收款日→多出现在待开IV卡」, 单仍留在Capex卡直到有RE号
  const paid = !!String(sp.paidDate || "").trim() || Number(sp.paidAmount) > 0 || !!String(sp.docNumber || "").trim();
  // เงินเข้าจริงแล้ว → ช่อง "วันที่รับเงิน" ถือว่าผ่านแน่นอน (แต่ไม่ย้อนกลับ: กรอกวันนัด ≠ เงินเข้า)
  raw.received = paid;
  const st = {};
  CAPEX_TABLE_STEPS.forEach(s => { st[s.id] = offd(s.id) ? false : (wd(s.id) || !!raw[s.id]); });
  const doneN = CAPEX_TABLE_STEPS.filter(s => st[s.id]).length;
  const total = CAPEX_TABLE_STEPS.length;
  // 📄 "เอกสารครบไหม" นับ **ไม่รวมช่องวันที่รับเงิน** — เพราะการ์ดนี้มีแต่งานที่เงินยังไม่เข้า
  //    ถ้านับรวม จะตกไป 1 ขั้นเสมอ → ไม่มีทางถึง 100% → กอง "เอกสารครบ รอเงิน" จะว่างตลอดกาล
  //    判断"文件齐了吗"必须排除收款日期那一步 — 卡里都是没收款的单, 算进去就永远不会100%
  const docsSteps = CAPEX_TABLE_STEPS.filter(s => s.id !== "received");
  const docsDoneN = docsSteps.filter(s => st[s.id]).length;
  const docsTotal = docsSteps.length;
  const docsPct = Math.round(docsDoneN / docsTotal * 100);
  return { st, paid, doneN, total, pct: Math.round(doneN / total * 100), docsDoneN, docsTotal, docsPct };
}

const _capexWfAt = (p, key) => {
  const v = p?.workflow?.capex?.[key];
  if (!v || typeof v !== "object" || v.done === false) return "";
  return String(v.at || "").slice(0, 10).trim();
};

const _capexRecvAt  = p => _capexWfAt(p, "received");

const _capexHasRE = p => {
  const sp = p?.stages?.PAID || {};
  return !!String(sp.docNumber || "").trim() && Number(sp.paidAmount) > 0;
};

const _capexAcct = p => {
  const hd = k => !!String(p?.stages?.[k]?.docNumber || "").trim();
  return !!(_billAcceptedByHuman(p) || hd("IV") || hd("BI") || hd("PAID") || p?.status === "paid" || (typeof _gotPaid === "function" && _gotPaid(p)));
};

const _capexCardOpen = p => {
  if (!p) return false;
  // 🚫 取消/结案(非收款完成)/等待收款(park)/已开RE/不需Capex → 一律不在卡内 (这些安全条件即使手动强制也不放行)
  if (p.status === "cancelled" || p.cancelPending) return false;
  if (p.parkPending) return false;   // ⏳ 等待收款(RM等一年那种)→ 只留等收款卡, 不在Capex卡 (owner 2026-09-05)
  if (String(p.stages?.IV?.docNumber || "").trim()) return false;   // 🧾 已开IV → 离开Capex卡, 转「已开IV待开RE」流程 (owner 2026-09-05)
  if (p.closeStatus && p.closeStatus !== "รับชำระเรียบร้อย") return false;
  if (!projectNeedsCapex(p)) return false;
  if (_capexHasRE(p)) return false;
  // 📌 手动强制留在 Capex 追踪卡 (owner 2026-08-06): 文件在我们系统没传齐, 但 Minor 系统已下载齐
  //    → 即使 capexTag=capexwait(等文件) 也放行进主追踪卡; 只越过「等文件」限制, 上面的安全条件仍拦
  if (p.capexForceTrack) return true;
  // 🔀 已安装 Capex 单: 证明文件还没交会计(没打 capexToAcct)→ 归业务卡, 会计卡不显示; 打了标记(证明在会计/แนน) → 留会计卡 (owner 2026-09-14, 两卡不重复)
  if (p.stages?.STEP?.installApproved && !p.billingAccepted && !p.capexToAcct) return false;
  // 🚫 会计Capex卡只收「已安装/已进放单」的 (owner 2026-09-15「刚开单还没安装的别显示Capex追踪, 会以为做完了」)
  //    还没安装 且 没进放单(会计接收/BI) 且 没交会计(capexToAcct) → 是刚开单的Minor, 还没到Capex追踪阶段, 不进会计Capex卡
  const _cxInstalled = !!(p.stages?.STEP?.installApproved) || !!p.billingAccepted || !!String(p.stages?.BI?.docNumber || "").trim() || !!p.capexToAcct;
  if (!_cxInstalled) return false;
  if (["notcapex", "capexwait", "repair", "paidcheck"].includes(p.capexTag)) return false;
  return true;
};

const _emailSent       = p => !!(p.billCustEmailDate || p.billEmailSent);

const _emailReplied    = p => p.billReplyResult === "approved" || p.billReplyResult === "rejected";

function _canSeeTimeLog() { return permIsAdmin() || (typeof isPaulApprover === "function" && isPaulApprover()); }

function _hasProdTimeRec(p) { return Array.isArray(p.qtItems) && p.qtItems.some(it => it && it.prodSteps && Object.values(it.prodSteps).some(s => s && (s.claimedAt || s.doneAt))); }

function docLabel(p) { return (p?.docNumber || "").trim() || (p?.stages?.QT?.docNumber || "").trim() || "-"; }

function _meetingSource(p) {
  const today = _todayStr();
  // 🚫 กด "เอาออก" เองวันนี้ → ไม่โผล่ แม้วันที่รันงาน=วันนี้ (เก็บเป็นวันที่ → รีเซ็ตเองพรุ่งนี้ เหมือน meetingAddedAt)
  //    今天手动移出 → 不显示(即使开单日期=今天); 存日期字符串, 明天自动复原
  if ((p.meetingRemovedAt || "") === today) return null;
  if ((p.meetingAddedAt || "") === today) return "manual";
  // 🔓 กรณีพิเศษ: ใบ「เปิดงานคืน」(reopenForWork — ออกบิล/รับเงินแล้วแต่งานยังไม่ได้ทำ) ขึ้นรันงานเลยแม้เอกสารยังไม่ครบ จนกว่าจะอนุมัติส่งผลิต
  //    อังสั่ง 2026-10-28: เฉพาะกรณีนี้เท่านั้น งานอื่นต้องตามขั้นตอนปกติ (แบบ+เลข SO ครบก่อน) · 仅重开单特例: 未放行前一直显示
  if (p.reopenForWork && !p.soReleased) return "carry";   // 👤 กด "➕ เพิ่ม" เองจากช่องค้นหา (นอกเหนือวันที่รันงาน) — ชนะทุกกติกา รวมใบที่เคลียร์ไปแล้ว
  // 🧾 ออก IV แล้ว = เอกสารเดินไปถึงบัญชีแล้ว → ตัดออกจากหน้ารันงานเลย ไม่ว่าจะอนุมัติหรือติ๊กหรือยัง (เจ้าของสั่ง 2026-08-20)
  //    ใช้ตัวเดียวกับป้าย「🧾 ออก IV แล้ว」ในช่องอนุมัติ (`_runNoProdNeed`) จะได้ไม่มีวันเพี้ยนกันเอง
  //    已开IV = 单据已到会计, 直接移出本页
  if (_runNoProdNeed(p) === "iv") return null;
  // 📐🔢 「งานสมบูรณ์」เท่านั้นถึงขึ้นหน้านี้ — ต้องมีทั้ง แบบ(ดีไซน์) และ เลข SO (เจ้าของสั่ง 2026-08-20)
  //    มีแบบแต่ไม่มีเลข SO = ไม่ขึ้น · มีเลข SO แต่ยังไม่แนบแบบ = ไม่ขึ้น — หน้านี้จะได้ไม่ล้นจนดูไม่ไหว
  //    只有「完整单」才进本页: 设计图 + SO号 缺一不可
  if (!_runComplete(p)) return null;
  // ⏰ เส้น 13:15 — ฝ่ายขายทำครบ (แนบแบบ + เลข SO) ก่อน 13:15 ขึ้นวันนั้น · หลัง 13:15 ขึ้นวันถัดไป (เจ้าของสั่ง 2026-09-12)
  //    ใบเก่าที่ครบก่อนมีกติกานี้ (ไม่มี runReadyAt) ขึ้นตามเดิม · กด ➕ เอาเข้าเองอยู่บรรทัดบนแล้ว ⇒ ชนะเส้นนี้ได้เสมอ
  //    13:15 前完成当天显示, 之后次日显示; 老单无时间戳照旧; ➕手动加入不受限
  const readyDay = _runReadyDay(p);
  if (readyDay && readyDay > today) return null;
  // 🔚 ครบคู่「คุณพอลอนุมัติ + ติ๊กคุยแล้ว」= จบหน้าที่ของหน้านี้ **ถาวร** (เจ้าของสั่ง 2026-08-20)
  //    เดิม: ติ๊กแล้วหายแค่วันนั้น พรุ่งนี้เช้าเด้งกลับมาใหม่ทุกใบ ⇒ ไล่ดูไม่จบสักที
  //    ขาดอย่างใดอย่างหนึ่งยังอยู่เหมือนเดิม: อนุมัติแล้วยังไม่ติ๊ก=อยู่ · ติ๊กแล้วยังไม่อนุมัติ=อยู่
  //    ทางกลับเข้าหน้านี้เหลือ **ทางเดียว**: คนกด ➕ ดึงเข้าเอง (มีงานแก้/งานเพิ่ม) — เจ้าของย้ำ 2026-09-12
  //    เดิมมีทางที่ 2「แก้วันที่รันงานเป็นวันใหม่แล้วเด้งกลับเอง」→ ยกเลิก เพราะเจ้าของสั่ง「ห้ามกลับมาเอง」
  //    「Paul批准 + 勾选已讨论」两个都齐 = 永久移出; 只有 ➕手动加入 才回来 (改开单日期也不再自动回来)
  if (_runClearedOn(p)) return null;
  if (_runTooFar(p)) return null;                            // 🏁 ใบที่เดินไปไกลเกินหน้านี้แล้ว (ติดตั้งเสร็จ/เข้าสายบัญชี)
  if (_runBouncedAfterApprove(p)) return null;               // ↩ อนุมัติแล้วถูกตีกลับ — ไปอยู่จุดของฝ่ายนั้น ไม่ต้องรันใหม่
  if ((p.startDate || "") === today) return "auto";          // 📅 วันที่รันงาน(开单日期) ตรงกับวันนี้
  // 🕰 ค้างจากวันก่อน — เจ้าของสั่ง 2026-08-03 (เลือกข้อ ข): งานที่ยังส่งต่อไม่เสร็จต้องไม่หายไปตอนขึ้นวันใหม่
  //    เดิมพอพ้นวันก็หลุดจากการ์ด → งานที่ยังไม่ได้ส่งต่อตกหล่น ไม่มีใครตามต่อ
  //    昨天没送完的单不会随日期消失
  if (_runCarryIn(p, today)) return "carry";
  return null;
}

function _runComplete(p) {
  if (["SX", "SF"].includes(p?.orderType)) return !!p?.ogOpened;          // 🛠 SX/SF: Paul批准开SO(ogOpened)=就绪进跑单, 不要求设计图/SO号格式 (owner 2026-10-07)
  if (!String(p?.designDraftUrl || "").trim()) return false;              // 📐 ยังไม่แนบแบบ
  return _recSoOK(p?.stages?.SO?.docNumber) || _recSoOK(p?.docNumber);   // 🔢 ยังไม่มีเลข SO
}

const RUN_CUTOFF_HM = "13:15";

function _runReadyDay(p) {
  const raw = p?.runReadyAt; if (!raw) return "";
  const d = new Date(raw); if (isNaN(d)) return "";
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  if (hm > RUN_CUTOFF_HM) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function _runClearedOn(p) {
  if (!p) return "";
  // 📅 两级审批 (owner 2026-10-03「报价单经理批 → 给Paul批; Paul批准=真正批准=放行生产+移出跑单」):
  //    移出跑单 = 已「放行生产(soReleased)」或「跳过生产转采购(productionSkipped)」= Paul批准(跑单页)那一刻做的。
  //    ⚠️ 不再用 qtApproved(那只是 Nack 第一关批报价单, 批了还要留在跑单页等 Paul)。
  if (p.soReleased || p.productionSkipped) return String(p.soReleasedAt || p.productionSkippedAt || _todayStr()).slice(0, 10);
  // 💰 只收钱单(acct线·不进生产/采购): Paul批准后没有 soReleased/productionSkipped 可标 → 本来永远 carry-in 回跑单。
  //    已批准的 acct 单 = 跑单无事可做(等会计开IV) → 永久移出 (Paul 2026-11-11 报 SO6901414 卡11天)
  if (typeof _runRouteOf === "function" && _runRouteOf(p) === "acct" && (p.qtApproved || p.runApprovedAt)) return String(p.runApprovedAt || p.qtApprovedAt || _todayStr()).slice(0, 10);
  return "";
}

const RUN_CARRY_FROM = "2026-08-15";

const RUN_KEEP_UNAPPROVED_FROM = "2026-08-04";

function _runTooFar(p) {
  if (!p) return false;
  if (p.stages?.STEP?.installApproved) return true;                         // 🔧 ติดตั้งเสร็จ รอวางบิล
  if (typeof _billAcceptedByHuman === "function" && _billAcceptedByHuman(p)) return true;   // 🧾 บัญชีรับวางบิลแล้ว
  const hd = k => !!String(p.stages?.[k]?.docNumber || "").trim();
  return hd("IV") || hd("BI") || hd("PAID") || p.status === "paid";         // 🧾 ออก IV/BI/RE แล้ว
}

function _runKeepUnapproved(p) {
  if (!p || p.qtApproved) return false;
  if (p.closeStatus || p.status === "cancelled" || p.cancelPending) return false;
  return String(p.startDate || "").slice(0, 10) >= RUN_KEEP_UNAPPROVED_FROM;
}

function _runCarryIn(p, today) {
  const sd = String(p.startDate || "").slice(0, 10);
  if (!sd || sd >= today) return false;                       // ไม่มีวันรันงาน / เป็นของวันนี้-อนาคต → ไม่ใช่ของค้าง
  if (p.closeStatus || p.status === "cancelled" || p.cancelPending) return false;
  if (_runKeepUnapproved(p)) return true;                     // 🔒 ยังไม่มีใครตรวจ → ค้างไว้เสมอ ไม่ว่าจะกี่วัน
  // ⬇️ มาถึงตรงนี้ = ยังไม่ครบคู่「อนุมัติ + ติ๊กคุยแล้ว」(คัดไปแล้วใน _meetingSource ซึ่งเป็นที่เดียวที่เรียกฟังก์ชันนี้)
  //    ⇒ ค้างไว้จนกว่าจะครบคู่ ไม่มีเงื่อนไขอื่นมาทำให้หายเองอีก (เจ้าของสั่ง 2026-08-20)
  //    เลิกใช้ 3 กติกาเดิมที่ทำให้ใบหาย/เด้งกลับเอง: เพดาน 30 วัน · ตรา runHandedAt · "ยังมีปุ่มให้กดไหม"
  //    ("ยังมีปุ่มไหม" ยังทำให้คนละคนเห็นรายการไม่เท่ากันด้วย เพราะปุ่มขึ้นตามสิทธิ์คนเปิดดู)
  //    未齐两项就一直留着; 取消原来的 30天上限 / runHandedAt / 「还有没有按钮」三条规则
  return sd >= RUN_CARRY_FROM;
}

function _inMeetingToday(p) { return !!_meetingSource(p); }

function _runNoProdNeed(p) {
  if (p?.orderType === "Stock") return "stock";
  if (String(p?.stages?.IV?.docNumber || "").trim() && !(p?.reopenForWork && !p?.soReleased)) return "iv";   // 🔓 ใบเปิดงานคืน (ออก IV ไปก่อนแต่งานยังไม่ทำ) ยังต้องผ่านรันงาน
  return "";
}

function _runRouteOf(p) {
  if (typeof _isBillOnly === "function" && _isBillOnly(p)) return "acct";   // 💰 เก็บเงินอย่างเดียว
  if (p?.noProduction) return p?.stepNeeded ? "purch" : "acct";             // ⏭ ติ๊กไว้ว่าไม่ต้องผ่านฝ่ายผลิต
  return "prod";
}

function _debtHasIV(p) { return !!(p.stages?.IV?.docNumber || "").trim(); }

function _debtHasBI(p) { return !!(p?.stages?.BI?.docNumber || "").trim(); }

function _billAcceptedByHuman(p) {
  if (!p || !p.billingAccepted) return false;
  const who = String(p.billingAcceptedBy || "").trim();
  if (!who) return false;
  return !(typeof _isSystemUpdater === "function" && _isSystemUpdater(who));
}

function _gotPaid(p) {
  if (!p) return false;
  if (String(p.stages?.PAID?.docNumber || "").trim()) return true;
  if (p.status === "paid") return true;
  const st = p.stages?.PAID || {};
  return !!String(st.paidDate || "").trim() || Number(st.paidAmount) > 0;
}

function _debtHasRE(p) { return _gotPaid(p); }

function _debtLeftToCollect(p) {
  if (!p) return false;
  if (_debtOwed(p) > 0.5) return true;   // เหลือยอดค้างจริง = ต้องตาม · 还有余额
  //    ⚠️ ยอดงานว่าง **และยังไม่มีเงินเข้าสักบาท** ⇒ ยังไม่รู้ว่าต้องเก็บเท่าไร → คาไว้ให้ไปเติมยอด
  //       (ถ้ามีเงินเข้าแล้วแต่ยอดงานว่าง แปลว่าเป็นใบเก่าที่กรอกไม่ครบ ไม่ใช่หนี้ใหม่ ⇒ ไม่ต้องดึงกลับเข้าการ์ด)
  return !(Number(p.value) > 0.5) && _debtGotAmt(p) <= 0.5;
}

function _debtStillChasing(p) {
  if (!p || p.status === "cancelled") return false;
  if (CLOSE_STATUSES.includes(String(p.closeStatus || "").trim())) return false;
  if (p.cancelPending || p.cancelCollect) return false;
  return _debtLeftToCollect(p);
}

function _debtPartPaidOpen(p) {
  if (!p || p.status === "paid") return false;
  return _debtGotAmt(p) > 0.5;
}

function _debtCardOK(p) {
  if (p.legalTrack) return false;   // ⚖️ 已交律师处理 → 移出普通追账卡, 只在管理层「待律师处理」卡 owner 2026-09-28
  return _debtStillChasing(p) && (!_debtHasRE(p) || _debtPartPaidOpen(p));
}

function _biMissing(p) {
  const m = [];
  const hd = k => !!String(p?.stages?.[k]?.docNumber || "").trim();
  const bi = p?.stages?.BI || {};
  if (!hd("IV")) m.push({ k: "iv", t: "ไม่มีเลข IV", z: "缺IV号" });                       // ① ปกติ BI ต้องมาหลัง IV
  if (!hd("BI")) m.push({ k: "bi", t: "ไม่มีเลขบิล BI", z: "缺BI号" });                    // ② สถานะบอกว่าวางบิลแล้ว แต่ไม่มีเลขไปอ้างกับลูกค้า
  if (!String(bi.dueDate || "").trim()) m.push({ k: "due", t: "ไม่มีวันครบกำหนดชำระ", z: "缺应收款日期" });   // ③ ไม่รู้จะไปเก็บวันไหน
  if (!(Number(bi.amount) > 0)) m.push({ k: "amt", t: "ไม่มียอดบิล", z: "缺账单金额" });    // ④ ยอดบนการ์ดเป็นยอด SO ไม่ใช่ยอดที่วางบิล
  if (!_billDocsReadyP(p)) m.push({ k: "doc", t: "เอกสารไม่ครบ (QT/PO/รูป/ใบส่งมอบ)", z: "资料不齐" });   // ⑤ เกณฑ์เดิมของระบบเอง
  if (typeof _isCrWait === "function" && _isCrWait(p)) m.push({ k: "cr", t: "รอออกใบลดหนี้ ยอดกำลังจะเปลี่ยน", z: "等开减账单" });   // ⑥ ยอดยังไม่นิ่ง
  return m;
}

function _biReady(p) { return _biMissing(p).length === 0; }

function _soDebtYr(p) {
  const iso = (typeof _soOpenDate === "function") ? _soOpenDate(p) : "";
  if (/^\d{4}-\d{2}/.test(iso)) return Number(iso.slice(0, 4));
  const dm = String(p?.docNumber || p?.stages?.SO?.docNumber || "").toUpperCase().match(/^[A-Z]{2}(\d{2})\d/);
  return dm ? (2500 + Number(dm[1]) - 543) : 0;
}

function _isIvBounce(p) {
  if (!p) return false;
  if (!(p.ivEverIssued || p.ivBounceManual)) return false;
  if (_capexAcct(p)) return false;   // ยังมีเลข IV/BI/RE อยู่ = อยู่ฝั่งบัญชีตามปกติ (เกณฑ์เดียวกับ isAcct ใน renderHomeTodos)
  return !p.closeStatus && p.status !== "cancelled" && !p.cancelPending;
}

function _ivbEver(p) { return !!(p && (p.ivEverIssued || p.ivBounceManual)); }

function _ivbDoneKind(p) {
  if (!p) return "";
  if (_gotPaid(p)) return "paid";
  if (p.status === "cancelled" || p.closeStatus === "ยกเลิก") return "cancel";
  return p.closeStatus ? "closed" : "";
}

function _ivbDoneAt(p) {
  const k = _ivbDoneKind(p); if (!k) return "";
  const st = (p.stages && p.stages.PAID) || {};
  const cand = k === "paid"
    ? [st.completedDate, st.paidDate, p.closedDate, p.cancelledAt]
    : [p.cancelledAt, p.closedDate, st.completedDate];
  for (const d of cand) { const iso = isoDate(d); if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso; }
  return "";
}

function _ivbInCard(p) {
  if (!_ivbEver(p)) return false;
  const k = _ivbDoneKind(p);
  return k ? (_ivbDoneAt(p) === _todayStr()) : true;
}

function _ivbDoneEver(p) { return _ivbEver(p) && !!_ivbDoneKind(p); }

function _soDebtBase(p) {
  if (!p || p.status === "cancelled" || p.closeStatus || p.cancelCollect || p.parkPending) return false;   // 🅿️ 取消可收(cancelCollect)/等待收款(parkPending)另有专卡, 不进追踪 (parkPending owner 2026-09-05)
  // 🧾 หมายเหตุ (มติที่ประชุมใหม่ 2026-07-30): งาน「เคยออก IV แล้วเด้งกลับ」ให้ "คาไว้ในการ์ดวางบิลเหมือนเดิม"
  //    ไม่ตัดออก — แต่ติดป้าย「ยกเลิก IV」ในแถวแทน (_ivVoidedTag) เพื่อให้รู้ว่าต้องรีบตาม SO ใบนี้เป็นพิเศษ
  //    新决议: 不从放单卡剔除, 改成在行内加「已作废IV」标签, 提醒要优先跟进
  if (_debtHasIV(p) || _debtHasRE(p)) return false;              // 开IV/收款了 → 不在业务SO追款
  if (typeof projectNeedsCapex === "function" && projectNeedsCapex(p)) return false;   // Capex单不重复
  const _t = (typeof _orderTypeOf === "function") ? _orderTypeOf(p) : (p.orderType || "SO");
  if (_t !== "SO" && _t !== "SN") return false;                  // 只追销售单(SO/SN), 不含 SS/SX/SF/库存
  if (p.debtChase) return true;                                  // 手动「加入追款」→ 一定进
  const installed = !!(p.stages?.STEP?.installApproved);         // 已安装好
  // 📅 时间线口径 (owner 2026-07-24): 佛历2569/6(=公历2026-06)之前的旧账全进; 之后要已安装才进
  const iso = (typeof _soOpenDate === "function") ? _soOpenDate(p) : "";   // 公历(isoDate已把佛历转公历)
  let yr = 0, mo = 0;
  if (/^\d{4}-\d{2}/.test(iso)) { yr = Number(iso.slice(0, 4)); mo = Number(iso.slice(5, 7)); }
  else { const dm = String(p.docNumber || p.stages?.SO?.docNumber || "").toUpperCase().match(/^[A-Z]{2}(\d{2})\d/); if (dm) yr = 2500 + Number(dm[1]) - 543; }   // 无日期→用单号佛历年(SO69=2569=2026)
  if (yr && yr < 2026) return true;                              // 2568(2025)及之前 → 全进
  if (yr === 2026 && mo && mo <= 5) return true;                 // 2026年1-5月 → 全进
  return installed;                                              // 2026年6月起 / 无法判定 → 要已安装
}

function _debtIvIso(p) { return isoDate(p.stages?.IV?.completedDate) || isoDate(p.stages?.IV?.startDate) || ""; }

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

function _debtOwed(p) {
  if (!p) return 0;
  const need = (typeof computeRERemaining === "function") ? computeRERemaining(p) : (Number(p.value) || 0);
  return Math.max(0, Math.round((need - _debtGotAmt(p)) * 100) / 100);
}

function _soDocYr(p) {
  const dm = String(p?.docNumber || p?.stages?.SO?.docNumber || "").toUpperCase().match(/^[A-Z]{2}(\d{2})\d/);
  return dm ? (2500 + Number(dm[1]) - 543) : 0;
}

function _biDocYr(p) {
  const dm = String(p?.stages?.BI?.docNumber || "").toUpperCase().replace(/[^A-Z0-9]/g, "").match(/^[A-Z]{0,2}(\d{2})\d{3}/);
  if (!dm) return 0;
  const n = Number(dm[1]);
  return n >= 50 ? (2500 + n - 543) : (2000 + n);   // 69 = พ.ศ.2569 → 2026 · เผื่อมีคนกรอกแบบ IV (26xxxxx) ก็ยังอ่านออก
}

function _ivDocYr(p) {
  const dm = String(p?.stages?.IV?.docNumber || "").toUpperCase().replace(/[^A-Z0-9]/g, "").match(/^[A-Z]{0,2}(\d{2})\d{3}/);
  if (!dm) return 0;
  const n = Number(dm[1]);
  return n >= 50 ? (2500 + n - 543) : (2000 + n);
}

function _debtIsNew(p) {
  const f = _debtForceOf(p);
  if (f) return f === "new";     // 🚧 คนกดเลือกเองว่าให้อยู่การ์ดไหน → ยึดตามที่กด ไม่ต้องเดาจากเลขที่/วันที่อีก · 人工指定优先
  // 🔢 按「单号」判定(号比日期可靠 — 日期有回填占位会错分卡; owner 2026-09-27) 顺序: BI号 → IV号 → SO号 → (都没号才)IV日期 → 开单年
  const biY = _biDocYr(p);
  if (biY) return biY >= 2026;   // 放单号: BI69→新 · BI68/67…→旧
  const ivY = _ivDocYr(p);
  if (ivY) return ivY >= 2026;   // IV号: IV26→新 · IV68/67/66→旧
  const docY = _soDocYr(p);
  if (docY) return docY >= 2026;   // SO号: SO69→新 · SO68/67→旧
  const iso = _debtIvIso(p);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return Number(iso.slice(0, 4)) >= 2026;   // 都没号才退回 IV日期
  const openY = (typeof _soDebtYr === "function") ? _soDebtYr(p) : 0;
  return openY >= 2026;
}

function _debtForceOf(p) { const v = String(p?.debtForce || ""); return (v === "old" || v === "new") ? v : ""; }

function _debtDueIso(p) {
  const d = isoDate(p?.stages?.BI?.dueDate);
  if (d) return d;
  // 📅 ยังไม่กำหนดวันครบชำระ → วันที่ออก BI + เครดิตลูกค้า (ตั้งไว้เท่าไรใช้เท่านั้น, ไม่ได้ตั้ง = 30 วันมาตรฐาน)
  //    没填应收款日期 → BI日期 + 客户账期(设了用设的,没设默认30天) — 与账期功能同一套逻辑(合并Ang PR#30)
  // 🆕 BI ไม่มีวันที่ → ใช้วันที่ IV แทนไปก่อน (เจ้าของสั่ง 2026-08-04: "ถ้า BI ไม่มีวันที่ ใส่ของ IV ไปก่อน")
  //    เดิมใบที่ไม่มีวัน BI จะไม่มีวันครบกำหนดเลย → ตกไปกอง「ยังไม่กำหนด」ไม่มีสี ไม่มีเดือน ตามไม่ได้
  //    BI没日期 → 退用IV日期 (原来这种单完全没有到期日, 掉进「未定」桶跟不了)
  const bi = isoDate(p?.stages?.BI?.completedDate) || isoDate(p?.stages?.BI?.startDate) || _debtIvIso(p);
  if (/^\d{4}-\d{2}-\d{2}$/.test(bi || "")) {
    const cust = (typeof findCustomerByCode === "function") ? findCustomerByCode(p?.customerCode) : null;
    const cd = (typeof _creditDaysOf === "function" ? _creditDaysOf(cust) : 0) || 30;
    return (typeof _addDays === "function") ? _addDays(bi, cd) : "";
  }
  return "";
}

function _isSystemUpdater(name) {
  const s = String(name || "").trim();
  if (!s) return true;   // 空/未知 = 不算
  return /auto[-_ ]?install|^auto[-_]|claude|hongta\s*display|central|ระบบ|system/i.test(s) || /^หงต๋า/i.test(s);
}

function _dwInScope(p) {
  if (!p || p.status === "cancelled" || p.closeStatus) return false;
  // 🚫 ใบที่กำลังจะยกเลิก / ยกเลิกไปแล้วแต่ยังเก็บเงินได้ — ไม่ใช่หนี้ที่บัญชีต้องไล่ตาม (อั้งเคาะ 2026-08-08)
  //    `cancelPending` = รอสะสาง/รอออก CN → มีการ์ด ⏳ a-cancelpending ของตัวเอง
  //    `cancelCollect` = ยกเลิกแล้วแต่เก็บเงินได้ → มีการ์ด ⏳ a-park / s-cancelcollect ของตัวเอง
  //    ⚠️ ทุกการ์ดสถานะตัด 2 ตัวนี้ออกที่ `ok()` อยู่แล้ว การ์ดนี้เป็นที่เดียวที่ลืมตัด ⇒ ใบรอยกเลิกโผล่ให้ตามหนี้
  //    待取消/取消可收 都有各自的卡, 不是会计要追的债; 其它卡在 ok() 早就排除了, 只有本卡漏掉
  if (p.cancelPending || p.cancelCollect) return false;
  // 🧾 การ์ดฝั่งบัญชี = ขั้นตามหนี้ของบัญชี ⇒ **ต้องมีเลขที่ใบกำกับ IV จริงเท่านั้น** (อั้งเคาะ 2026-08-08)
  //    🐞 ของเดิมรับ `|| p.debtChase` ด้วย — แต่ `debtChase` เป็นธง「เพิ่มเข้าติดตามด้วยมือ」ที่ใช้ร่วมกัน
  //       กับการ์ดฝ่ายขาย `_soDebtBase` ซึ่งไล่ตามใบที่ **ยังไม่มี IV** เป็นงานหลัก
  //       ⇒ ฝ่ายขายกด 📌 บนใบที่มีแต่ SO ใบนั้นเด้งเข้าการ์ดบัญชีไปด้วยทันที ทั้งที่ยังวางบิลไม่ได้
  //    ✅ ไม่ต้องแตะปุ่ม 📌 / `_soDebtBase` เลย — ฝ่ายขายยังใช้ธงนี้กับการ์ดตัวเองได้เหมือนเดิม
  //    会计卡只收「已开IV」的单: debtChase 是业务卡的手动加入标记, 不能当会计卡的入场券
  // 🔄 อั้งเคาะใหม่ 2026-08-10: ตัวตั้งคือ **เลขบิล BI** ไม่ใช่ IV
  //    「มีเลข BI = วางบิลแล้ว = เป็นหนี้ต้องตาม」· ไม่มีเลข IV = แค่ยังไม่ได้กรอก ⇒ ติดป้ายบอกไปเติม ไม่ใช่เหตุให้ตกการ์ด
  //    ตาราง 4 ช่องที่อั้งวางไว้: IV+BI → การ์ดหนี้ · BI มี IV ไม่มี → การ์ดหนี้ + ป้ายให้เติม
  //                              IV มี BI ไม่มี → 📤 ออก IV รอวางบิล · ไม่มีทั้งคู่ → ฝั่ง SO ฝ่ายขาย
  //    新口径: 以BI号为准(有BI=已放单=应收); 缺IV只是没填, 挂标签提醒补, 不踢出卡
  if (!_debtHasBI(p)) return false;
  // 💵 รับเงินมาบางส่วนแล้วแต่ยังเหลือยอด = ยังต้องตามต่อ (อั้งเคาะ 2026-08-07)
  //    🐞 ของเดิมตัดด้วย _debtHasRE ล้วน ๆ แต่ `_gotPaid` เป็นจริงทันทีที่ paidAmount > 0 (เท่าไรก็ได้)
  //       ⇒ ใบที่ลูกค้าจ่ายมา 200,000 จาก 840,000 **หลุดออกจากการ์ดหนี้ทั้งใบ** ทั้งที่ยังค้างอีก 640,000
  //    ⚠️ แก้เฉพาะการ์ดนี้ **ไม่แตะ `_gotPaid`** (ใช้กันทั้งระบบ: การ์ด RE / ปิดงานอัตโนมัติ / a-bi)
  //       การ์ด 📌 a-debt กับ 📅 a-debt-month ยังใช้เกณฑ์เดิม ⇒ ใบจ่ายบางส่วนจะเห็นเฉพาะการ์ดนี้ก่อน
  //       จะขยายไปทั้งระบบต้องให้คุณเจสซี่เคาะ (กระทบยอดรวมลูกหนี้ทุกการ์ด)
  //    收了部分款但还有余额 = 还要追; 只改本卡, 不动 _gotPaid
  //    🆕 2026-09-02: ตัด `!_debtHasRE(p) ||` ทิ้ง เหลือเงื่อนไขเดียวคือ「ยังเหลือยอดค้าง」
  //       เดิมใบที่ยอดค้างเป็น 0 แต่ธง PAID ไม่ติด (ลดหนี้เต็มยอด / มัดจำเต็มยอด) ยังหลุดเข้าการ์ดมาได้
  //       ใบที่จ่ายบางส่วนยังอยู่เหมือนเดิม เพราะยอดค้างยังมากกว่า 0 · 只看「还有没有余额」
  return _debtLeftToCollect(p);
}

function _debtDaysSince(iso) { const d = String(iso || "").slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null; const t = Date.parse(d + "T00:00:00Z"); if (isNaN(t)) return null; return Math.max(0, Math.floor((Date.now() - t) / 86400000)); }

function _blRec(c) { return c && c.blacklist && c.blacklist.on ? c.blacklist : null; }

function _blCustomers() { return (customers || []).filter(c => _blRec(c)); }

function _blMatch(p, c) {
  const code = String(c.customerCode || "").trim(), nm = String(custName(c) || "").trim();
  return !!((code && String(p.customerCode || "").trim() === code) || (nm && String(p.customer || "").trim() === nm));
}

function _blCardItems(P) {
  const bl = _blCustomers(); if (!bl.length) return [];
  return P.filter(p => p.status !== "cancelled" && _dwInScope(p) && _debtOwed(p) > 0.5 && bl.some(c => _blMatch(p, c)));
}

function _whtRows(p) {
  const out = [];
  ["AI", "PAID"].forEach(k => {
    const st = (p && p.stages && p.stages[k]) || {};
    const arr = Array.isArray(st.payments) ? st.payments : null;
    if (arr && arr.length) {
      arr.forEach((r, i) => {
        const w = Number(r.wht) || 0;
        if (r.whtOn === false || w <= 0) return;   // งวดที่ลูกค้าไม่ได้หัก → ไม่ต้องรอใบหัก · 没扣就不用等凭证
        const url = String(r.whtDocUrl || "").trim(), noScan = r.whtDocNoScan === true;
        out.push({ stage: k, idx: i, date: _ymd(r.date), gross: Number(r.gross) || 0, wht: _r2(w), whtNum: String(r.whtNum || "").trim(), reNum: String(r.reNum || "").trim(), url, noScan, got: !!url || noScan, legacy: false });
      });
    } else if ((Number(st.whtAmount) || 0) > 0) {
      // งานเก่ายังไม่ได้แบ่งงวด — เก็บไฟล์/เครื่องหมายไว้ที่ระดับขั้นตอน (ไม่แปลงโครงสร้างเป็น payments[] เอง)
      const url = String(st.whtDocUrl || "").trim(), noScan = st.whtDocNoScan === true;
      out.push({ stage: k, idx: 0, date: _ymd(st.paidDate), gross: Number(st.paidAmount) || 0, wht: _r2(Number(st.whtAmount) || 0), whtNum: String(st.whtNumber || "").trim(), reNum: String(st.docNumber || "").trim(), url, noScan, got: !!url || noScan, legacy: true });
    }
  });
  return out;
}

function _whtSortCmp(a, b) {
  const wa = (a && a.wait), wb = (b && b.wait);
  if (wa == null && wb == null) return 0;
  if (wa == null) return -1;
  if (wb == null) return 1;
  return wb - wa;
}

function _docReqSatisfied(p) {
  if (!p.docReqDate) return true;
  if (p.docReqType === "po") return p.poStatus === "have" || !!String(p.poNumber || "").trim();
  if (p.docReqType === "photo") return !!(p.hasPhoto || p.cmHasPhoto || /https?:\/\//.test(String(p.photoUrl || "")));
  return false;   // "อื่นๆ"/ไม่ระบุ → ผู้ใช้เคลียร์วันที่เองเมื่อได้แล้ว · 其它/未指定→用户自行清日期
}

function _debtNotDue(p) { const d = _debtDueIso(p); return /^\d{4}-\d{2}-\d{2}$/.test(d) && d > _todayStr(); }

function _debtInNewPool(p) { return _debtIsNew(p) && _debtCardOK(p) && (_debtHasBI(p) || _debtForceOf(p) === "new"); }

const RUSH_LEAD_DAYS = { metal: 5, sticker: 2 };

const RUSH_KINDS = {
  metal:   { emoji: "🔩", label: "อักษรโลหะ · 金属字", c: "#b45309", bg: "#fef3c7" },
  sticker: { emoji: "🏷", label: "สติกเกอร์ · 贴纸",   c: "#1d4ed8", bg: "#dbeafe" },
};

function _rushKind(p) { return RUSH_KINDS[p?.rushKind] ? p.rushKind : "metal"; }

function _rushOrderIso(p) {
  const s = String(isoDate(p?.startDate || "")).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const r = String(_orderRefDate(p) || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(r) ? r : "";
}

function _rushInstallIso(p) {
  const s = String(isoDate(effectiveInstallDate(p) || _curInstallDate(p) || "")).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

function _rushDayDiff(a, b) {
  const s = String(a || "").slice(0, 10), e = String(b || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) return null;
  const t1 = Date.parse(s + "T00:00:00Z"), t2 = Date.parse(e + "T00:00:00Z");
  if (isNaN(t1) || isNaN(t2)) return null;
  return Math.round((t2 - t1) / 86400000);
}

function _rushLeadDays(p) { return _rushDayDiff(_rushOrderIso(p), _rushInstallIso(p)); }

function _rushLimit(p) { const n = RUSH_LEAD_DAYS[_rushKind(p)]; return typeof n === "number" ? n : 5; }

function _rushIsRush(p) { const n = _rushLeadDays(p); return n != null && n >= 0 && n <= _rushLimit(p); }

const AUTO_RUSH_FROM = "2026-08-21";

function _rushAutoOn(p) {
  if (p?.rushFlag != null) return false;   // เคยติ๊ก/เคยเอาออก = คนตัดสินแล้ว ไม่ auto ทับ · 人已决定过, 不覆盖
  if (!_rushIsRush(p)) return false;
  return _rushInstallIso(p) >= AUTO_RUSH_FROM;
}

function _rushInCard(p) { return !_rushCancelled(p) && (!!p.rushFlag || _rushAutoOn(p) || p?.rushApproval === "pending"); }

function _rushDaysLeft(p) { return _rushDayDiff(_todayStr(), _rushInstallIso(p)); }

function _rushCancelled(p) { return !!(p?.status === "cancelled" || p?.closeStatus === "ยกเลิก" || p?.cancelPending); }

function _rushDone(p) { return !_rushCancelled(p) && !!(p?.closeStatus || p?.stages?.STEP?.installApproved); }

function _apCanViewAll() {
  if (typeof _isPaulEmail === "function" && _isPaulEmail()) return false;
  return permIsAdmin() || _apCanFixErr();
}

const _apNotPaul = f => () => !((typeof _isPaulEmail === "function") && _isPaulEmail()) && f();

const _apCapStrict = k => currentUser?.profile?.perms?.caps?.[k] === true;

function _apAmountCell(p, e) {
  if (!e) return "";
  const m = _soEditAmounts(p, e); if (!m) return "";
  const fmt = n => "฿" + (Number(n) || 0).toLocaleString();
  const up = m.diffPre >= 0;
  const box = (bg, fg, lbl, val, w, extra) => `<span style="display:inline-block;background:${bg};color:${fg};border-radius:6px;padding:2px 7px;font-weight:700;white-space:nowrap;text-align:right;min-width:${w}px;${extra || ""}"><span style="font-size:9px;font-weight:600;opacity:.75;display:block;line-height:1;text-align:left;">${lbl}</span>${val}</span>`;
  // 🧾 ตัวห้อยใต้กล่อง = ยอด**รวม VAT** ของกล่องนั้น ๆ (อั้งสั่ง 2026-09-01 ให้เห็นรวม VAT ครบทุกยอด ไม่ใช่บรรทัดเดียวรวม ๆ)
  //    ใบไม่มี VAT ไม่ต้องมีตัวห้อย (เลขจะซ้ำกับตัวใหญ่เปล่า ๆ) — ขึ้นป้ายบอกว่าไม่มี VAT แทน
  //    每个框下面挂自己的含税金额(小灰字); 不含税单不挂, 改成一句说明
  const sub = t => m.noVat ? "" : `<div style="font-size:9.5px;font-weight:700;color:#94a3b8;text-align:right;margin-top:2px;white-space:nowrap;line-height:1.2;">${t}</div>`;
  const stack = (b, s) => `<span style="display:inline-block;vertical-align:top;">${b}${s}</span>`;
  const arrow = `<span style="color:#94a3b8;font-weight:800;padding-top:9px;">→</span>`;
  return `<span style="display:inline-flex;align-items:flex-start;gap:5px;font-size:11px;">
    ${stack(box("#f1f5f9", "#475569", "เดิม · 原", fmt(m.oldPre), 92), sub("รวม VAT " + fmt(m.oldIncl)))}${arrow}
    ${stack(up ? box("#f0fdf4", "#15803d", "เพิ่ม · 增", "+" + m.diffPre.toLocaleString(), 62, "border:1px solid #bbf7d0;")
                : box("#fef2f2", "#b91c1c", "ลด · 减", "−" + Math.abs(m.diffPre).toLocaleString(), 62, "border:1px solid #fecaca;"),
            sub((up ? "+" : "−") + fmt(Math.abs(m.diffIncl))))}${arrow}
    ${stack(box("#0d9488", "#fff", e.kind === "fixerror" ? "ที่ถูกต้อง · 正确" : "เหลือ · 改后", fmt(m.newPre), 84, "font-size:12px;"), sub(fmt(m.newIncl)))}
  </span>${m.noVat ? `<div style="font-size:10px;color:#94a3b8;margin-top:3px;white-space:nowrap;">🧾 ใบนี้ไม่มี VAT · 本单不含税 — ก่อน VAT = รวม VAT</div>` : ""}`;
}

function _apAmountNote(e) {
  const reason = ((e && e.reason) || "").trim();
  return reason ? escapeHTML(reason) : `<span style="color:#cbd5e1;">—</span>`;
}

function _apCancelAmount(p) {
  const incl = Number(p.value) || 0;
  if (!incl) return `<span style="color:#cbd5e1;">—</span>`;
  const pre = _preVatOf(p, incl), noVat = _recNoVat(p);
  return `<span style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;border-radius:6px;padding:2px 8px;font-weight:800;white-space:nowrap;display:inline-block;text-align:right;min-width:100px;"><span style="font-size:9px;font-weight:600;opacity:.75;display:block;line-height:1;text-align:left;">ก่อน VAT · 税前</span>฿${pre.toLocaleString()}</span>
  <div style="font-size:9.5px;font-weight:700;color:#94a3b8;margin-top:2px;white-space:nowrap;line-height:1.2;text-align:right;width:100px;">${noVat ? "🧾 ไม่มี VAT·不含税" : `รวม VAT ฿${incl.toLocaleString()}`}</div>`;
}

function _apCancelWho(p) {
  const who = (p.cancelPendingBy || "").trim(), at = (p.cancelPendingAt || "").slice(0, 10);
  if (!who && !at) return `<span style="color:#cbd5e1;">—</span>`;
  return `${who ? escapeHTML(who) : ""}${who && at ? "<br>" : ""}${at ? `<span style="color:#94a3b8;">${escapeHTML(at)}</span>` : ""}`;
}

function _apCanFixErr() {
  return permIsAdmin() || _apCapStrict("editAmount")
    || (typeof SO_AMOUNT_EDITOR_EMAILS !== "undefined" && SO_AMOUNT_EDITOR_EMAILS.map(x => x.toLowerCase()).includes((currentUser?.email || "").toLowerCase()));
}

function _approvalTypes() {
  const ok = p => !p.closeStatus && p.status !== "cancelled";
  const hd = (p, k) => !!String(p.stages?.[k]?.docNumber || "").trim();
  const oe = p => (typeof soOpenEdit === "function") ? soOpenEdit(p) : null;
  return [
    { key: "qt", emoji: "📋", title: "อนุมัติใบเสนอราคา QT · 批准报价单", who: "ผู้จัดการขาย / คุณพอล · 业务经理/Paul",
      // 👁 คุณพอลก็เห็น/อนุมัติได้ด้วย (owner 2026-09-28: ให้พอลเห็นหน้าที่ยังไม่อนุมัติ QT) — เอา _apNotPaul ออก + ใส่พอลชัด ๆ
      can: () => permIsAdmin() || _isQtApproverEmail() || (typeof _isPaulEmail === "function" && _isPaulEmail())
        || (!QT_APPROVER_EMAILS.length && (_inDept("ผู้บริหาร") || _apCapStrict("editAllOrders"))),   // 📋 ปักหมุดคุณแน็ค (ยังไม่ใส่อีเมล = กติกาเดิม)
      // 📋 เดิมขึ้นเฉพาะใบที่ "อัปไฟล์ QT แล้ว" ⇒ ใบที่ยังไม่ได้แนบไฟล์ไม่โผล่หน้านี้เลย คุณพอลไม่เห็นว่าต้องตรวจ
      //    เจ้าของสั่ง 2026-08-04: ตั้งแต่ 4/8/69 ทุกใบต้องผ่านการตรวจ → ใบที่ยังไม่อนุมัติต้องขึ้นหน้านี้ด้วย แม้ยังไม่มีไฟล์ QT
      //    原来只列「已上传QT文件」的单, 没传文件的单 Paul 在审批台看不到 → 加上「还没批准的新单」
      pending: p => ok(p) && !["SX", "SF", "SS", "Stock"].includes(p.orderType) && ((p.qtDocUrl || "").trim() || _runKeepUnapproved(p)) && !p.qtApproved && !p.qtRejected && !p.soReleased && !hd(p, "IV") && !hd(p, "BI") && !hd(p, "SO") && !/^(?:SO|SN|SX|SF|SS)\d/i.test(String(p.docNumber || "").trim()) && !(typeof _isOldByNumber === "function" && _isOldByNumber(p)),   // 🕰 旧号单(QT67/68)不进 + 🆕 已开单号(有SO号/docNumber是SO/SN/SX/SF/SS = 单已开, QT阶段早过)不再等批 (owner 2026-09-28) + 🛠 SX维修/SF免费/SS看现场(无价格) 不需QT审批→按orderType排除 + 📦 Stock库存入库不走QT审批(内部记录直接进库存监控, 出库发放时才审批 owner 2026-10-12) (owner 2026-10-07)
      extraCols: [   // 📅 owner 2026-11-02「列表增加QT日期/安装日期/SO/SO日期」好一张张看着审
        { h: "📅 วันที่ QT · QT日期", w: "100px", cell: p => _apDateCell((p.stages && p.stages.QT && p.stages.QT.startDate) || p.startDate) },
        { h: "🔧 วันติดตั้ง · 安装日期", w: "100px", cell: p => _apDateCell(p.installDate || p.deliveryDate) },
        { h: "SO · SO号", w: "110px", cell: p => { const s = String((p.stages && p.stages.SO && p.stages.SO.docNumber) || "").trim(); return s ? `<b>${escapeHTML(s)}</b>` : `<span style="color:#cbd5e1;">—</span>`; } },
        { h: "📅 วันที่ SO · SO日期", w: "100px", cell: p => _apDateCell(p.stages && p.stages.SO && p.stages.SO.startDate) },
      ],
      what: () => "ตรวจใบเสนอราคา · 核对报价单", approve: "qt", reject: "qt" },
    // 🚦 批准开SO — 三种情况(没PO A/B · 签报价免押金 · 暂行全部)合成一张卡, 每行标「缺什么」(owner 2026-09-15「窗口太多太晕, 一个就好, 缺什么审什么」)
    //    ⚠️ 排除已送生产/已开IV·BI/条件退回的单 — 那些已经在做了, 不该再卡在「批开SO」(owner「批开SO不该有已在生产的单」); 也顺手消掉与其它卡的重复
    //    批准动作按原因自动路由: qtnodep→免押金(客户级) 其它→普通批准 (见 _apApprove 的 opengate-any)
    { key: "opengate", emoji: "🚦", title: "อนุมัติเปิด SO · 批准开SO(缺什么审什么)", who: "เจ้าของ / คุณพอล · 老板/Paul",
      can: () => (typeof _ogCanApproveOpen === "function") && _ogCanApproveOpen(),
      pending: p => ok(p)
        && !p.soReleased && !p.condReturnActive && !hd(p, "IV") && !hd(p, "BI")   // 🚫 已在生产/会计/条件退回的不算(已过开单阶段)
        && (
          // 🆕 主流程: 已批报价单(qtApproved)、还没开SO号的新单 → Paul批准开SO(不管PO); 批了(openSoApproved)留卡等开号, 填了SO号(有号)自动离开去跑单 (owner 2026-10-07)
          // 🚦 方案A(owner 2026-10-24): OG_SENDSO_FROM 起必须先按「申请SO」(qtSentToOpenSO)才进队列; 之前批的(含今天)用日期保护照旧进, 不断流
          (p.qtApproved && !_hasSoNo(p) && _ogIsNewFlow(p) && p.openGate?.status !== "rejected" && !(typeof _isOldByNumber === "function" && _isOldByNumber(p)) && (p.qtSentToOpenSO || String(p.qtApprovedAt || "").slice(0, 10) < OG_SENDSO_FROM))
          // ⏳ 没PO特殊通道 A/B/qtnodep/allso(开SO时触发, 保留) + 🛠 SX/SF(service)
          || ((typeof _ogPending === "function") && _ogPending(p)
            && ((["A", "B", "qtnodep"].includes(p.openGate?.reason) && !_ogCompliant(p)) || (p.openGate?.reason === "allso" && _ogAllsoDated(p)) || (p.openGate?.reason === "service" && !p.ogOpened)))
        ),
      what: p => { const r = String(p.openGate?.reason || ""), g = p.openGate || {}; if (!((typeof _ogPending === "function") && _ogPending(p)) && p.qtApproved && !_hasSoNo(p)) return p.openSoApproved ? "✅ อนุมัติแล้ว รอเปิด SO · 已批准·等开SO号(填SO号→按保存 就进跑单)" : (p.isSupplement ? "➕ ใบงานเพิ่ม(เสริม) รอคุณพอลยืนยันยอด · 增补单·等Paul确认金额" : "⏳ รออนุมัติเปิด SO · 等Paul批准开SO(所有QT都要批)"); const lbl = r === "A" ? "❗ ไม่มี PO — สัญญาเซ็นเอกสารกลับ·没PO·承诺补签回(A)" : r === "B" ? "❗ ไม่มี PO — ให้ PO ใน 7 วัน·没PO·7天内补PO(B)" : r === "qtnodep" ? "📝 ใช้ใบเสนอราคาเซ็นกลับ·签报价单免押金(Paul定此客户要不要押金)" : r === "allso" ? "🚦 โหมดชั่วคราว·暂行:全部SO都要批" : r === "service" ? ("🛠 " + (p.orderType === "SF" ? "SF 免费单" : "SX 维修") + "·批准放行(有号, 批了直接去跑单)") : "เปิด SO·开SO"; return lbl + (g.note && !String(g.note).includes("暂行") ? " — " + String(g.note).slice(0, 40) : ""); },
      whatW: "320px", approve: "opengate-any", reject: "opengate" },
    // 📦 批准库存拿去用(出库) — 库存要领走用, 要 Paul/老板批准 (owner 2026-10-12「出库要加审批」)
    { key: "stockuse", emoji: "📦", title: "อนุมัติเอาสต๊อกไปใช้(ออกสต๊อก) · 批准库存拿去用(出库)", who: "เจ้าของ / คุณพอล · 老板/Paul",
      can: () => permIsAdmin() || (typeof isPaulApprover === "function" && isPaulApprover()),
      pending: p => ok(p) && p.orderType === "Stock" && p.stockUsePending && !p.stockReleased,
      what: p => "📦 ขอเอาไปใช้·申请拿去用" + (p.stockUseReqDate ? " (" + p.stockUseReqDate + ")" : "") + (p.stockContent ? " — " + String(p.stockContent).slice(0, 30) : "") + (p.stockUseReqBy ? " · " + (typeof _nickName === "function" ? _nickName(p.stockUseReqBy) : String(p.stockUseReqBy).slice(0, 14)) : ""),
      whatW: "320px", approve: "stockuse", reject: "stockuse" },
    // 📦 批准试用库存(派工时某项改用旧库存) — 要 Paul/老板批, 显示库存号 (owner 2026-10-20)
    { key: "oldstock", emoji: "📦", title: "อนุมัติใช้สต็อกเก่า · 批准试用库存", who: "เจ้าของ / คุณพอล · 老板/Paul",
      can: () => permIsAdmin() || (typeof isPaulApprover === "function" && isPaulApprover()),
      pending: p => ok(p) && Array.isArray(p.qtItems) && p.qtItems.some(it => it && it.oldStock && it.oldStock.use && it.oldStock.status === "pending"),
      what: p => { const L = (p.qtItems || []).filter(it => it && it.oldStock && it.oldStock.use && it.oldStock.status === "pending"); return "📦 " + L.map(it => "เลขสต็อก·库存号 " + escapeHTML(String(it.oldStock.no || "—")) + (it.oldStock.mode === "nowork" ? " · ไม่ต้องผลิต不用生产" : " · มีขั้นตอน要工序")).join(" | ").slice(0, 160); },
      whatW: "340px", approve: "oldstock", reject: "oldstock" },
    { key: "soedit-addcost", emoji: "💰", title: "อนุมัติแก้ยอดเงิน เพิ่ม/ลด (แก้ SO) · 批准改金额(增/减)", who: "คุณพอล · Paul",
      can: () => (typeof isPaulApprover === "function") && isPaulApprover(),
      pending: p => { const e = ok(p) && oe(p); return !!(e && e.kind === "addcost" && !e.paulOK); },
      what: () => "แก้ยอดเงิน เพิ่ม/ลด · 改金额(增/减)", approve: "soedit-addcost", reject: "soedit",
      moneyCol: "ยอดเงิน <b>ก่อน VAT</b> เดิม → ปรับ → เหลือ · 金额(税前)", moneyW: "340px", money: p => _apAmountCell(p, oe(p)),
      noteCol: "เหตุผล · 原因", note: p => _apAmountNote(oe(p)) },
    { key: "soedit-fixerr", emoji: "🔤", title: "อนุมัติแก้ยอด SO (กรอกผิด) · 批准改金额(输入错误)", who: "ผู้มีสิทธิ์แก้ยอด · กุ้ง",
      can: _apNotPaul(() => _apCanFixErr()),   // 🔤 กองของคุณกุ้ง — คุณพอลไม่ต้องเห็น
      pending: p => { const e = ok(p) && oe(p); return !!(e && e.kind === "fixerror" && !e.amountOK); },
      what: () => "แก้ยอดกรอกผิด · 改错误金额", approve: "soedit-fixerr", reject: "soedit",
      moneyCol: "ยอดเงิน <b>ก่อน VAT</b> เดิม → ที่ถูกต้อง · 金额(税前)", moneyW: "340px", money: p => _apAmountCell(p, oe(p)),
      noteCol: "เหตุผล · 原因", note: p => _apAmountNote(oe(p)) },
    { key: "soedit-normal", emoji: "🔧", title: "อนุมัติแก้ SO ทั่วไป · 批准一般修改SO", who: "ฝ่ายผลิต · 生产部",
      can: _apNotPaul(() => (typeof isProductionStaff === "function") && isProductionStaff()),
      pending: p => { const e = ok(p) && oe(p); return !!(e && (e.kind === "normal") && !e.prodOK); },
      what: () => "แก้ SO ทั่วไป · 一般修改", approve: "soedit-normal", reject: "soedit" },
    // 🔁 批准「再去一次」(SX维修多次进场) — owner 2026-10-06「要Paul先批准才放行再去」
    { key: "revisit", emoji: "🔁", title: "อนุมัติไปอีกรอบ (ซ่อม SX) · 批准再去一次(SX维修)", who: "คุณพอล · Paul",
      can: () => (typeof isPaulApprover === "function") && isPaulApprover(),
      pending: p => p.status !== "cancelled" && !!p.revisitPending,
      what: p => { const q = p.revisitReq || {}; return `🔁 ไปอีกรอบ ครั้งที่ ${q.seq || ""}${q.date ? " (" + (typeof displayDate === "function" ? displayDate(q.date) : q.date) + ")" : ""}${q.note ? " · " + escapeHTML(String(q.note).slice(0, 40)) : ""} · 再去一次(第${q.seq || ""}次进场)`; },
      approve: "revisit", reject: "revisit" },
    { key: "variation", emoji: "🧩", title: "อนุมัติรายการเพิ่ม/ลด (แก้ SO) · 批准增减项目", who: "คุณพอล · Paul",
      can: () => (typeof isPaulApprover === "function") && isPaulApprover(),
      pending: p => { const v = ok(p) && (typeof _varOpen === "function") && _varOpen(p); return !!v; },
      what: p => { const v = _varOpen(p); if (!v) return "รายการเพิ่ม/ลด · 增减项目"; const src = v.status === "editpending" && v.proposed ? v.proposed : v; return (src.sign < 0 ? "➖ ลด·减 " : "➕ เพิ่ม·增 ") + String(src.desc || "").slice(0, 40); }, whatW: "260px",
      approve: "variation", reject: "variation",
      moneyCol: "ยอด <b>ก่อน VAT</b> · 金额(税前)", moneyW: "150px",
      money: p => { const v = _varOpen(p); if (!v) return "—"; const src = v.status === "editpending" && v.proposed ? v.proposed : v; return _varHasAmount(src) ? `${src.sign < 0 ? "−" : "+"}฿${Math.abs(Number(src.amountPre)).toLocaleString()}` : `<span style="color:#dc2626;">待补价·ยังไม่เติม</span>`; },
      noteCol: "หลักฐาน·证据 / ขั้น·环节", note: p => { const v = _varOpen(p); if (!v) return ""; const n = (v.evidenceUrls || []).length; const stg = v.status === "fillpending" ? " 💰批价格·并入总价" : v.status === "editpending" ? " ✎批改动" : " 📌批成立"; return `🖼${n} · ${escapeHTML(String(v.createdBy || ""))}${stg}`; } },
    { key: "instdate", emoji: "🔁", title: "อนุมัติเลื่อนวันติดตั้ง · 批准改安装日期", who: "ฝ่ายขาย · 业务",
      can: _apNotPaul(() => (typeof _canDecideInstDate === "function") && _canDecideInstDate()),
      pending: p => ok(p) && p.installDateReqNew,
      what: p => `→ ${displayDate(p.installDateReqNew)}`, approve: "instdate", reject: "instdate" },
    // 🗑 ถอด「ปล่อยเข้าผลิต (รันงาน)」ออกแล้ว 1/8/2569 — เจ้าของยกเลิกด่านนี้ไปตั้งแต่ 16/7
    //    กด「ออกใบสั่งผลิต」= ปล่อยให้อัตโนมัติทันที (app.js: btn-prod-sheet) → ไม่มีใครต้องกดอนุมัติอีก
    //    ปุ่มปล่อย/ยกเลิกปล่อย/ข้ามฝ่ายผลิต ในฟอร์มใบงานยังอยู่ครบ (btn-so-release / btn-so-skip-prod / btn-so-release-undo)
    { key: "billaccept", emoji: "📥", title: "รับงานวางบิล · 接受放单", who: "ฝ่ายบัญชี · 会计",
      can: _apNotPaul(() => permIsAdmin() || _apCapStrict("acceptBilling")
        || _inDept("ฝ่ายบัญชี")
        || (typeof ACCOUNTING_ACCEPT_EMAILS !== "undefined" && ACCOUNTING_ACCEPT_EMAILS.map(x => x.toLowerCase()).includes((currentUser?.email || "").toLowerCase()))),   // 📥 เฉพาะฝ่ายบัญชี
      pending: p => ok(p) && p.billReplyResult === "approved" && !p.billingAccepted && !hd(p, "IV"),
      what: p => { const d = String(p.billReplyResultAt || "").slice(0, 10); const by = String(p.billReplyResultBy || "").trim(); return "รับเรื่องวางบิล·接受放单" + (d ? ` · 📤 ขายส่งมา·业务交来 ${d}${by ? " (" + by + ")" : ""}` : ""); }, whatW: "300px", approve: "billaccept", reject: null },
    { key: "condreturn", emoji: "📋", title: "ยืนยันเงื่อนไขตีกลับ · 确认退回条件", who: "ฝ่ายขาย · 业务",
      can: _apNotPaul(() => permIsAdmin() || _inAnyDept(["ฝ่ายขาย", "ผู้บริหาร"])),   // 📋 เฉพาะฝ่ายขาย
      pending: p => ok(p) && p.condReturnActive,
      what: p => { const cs = (p.condReturns || []).filter(c => c && c.reason); const rd = String(p.condReturnAt || "").slice(0, 10); const dp = rd ? `↩ ตีกลับ·退回 ${rd} · ` : ""; const st = p.condHandledByBiz ? "✅ ฝ่ายขายจัดการแล้ว รอผลิตรับ·业务已处理·待生产接收 · " : ""; if (!cs.length) return st + dp + "ยืนยันเงื่อนไข · 确认退回条件"; const done = cs.filter(c => c.done).length; const txt = cs.map(c => c.reason).join(" / "); return `${st}${dp}📋 ${txt.slice(0, 60)}${txt.length > 60 ? "…" : ""} (${done}/${cs.length} ยืนยัน·已确认)`; }, whatW: "330px",
      // ↩ 退回人 + 日期(生产是谁退回的·哪天) — owner 2026-09-16
      noteCol: "ผู้ตีกลับ(ผลิต) · 退回人 / 日期", noteW: "150px",
      note: p => { const by = String(p.condReturnBy || "").trim(); const dt = String(p.condReturnAt || "").slice(0, 10); if (!by && !dt) return '<span style="color:#cbd5e1;">—</span>'; return '↩ <b style="color:#b91c1c;white-space:nowrap;">' + escapeHTML(by || "—") + '</b>' + (dt ? '<br><span style="color:#94a3b8;font-size:10px;">' + escapeHTML(dt) + '</span>' : ""); },
      approve: null, reject: null, openOnly: true },
    { key: "cancelso", emoji: "🚫", title: "อนุมัติยกเลิก SO (รอยกเลิก) · 批准取消SO(待取消)", who: "คุณพอล · Paul",
      can: () => (typeof isPaulApprover === "function") && isPaulApprover(),
      pending: p => (!p.closeStatus && p.cancelPending && cancelNeedsPaul(p) && !p.cancelApproved)   // ⏳ 还没批: 等Paul批
        || (p.cancelApproved && p.expCancelNeeded && !p.expCancelDone),   // 🗑 已批取消/坏账 + Kung还没在Express取消 → 留卡给Kung点, 不要消失 (owner 2026-10-17; 去掉"要有IV/BI"闸: 坏账单在Express开过票但系统常没录IV/BI号, 如SO6702314, 一律给Kung确认)
      what: p => (p.cancelApproved && p.expCancelNeeded && !p.expCancelDone) ? "✅ อนุมัติแล้ว — รอ กุ้ง ยกเลิกใน Express · 已批准·等Kung在Express取消" : ((p.cancelPendingReason || "").trim() || "ยกเลิก SO · 取消SO"), approve: "cancelso", reject: "cancelso",
      whatW: "250px",
      moneyCol: "ยอดที่ยกเลิก <b>ก่อน VAT</b> · 取消金额(税前)", moneyW: "175px", money: p => _apCancelAmount(p),
      noteCol: "ขอโดย · 申请人", note: p => _apCancelWho(p) },
  ];
}

function _apDateCell(d) {
  const s = String(d || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return `<span style="color:#cbd5e1;">—</span>`;
  return `<span style="font-size:11px;color:#334155;white-space:nowrap;">${(typeof displayDate === "function") ? displayDate(s) : s}</span>`;
}

const _isSrFloat = p => !!(p && p.srOnly);

function _svcDoneList(list) {
  return (list || []).filter(p => ["SS", "SX", "SF"].includes(p.orderType)
    && !!p.closeStatus && p.closeStatus !== "ยกเลิก" && p.status !== "cancelled");
}

const _CLAUDE_FIXLOG = [
  { card: "设计文件档案(p-design)", date: "2026-09-14", issue: "全局排除BI/SR, 误删1183张真SO", cause: "把只该针对43张账务stub的规则, 套到了整个档案", fix: "改成只排「没有真SO/SN号」的stub, 真SO全保留", ver: "5.730", status: "已修·owner纠正" },
  { card: "设计文件档案(p-design)", date: "2026-09-15", issue: "点开设计档案卡崩溃/卡住进不去(.slice报错)", cause: "加SX/SS/SF按soReleasedAt归档, 但有10张单该字段是Timestamp对象, isoDate没处理→.slice崩", fix: "isoDate 加固: Timestamp/Date对象先转ISO字符串, 绝不返回原对象", ver: "5.740", status: "已修" },
  { card: "设计文件档案(p-design)", date: "2026-09-15", issue: "2568/2566老单被错日期塞进2569年", cause: "档案按日期字段分年, 但SO6601726 soDate存成错日期2026-10-17、SO6802330无soDate退用startDate2026 → 归错年", fix: "分年改以单号年份(SO68→2568)为权威, 日期年份和单号不一致就按单号年归", ver: "5.741", status: "已修·owner发现" },
  { card: "Capex卡(会计/业务)", date: "2026-09-14", issue: "报数说会计卡会变73, 实际是91", cause: "拿几天前导出的旧文件估算, 没查实时系统", fix: "改用实时脚本核对后才报数", ver: "5.731", status: "已修" },
  { card: "Capex卡(会计/业务)", date: "2026-09-14", issue: "两卡拆分后仍重叠19张", cause: "capexForceTrack 绕过了会计卡的排除逻辑", fix: "业务卡也排除 capexForceTrack", ver: "5.732", status: "已修" },
  { card: "派工对账 / Capex", date: "2026-09-14", issue: "把 SX 维修单当成 SO 销售单「前缀写错」(想当然)", cause: "对账忽略前缀按纯数字配; 实际 SX≠SO 是两张不同的单", fix: "对账一律按完整单号(带前缀)配", ver: "—", status: "已修·owner纠正" },
  { card: "送生产(soReleased)", date: "2026-09-14", issue: "Paul批准送生产后, 单被编辑冲回「未送生产」(8张卡住)", cause: "普通编辑保存把 soReleased 写回 false", fix: "保存禁止把已送生产降级(加锁)+ 修复8张", ver: "5.734", status: "已修" },
  { card: "业务·全部单/已安装待放单", date: "2026-09-14", issue: "父卡总和 ≠ 子卡相加(差42)", cause: "改了Capex子卡的排除, 忘了改连着的父卡", fix: "源头_wonHand统一排除 + 内建「对账自检」自动报警", ver: "5.735/736", status: "已修" },
  { card: "业务·全部单/已安装待放单", date: "2026-09-14", issue: "父卡 ≠ 子卡再差 +1(自检抓到)", cause: "收钱增补单(billOnly)在全部单里, 子卡却排除它", fix: "_wonHand 排除 billOnly(它归会计线)", ver: "5.737", status: "已修" },
  { card: "业务·追踪待放单 / 曾开IV弹回", date: "2026-09-17", issue: "同一张单同时在「追踪待放单/追款/Capex」和「曾开IV又回SO」卡(重复计数, 先171后又120)", cause: "「曾开IV又回SO」是独立一张卡, 和追踪/追款/Capex卡收录口径交叉 → 同一单两边都算", fix: "①新增「跨卡重复检测」永久盯; ②owner决定作废「曾开IV又回SO」卡→单并入正常追踪卡(带🧾已作废IV标签提醒要重开IV), 不再单独成卡; debtForce人工移入会计的归会计不进业务", ver: "5.763→5.765", status: "已修·owner「有没有重复」查出并拍板作废该卡" },
  { card: "会计Capex / 追款(旧账·按月)", date: "2026-09-17", issue: "1张(SO6700095)同时在会计Capex卡和追款旧账卡", cause: "会计追款卡漏排Capex; 该单needsCapex+IV被作废(没IV号)+有BI → 同时满足a-capex(没IV就收)和a-debt(有BI就收)", fix: "a-debt/a-debt-month 加 `!_capexCardOpen(p)`(已在会计Capex卡的不再进追款; 正常有IV的Capex不在Capex卡→照留追款, 不受影响)", ver: "5.766", status: "已修·跨卡重复检测抓出最后1张" },
  { card: "采购·填安装费(pu-fill)", date: "2026-09-17", issue: "已装完的单(SO6901018)采购卡里找不到, 没法录安装费/送采购付款", cause: "采购卡(待排/填费/已排)都要求「生产已收 且 还没装完」; 该单跳过生产直接标安装完成→掉出所有采购卡=夹缝(全库117张)", fix: "pu-fill 放宽: 也收「已装完 但 漏排师傅/漏填安装费」的单(原有逻辑不动, 只多收); 补费→去周结算, 标自装→移出", ver: "5.768", status: "已修·owner「采购找不到这张单」" },
];

function _canDecideInstDate() { return permIsAdmin() || isPaulApprover() || _inAnyDept(["ฝ่ายขาย", "ผู้บริหาร"]); }

function _curInstallDate(p) { return p?.installDate || p?.stages?.STEP?.startDate || ""; }

function _instAssigns(p) {
  if (Array.isArray(p?.installAssignments) && p.installAssignments.length) return p.installAssignments;
  if (p?.installerId || Number(p?.installPrice) > 0 || Number(p?.installExtraCost) > 0) {   // 🔁 งานเก่า: แปลงจาก field เดี่ยว
    return [{ id: "legacy", installerId: p.installerId || "", installerName: p.installerName || "",
      price: Math.max(0, (Number(p.installPrice) || 0) - (Number(p.installDeduct) || 0)), extraCost: Number(p.installExtraCost) || 0,   // 💸 扣款(整改是外包商错)从原款里减 (owner 2026-09-14)
      deduct: Number(p.installDeduct) || 0,
      settled: !!p.installSettled, settledAt: p.installSettledAt || "", settledBy: p.installSettledBy || "", batchId: p.installBatchId || "",
      paid: !!p.installPaid, paidAt: p.installPaidAt || "", paidBy: p.installPaidBy || "" }];
  }
  return [];
}

function _instCostSum(items) { return Array.isArray(items) ? items.reduce((s, c) => s + (Number(c?.amount) || 0), 0) : 0; }

function _instBaseAmt(a) { if (a?.free) return 0; return (Number(a?.price) || 0) + (Number(a?.extraCost) || 0) + _instCostSum(a?.costItems); }

function _instAsgAmt(a) { if (a?.free) return 0; return Math.max(0, _instBaseAmt(a) - (Number(a?.discount) || 0)); }

function _instPayable(a) { return (_instAsgAmt(a) > 0) || !!(a && a.free); }

function _instNeedsPay(a) { return _instPayable(a); }

function _ptdOf(p) {
  const d = (p && typeof p.purchDocs === "object" && p.purchDocs) ? p.purchDocs : {};
  const one = x => (x && typeof x === "object") ? x : {};
  return { taxInv: one(d.taxInv), receipt: one(d.receipt), vendor: String(d.vendor || ""), note: String(d.note || "") };
}

function _ptdGot(p, k) { return !!_ptdOf(p)[k].got; }

function _ptdNA(p, k) { return !!_ptdOf(p)[k].na; }

function _ptdResolved(p, k) { return _ptdGot(p, k) || _ptdNA(p, k); }

function _ptdBothGot(p) { return _ptdResolved(p, "taxInv") && _ptdResolved(p, "receipt"); }

function _ptdDirectPaid(p) {
  const asg = _instAssigns(p);
  if (asg.some(a => a.settled || a.paid)) return true;
  if (asg.some(a => _instAsgAmt(a) > 0)) return false;   // ⏳ ยังมีค่าช่างค้างส่งบัญชี = ยังไม่ถึงรอบจ่ายของงานนี้
  return !!p?.stages?.STEP?.installApproved;
}

function _ptdAmt(p) {
  // 🧾 只算「供应商直付费用」(installOtherCosts) — 师傅安装费不用追税票(师傅不开票) (owner 2026-09-27); 原来把师傅费也算进来→师傅费单误进卡, 现剔除
  return _ptdDirectPaid(p) ? _instCostSum(p?.installOtherCosts) : 0;
}

function _ptdNeedDoc(p) { return !!p && _ptdAmt(p) > 0; }

function _ptdInCard(p) {
  if (!p || p.status === "cancelled" || p.cancelPending) return false;   // 🚫 ยกเลิก/รอยกเลิก = ทางออกสำรองของแถว
  const d = _ptdOf(p);
  const rec = x => !!(x.got || x.na || String(x.no || "").trim() || String(x.date || "").trim() || String(x.url || "").trim());
  if (rec(d.taxInv) || rec(d.receipt) || d.vendor.trim()) return true;   // 🧷 มีข้อมูลที่คนกรอกแล้ว ห้ามหายเอง
  return _ptdNeedDoc(p);
}

const PRODNO_GATE_FROM = "2026-09-10";

function _payHasFee(p) { try { return (typeof _instAssigns === "function") && _instAssigns(p).some(a => !a.settled && !a.paid && _instNeedsPay(a)); } catch (e) { return false; } }

function _payReleased(p) {
  if (p?.payToPurch) return true;
  const ia = String(p?.stages?.STEP?.installApprovedAt || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}/.test(ia) && ia < PRODNO_GATE_FROM;
}

function _sitePhotoUrls(p) {
  const fileUrls = Array.isArray(p?.files)
    ? p.files.filter(f => f?.tags?.site).map(f => f.url)
    : [];
  return [...new Set([...fileUrls, p?.photoUrl].flatMap(url => _viewImgUrls(url || "")))];
}

function _linkedSurveyPhotoUrls(p) {
  if (!p || p.orderType === "SS") return new Set();
  const ss = (projects || []).find(x => x?.orderType === "SS" && (
    (p.linkedSSId && x.id === p.linkedSSId) ||
    (p.linkedSS && x.docNumber === p.linkedSS) ||
    (p.id && x.linkedSOId === p.id) ||
    (p.docNumber && x.linkedSO === p.docNumber)
  ));
  return new Set(ss ? _sitePhotoUrls(ss) : []);
}

function _installSitePhotoUrls(p) {
  if (p?.orderType === "SS") return [];
  const surveyUrls = _linkedSurveyPhotoUrls(p);
  return _sitePhotoUrls(p).filter(url => !surveyUrls.has(url));
}

function _hasInstallPhoto(p) { return _installSitePhotoUrls(p).length > 0; }

function _nickName(s) {
  const raw = String(s || "").trim(); if (!raw) return "";
  const u = (typeof _userByOwnerName === "function") ? _userByOwnerName(raw) : null;
  if (u) return (u.nickname || "").trim() || [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || raw;
  const m = raw.match(/\(([^)]+)\)\s*$/); if (m) return m[1].trim();       // "全名 (小名)" → 小名
  return raw.includes("@") ? raw.split("@")[0] : raw;                       // 邮箱 → @前
}

function _osInPurch(it) {
  const o = it && it.outsource;
  if (!(o && o.active) || o.paid) return false;
  return o.route === "purch" || ((o.route || "design") === "design" && o.sentToSub);
}

function _osPurchHas(p) { return Array.isArray(p?.qtItems) && p.qtItems.some(_osInPurch); }

function _crewOf(p) { const v = String(p?.installCrew || "").trim(); return (v === "inhouse" || v === "outside") ? v : ""; }

function _crewIsInhouse(p) { return _crewOf(p) === "inhouse"; }

function _crewHideFromPurch(p) {
  if (!_crewIsInhouse(p)) return false;
  // 💸 มีค่าช่างต้องจ่าย (>0) ก็ห้ามซ่อน — กันกรณีติดป้ายช่างบริษัทผิด แต่จริง ๆ ใช้ช่างนอก (เช่น SO6901297 ช่างโต ฿1,000) · 有师傅费的不隐藏(防选错)
  return !_instAssigns(p).some(a => a.settled || a.paid || (Number(a.paidAmount) || 0) > 0 || _instAsgAmt(a) > 0);
}

function _crewPending(p) {
  if (!p?.stepNeeded || !p?.productionReceived || _crewOf(p)) return false;
  if (p.stages?.STEP?.installApproved) return false;
  if (p.installerId || _instAssigns(p).length) return false;
  return true;
}

function _crewToPurch(p) { return !_crewIsInhouse(p) && !_crewPending(p) && !_retAway(p); }

function _purchRoutedByProd(p) {
  if (_crewIsInhouse(p) || _retAway(p)) return false;
  return _crewOf(p) === "outside" || !!p.installerId || _instAssigns(p).length > 0 || !!p.sentToPurchArrangeProd;
}

function _purchReturnPending(p) {
  const returnedAt = (Array.isArray(p?.returns) ? p.returns : []).reduce((latest, r) => {
    const at = r?.to === "ฝ่ายผลิต/หน้างาน" ? Date.parse(r.at) : NaN;
    return Number.isFinite(at) ? Math.max(latest, at) : latest;
  }, 0);
  if (!returnedAt) return false;
  const sentAt = p.sentToPurchArrangeProd ? (Date.parse(p.sentToPurchArrangeAt) || 0) : 0;
  const crewAt = _crewOf(p) === "outside" ? (Date.parse(p.installCrewAt) || 0) : 0;
  return Math.max(sentAt, crewAt) <= returnedAt;   // 最后一次送采购/选外包 ≤ 退回时间 = 还没重送 → 暂不进采购
}

function _retAway(p) { const r = String(p?.returnedTo || "").trim(); return (!!r && r !== "ฝ่ายจัดซื้อ") || _purchReturnPending(p); }

function _prodStageDone(p) { return !!(p?.stages?.STEP?.installApproved) || !!p?.prodManualDone; }

function _biBadMovedNote(pool) {
  try {
    const hd = (p, k) => !!String(p?.stages?.[k]?.docNumber || "").trim();
    const moved = (pool || []).filter(p => !_gotPaid(p) && !hd(p, "BI") && /วางบิลแล้ว/.test(p.statusText || ""));
    if (!moved.length) return "";
    const withIv = moved.filter(p => hd(p, "IV")), noIv = moved.filter(p => !hd(p, "IV"));
    const money = arr => "฿" + Math.round(arr.reduce((s, p) => s + _debtOwed(p), 0)).toLocaleString();
    const line = (n, arr, to, why) => arr.length
      ? `<div style="margin-top:2px;">${n} <b>${arr.length}</b> ใบ·单 <span class="js-amt">${money(arr)}</span> → <b>${to}</b> <span style="color:#a16207;">(${why})</span></div>` : "";
    return `<div style="font-size:11px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:7px;padding:7px 10px;margin-bottom:7px;line-height:1.6;">
        🔎 <b>กติกาใหม่: 「วางบิลแล้ว」ต้องมีเลขบิล BI จริง</b> — ใบที่มีแต่ข้อความสถานะ ไม่นับว่าวางบิล จึงย้ายออกจากกองนี้
        ${line("→", withIv, "📤 ออก IV รอวางบิล", "มีเลข IV แล้ว รอแค่วางบิล")}
        ${line("→", noIv, "🧾 รอออก IV", "ไม่มีเลข IV และไม่มีเลข BI เลย ต้องออก IV ก่อน")}
        <div style="color:#a16207;margin-top:3px;">ทั้งหมดยังอยู่ในฝ่ายบัญชีเหมือนเดิม ไม่ได้หายไปไหน · 都还在会计手上, 只是换卡</div>
      </div>`;
  } catch (e) { return ""; }
}

const _srIsPending = p => !!(p?.stages?.SR?.pending) && (Number(p?.stages?.SR?.amount) || 0) > 0;

const _srCreditLeft = p => {
  if (!_srIsPending(p)) return 0;
  const left = (Number(p?.stages?.SR?.amount) || 0) - (Number(p?.stages?.SR?.appliedAmount) || 0);
  return Math.round(left * 100) / 100 > 0.009 ? Math.round(left * 100) / 100 : 0;
};

const _srApplied = p => _srIsPending(p) && _srCreditLeft(p) <= 0;

const _drIsPending = p => !!(p?.stages?.DR?.pending) && (Number(p?.stages?.DR?.amount) || 0) > 0;

const _drChargeLeft = p => {
  if (!_drIsPending(p)) return 0;
  const left = (Number(p?.stages?.DR?.amount) || 0) - (Number(p?.stages?.DR?.appliedAmount) || 0);
  return Math.round(left * 100) / 100 > 0.009 ? Math.round(left * 100) / 100 : 0;
};

const _drApplied = p => _drIsPending(p) && _drChargeLeft(p) <= 0;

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

function _crItems(p) { const a = Array.isArray(p?.qtItems) ? p.qtItems : []; return a.filter(x => x && (x.crFlag || String(x.crNote || "").trim())); }

function _crTotal(p) { return _crItems(p).reduce((s, x) => s + (Number(x.amount) || 0), 0); }

function _isCrWait(p) {
  if (!p || p.crWaitCleared) return false;
  if (p.status === "cancelled" || p.closeStatus) return false;
  if (String(p?.stages?.SR?.docNumber || "").trim()) return false;
  return !!(p.crWaitManual || _crItems(p).length);
}

function _crWaitRow(p) {
  const its = _crItems(p);
  const tot = _crTotal(p);
  return {
    id: p.id, _src: "job", manual: !!p.crWaitManual,
    iv: String(p?.stages?.IV?.docNumber || "").trim(),
    so: docLabel(p), customer: p.customer || "",
    amount: tot, value: tot, inSystem: true,
    _crLines: its.map(x => (String(x.desc || "").trim() || "ระบุเป็นข้อความ·文字说明") + (String(x.crNote || "").trim() ? " · " + String(x.crNote).trim() : "")),
  };
}

const QT_APPROVER_EMAILS = ["snaxsoso157@gmail.com"];

function _isQtApproverEmail() {
  return QT_APPROVER_EMAILS.map(x => (x || "").toLowerCase()).includes((currentUser?.email || "").toLowerCase());
}

function cancelNeedsPaul(p) { return ((p && p.cancelKind) || "edit") === "cancelso"; }

const _isBillOnly = p => !!(p && p.isSupplement && p.billOnly);

const _r2 = n => Math.round(n * 100) / 100;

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

function _orderTypeOf(p) {
  if (p.orderType) return p.orderType;
  const dn = String(p.docNumber || p.stages?.SO?.docNumber || "").toUpperCase().trim();
  for (const t of ["SN", "SX", "SF", "SS"]) if (dn.startsWith(t)) return t;
  if (dn.startsWith("STOCK")) return "Stock";
  return "SO";
}

var pettyReqs = [], pettyLedger = [], pettyCfg = {};

function _pcCap(k) { return currentUser?.profile?.perms?.caps?.[k] === true; }

function _pcIsOwner() { return permIsAdmin() || ((typeof isPaulApprover === "function") && isPaulApprover()); }

function _pcIsPay() { return permIsAdmin() || _pcCap("pettyPay"); }

function _pcIsDoc() { return _pcIsPay() || _pcCap("pettyDoc"); }

function _pcIsHead() { return _pcCap("pettyApprove"); }

function _pcMyDept() { return String(currentUser?.profile?.department || "").trim(); }

function _pcHeadsOf(r) {
  const dept = String(r?.dept || "").trim();
  return (allUsers || []).filter(u => u && u.uid !== r.uid && !u.resigned && u.perms?.caps?.pettyApprove === true && String(u.department || "").trim() === dept && dept);
}

function _pcNeedOwner(r) { return !_pcHeadsOf(r).length; }

function _pcCanApprove(r) {
  if (!r || !currentUser || r.uid === currentUser.uid) return false;   // ห้ามอนุมัติใบตัวเอง · 不能批自己的单
  if (r.status === "owner") return _pcIsOwner();
  if (r.status !== "head" && r.status !== "diffHead") return false;
  if (_pcIsOwner()) return true;   // ผู้บริหารอนุมัติแทนได้เสมอ · 老板/Paul 随时可代批
  if (r.approverUid) return r.approverUid === currentUser.uid;   // 👤 บัญชีเลือกผู้อนุมัติไว้ → เฉพาะคนนั้น
  if (r.approverLinkId) return false;   // 🔗 ใบจากลิงก์ที่มีลิงก์อนุมัติ → หัวหน้าฝ่ายนั้นกดในลิงก์ · 链接单由链接审批人批
  return _pcIsHead() && _pcMyDept() !== "" && _pcMyDept() === String(r.dept || "").trim();
}

function _pcMyApprovals() {
  return (pettyReqs || []).filter(r => {
    if (!_pcCanApprove(r)) return false;
    if (r.status === "owner") return true;
    if (r.approverUid) return r.approverUid === currentUser?.uid;   // 👤 ใบที่บัญชีเลือกผู้อนุมัติ → ขึ้นกองของคนนั้นเท่านั้น
    if (r.approverLinkId && _pcLinkAlive(r.approverLinkId)) return false;   // 🔗 รอหัวหน้าฝ่ายนั้นกดในลิงก์อนุมัติ (ผู้บริหารกดแทนได้จาก 📋 ใบทั้งหมด) · 等链接审批人 — ลิงก์ถูกปิด → ขึ้นกองผู้บริหารแทน
    if (_pcIsOwner() && !(_pcIsHead() && _pcMyDept() === String(r.dept || "").trim())) return _pcNeedOwner(r);
    return true;
  });
}

function _pcPayTodo() { return _pcIsPay() ? (pettyReqs || []).filter(r => r.status === "pay" || r.status === "diff" || r.status === "change") : []; }

function _pcHubItems() { try { return _pcMyApprovals().concat(_pcPayTodo(), _pcBatchTodo()); } catch (e) { return []; } }

var pettyBatches = [], unsubPettyBatches = null;

function _pcBatchTodo() {
  return (pettyBatches || []).filter(b => (b.status === "review" && _pcIsOwner()) || (b.status === "approved" && _pcIsDoc()));
}

var pettyLinks = [], unsubPettyLinks = null, _pcShotCache = {}, _pcHydrateT = 0;

function _pcLink(id) { return (pettyLinks || []).find(l => l.id === id) || null; }

function _pcLinkAlive(id) { const l = _pcLink(id); return !(pettyLinks || []).length || (!!l && l.active !== false); }

  currentUser = ctx.currentUser; projects = ctx.projects || []; customers = ctx.customers || []; groups = ctx.groups || [];
  allUsers = ctx.allUsers || []; creditNoteWait = ctx.creditNoteWait || [];
  // 👁 Department preview: honour `ctx.viewDept` the same way Testing `_setViewDept` sets `_impDept` / `_impFloor`
  //    and rewrites `profile.department`. viewAllPages is cleared so an admin preview does not leak every row.
  _impDept = ""; _realDept = null; _viewKey = ""; _impFloor = false;
  const __vk = ctx.viewDept || "";
  if (__vk === "floor") { _impDept = "ฝ่ายผลิต/หน้างาน"; _impFloor = true; _viewKey = "floor"; }
  else if (__vk) {
    const __map = { sales: "ฝ่ายขาย", purchasing: "ฝ่ายจัดซื้อ", production: "ฝ่ายผลิต/หน้างาน", accounting: "ฝ่ายบัญชี", design: "ฝ่ายออกแบบ", it: "ฝ่ายไอที" };
    _impDept = __map[__vk] || "";
    _viewKey = _impDept ? __vk : "";
  }
  if (_impDept && currentUser) {
    const profile = { ...(currentUser.profile || {}), department: _impDept };
    const perms = { ...(profile.perms || {}) };
    const caps = { ...(perms.caps || {}), viewAllPages: false };
    if (_impFloor) caps.floorOnly = true;
    profile.perms = { ...perms, caps };
    currentUser = { ...currentUser, profile };
  }

  projects.sort((a, b) => { const da = isoDate(a.startDate) || ""; const db_ = isoDate(b.startDate) || ""; if (!da && !db_) return 0; if (!da) return 1; if (!db_) return -1; return db_.localeCompare(da); });
  const __core = (srcList) => {
const _fy = $("dash-filter-year")?.value || "", _fm = $("dash-filter-month")?.value || "", _fo = $("dash-filter-owner")?.value || "";
const _P = Array.isArray(srcList) ? srcList : ((_fy || _fm || _fo) ? projects.filter(p => passYearMonth(p, _fy, _fm) && (!_fo || (p.primaryOwner || "").trim() === _fo)) : projects);
try {
    const _sysBox = $("sys-total-banner");
    // 🔒 ฝ่ายผลิต/ออกแบบ/จัดซื้อ ไม่ต้องเห็นภาพรวมทั้งบริษัท (เจ้าของสั่ง 2026-08-04)
    //    การ์ดนี้นับจาก `projects` ทั้งก้อน ไม่ผ่าน _deptVisible() ⇒ เดิมทุกคนเห็นยอดงานทั้งบริษัท
    //    ใช้เกณฑ์เดียวกับการซ่อนยอดเงิน (canSeeAmount) — แผนกที่ห้ามเห็นเงิน ก็ไม่ต้องเห็นยอดรวมทั้งบริษัท
    //    生产/设计/采购不显示全公司总览卡(本卡直接统计全量, 不走部门可见性)
    if (_sysBox && !canSeeAmount()) _sysBox.innerHTML = "";
    else if (_sysBox) {
      const _sysAct = projects.filter(p => !p.closeStatus && p.status !== "cancelled");
      const _sysAmt = _sysAct.reduce((s, p) => s + (Number(p.value) || 0), 0);
      const _sysClosed = projects.filter(p => p.closeStatus || p.status === "cancelled").length;
      _sysBox.innerHTML = `<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;border:2px solid #1e3a8a;background:linear-gradient(135deg,#eff6ff,#faf5ff);border-radius:14px;padding:13px 20px;">
        <span style="font-size:30px;line-height:1;">🏢</span>
        <div style="flex:1 1 200px;min-width:180px;">
          <div style="font-size:13.5px;font-weight:800;color:#1e3a8a;">งานทั้งหมดในระบบ (กำลังดำเนินการ) · 系统总单(处理中)</div>
          <div style="font-size:11px;color:#64748b;">ทั้งบริษัท ไม่รวมงานที่ปิด/ยกเลิก · 全公司 · 不含已结案/已取消</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:32px;font-weight:900;color:#0f172a;line-height:1;">${_sysAct.length.toLocaleString()}<span style="font-size:14px;font-weight:600;color:#64748b;"> ใบ·单</span></div>
          <div class="js-amt" style="font-size:13px;color:#475569;font-weight:600;">฿${_sysAmt.toLocaleString(undefined,{maximumFractionDigits:0})}</div>
        </div>
        <div style="text-align:right;border-left:1px solid #cbd5e1;padding-left:16px;">
          <div style="font-size:11px;color:#94a3b8;">ปิดงานแล้ว·已结案/取消</div>
          <div style="font-size:18px;font-weight:700;color:#94a3b8;">${_sysClosed.toLocaleString()}</div>
        </div>
      </div>`;
    }
  } catch (e) {}
const ok = p => !p.closeStatus && p.status !== "cancelled" && !p.cancelPending;
const hd = (p, k) => !!String(p.stages?.[k]?.docNumber || "").trim();
const isAcct = p => p.billingAccepted || hd(p, "IV") || hd(p, "BI") || hd(p, "PAID") || p.status === "paid" || _gotPaid(p);
const isProd = p => p.soReleased && !p.prodHandoffReceived && !p.condReturnActive && p.returnedTo !== "ฝ่ายขาย" && !isAcct(p) && !_isBillOnly(p);
const _ivBounce = p => _isIvBounce(p);
// Summary + department view: only build the rows that board will show (ROW_CUT + mine).
const __needDep = (dep) => {
  if (!ctx.summaryOnly || !__vk) return true;
  const cut = {
    purchasing: ["meeting", "approval", "purchasing"],
    production: ["meeting", "approval", "production"],
    floor: ["meeting", "approval", "production"],
    design: ["meeting", "approval", "production"],
    sales: ["meeting", "approval", "sales", "production", "accounting"],
    accounting: ["meeting", "approval", "accounting"],
    it: ["meeting", "approval"],
    management: ["meeting", "approval", "management"],
  }[__vk];
  return !cut || cut.includes(dep);
};
const _ivbView = __needDep("sales") ? _P.filter(_ivbInCard) : [];
const _ivbDone = __needDep("sales") ? _P.filter(_ivbDoneEver).sort((a, b) => String(_ivbDoneAt(b)).localeCompare(String(_ivbDoneAt(a)))) : [];
const allSales = __needDep("sales") ? _P.filter(p => ok(p) && !isAcct(p) && !isProd(p) && p.orderType !== "Stock" && !p.cancelCollect) : [];
const allProd  = __needDep("production") ? _P.filter(p => ok(p) && p.orderType !== "SS" && (isProd(p) || (p.orderType === "Stock" && !p.stockReleased))) : [];
const allAcct  = __needDep("accounting") ? _P.filter(p => ok(p) && isAcct(p)) : [];
const _meetingAll = __needDep("meeting") ? projects.filter(p => _inMeetingToday(p)) : [];
const _meetingActive = _meetingAll;
const _meetingDone = [];
const _apSeeAll = _apCanViewAll();
const _apGroups = __needDep("approval") ? _approvalTypes().map(t => ({ ...t, items: projects.filter(t.pending) })) : [];
const _apVisible = __needDep("approval");
const _apFlat = _apGroups.flatMap(g => g.items);
const _whtOkJob = p => p.status !== "cancelled" && p.closeStatus !== "ยกเลิก" && !p.cancelPending;
const _whtFlatAll = [];
if (__needDep("sales") || __needDep("accounting")) {
  projects.forEach(p => { if (!_whtOkJob(p)) return; _whtRows(p).forEach(r => _whtFlatAll.push({ p, r, wait: r.got ? null : _debtDaysSince(r.date) })); });
}
const _whtFlatWait = _whtFlatAll.filter(x => !x.r.got).sort(_whtSortCmp);
const _whtFlatGot = _whtFlatAll.filter(x => x.r.got).sort((a, b) => String(b.r.date || "").localeCompare(String(a.r.date || "")));
const _whtJobsOf = f => { const seen = new Set(), out = []; f.forEach(x => { if (!seen.has(x.p.id)) { seen.add(x.p.id); out.push(x.p); } }); return out; };
const _whtSumOf = f => _r2(f.reduce((s, x) => s + x.r.wht, 0));
const defs = {
    meeting: __needDep("meeting") ? [
      { key: "meeting-today", emoji: "🏃", title: "รันงานวันนี้ · 今日跑单", color: "#7c3aed", reason: false, meetingToday: true, items: _meetingActive, doneItems: _meetingDone },
    ] : [],
    approval: (_apVisible ? [
      { key: "approval-hub", emoji: "🖊️", title: "รออนุมัติ · 待审批", color: "#0d9488", reason: false, approvalHub: true, groups: _apGroups, items: _apFlat, tileItems: _apFlat.concat((typeof _pcHubItems === "function") ? _pcHubItems() : []) },   // 💵 นับใบเงินสดย่อยที่ฉันต้องกดด้วย (ไม่เพิ่มการ์ด) · 备用金计入审批台
    ] : []),
    // 📧 「客户已回复·待跟进」(mail-follow)卡已取消 (owner 2026-09-14「不准」) — 数据源自邮件读取, 而 mailIngest 已停用(settings/mailIngest.enabled=false)→ 显示过时数据; 恢复邮件功能后再考虑重开 (_mailOpenFindings 函数保留未删)
    sales: !__needDep("sales") ? [] : (() => {
      // 🎯 业务手里的成交单主流程 (互斥, 划分「全部单」): 业务处理中(SO) → 待协调安装 → 已安装待放单 (相加=全部单)
      //    QT(报价没SO)=没成交, 不算业务单 → 第三排; 送生产部/生产完成=生产部在做还没接收 → 第二排; 都不计入全部单 · owner 2026-07-31
      const _isQtOnly = p => _ogIsSoSn(p) && !_hasSoNo(p);   // 📋 只报价、还没开SO = SO/SN型且没SO号。⚠按"有没有SO号"判, 不靠 currentStage(没SO号的单 currentStage 常是PO/STEP/IV→旧版几乎永不匹配, owner 2026-10-24「这张卡没工作」) SX/SF/SS不算QT
      const _atProd = p => ok(p) && p.orderType !== "Stock" && p.soReleased && !p.productionReceived && !p.productionDone && !p.prodHandoffReceived && !p.condReturnActive && !p.cancelCollect && !isAcct(p) && p.returnedTo !== "ฝ่ายผลิต/หน้างาน" && p.returnedTo !== "ฝ่ายขาย";   // 🏭 已送生产部·还没被接收 · 🚫 退回业务的不算"已送生产"(回业务手了)→ 落到卡业务 (owner 2026-09-07)
      const _salesStage = p => {
        if (p.stages?.STEP?.installApproved && !p.billingAccepted) return "billwait";   // 已安装(含Capex)→都进「已安装待放单」总卡, 下面再拆普通2569/2569前/Capex (owner 2026-09-07)
        if (p.prodHandoffReceived) return "install";                                    // 已从生产接收回来, 待协调安装
        if (_atProd(p)) return "atprod";                                                // 已送生产部/生产中 (业务在跟)
        if (typeof _soDebtBase === "function" && _soDebtBase(p)) return "billwait";      // 🧾 已进入放单环节(追踪待放单) → 待放单, 不再留业务处理中 (owner 2026-07-31)
        return "inhand";                                                                 // 业务处理中(SO在业务手): 报价确认/缺资料/缺PO 等, 还没到放单
      };
      // 💼 全部单 = 业务的成交单 = allSales(去报价QT) + 已送生产部/生产中; 只有「生产完成·等业务接收」不算(生产部的)
      // 📤 打钩安装完成 = 默认前面(生产/接收)都过了 → 一律纳入成交单池, 保证流到「待放单/追踪待放单」卡, 不管前置标记齐不齐/用哪种方式打的钩 (owner 2026-08-06)
      const _wonHand = (() => {
        const raw = allSales.filter(p => !_isQtOnly(p)).concat(_P.filter(_atProd)).concat(_P.filter(p => ok(p) && p.stages?.STEP?.installApproved && !isAcct(p)));
        const seen = new Set(); return raw.filter(p => { if (["SX", "SF", "SS"].includes(p.orderType)) return false;
          // 🧾 IV弹回单(「曾开IV又回SO」卡已作废)并入追踪卡: 不再从业务排除。但「人工移入会计追款(debtForce)」的单归会计追款, 不进业务, 免 追踪待放单 与 追款 重复 (owner 2026-09-17: 作废IV弹回卡, 单进追踪卡)
          //    ➕ ยกเว้นใบที่บัญชี「ดึงเข้าการ์ดหนี้」จากที่อื่น (debtForceKeepSales) — อั้งสั่ง 2026-10-16「ไม่ต้องออกจากการ์ดฝ่ายขาย」: ฝ่ายขายยังตามงานต่อ บัญชีตามเงินคู่กัน · 从别处拉进追款的单留在业务卡
          if (typeof _debtForceOf === "function" && _debtForceOf(p) && !p.debtForceKeepSales) return false;
          // 🔗 已交会计的 Capex 单(capexToAcct 证明齐 / capexForceTrack 强制留会计追踪)→ 从业务侧整体移出(全部单+已安装待放单+Capex子卡 一起), 保证「父卡总和=子卡总和」不打架 (owner 2026-09-14: 「改这里要连着改」)
          if (projectNeedsCapex(p) && (p.capexToAcct || p.capexForceTrack)) return false;
          // 💰 收钱增补单(isSupplement && billOnly)= 走会计线收钱(已在会计「待开IV」卡显示), 不算业务成交单 → 从业务全部单移出, 免「父卡有·子卡s-inhand排除billOnly=对不上」(owner 2026-09-14 对账自检抓到的+1)
          if (typeof _isBillOnly === "function" && _isBillOnly(p)) return false;
          if (seen.has(p.id)) return false; seen.add(p.id); return true; });   // 去重 + 🚫SX维修/SF免费/SS看现场(不收钱)不进成交/待放单/追踪卡 → 只留在「SS/SX/SF待结案」服务卡, 不和SO/SN收钱单混 (owner 2026-09-10)
      })();
      const _billwait = _wonHand.filter(p => _salesStage(p) === "billwait");   // 📤 已安装待放单(全部含Capex) → 下面拆: 追踪2569前(普通)+追踪2569(普通)+Capex已安装, 相加=这张 (交会计的已在 _wonHand 源头排除, 父=子和)
      const _salesCapex = _billwait.filter(p => projectNeedsCapex(p));   // 💰 已安装待放单里走Capex的; 🔀 交会计的(capexToAcct/capexForceTrack)已在 _wonHand 源头排除, 这里不用再滤 → 父卡billwait与子卡自动一致 (owner 2026-09-14)
      return [
      // ── 第一排: 业务的成交单 — 全部 = 业务处理中 + 已送生产部 + 待协调安装 + 已安装待放单 (相加=全部单 · owner 2026-07-31) ──
      { key: "s-all", emoji: "📋", title: "ทั้งหมด · 全部单", color: "#1e3a8a", reason: false, all: true, items: _wonHand },
      // 🗂️ ถังตกค้าง: ใบที่ไม่เข้าเงื่อนไขขั้นไหนเลยใน _salesStage() จะตกมากองนี้
      //    ชื่อเดิม「อยู่ในมือฝ่ายขาย(SO)」ไม่บอกว่าต้องทำอะไรต่อ — อั้งเคาะชื่อใหม่ 1/8/2569
      // 💰 ใบ「เก็บเงินอย่างเดียว」ไม่ต้องค้างรอฝ่ายขายทำอะไรต่อ — เปิดไว้เก็บเงินอย่างเดียว รอบัญชีออก IV
      { key: "s-inhand", emoji: "🗂️", title: "ค้างที่ฝ่ายขาย ยังไม่ไปขั้นไหนเลย · 卡在业务·还没进下一步", color: "#1d4ed8", reason: false, items: _wonHand.filter(p => _salesStage(p) === "inhand" && !_isBillOnly(p)) },
      { key: "s-atprod", emoji: "🏭", title: "ส่งผลิตแล้ว รอฝ่ายผลิตรับงาน · 已送生产部·等生产部接收", color: "#0ea5e9", reason: false, items: _wonHand.filter(p => _salesStage(p) === "atprod") },
      { key: "s-install", emoji: "🔧", title: "รอนัดติดตั้ง · 待协调安装", color: "#2563eb", reason: false, installNudge: true, items: _wonHand.filter(p => _salesStage(p) === "install") },
      // ⏰ 超期未标完成: 安装日已过但还没打勾「安装完成」→ 提醒去确认 (owner 2026-10-04 超期确认提醒)
      { key: "s-install-overdue", emoji: "⏰", title: "เลยวันนัดติดตั้งแล้ว ยังไม่ติ๊ก「ติดตั้งเสร็จ」· 安装日已过·还没标完成(去确认)", color: "#dc2626", reason: false, items: _wonHand.filter(_instOverdue) },
      // 🔌 留电线待办(业务也看): 有「留电线」进场轮次但还没做完 (owner 2026-11-09)
      { key: "s-wiring-todo", emoji: "🔌", title: "รอร้อยสายไฟก่อนติดตั้ง · 待留电线(安装前进场)", color: "#0d9488", reason: false, items: _P.filter(p => ok(p) && (p.needWiring || _installRounds(p).some(r => r.type === "wiring" && !r.done))) },
      // 📤 已安装待放单(总·含Capex) = 全部装完等放单的单; 相加进「全部单」; 下面拆成 追踪2569前+追踪2569+Capex已安装 (owner 2026-09-07模型)
      { key: "s-billwait", emoji: "📤", title: "รอวางบิล(ติดตั้งเสร็จทั้งหมด) · 已安装待放单(全部·含Capex)", color: "#16a34a", reason: false, items: _billwait },
      // 🚨⚡🛣 常用卡移到第一行 (不计入全部单相加) · owner 2026-07-31
      // 🔀 「紧急单额度」卡已并入下面的 ⚡ 加急单卡(owner 2026-09-11「两张卡合一」) — 额度条现显示在加急卡顶部
      // 🤖 v5.571: เพิ่มงานเข้าเกณฑ์อัตโนมัติ (_rushAutoOn) ไม่ต้องติ๊กมือ · 加上自动符合加急的单
      { key: "s-rushjob", emoji: "⚡", title: "งานด่วน + โควตา · 加急单+额度", color: "#e11d48", reason: false, rushJob: true, items: _P.filter(p => _rushInCard(p)) },
      // 📦 库存(留存/退回成品) — 业务也要看得到(和生产部同一批Stock单, 不计入全部单) · owner 2026-07-31
      { key: "s-docflow", docFlowLink: true },
      { key: "_sbreak", rowBreak: true },
      // ── 第二排「生产完成等接收(生产部) + 钱/客户跟进」 (owner 2026-07-31) ──
      // 🏁 生产完成、送给业务但业务还没点接收 = 生产部的单(不计入全部单) · owner 交接点
      { key: "s-prodhandoff", emoji: "🏁", title: "ผลิตเสร็จ รอฝ่ายขายรับ(ยังเป็นของผลิต) · 生产完成·等业务接收(生产部的·不计入全部)", color: "#0d9488", reason: false, handoff: true, items: _P.filter(p => ok(p) && p.productionDone && !p.prodHandoffReceived && p.returnedTo !== "ฝ่ายผลิต/หน้างาน" && !isAcct(p)) },   // 🏁 对齐生产部 p-done: 排除已开IV(isAcct) (owner 2026-07-31)
      { key: "s-soedit", emoji: "✏", title: "ขอแก้ไข SO · 修改SO中", color: "#dc2626", reason: false, soEdit: true, items: _P.filter(p => ok(p) && soOpenEdit(p)) },
      // 📋 owner 2026-09-15: 追PO表 — 记录"没PO但批准开单"的单, 填补PO日期, 揪出超1个月还没PO的(还没批的没PO单在审批台, 不重复)
      { key: "s-opengate", emoji: "📋", title: "เปิดงานไม่มี PO · ตาม PO (เกิน 1 เดือนเตือน) · 没PO开单·追PO(超1月预警)", color: "#0891b2", reason: false, poTrack: true, items: _P.filter(p => ok(p) && _ogApproved(p) && ["A", "B", "qtnodep"].includes(p.openGate?.reason)) },
      // 📂 「Capex待分类(未安装)」卡已并掉 (owner 2026-09-07: 业务只留一张Capex卡=「Capex已安装·等放单」); 未安装的capex在正常生产流水里, 装完自动进Capex卡
      // 📌📅 业务SO追款: 已安装好 + 没开IV + 不是Capex单(Capex在自己卡里不重复) → 自动进; 或手动加入追款. 开IV就归会计追款卡
      { key: "s-debt", emoji: "📌", title: "ติดตามงานค้างรอวางบิลก่อนปี 2569 · 追踪待放单(2569前)", color: "#b91c1c", reason: false, debtTrack: true, items: _billwait.filter(p => !projectNeedsCapex(p) && (!_soDebtYr(p) || _soDebtYr(p) < 2026)) },   // 🚫 Capex单不进追踪待放单(在自己Capex卡里, 不重复) — owner 2026-09-07 修: 原注释说排除Capex但代码没排
      { key: "s-debt-month", emoji: "📅", title: "ติดตามงานค้างรอวางบิลปี 2569 · 追踪待放单(2569)", color: "#ea580c", reason: false, debtTrack: true, items: _billwait.filter(p => !projectNeedsCapex(p) && _soDebtYr(p) >= 2026) },   // 🚫 同上排除Capex
      // 💰 已安装待放单的第③支 = 走Capex的(装完等上传文件, 上传完转会计离开) — 追踪2569前+追踪2569+这张 = 已安装待放单(总) (owner 2026-09-07)
      { key: "s-capex-installed", emoji: "💰", title: "Capex ติดตั้งแล้ว รอวางบิล(รออัปโหลดไฟล์ส่งบัญชี) · Capex已安装·等放单(等上传文件转会计)", color: "#7c3aed", reason: false, items: _salesCapex, opts: { capexHandoff: true } },
      { key: "s-commission", emoji: "💰", title: "ค่าคอมใกล้/เกินกำหนด · 我的佣金时限(快/超)", color: "#ea580c", reason: false, commList: true, items: _P.filter(p => { if (!(p.primaryOwner || "").trim() || !_ownerIsMe(p.primaryOwner)) return false; const s = commissionStatus(p); return s && (s.state === "warn" || s.state === "overdue"); }) },
      // ⏰ เฟส1 เตือนงานค้างฝั่งลูกค้า · 客户端超期跟进
      { key: "s-qtfollow", emoji: "📤", title: "QT ส่งแล้ว ลูกค้ายังไม่ยืนยัน/เปิด SO · 报价单已发·客户未确认(超期)", color: "#ea580c", reason: false, agingFollow: true,
        agingCfg: { kind: "qt", red: 7, daysOf: p => daysInCurrentStage(p), when: p => isoDate(p.stages?.QT?.startDate || p.startDate || "").slice(0, 10), link: p => p.qtDocUrl || "" },
        items: _P.filter(p => ok(p) && p.currentStage === "QT" && (p.qtDocUrl || p.stages?.QT?.docNumber) && !p.closeStatus && p.status !== "cancelled" && daysInCurrentStage(p) >= QT_FOLLOW_DAYS) },
      // 📧📎 合并: 客户没回邮件 + 客户资料没交 (都是等客户端·超期) · owner 2026-07-31
      { key: "s-custwait", emoji: "📧", title: "รอลูกค้าตอบเมล/ส่งเอกสาร (เกินกำหนด) · 等客户回复邮件/资料(超期)", color: "#dc2626", reason: false, agingFollow: true,
        agingCfg: { kind: "custwait", red: 7,
          daysOf: p => { const md = (_emailSent(p) && !_emailReplied(p)) ? (_debtDaysSince(p.billCustEmailDate || p.billEmailDate) ?? -1) : -1; const dd = !_docReqSatisfied(p) ? (_debtDaysSince(p.docReqDate) ?? -1) : -1; return Math.max(md, dd, 0); },
          when: p => { const md = (_emailSent(p) && !_emailReplied(p)) ? (_debtDaysSince(p.billCustEmailDate || p.billEmailDate) ?? -1) : -1; const dd = !_docReqSatisfied(p) ? (_debtDaysSince(p.docReqDate) ?? -1) : -1; return String(dd >= md ? (p.docReqDate || "") : (p.billCustEmailDate || p.billEmailDate || "")).slice(0, 10); },
          link: p => p.billEmailThread || (p.docReqType === "po" ? (p.poFileUrl || "") : (p.photoUrl || "")) || "" },
        items: _P.filter(p => ok(p) && !p.billingAccepted && (
          (_emailSent(p) && !_emailReplied(p) && (_debtDaysSince(p.billCustEmailDate || p.billEmailDate) ?? 0) >= MAIL_WAIT_DAYS)
          || (!_docReqSatisfied(p) && (_debtDaysSince(p.docReqDate) ?? -1) >= DOC_WAIT_DAYS)
        )) },
      { key: "_sbreak2", rowBreak: true },
      // ── 第三排「报价 + 异常/特殊状态」: QT报价·主管放行·退回·条件·合并·售后·SS/SX/SF·等收钱·加急·待取消·曾开IV (owner 2026-07-31) ──
      // 📝 报价QT(还没开SO·没成交)= 不算业务单; 「流程总览」里也有一张QT卡, 互不影响
      { key: "s-qt", emoji: "📝", title: "ใบเสนอราคา ยังไม่เปิด SO · 报价QT(还没开SO·不算业务单)", color: "#6366f1", reason: false, items: allSales.filter(p => _isQtOnly(p)) },
      // 📦 库存(留存/退回成品) — 独立单据(ST号), 和SO无关, 不计入全部单 · owner 2026-07-31 移到第三排
      { key: "s-stock", emoji: "📦", title: "สต๊อก สินค้าเหลือ/คืน · 库存(留存/退回成品)", color: "#854d0e", reason: false, stockList: true, items: _P.filter(p => ok(p) && p.orderType === "Stock" && !p.stockReleased), doneItems: _P.filter(p => p.orderType === "Stock" && p.status !== "cancelled" && (p.closeStatus || p.stockReleased)) },
      // ⏳ 主管放行生产 — 这动作现在没了, 暂放第三排 (owner 2026-07-31); 其单也在「业务处理中」里
      // 🗑 การ์ด「รอหัวหน้าปล่อยผลิต」ถูกถอดออก 1/8/2569 (อั้งสั่ง #116) — เป็น 0 ถาวรตั้งแต่เจ้าของยกเลิกด่านนี้ 16/7
      // ↩ งานตีกลับมาฝ่ายขาย — ยุบ 2 การ์ดเป็นใบเดียว (#115); items ไม่รวม(workpath แยก 2 ขั้น) ใช้ tileItems คุมเลขบนกล่อง; s-condreturn hideTile ไม่วาดซ้ำ · 合并退回卡
      { key: "s-ret", emoji: "↩", title: "ถูกตีกลับมาฝ่ายขาย · 被退回业务", color: "#b91c1c", reason: true, retSplit: true,
        // 🚫 开了IV/进会计的=业务已处理→自动移出(owner 2026-09-07: 处理完就该消失) · 排除isAcct
        retCond: _P.filter(p => ok(p) && p.condReturnActive && !isAcct(p) && !p.stages?.STEP?.installApproved),   // 🚫 已装完/已开IV/已结案的不再算"待确认条件"(遗留僵尸标记) owner 2026-09-10
        items:   _P.filter(p => ok(p) && p.returnedTo === "ฝ่ายขาย" && !p.condReturnActive && !isAcct(p) && !p.stages?.STEP?.installApproved),   // 🚫 已安装的不再算"退回修改"(僵尸标记) owner 2026-09-10
        tileItems: _P.filter(p => ok(p) && ((p.condReturnActive || p.returnedTo === "ฝ่ายขาย") && !p.stages?.STEP?.installApproved) && !isAcct(p)) },
      { key: "s-condreturn", emoji: "📋", title: "รอยืนยันเงื่อนไข(ผลิตตีกลับ) · 待确认条件(生产退回)", color: "#dc2626", reason: false, condConfirm: true, hideTile: true, items: _P.filter(p => ok(p) && p.condReturnActive && !isAcct(p) && !p.stages?.STEP?.installApproved) },
      { key: "s-waitmerge", emoji: "➕", title: "SO รอบวก (รอนำไปรวม SO อื่น) · 待合并(留着并进别的SO)", color: "#7c3aed", reason: false, waitMerge: true, items: _P.filter(p => ok(p) && p.eventType === "waitmerge") },
      // 🔧 asList = กด「✔ เสร็จ」/「🔧 จัดช่าง」ได้จากแถวในการ์ดเลย ไม่ต้องเปิดใบงานเข้าไปหากล่องข้างใน (เจ้าของสั่ง 2026-08-01)
      { key: "s-uploadtodo", emoji: "📋", title: "ครบกำหนดอัปโหลดไฟล์ · 文件上传待办(缺件·安装前2天提醒)", color: "#ea580c", reason: false, uploadTodo: true, items: _P.filter(p => _uploadTodo(p)) },
      { key: "s-aftersales", emoji: "🔧", title: "แก้/ซ่อมหลังติดตั้ง · 售后修改/整改(处理中)", color: "#0d9488", reason: false, asList: true, items: _P.filter(p => ok(p) && afterSalesOpen(p).length) },
      { key: "s-ssxf", emoji: "🔍", title: "งาน SS/SX/SF (ดูหน้างาน/ซ่อม/ฟรี) รอปิดงาน · SS/SX/SF(看现场/维修/免费)待结案", color: "#7c3aed", reason: false, ssxfList: true, items: _P.filter(p => ok(p) && ["SS", "SX", "SF"].includes(p.orderType)), doneItems: _svcDoneList(_P) },
      // ⏳ 「等待收款(旧账)」停车卡 从会计移到业务 · owner 2026-07-27 (停车按钮仍限 thanaporn+Paul)
      { key: "a-park", emoji: "⏳", title: "รอเก็บเงิน (หนี้เก่า) · 等待收款(旧账)", color: "#d97706", reason: false, parkList: true, tileNote: "🗓 ปล่อยแล้ว·已放弃 · ตามเดือนละครั้ง·每月跟一次 · 不算总单", items: _P.filter(p => p.parkPending || p.closeStatus === "รอเก็บเงิน") },
      // 🅿️ 取消·但还可能收钱 — 取消的单里还有机会收的, 每月跟一次(不算总单, 非 แน็ค 负责) · owner 2026-07-31
      { key: "s-cancelcollect", emoji: "🅿️", title: "ยกเลิกแต่ยังมีโอกาสเก็บเงิน · 取消·但还可能收钱(月度跟)", color: "#9333ea", reason: false, cancelCollectList: true, tileNote: "🗓 取消但还可能收 · 每月跟一次 · 不算总单", items: _P.filter(p => p.cancelCollect) },
      { key: "s-cancelpending", emoji: "⏳", title: "รอยกเลิก (รอสะสาง) · 待取消(待处理)", color: "#dc2626", reason: false, cancelPendingList: true, items: _P.filter(p => p.cancelPending && !p.closeStatus && !p.cancelCollect) },   // 🅿️ 取消可收(cancelCollect)有专卡, 不留待取消
      { key: "s-ivbounce", emoji: "🧾", title: "เคยออก IV แล้วเด้งกลับ (งานบัญชี ไม่ใช่ฝ่ายขาย) · 曾开IV又回SO(会计单)", color: "#7c3aed", reason: false, ivBounceList: true, hideTile: true, items: _P.filter(_ivBounce), viewItems: _ivbView, doneItems: _ivbDone },   // 🚫 作废此卡, 单已并入追踪卡 (owner 2026-09-17); hideTile=不再显示, 逻辑保留备查
      ];
    })(),
    purchasing: !__needDep("purchasing") ? [] : [
      // 🔧 _crewToPurch = ด่านใหม่ (owner 2026-08-05): ช่างบริษัทไม่เข้า · ที่ผลิตยังไม่กดระบุก็ยังไม่เข้า (12/9/69 ใช้กับ**ทุกใบ** ไม่มียกเว้นงานเก่า)
      //    crewWait = กองที่ค้างรอผลิตระบุ → โชว์เป็นกล่องเตือนบนหัวการ์ด (ดูอย่างเดียว) ไม่ใช่การ์ดใหม่
      //    🚫 ติดตั้งเสร็จแล้ว(installApproved) ไม่ค้างการ์ดนี้อีก — งานปีเก่าที่ติดตั้งจบแล้วแต่ไม่เคยลงชื่อช่าง เคยค้างถาวร · 已装完不再留在本卡
      //    ↩ ถูกตีกลับไปฝ่ายอื่นแล้ว ออกจากคิวด้วย (เดิมกดตีกลับแล้วใบไม่หาย) · 已退回→移出队列
      { key: "pu-toassign", emoji: "🔧", title: "รอจัดช่าง · 待排师傅", color: "#ea580c", reason: false, installList: true,
        items: _P.filter(p => ok(p) && p.stepNeeded && p.productionReceived && !p.installerId && !p.installNoFee && !p.stages?.STEP?.installApproved && !_retAway(p) && _crewToPurch(p)),
        crewWait: _P.filter(p => ok(p) && !p.installNoFee && !_retAway(p) && _crewPending(p)) },
      { key: "pu-datealert", emoji: "🔁", title: "ฝ่ายขายเปลี่ยนวันติดตั้ง รอจัดช่างใหม่ · 业务改了安装日期·待重排师傅", color: "#dc2626", reason: false, installList: true, items: _P.filter(p => ok(p) && !_crewIsInhouse(p) && !_retAway(p) && p.installDatePurchAlert && !p.stages?.STEP?.installApproved) },   // 🏢 ช่างบริษัทไม่เข้างานจัดซื้อ (owner 2026-10-25) · ↩ 退回未重送不进 (PR#258)
      { key: "pu-as-install", emoji: "🔧", title: "แก้หลังติดตั้ง รอจัดช่าง · 售后·待排师傅", color: "#0d9488", reason: false, items: _P.filter(p => ok(p) && !_crewIsInhouse(p) && afterSalesOpen(p).some(a => a.needInstall && !a.installerId)) },   // 🏢 ช่างบริษัทไม่เข้างานจัดซื้อ (owner 2026-10-25)
      { key: "pu-fill", emoji: "🧾", title: "กรอกค่าติดตั้ง+ข้อมูล · 填安装费用+资料(含漏填的已装单)", color: "#7c3aed", reason: false, installFill: true,
        // 常规: 生产已收、还没装、待填费 —— 逻辑保持原样一字不改
        // 🆕 夹缝(owner 2026-09-17「采购找不到这张单」): 已标安装完成 但 漏排师傅/漏填安装费(常见于跳过生产直接标完成)→ 也收进来让采购补录; 补了费→自动去pu-settle, 标「自装」→移出
        items: _P.filter(p => (ok(p) || (p.status !== "cancelled" && !!p.closeStatus && (!!p.sentToPurchArrange || _crewOf(p) === "outside"))) && p.stepNeeded && !p.installNoFee && !_instAssigns(p).some(a => a.free) && !p.installFeeMergedInto && !p.installTravelMergedInto && (
          (p.productionReceived && !p.stages?.STEP?.installApproved && !(Number(p.installPrice) > 0) && !_retAway(p) && _crewToPurch(p))
          || (p.stages?.STEP?.installApproved && !(Number(p.installPrice) > 0) && !(typeof _payHasFee === "function" && _payHasFee(p)) && !_retAway(p) && _purchRoutedByProd(p))
        )) },   // 🚪#220生产没指定前不进 + ↩已退回移出(两条分支都查_retAway, owner 2026-10-15: 退回了就离开采购卡, 不再卡死) · 🔗#218已并单不再排队 · 🆓免费单只在已排卡 (owner 2026-08-05 + อั้ง 2026-09-12); 🆕结案单若已「送采购」也收进来填费 (owner 2026-09-25: SF105910送了到不了采购)
      { key: "pu-assigned", emoji: "👷", title: "จัดช่างแล้ว(รอติดตั้ง) · 已排师傅(待安装)", color: "#16a34a", reason: false, installList: true, items: _P.filter(p => ok(p) && p.stepNeeded && p.installerId && !p.stages?.STEP?.installApproved && !_crewIsInhouse(p) && !_retAway(p)) },   // 🔧 只要有师傅就算已排(价格可后补, 免费的也不卡) · ↩ 退回未重送不进 (PR#258) · 🏢 ช่างบริษัทฝ่ายผลิตดูแลเอง ไม่เข้าจอจัดซื้อ (owner 2026-08-05)
      // 💸 结案后仍欠师傅安装费的单要能付到 → 用 status!=="cancelled"(不用 ok, 结案单也留) + 结案单跳过「交采购付款」放行门(已完成=已确认); 直到真付了(paid)才消失 (owner 2026-09-17, 同追税票卡口径)
      { key: "pu-settle", emoji: "💰", title: "สรุปจ่ายค่าติดตั้ง(รายสัปดาห์) · 安装费周结算(交会计)", color: "#b45309", reason: false, installSettle: true, items: _P.filter(p => p.status !== "cancelled" && !_crewHideFromPurch(p) && (!_prodPayLockOn || _payReleased(p) || !!p.closeStatus) && _instAssigns(p).some(a => !a.settled && !a.paid && _instNeedsPay(a) && _instAsgReady(p, a))) },   // 🔌 留电线轮次做完即可结算(不等正式安装), 其他仍等 installApproved(见 _instAsgReady)   // 🏢 ช่างบริษัทไม่เข้างานจัดซื้อ (owner 2026-10-25) · 🆓 0บาทไม่เข้า queue จ่าย
      { key: "pu-settled", emoji: "💸", title: "ส่งบัญชีแล้ว รอจ่าย · 已交会计·待付款(跟踪)", color: "#0891b2", reason: false, installPay: true, items: _P.filter(p => p.status !== "cancelled" && !_crewHideFromPurch(p) && _instAssigns(p).some(a => a.settled && !a.paid)) },   // 🏢 ช่างบริษัทไม่เข้างานจัดซื้อ (แต่ถ้าเงินออก/ส่งบัญชีแล้วยังเห็น) (owner 2026-10-25)
      // 📤 喷绘外包付款: 设计「外送印」的那些 → 采购填印刷费→付款给分包商 (owner 2026-10-11, 和安装费一样采购填金额)
      { key: "pu-printos", emoji: "📤", title: "ค่าพิมพ์ส่งนอก(พ่น/สติกเกอร์) · 喷绘外包(采购填金额→交会计)", color: "#b45309", reason: false, printOsPay: true, items: _P.filter(p => p.status !== "cancelled" && _printOsNeedSettle(p)) },
      // 💸 会计: 采购交上来的喷绘外包费 → 会计付款填PS (owner 2026-10-24「A要交会计中转」, 和安装费一样两段)
      { key: "pu-printos-pay", emoji: "💸", title: "ค่าพิมพ์ส่งนอก ส่งบัญชีแล้ว รอจ่าย · 喷绘外包·已交会计待付款", color: "#0891b2", reason: false, printOsPay: true, osAcctPay: true, items: _P.filter(p => p.status !== "cancelled" && _printOsSettledUnpaid(p)) },
      // 🔴 客户已结案·师傅还没付 (owner 2026-09-17「两路独立, 但要盯着别忘付师傅」): 客户那条路已结案(closeStatus), 但还欠师傅安装费(!paid) → 单独盯着直到付了师傅
      { key: "pu-uploadtodo", emoji: "📋", title: "ครบกำหนดอัปโหลดไฟล์ · 文件上传待办(缺件·安装前2天提醒)", color: "#ea580c", reason: false, uploadTodo: true, items: _P.filter(p => _uploadTodo(p)) },
      { key: "pu-closed-unpaid", emoji: "🔴", title: "ลูกค้าปิดงานแล้ว แต่ยังไม่จ่ายช่าง · 客户已结案·师傅还没付(别忘付)", color: "#dc2626", reason: false, closedUnpaidList: true, items: _P.filter(p => p.status !== "cancelled" && !_crewHideFromPurch(p) && !!p.closeStatus && _instAssigns(p).some(a => !a.paid && _instNeedsPay(a))) },   // 🏢 ช่างบริษัทไม่อยู่ในงานช่างนอก · 🆓 0บาทไม่ต้องจ่าย
      // 🛠 损坏扣款汇总(待处理 / 已完成 分开) owner 2026-11-11
      { key: "pu-dmg-pending", emoji: "🛠", title: "ค่าเสียหายรอหัก/จัดการ · 损坏扣款·待处理(师傅去周结算扣·员工单上标已处理)", color: "#dc2626", reason: false, amtFn: p => Number(p.dmgDeduct) || 0, items: _P.filter(p => p.orderType === "SD" && p.dmgApproved && Number(p.dmgDeduct) > 0 && !p.dmgDeductDone && p.status !== "cancelled") },
      { key: "pu-dmg-done", emoji: "✅", title: "ค่าเสียหายหัก/จัดการแล้ว · 损坏扣款·已完成", color: "#16a34a", reason: false, amtFn: p => Number(p.dmgDeductedAmt || p.dmgDeduct) || 0, items: _P.filter(p => p.orderType === "SD" && p.dmgDeductDone && p.status !== "cancelled") },
      // ✅ 师傅款已付(带PS号+金额) — 采购/大家能查已付, 免以为没付 (owner 2026-09-25: 采购说没付, 其实会计已付带PS号)
      { key: "pu-paid", emoji: "✅", title: "จ่ายช่างแล้ว·师傅款已付(PS号+金额)", color: "#16a34a", reason: false, paidList: true, items: _P.filter(p => p.status !== "cancelled" && !_crewHideFromPurch(p) && _instAssigns(p).some(a => a.paid && _instNeedsPay(a))) },   // 🏢 ช่างบริษัทไม่อยู่ในงานช่างนอก (owner 2026-10-25)
      // 📦 外包付款(分包商) — 和安装师傅分开 (owner 2026-10-06): 路2直接发采购 + 路1已发分包 的项 → 采购填金额/确认分包商 → 分期付
      { key: "pu-outsource", emoji: "📦", title: "ค่าจ้างผู้รับเหมานอก · 外包付款(分包商·填金额→付)", color: "#b45309", reason: false, outsourcePurch: true, items: _P.filter(p => p.status !== "cancelled" && _osPurchHas(p)) },
      // 🧾 ตามใบกำกับภาษี+ใบเสร็จ ที่ผู้ขาย/ช่าง ต้องออกให้เรา (คนละเรื่องกับใบที่เราออกให้ลูกค้า) · 追供应商开给我们的税票+收据
      //    ⚠ ตั้งใจไม่ใช้ ok(p): เอกสารจากร้าน/ช่างมาช้ากว่าปิดงานเป็นเรื่องปกติ (ปิดงาน/รอเก็บเงินแล้วยังต้องตามต่อ)
      //      เหมือนการ์ดตามหนี้ a-debt ที่ใช้แค่ status !== cancelled · 已结案也要继续追凭证(跟 a-debt 卡一样)
      //      ทางออกของแถว: ติ๊กครบ 2 ใบ → เข้ากล่อง 🔒 (ทางหลัก) · ยกเลิก/รอยกเลิกงาน → ออกจากการ์ด (ทางสำรอง)
      //    ptdDone = ใบที่เอกสารครบแล้ว เก็บไว้ให้ดูย้อนหลังในกล่อง「ครบแล้ว」(ล็อกไว้ แอดมินปลดได้)
      { key: "pu-taxdocs", emoji: "🧾", title: "ตามใบกำกับภาษี+ใบเสร็จ · 追税票+收据(供应商开来)", color: "#0f766e", reason: false, purchDocList: true,
        items: _P.filter(p => _ptdInCard(p) && !_ptdBothGot(p)),
        ptdDone: _P.filter(p => _ptdInCard(p) && _ptdBothGot(p)) },
    ],
    production: !__needDep("production") ? [] : (() => {
      // ✅ เจ้าของสั่ง 2026-09-12: การ์ด「ต้องทำ」ของฝ่ายผลิต (รอรับงาน/รับแล้วรอผลิต/กำลังผลิต) ต้องไม่นับใบที่งานจริงจบไปแล้ว
      //    เดิมนับตามฟิลด์ผลิตอย่างเดียว (soReleased/productionReceived/...) ⇒ ใบที่ติดตั้งเสร็จไปแล้วจริง (ไม่มีใครกดปุ่มเลื่อนขั้นให้ครบ)
      //    ค้างโชว์เป็น「ต้องทำ」ตลอดไป ทำให้ยอดปนกัน ไม่รู้ว่าเหลือกี่งานจริง ๆ
      //    「เสร็จแล้ว」นับจาก 2 ทาง (`_prodStageDone`): (1) ติดตั้งเสร็จไปแล้วจริง (installApproved) หรือ (2) ฝ่ายผลิตกด「✅ เก็บเป็นเสร็จแล้ว」เอง
      //    ยังอยู่ในระบบเหมือนเดิมทุกอย่าง แค่ย้ายไปโหมด「ดูงานที่เสร็จแล้ว」ในการ์ดเดียวกัน ไม่ได้ลบ/ปิดงานจริง
      //    ไม่แตะ p-stock/p-ssxf (มีทางปิดงานของตัวเองอยู่แล้ว ไม่เจอปัญหานี้) และ p-done/p-condret/p-soedit/p-ret (ไม่ใช่คิว「ต้องกดต่อ」ของฝ่ายผลิตเองแบบเดียวกัน)
      //    生产部「待办」三张卡(待接收/待生产/生产中) 不再计入已实际完成(如已安装)但系统按钮没点完的单 → 数字才是真的还要做的
      // 🔓 ใบ「เปิดงานคืน」(reopenForWork: ออกบิล/รับเงินแล้วแต่งานยังไม่ได้ทำ) ต้องกลับมาให้ฝ่ายผลิตเห็น แม้อยู่ขั้นบัญชีแล้ว (อัง 2026-10-28)
      const _pRecvPool = _P.filter(p => ok(p) && !["Stock", "SS"].includes(p.orderType) && p.soReleased && !p.productionReceived && !p.productionDone && !p.condReturnActive && p.returnedTo !== "ฝ่ายผลิต/หน้างาน" && (!isAcct(p) || p.reopenForWork));
      const _pTorunPool = _P.filter(p => ok(p) && !["Stock", "SS"].includes(p.orderType) && p.soReleased && p.productionReceived && !p.productionArranged && !p.productionDone && !p.condReturnActive && p.returnedTo !== "ฝ่ายผลิต/หน้างาน" && (!isAcct(p) || p.reopenForWork));
      const _pMakingPool = _P.filter(p => ok(p) && p.orderType !== "SS" && p.productionArranged && !p.productionDone && p.returnedTo !== "ฝ่ายผลิต/หน้างาน" && (!isAcct(p) || p.reopenForWork));   // 🎨 外包设计也是生产的一道工序 → 单子留在生产部(之后还要安装/发送) (owner 2026-10-06); SS不进(aom PR#236)
      return [
      { key: "p-all", emoji: "📋", title: "รายการทั้งหมดที่อยู่ฝ่ายผลิต · （全部在生产部）", color: "#166534", reason: false, all: true, items: allProd },
      { key: "p-recv", emoji: "🔴", title: "รอรับงาน · 待接收(先点「รับงาน·领单」)", color: "#dc2626", reason: false, prodStage: true, items: _pRecvPool.filter(p => !_prodStageDone(p)), doneItems: _pRecvPool.filter(_prodStageDone) },
      { key: "p-torun", emoji: "🕒", title: "รับแล้ว รอผลิต · 已接收·待生产", color: "#0891b2", reason: false, prodStage: true, items: _pTorunPool.filter(p => !_prodStageDone(p)), doneItems: _pTorunPool.filter(_prodStageDone) },
      { key: "p-making", emoji: "🏭", title: "อยู่ระหว่างการผลิต · 生产中", color: "#7c3aed", reason: false, prodStage: true, items: _pMakingPool.filter(p => !_prodStageDone(p)), doneItems: _pMakingPool.filter(_prodStageDone) },
      { key: "p-done", emoji: "✅", title: "ผลิตเสร็จแล้ว ส่งต่อฝ่ายขาย · 生产完成(交业务,待接收)", color: "#16a34a", reason: false, prodStage: true, items: _P.filter(p => ok(p) && p.orderType !== "SS" && p.productionDone && !p.prodHandoffReceived && p.returnedTo !== "ฝ่ายผลิต/หน้างาน" && !isAcct(p)) },
      // 🔌 留电线待办: 有「留电线」进场轮次但还没做完 → 提醒去现场留电线+做完打钩 (owner 2026-11-09, 生产+业务都看)
      { key: "p-wiring-todo", emoji: "🔌", title: "รอร้อยสายไฟก่อนติดตั้ง · 待留电线(安装前进场·做完打钩)", color: "#0d9488", reason: false, items: _P.filter(p => ok(p) && (p.needWiring || _installRounds(p).some(r => r.type === "wiring" && !r.done))) },
      // 🛠 SD 损坏重做单: 待Paul批准(批了才进生产) (owner 2026-11-11)
      { key: "p-dmg-approve", emoji: "🛠", title: "ใบของเสียทำใหม่ รออนุมัติ(คุณพอล) · 损坏重做单·待批准", color: "#dc2626", reason: false, items: _P.filter(p => p.orderType === "SD" && !p.dmgApproved && p.status !== "cancelled" && !p.closeStatus) },
      { key: "p-ssxf", emoji: "🔍", title: "งาน SS/SX/SF (ดูหน้างาน/ซ่อม/ฟรี) รอปิดงาน · SS/SX/SF(看现场/维修/免费)待结案", color: "#7c3aed", reason: false, ssxfList: true, items: _P.filter(p => ok(p) && ["SS", "SX", "SF"].includes(p.orderType)), doneItems: _svcDoneList(_P) },
      { key: "p-soedit", emoji: "✏", title: "ขอแก้ไข SO(รออนุมัติ) · 修改SO(待生产通过)", color: "#dc2626", reason: false, soEdit: true, items: _P.filter(p => { const e = ok(p) && soOpenEdit(p); return e && e.kind !== "addcost" && e.kind !== "fixerror" && !e.prodOK; }) },
      { key: "p-ret", emoji: "↩", title: "ถูกตีกลับ · 被退回生产", color: "#b91c1c", reason: true, items: _P.filter(p => ok(p) && p.returnedTo === "ฝ่ายผลิต/หน้างาน") },
      // 🔽 第二行(辅助/永久档案): 库存 · 设计文件档案 · 条件退回 (owner 2026-09-13「这三张卡都移到生产部第二行」) — _pbreak 强制换行
      { key: "_pbreak", rowBreak: true },
      { key: "p-stock", emoji: "📦", title: "สต๊อก สินค้าเหลือ/คืน · 库存(留存/退回成品)", color: "#854d0e", reason: false, stockList: true, items: _P.filter(p => ok(p) && p.orderType === "Stock" && !p.stockReleased), doneItems: _P.filter(p => p.orderType === "Stock" && p.status !== "cancelled" && (p.closeStatus || p.stockReleased)) },
      // 📐 设计文件档案 = 永久归档: 所有业务开的SO/SN(不管做没做完/结没结案都不消失), 按 年→月→日→品牌 分层看设计图 (owner 2026-09-12)
      //    ⚠️ 用全量 projects(不套 ok()/不受年月筛选), 才是"永久能回看全部下单文档"
      { key: "p-design", emoji: "📐", title: "แฟ้มแบบงาน · 设计文件档案(永久·所有SO/SX/SS/SF按年/月/日/品牌)", color: "#0369a1", reason: false, designArchive: true, items: projects.filter(p => { if (p.status === "cancelled") return false; const t = p.orderType || "SO"; const dn = String(p.docNumber || "").trim(); if (t === "SO" || t === "SN") { const re = /^S[NO]\d/; return re.test(dn) || re.test(String(p.stages?.SO?.docNumber || "").trim()); } if (["SX", "SS", "SF"].includes(t)) { return /^S[XSF]/i.test(dn) || /^S[XSF]/i.test(String(p.stages?.[t]?.docNumber || "").trim()); } return false; }) },   // 🗓 owner 2026-09-14: SO/SN真号(排账务stub); 🔧 SX维修/SS看现场/SF免费也进档案(都要派工去现场→走流程), 按送生产日期归档
      // ⏱ 工时记录: 每部门·每单·每项目 做的时间 (owner 2026-10-11「要一个卡看」)
      ...(_canSeeTimeLog() ? [{ key: "p-timelog", emoji: "⏱", title: "บันทึกเวลาการผลิต · 工时记录(每部门·每单·每项目 开始/结束/用时)", color: "#4338ca", reason: false, timeLog: true, items: _P.filter(p => ok(p) && p.soReleased && p.orderType !== "Stock" && _hasProdTimeRec(p)) }] : []),   // 🔒 工时记录只给老板/Paul看, 生产部看不到 (owner 2026-10-11)
      { key: "p-condret", emoji: "↩", title: "ตีกลับมีเงื่อนไข(รอฝ่ายขายยืนยัน) · 条件退回(待业务确认)", color: "#dc2626", reason: false, items: _P.filter(p => ok(p) && p.condReturnActive && !p.stages?.STEP?.installApproved) },
      // 🔧 整改待派工(安装后要返工的, 业务在交采购付款时送来 → 生产部重新安排师傅/工序, 做完点整改完成) (owner 2026-09-14)
      { key: "p-rework", emoji: "🔧", title: "แก้ไข/ทำใหม่ รอจัดคิว · 整改待派工(重新安排)", color: "#ea580c", reason: false, reworkList: true, items: _P.filter(p => ok(p) && p.reworkActive && !p.closeStatus) },
      // 🎨 外包路1: 设计出真正打印图+尺寸→发分包商→转采购 (owner 2026-10-06, 设计部操作, 这列设计也看得到)
      { key: "d-outsource", emoji: "🎨", title: "ออกไฟล์พิมพ์ ส่งผู้รับเหมา · 设计出图发分包(路1·喷绘等)", color: "#0d9488", reason: false, outsourceDesign: true, items: _P.filter(p => ok(p) && Array.isArray(p.qtItems) && p.qtItems.some(it => it.outsource && it.outsource.active && (it.outsource.route || "design") === "design" && !it.outsource.sentToSub)) },
      ];
    })(),
    accounting: !__needDep("accounting") ? [] : (() => {
      // 🎯 会计流程状态 (互斥, 划分 720): 待开IV → 已开IV待放单 → 已开BI待收款 → 已开RE待结案
      const _acctStage = p => {
        // 💵 รับเงินแล้ว → เด้งไปการ์ด RE ทันที ไม่ต้องรอเลขที่ใบเสร็จ/ใบหัก ณ ที่จ่าย (owner สั่ง 2026-07-17)
        //    已收款 → 立刻进RE卡, 不用等RE单号/预扣税单
        if (_gotPaid(p)) return "re";
        // 💳 「วางบิลแล้ว」= **ต้องมีเลขบิล BI จริง** เท่านั้น (อั้งเคาะ 2026-08-08)
        //    🐞 ของเดิมรับ `/วางบิลแล้ว/.test(statusText)` ด้วย ⇒ ใบที่ไม่มีเลข IV และไม่มีเลข BI เลย
        //       แต่ข้อความสถานะเขียนว่า「วางบิลแล้ว」(ข้อมูลนำเข้าเก่า) ถูกนับเป็นวางบิลไปด้วย
        //       ⇒ กอง 🚧「วางบิลข้อมูลไม่ครบ」บวมด้วยใบที่ **ไม่มีเอกสารอ้างอิงอะไรเลย** เก็บเงินไม่ได้สักใบ
        //    🎯 เหตุผลหลัก: ฝั่งบัญชีต้อง **ตรงกับที่โหลดออกมาจาก Express** — IV มีเท่าไรต้องเท่านั้น BI ก็เช่นกัน
        //       หน้าตรวจบัญชีใช้เลขจริง (`hasIV`/`hasBI`) มาตลอด มีแต่การ์ดหน้าแรกที่ใช้ข้อความ ⇒ 2 ที่ไม่ตรงกัน
        //    会计口径必须对得上 Express 导出: 「已放单」只认真实 BI 号, 不认 statusText 文字
        //
        //    📌 ทางเดินหลังแก้ (ครบทั้ง 4 ข้อที่อั้งวางไว้):
        //       • มีเลข IV + BI            → bi / bibad ตามความครบของเอกสาร
        //       • มีเลข BI แต่ไม่มี IV     → bibad + ป้าย「ไม่มีเลข IV」ไว้ให้ย้อนหาเลข IV (อั้งขอให้เก็บไว้)
        //       • มีเลข IV ยังไม่มี BI     → ivdone **ไม่ถูกเช็คเอกสารเลย** (เช็คเอกสารอยู่ในสาขา BI เท่านั้น)
        //       • ไม่มีเลขสักตัว มีแต่ข้อความ → ตกมา ivwait「รอออก IV」= ต้องไปออก IV ก่อนถึงจะตามหนี้ได้
        //         ⚠️ ใบกลุ่มนี้ **ยังอยู่ในมือบัญชีเหมือนเดิม ไม่หายไปไหน** — `isAcct` ยังนับ statusText/billingAccepted อยู่
        //            (ตั้งใจไม่แตะ `isAcct` เพราะฝ่ายขายกรอง `!isAcct` ออก ⇒ ถ้าแตะ ใบจะหลุดไปฝั่งขายทั้งกอง)
        if (hd(p, "BI")) return _biReady(p) ? "bi" : "bibad";
        if (hd(p, "IV")) return "ivdone";
        return "ivwait";   // isAcct 但还没开 IV (=放单已接受 billingAccepted / 只有文字状态)
      };
      // 🏦 「เก็บเงินครบแล้ว」— เจ้าของทัก 2026-08-08: แถวแรกบวกกันแล้วไม่เท่ายอด「ทั้งหมด」(582 vs 571 = หาย 11 ใบ)
      //    ต้นเหตุ: การ์ด「ออก RE แล้ว ยังเก็บไม่ครบ」ตัดใบที่เก็บครบแล้วออก แต่「ทั้งหมด」ยังนับอยู่
      //             ⇒ ใบพวกนั้นไม่โผล่การ์ดไหนเลยทั้งแถว (การ์ดติดตามหนี้ก็ตัดใบที่รับเงินแล้วทิ้งหมด) หาไม่เจอ
      //    แก้: ตัดออกจาก「ทั้งหมด」ด้วย ให้กติกาเดิมของแถวแรกกลับมาจริง — 全部 = Σ 子卡 เป๊ะ
      //    收全的单原来只从RE卡剔除, 却还算在「全部单」里 → 第一排相加对不上; 现在两边一起剔除
      const _reGot = p => _debtGotAmt(p);   // 💵 ยอดที่รับมาแล้ว = ยอดปิด + มัดจำ(AI)
      // 🚨 ยอดบิลว่าง (SO ยังไม่กรอก) + ไม่มีเงินเข้าสักบาท → นั่นคือ「ยอดหาย」ไม่ใช่「เก็บครบ」
      //    ถ้าเหมาว่าครบ ใบจะหายทั้งจากการ์ดและจากยอดรวม = ไม่เหลือร่องรอยให้ใครเห็นอีกเลย ⇒ ให้ค้างในการ์ด RE ไว้
      //    账单金额为0又一分钱没进 = 资料没填, 不算收全; 留在RE卡里, 别静悄悄消失
      const _reCollected = p => { const need = computeRERemaining(p); return need > 0.5 ? (need - _reGot(p)) <= 0.5 : _reGot(p) > 0.5; };
      const _reOpen = p => _acctStage(p) === "re" && !_reCollected(p);   // ✅ ใบขั้น RE ที่ยังต้องตามต่อ (อยู่ในการ์ด + นับในทั้งหมด)
      const _acctMain = p => !(_acctStage(p) === "re" && _reCollected(p));   // 🎯 ใบที่ยังอยู่ในกระแสงานหลักของบัญชี (= ที่นับใน「ทั้งหมด」)
      // 💰 Capex เอกสารครบ 100% แต่ยังไม่มี IV → เดิมหลุดจากทุกการ์ด (ออกจากการ์ด Capex แล้วแต่ยังไม่ใช่ isAcct) จึงไม่โผล่ที่ไหน
      //    ให้ไปนอนรอในการ์ด「รอเปิด IV」ด้วย ให้บัญชีเปิด IV ได้ (owner Ang 2026-07-22) · Capex文件齐但没开IV → 归入待开IV卡, 不再消失
      // 📅 เพิ่มเงื่อนไข: กรอก「วันที่ได้รับเงิน」แล้ว → ไหลเข้าการ์ด「รอออก IV」ทันที (ที่ประชุมบัญชี 2026-07-29)
      //    ตรงกับกฎวางบิลของ Minor ที่ระบบเขียนไว้เอง: 收到钱才开发票 (ดู BILLING_PROCEDURE)
      //    填了「收款日期」→ 立刻进「待开IV」卡 (Minor: 收到钱才开发票)
      //    ⚡ เรียงเงื่อนไขให้ตัวถูกอยู่หน้า (_capexSteps + findCustomerByCode แพงสุด ให้รันท้ายสุด) · 便宜的条件先跑
      const _capexIvReady = p => projectNeedsCapex(p) && (_capexSteps(p).docsPct >= 100 || !!_capexRecvAt(p));
      const capexReadyIv = _P.filter(p => ok(p) && !isAcct(p) && p.billReplyResult !== "approved" && _capexIvReady(p));
      // 🅓 งานขั้น「รอเปิด IV」จาก pipeline (ปุ่ม ➡ ของบัญชี) ที่ยังไม่ isAcct และไม่ซ้ำกับ capexReadyIv
      //    → เข้าการ์ด a-ivwait + a-all (คงกติกา 全部=Σ子卡 ไม่นับซ้ำ)
      const ivwaitStage = _P.filter(p => ok(p) && p.currentStage === "IVWAIT" && !isAcct(p) && p.billReplyResult !== "approved"
        && !_capexIvReady(p));   // ⚠️ _capexIvReady ต้องอยู่ท้ายสุด (แพงสุด) · 最贵的条件放最后
      return [
        // ── 第一排: 全部 + 互斥状态 (加起来 = 全部单) ──
        // ── 第一排: 主流程 — 全部 = 待接受+待开IV+已开IV+已开BI+已开RE (相加正好等于第一张卡 · owner 2026-07-17) ──
        { key: "a-all", emoji: "📋", title: "ทั้งหมด · 全部单", color: "#6b21a8", reason: false, all: true, items: _P.filter(p => ok(p) && p.billReplyResult === "approved" && !p.billingAccepted && !hd(p, "IV")).concat(allAcct.filter(_acctMain)).concat(capexReadyIv).concat(ivwaitStage) },   // 含"待接受"(在途进会计的单)+Capex文件齐待开IV+ขั้นรอเปิด IV(保持相加=全部) · ตัดใบที่เก็บเงินครบแล้วออก (ตรงกับการ์ด RE)
        { key: "a-accept", emoji: "📥", title: "รอรับงาน · 待接受放单", color: "#9333ea", reason: false, handoffList: true, items: _P.filter(p => ok(p) && p.billReplyResult === "approved" && !p.billingAccepted && !hd(p, "IV")) },
        // 📅 rowOpts = มติที่ประชุมบัญชี 2026-07-29 ข้อ 2/3/5 — โชว์เลขที่เอกสาร + วันครบกำหนดในแถวบนการ์ดหน้าแรก
        //    เดิมทำไว้เฉพาะหน้ารายการขั้นตอน การ์ดหน้าแรกไม่มีเลย (owner ทัก 2026-07-30) · 原来只做在阶段列表页, 首页卡没有
        { key: "a-ivwait", emoji: "🧾", title: "รอออก IV · 待开IV", color: "#1e40af", reason: false, rowOpts: { dueField: { key: "IVWAIT", label: "ออก IV·开票" } }, items: allAcct.filter(p => _acctStage(p) === "ivwait").concat(capexReadyIv).concat(ivwaitStage) },   // + Capex เอกสารครบ + ขั้นรอเปิด IV จาก pipeline
        { key: "a-ivdone", emoji: "📤", title: "ออก IV แล้ว รอวางบิล/BI · 已开IV·待放单/开BI", color: "#0d9488", reason: false, rowOpts: { docCols: ["IV"], dueField: { key: "IV", label: "กำหนดวางบิล·开账单" } }, items: allAcct.filter(p => _acctStage(p) === "ivdone") },
        // 💰 การ์ด Capex — ⚠️ กฎเข้า/ออกเปลี่ยนแล้ว (ที่ประชุมบัญชี 2026-07-29, ทับกฎเดิม 2026-07-17)
        //    เดิม: เอกสารครบ 100% **หรือ** มี「วันที่รับเงิน」→ หลุดจากการ์ดทันที
        //    ปัญหา: งานหลุดไปตั้งแต่ยังไม่ได้ออกใบเสร็จ ไม่มีใครตามต่อจนจบ (owner: "อย่าเพิ่งหลุดออกก่อน")
        //    ใหม่: อยู่ในการ์ดจนกว่าจะ **มีเลขที่ใบเสร็จ RE** (_capexHasRE) — ทางออกปกติที่บัญชีกดเองได้
        //          → งานที่เอกสารครบ/มีวันรับเงินแล้วยังอยู่ที่นี่ด้วย (โผล่ที่การ์ด「รอออก IV」พร้อมกันได้
        //            การ์ดนี้อยู่แถวสอง = การ์ดข้ามสถานะ ไม่ถูกนับในผลรวม「ทั้งหมด」อยู่แล้ว)
        //    🚪 ทางออกสำรอง: ปิดงาน/ยกเลิก (คอนเวนชันการ์ดงานค้างของระบบ = ตัดงานที่ปิด/ยกเลิก/รอยกเลิกออกเสมอ)
        //       จึงไม่มีงานเก่าที่ปิดไปแล้วไหลกลับมาค้างถาวรแบบเอาออกไม่ได้ (ดูเงื่อนไขรวมที่ _capexCardOpen)
        //    本卡改为: 开了RE(收据号)才移出 — 原来文件齐/有收款日期就消失, 没人跟到结案
        //    (备用出口: 结案/取消 — 已结案的旧单不会流回来)
        { key: "a-bi", emoji: "💳", title: "วางบิล/BI แล้ว รอรับเงิน · 已开BI·待收款", color: "#16a34a", reason: false, amtFn: _debtOwed, rowOpts: { docCols: ["IV", "BI"], dueField: { key: "BI", label: "ครบกำหนดชำระ·付款到期" } }, items: allAcct.filter(p => _acctStage(p) === "bi") },
        // 🚧 วางบิลแล้วแต่ข้อมูลไม่ครบ — แยกออกมาจากการ์ดข้างบน ยังอยู่ขั้น「วางบิล」เหมือนกัน (บวกกันแล้ว = กองเดิม)
        //    ป้ายในแถวบอกทีละใบว่าขาดอะไร กดเข้าไปเติมได้เลย เติมครบเมื่อไหร่ใบจะเด้งกลับไปการ์ดวางบิลเอง
        //    已放单但资料不全: 逐单标出缺什么, 补齐自动回到上面那张卡
        { key: "a-bi-bad", emoji: "🚧", title: "วางบิลแล้ว แต่ข้อมูลไม่ครบ — ยังเก็บเงินไม่ได้ · 已放单·资料不全·未可收款", color: "#ea580c", reason: false, amtFn: _debtOwed, rowOpts: { docCols: ["IV", "BI"], biBad: true, note: _biBadMovedNote(allAcct) }, items: allAcct.filter(p => _acctStage(p) === "bibad") },
        { key: "a-re", emoji: "✅", title: "ออก RE แล้ว ยังเก็บไม่ครบ · 已开RE·还有未收(收全自动结案)", color: "#059669", reason: false, items: allAcct.filter(_reOpen) },   // 🏦 收全了(余额≤0)离开本卡 **同时也退出「全部单」** (见 _reCollected); 余额=应收−尾款−已收订金(AI) · owner 2026-07-27/31补订金 · 2026-08-08 两边口径统一
        // ── 第二排: 跨状态 / 进来的 / 提醒 ──
        { key: "_abreak", rowBreak: true },
        { key: "a-cancelpending", emoji: "⏳", title: "รอยกเลิก—ต้องออก CN/แก้บิล หรือยกเลิกเฉย ๆ · 待取消(需开CN/改账单 或 直接取消)", color: "#dc2626", reason: false, cancelPendingList: true, acctCancel: true, items: _P.filter(p => p.cancelPending && !p.closeStatus && !p.cancelCollect) },   // 🔓 也收销售侧要取消的单(没开IV/BI, 不用CN, 直接取消) — 免得取消单藏起来没人看 (owner 2026-08-13)
        { key: "a-ivbounce", emoji: "🧾", title: "เคยออก IV แต่ IV ถูกยกเลิก/ลบ → บัญชีตามต่อ · 曾开IV又作废·会计跟进", color: "#7c3aed", reason: false, ivBounceList: true, hideTile: true, items: _P.filter(_ivBounce), viewItems: _ivbView, doneItems: _ivbDone },   // 🚫 作废此卡, 单已并入追踪卡 (owner 2026-09-17); hideTile=不再显示, 逻辑保留备查
        { key: "a-ret", emoji: "↩", title: "ถูกตีกลับ · 被退回会计", color: "#b91c1c", reason: true, items: _P.filter(p => ok(p) && p.returnedTo === "ฝ่ายบัญชี") },
        { key: "a-soedit-fix", emoji: "🔤", title: "แก้ยอด SO(กรอกผิด) รอตรวจ · 改SO金额(输入错误)待核对", color: "#4f46e5", reason: false, soEdit: true, items: _P.filter(p => { const e = ok(p) && soOpenEdit(p); return e && e.kind === "fixerror" && !e.amountOK; }) },
        { key: "a-installpay", emoji: "🔧", title: "จ่ายค่าติดตั้ง(รอจ่าย) · 待付安装费(采购已交)", color: "#0891b2", reason: false, installPay: true, items: _P.filter(p => p.status !== "cancelled" && _instAssigns(p).some(a => a.settled && !a.paid)) },
        { key: "a-printospay", emoji: "🖨️", title: "ค่าพิมพ์ส่งนอก(รอจ่าย) · 待付喷绘外包(采购已交)", color: "#0e7490", reason: false, printOsPay: true, osAcctPay: true, items: _P.filter(p => p.status !== "cancelled" && _printOsSettledUnpaid(p)) },   // 💸 结案单欠师傅费也留着直到付款 (owner 2026-09-17)
        // 「等待收款(旧账)」已移到业务卡(见 defs.sales 的 a-park) · owner 2026-07-27
        // 💰 Capex 移到第二行(跨状态卡, 放追款前) — 那些单已算在主流程卡里, 不进"全部单"总和 (owner 2026-07-18)
        { key: "a-capex", emoji: "💰", title: "Capex ตามจนออกใบเสร็จ RE · Capex跟到开RE为止", color: "#b45309", reason: false, capexList: true, items: _P.filter(_capexCardOpen) },
        // 🧾 等开减账单 — 2 แหล่งรวมกัน: (ก) รายการที่สคริปต์กระทบยอดทิ้งไว้ใน creditNoteWait (ของเดิม ไม่ขึ้นกับว่าระบบมีใบงานไหม)
        //                                (ข) ใบงานที่ฝ่ายขายมาร์กว่าต้องลดหนี้ หรือคนกดโอนเข้าเอง (_isCrWait) · 业务标记/人工加入的工单
        { key: "a-creditnote", emoji: "🧾", title: "รอออกใบลดหนี้ · 等开减账单", color: "#0891b2", reason: false, creditNoteList: true, items: (Array.isArray(creditNoteWait) ? creditNoteWait : []).filter(x => !x.resolved).map(x => ({ ...x, value: Number(x.amount) || 0 })).concat(_P.filter(_isCrWait).map(_crWaitRow)) },
        // ➖ ออกใบลดหนี้ **แล้ว** แต่ยังไม่ได้เอาไปตัด — คนละกองกับ「รอออกใบลดหนี้」ข้างบน (อันนั้น = ยังไม่ได้ออกใบ)
        //    ใบพวกนี้ยังไม่หักจากยอดงาน รอเลือกมาตัดในบิล RE ตอนรับเงิน (เหมือน Express) · 已开SR但未冲销,收款时再选
        //    🔑 `|| _isSrFloat(p)` = ใบลดหนี้ลอย (ไม่มีคู่ IV) ปิดงานตั้งแต่เกิด ⇒ `ok(p)` เป็น false เสมอ
        //       ต้องปล่อยเข้าการ์ดนี้เป็นพิเศษ ไม่งั้นสร้างแล้วไม่โผล่ที่ไหนเลย · 挂账减债单天生已结案, 本卡特别放行
        { key: "a-srpending", emoji: "➖", title: "SR รอตัดหนี้ · 待冲销减债单", color: "#9333ea", reason: false, items: _P.filter(p => (ok(p) || _isSrFloat(p)) && _srIsPending(p) && !_srApplied(p)) },
        // ➕ ออกใบเพิ่มหนี้ **แล้ว** แต่ยังไม่ได้บวกเข้ายอด — ฝาแฝดของการ์ดข้างบน แต่ทิศตรงข้าม (DR = เพิ่มหนี้)
        //    ⚠️ กองนี้แปลว่า「หนี้จริงมากกว่าที่ระบบโชว์」 ⇒ ต้องเห็นชัด ๆ ไม่งั้นเก็บเงินขาด · 已开DR但未追加,实际欠款比系统显示的多
        { key: "a-drpending", emoji: "➕", title: "DR รอเก็บเพิ่ม · 待追加增债单", color: "#b45309", reason: false, items: _P.filter(p => ok(p) && _drIsPending(p) && !_drApplied(p)) },
        // ⚠️ 催款 = 已开BI(放了账单)之后才追 (owner 2026-07-25): 已开IV但没开BI的单不进追款, 只留在「已开IV待开BI」卡由专人开BI, 不重复
        // 📌 หนี้เก่า (IV ก่อน 2569) — เจ้าของสั่ง 2026-08-04: **เข้าเองอัตโนมัติทุกใบ** ไม่ต้องรอใครกด「เพิ่มเข้าติดตาม」
        //    เดิมต้องติ๊ก `debtChase` เองก่อนถึงจะเข้า ⇒ ใบที่ไม่มีใครติ๊กไม่โผล่ที่ไหนเลย จมอยู่ในกอง BI ใบใหญ่
        //    ในการ์ดแยกเป็น 2 บล็อก: คัดกรองแล้ว (ติ๊กแล้ว) กับ「ยังไม่ได้คัดกรอง」
        //    旧账自动全进(不用先手动加), 卡内分「已筛选」和「还没筛选」两块
        // 💳 ประตูเข้าการ์ดติดตามหนี้ = 「วางบิลสมบูรณ์」ชุดเดียวกับการ์ดวางบิล (_biReady) — เจ้าของสั่ง 2026-08-04
        //    เดิมใช้แค่「มีเลข BI หรือ statusText วางบิลแล้ว」→ ใบที่ไม่มีเลข IV เลยตกร่อง ไม่เข้าทั้ง 2 การ์ด หายไปจากการติดตามเลย
        //    ตอนนี้ใบที่ยังไม่สมบูรณ์ไปรออยู่การ์ด「วางบิลแล้วแต่ข้อมูลไม่ครบ」แทน เติมครบแล้วค่อยไหลเข้ามาตาม · 入口跟放单卡同一套判定
        // 🚧 ทางลัดของคน: ใบที่ถูกติ๊กย้ายเข้ามาเอง (debtForce) เข้าได้เลย ไม่ต้องผ่าน _biReady/_debtHasIV
        //    — งานเก่าเอกสารไม่ครบเป็นร้อยใบ ตามเติมไม่ไหว แต่ต้องตามเก็บเงิน (เจ้าของสั่ง 2026-08-05)
        //    人工移入的单直接进卡, 不用等资料齐/开IV
        // 📊 การ์ดใหม่ (เจ้าของสั่ง 2026-08-06): ประวัติการตามหนี้ทั้งหมด ย้ายออกมาจาก 2 การ์ดข้างล่างนี้
        //    รวมหนี้ก่อน 2569 + 2569+ ไว้ที่เดียว · 2 แท็บ「สัปดาห์นี้ / ประวัติทั้งหมด」· ดูอย่างเดียว ไม่ต้องกรอกอะไร
        //    新卡: 追款跟进记录(旧账+新账合并), 从下面两张卡搬出来, 只看不填
        // 📊 ตารางอายุหนี้ — ดูอย่างเดียว เลือก「ณ วันที่」ย้อนหลังได้ · 账龄表(只读, 可回溯截止日)
        { key: "a-aging", emoji: "📊", title: "ตารางอายุหนี้ · 账龄表", color: "#0f766e", reason: false, amtFn: _debtOwed, arAging: true, items: _P.filter(p => _dwInScope(p)) },
        { key: "a-blacklist", emoji: "🚫", title: "ลูกค้าแบล็คลิสต์ ไม่จ่ายเงิน · 黑名单客户(欠款不还)", color: "#b91c1c", reason: false, amtFn: _debtOwed, blacklist: true, items: _blCardItems(_P) },   // 会计手动加入 (owner 2026-10-07)
        { key: "a-debt", emoji: "📌", title: "ติดตามหนี้เก่า (ก่อน 2569) · 追款·旧账(2569前)", color: "#b91c1c", reason: false, amtFn: _debtOwed, debtTrack: true, items: _P.filter(p => _debtCardOK(p) && !_debtIsNew(p) && (_debtHasBI(p) || _debtForceOf(p) === "old") && !(typeof _capexCardOpen === "function" && _capexCardOpen(p))) },   // 自动进卡=真实BI号; 人工标「旧账」(debtForce=old)即使没BI也进卡(owner 2026-08-13) · 🚫 已在会计Capex卡的单不重复进追款(owner 2026-09-17: Capex和追款卡重复; 正常有IV的Capex不在Capex卡→照留追款)
        { key: "a-debt-month", emoji: "📅", title: "หนี้รายเดือน (2569+) แยกตามวันครบชำระ · 按月应收(2569+)", color: "#ea580c", reason: false, amtFn: _debtOwed, debtTrackMonth: true, items: _P.filter(p => _debtInNewPool(p) && !_debtNotDue(p) && !(typeof _capexCardOpen === "function" && _capexCardOpen(p))) },   // 自动进卡=真实BI号; 人工标「新账」(debtForce=new)即使没BI也进卡(owner 2026-08-13) · 🚫 已在会计Capex卡的单不重复进追款 (owner 2026-09-17)
        { key: "a-debt-notdue", emoji: "⏳", title: "หนี้รายเดือน (2569+) ยังไม่ถึงกำหนดชำระ · 按月应收·未到期", color: "#0891b2", reason: false, amtFn: _debtOwed, debtTrackMonth: true, items: _P.filter(p => _debtInNewPool(p) && _debtNotDue(p) && !(typeof _capexCardOpen === "function" && _capexCardOpen(p))) },   // ⏳ 未到期单独一卡 (owner 2026-10-30)
        // 📄 หนังสือรับรองหัก ณ ที่จ่าย 3% (50 ทวิ) — ย้ายจากฝ่ายขายมาบัญชี · 预扣税凭证从业务转来会计 (owner 2026-07-30)
        { key: "s-wht-wait", emoji: "⏳", title: "ยังไม่ได้รับหนังสือหัก ณ ที่จ่าย · 未收到预扣税凭证", color: "#dc2626", reason: false, whtSales: true, whtMode: "wait",
          whtTile: true, whtFlat: _whtFlatWait, whtN: _whtFlatWait.length, whtAmt: _whtSumOf(_whtFlatWait), items: _whtJobsOf(_whtFlatWait) },
        { key: "s-wht-got", emoji: "📄", title: "ได้รับหนังสือหัก ณ ที่จ่ายแล้ว · 已收到预扣税凭证", color: "#16a34a", reason: false, whtSales: true, whtMode: "got",
          whtTile: true, whtFlat: _whtFlatGot, whtN: _whtFlatGot.length, whtAmt: _whtSumOf(_whtFlatGot), items: _whtJobsOf(_whtFlatGot) },
      ];
    })(),
    // 👑 排「管理层」— 只有老板(thanaporn super)+ Paul 看得到 (owner 2026-09-26「做一排属于我和Paul的卡, 先放这张, 回头再挪别的管理层卡进来」)
    //    用 isPaulApprover()(=super + Paul; 切部门视角时=false, 所以老板切视角检查员工时也看不到 → 能验证员工确实看不到)
    management: !__needDep("management") ? [] : ((typeof isPaulApprover === "function" && isPaulApprover()) ? [
      // ⚖️ 待律师处理 — 我们追无进度 → 交律师跟 → 最后不行则取消成坏账 (owner 2026-09-28); 只有老板+Paul看得到
      { key: "a-legal", emoji: "⚖️", title: "รอทนายความติดตามหนี้ · 待律师处理(交律师追)", color: "#b45309", reason: false, amtFn: _debtOwed, rowOpts: { docCols: ["IV", "BI"] }, items: _P.filter(p => p.legalTrack && p.status !== "cancelled" && !p.closeStatus) },
      // 🧠 Claude 纠错记录(按卡片分类) — 原在会计排, 移来管理层 (owner 2026-09-14 建 → 2026-09-26 归管理层)
      { key: "a-fixlog", emoji: "🧠", title: "Claude 纠错记录 · 犯错清单(按卡分类)", color: "#7c3aed", reason: false, fixLog: true, items: _CLAUDE_FIXLOG },
    ] : []),
  };
const _salesViewer = !permIsAdmin() && _inDept("ฝ่ายขาย") && !_inAnyDept(["ฝ่ายบัญชี", "ฝ่ายการเงิน"]);
const _effDep = _impDept || currentUser?.profile?.department || "";
const _puViewer = permIsAdmin() || _inAnyDept(["ฝ่ายจัดซื้อ", "ผู้บริหาร"]) || _effDep === "ฝ่ายจัดซื้อ" || _effDep === "ผู้บริหาร" || (typeof permCan === "function" && permCan("viewAllPages"));
const _designViewer = !permIsAdmin() && _effDep === "ฝ่ายออกแบบ" && _myDepts().length <= 1;
const _floorViewer = !permIsAdmin() && (typeof isFloorWorker === "function" && isFloorWorker());
    return { defs, _salesViewer, _puViewer, _designViewer, _floorViewer };
  };
  const __r = __core(undefined);
  // ---- tile loop: same rules as Testing's render (hideTile / viewer filters / count / amount / dim), minus the HTML ----
  const rows = [];
  Object.entries(__r.defs).forEach(([dep, cards]) => {
    cards = cards.filter(c => c && !c.hideTile);
    let hidden = false;
    if (__r._designViewer) { if (dep !== "production") hidden = true; else cards = cards.filter(c => c.key === "p-making" || c.key === "d-outsource"); }
    if (__r._floorViewer) { if (dep !== "production") hidden = true; else cards = cards.filter(c => c.key === "p-making"); }
    if (dep === "purchasing" && !__r._puViewer) hidden = true;
    if (dep === "management" && !(typeof isPaulApprover === "function" && isPaulApprover())) hidden = true;
    if (dep === "accounting" && __r._salesViewer) cards = cards.filter(c => c.key === "a-ivwait" || c.key === "a-ivdone");
    const tiles = cards.map(c => {
      if (c.rowBreak) return { key: c.key, rowBreak: true };
      if (c.docFlowLink) return { key: c.key, docFlowLink: true };
      const _ti = c.tileItems || c.items;
      const _amtOf = c.amtFn || (p => Number(p.value) || 0);
      const n = c.whtTile ? c.whtN : _ti.length, amt = _ti.reduce((s, p) => s + _amtOf(p), 0), dim = n === 0 && !c.all && !c.urgentQuota && !c.meetingToday && !c.approvalHub && !c.mailFollow && !c.rushJob;
      let kind = "default", count = n, sub = null, late = 0;
      if (c.meetingToday) { kind = "meeting"; sub = (c.doneItems || []).length; }
      else if (c.approvalHub) kind = "approval";
      else if (c.mailFollow) kind = "mail";
      else if (c.rushJob) { kind = "rush"; const open = c.items.filter(p => !_rushDone(p)); late = open.filter(p => { const dl = _rushDaysLeft(p); return dl != null && dl < 0; }).length; count = open.length; sub = n; }
      else if (c.whtTile) { kind = "wht"; }
      const reqN = c.installNudge ? c.items.filter(p => p.installDateReqNew).length : 0;
      if (ctx.summaryOnly) {
        return { key: c.key, emoji: c.emoji, title: c.title, color: c.color, all: !!c.all, dim, kind, count, amount: c.whtTile ? (c.whtAmt || 0) : amt, sub, late, reqN, tileNote: c.tileNote || "", jobIds: [], itemIds: [] };
      }
      const ids = (Array.isArray(c.items) ? c.items : []).concat(c.whtTile ? [] : _ti).map(p => p && (p.id ?? (p.p && p.p.id))).filter(Boolean);
      return { key: c.key, emoji: c.emoji, title: c.title, color: c.color, all: !!c.all, dim, kind, count, amount: c.whtTile ? (c.whtAmt || 0) : amt, sub, late, reqN, tileNote: c.tileNote || "", jobIds: [...new Set(ids.map(String))], itemIds: [...new Set((Array.isArray(c.items) ? c.items : []).map(p => p && (p.id ?? (p.p && p.p.id))).filter(Boolean).map(String))] };
    });
    rows.push({ dep, hidden, tiles });
  });
  const _sysAct = projects.filter(p => !p.closeStatus && p.status !== "cancelled");
  const sysTotal = { count: _sysAct.length, amount: _sysAct.reduce((s, p) => s + (Number(p.value) || 0), 0), closed: projects.filter(p => p.closeStatus || p.status === "cancelled").length };
  return { rows, sysTotal, canSeeAmount: !!canSeeAmount() };
}
