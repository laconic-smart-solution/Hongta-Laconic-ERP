// 🧩 shared/form-helpers.js — 批5b-1(2026-11-04): 开单表单的自洽小助手搬出 app.js。
//   computeStagesForCurrent(纯逻辑: p/targetKey参数 + MODAL_FLOW_ORDER常量) /
//   applyOrderTypeUI(换订单类型显隐表单字段, 纯DOM; 调 renderJobTimeline/renderFileCenter 经 window 桥接) /
//   captureModalDraft(读表单→草稿对象; DRAFT_FIELDS/DRAFT_CHECKS 随之搬进来, 仅此函数用)。
//   本地 $ = getElementById(无闭包)。只被 app.js import(单文件升版不连锁)。?v= 跟版本一起升。
import { MODAL_FLOW_ORDER } from "./constants.js?v=5.1122.0";
const $ = (id) => document.getElementById(id);

const DRAFT_FIELDS = [
  "f-doc-number","f-branch","f-title","f-customer","f-customer-code","f-group",
  "f-phone","f-value","f-price-gross","f-price-discount","f-price-vat","f-price-final","f-qt-gross","f-qt-discount","f-qt-vat","f-qt-amount","f-start-date","f-install-date","f-install-map","f-doc-req-date","f-doc-req-type","f-primary-owner","f-close-status","f-closed-date",
  "f-status-select","f-status-text","f-notes","f-wf-type","f-po-number","f-sf-reason","f-site-date","f-brand-tag",
  "f-cm-status","f-cm-name","f-cm-image-url","f-photo-url","f-capex-image-url","f-paul-sign-date",
  "f-delivery-url","f-invoice-url","f-otherdoc-url","f-bill-folder-url","f-delivery-date","f-bill-email-date","f-bill-pay-date",
  "f-status","f-event-type","f-special-route","f-event-desc","f-event-amount","f-issue-stage","f-issue-cause","f-comment",
  "f-issue-owner","f-issue-start-date","f-issue-due-date","f-issue-result"
];
const DRAFT_CHECKS = ["opt-po","opt-editso","opt-step","opt-fix","opt-cm","opt-capex","opt-ivwait","opt-site","opt-ai","opt-billing","opt-sr","opt-dr","opt-sf","opt-sx","f-has-photo","f-delivery-done","f-invoice-done","f-otherdoc-done","f-paul-signed","f-bill-email-sent"];

export function captureModalDraft() {
  const draft = { fields: {}, checks: {}, stages: {} };
  DRAFT_FIELDS.forEach(id => { const el = $(id); if (el) draft.fields[id] = el.value; });
  DRAFT_CHECKS.forEach(id => { const el = $(id); if (el) draft.checks[id] = el.checked; });
  document.querySelectorAll("#stages-editor .stage-edit").forEach(row => {
    draft.stages[row.dataset.key] = {
      docNumber: row.querySelector(".se-docnum")?.value || "",
      owner: row.querySelector(".se-owner")?.value || "",
      dept: row.querySelector(".se-dept")?.value || "",
      startDate: row.querySelector(".se-start")?.value || "",
      dueDate: row.querySelector(".se-duedate")?.value || "",
      completedDate: row.querySelector(".se-end")?.value || "",
      refixDate: row.querySelector(".se-refix")?.value || "",
      fixedDone: row.querySelector(".se-fixed") ? row.querySelector(".se-fixed").checked : false,
      pending: row.querySelector(".se-sr-pending") ? row.querySelector(".se-sr-pending").checked : false,   // ➖ SR รอตัดตอนรับชำระ
      amount: row.querySelector(".se-amount")?.value || "",
      repairType: row.querySelector(".se-sx-type")?.value || "",       // 🛠 SX ประเภทซ่อม
      sxAmount: row.querySelector(".se-sx-amount")?.value || "",        // 🛠 SX ค่าซ่อม
      paidAmount: row.querySelector(".se-paid-amt")?.value || "",
      paidDate: row.querySelector(".se-paid-date")?.value || "",
      whtNumber: row.querySelector(".se-wht-num")?.value || "",
      whtAmount: row.querySelector(".se-wht-amt")?.value || "",
      installerType: row.querySelector(".se-installer-type")?.value || "",
      supervisor: row.querySelector(".se-supervisor")?.value || "",
      installNote: row.querySelector(".se-install-note")?.value || "",
      installApproved: row.querySelector(".se-install-approved") ? row.querySelector(".se-install-approved").checked : false,
      rrNumber: row.querySelector(".se-rr-number")?.value || "",
      installTime: row.querySelector(".se-install-time")?.value || "",
      workDetail: row.querySelector(".se-install-workdetail")?.value || "",
      approver: row.querySelector(".se-editso-approver")?.value || "",
      approved: row.querySelector(".se-editso-approved") ? row.querySelector(".se-editso-approved").checked : false,
      status: row.dataset.status || "pending"
    };
  });
  return draft;
}

export function computeStagesForCurrent(p, targetKey) {
  const order = MODAL_FLOW_ORDER;
  const skipped = new Set();
  if (!p.poNeeded) skipped.add("PO");
  if (!p.editSoNeeded) skipped.add("EDITSO");
  if (!p.stepNeeded) skipped.add("STEP");
  if (!p.fixNeeded) skipped.add("FIXWORK");
  if (!p.cmNeeded) skipped.add("CM");
  if (!p.capexNeeded) { skipped.add("CAPEX"); skipped.add("WAITCAPEX"); }
  if (!p.ivWaitNeeded) skipped.add("IVWAIT");   // 🕓 รอเปิด IV
  if (p.billingNeeded === false) skipped.add("BI");
  if (!p.srNeeded) skipped.add("SR");
  if (!p.drNeeded) skipped.add("DR");
  if (!p.needSiteVisit) skipped.add("SS");   // 🔍 SS ดูหน้างาน
  if (!p.sfNeeded) skipped.add("SF");        // 🆓 SF งานฟรี
  if (!p.sxNeeded) skipped.add("SX");        // 🛠 SX งานซ่อม
  const tIdx = order.indexOf(targetKey);
  const stages = { ...(p.stages || {}) };
  order.forEach((k, i) => {
    if (k === "SR" || k === "DR" || k === "SS" || k === "SF" || k === "SX") return;   // ไม่ยุ่ง SR/DR/SS/SF/SX (ขั้นเสริม modal-only)
    if (skipped.has(k)) { if (stages[k]) stages[k] = { ...stages[k], status: "skipped" }; return; }
    const cur = stages[k] || {};
    stages[k] = { ...cur, status: i < tIdx ? "done" : (i === tIdx ? "current" : "pending") };
  });
  return stages;
}

export function applyOrderTypeUI() {
  const t = $("f-order-type")?.value || "SO";
  { const _md = $("modal"); if (_md) _md.classList.toggle("stk-form", t === "Stock"); }   // 📦 库存单精简: 加class由CSS隐掉所有非库存区块(含以后新增) owner 2026-09-12
  { const _md = $("modal"); if (_md) _md.classList.toggle("svc-nobill", ["SD", "SF", "SS", "SX"].includes(t)); }   // 🧹 服务/内部单不收客户钱 → CSS隐放单/会计/账单块 (owner 2026-11-11)
  const rw = $("f-repair-type-wrap"); if (rw) rw.style.display = "none";   // SX 一律免费, 不用选收费/免费
  const bw = $("f-repair-blame-wrap"); if (bw) bw.style.display = (t === "SX") ? "" : "none";   // 🛠 SX 维修责任方(是谁的原因)
  // 🚫 SX维修/SF免费/SS看现场 = 不收钱 → 隐藏 QT号/报价金额/QT文件/CM 等收钱填写区 (owner 2026-09-10)
  const _noMoney = (t === "SX" || t === "SF" || t === "SS" || t === "SD");   // 🛠 SD 损坏重做不收客户钱
  ["qt-pdf-row", "qt-number-row", "qt-price-wrap", "cm-person-row", "qt-doc-section"].forEach(id => { const el = $(id); if (el) el.style.display = _noMoney ? "none" : ""; });
  try { document.querySelectorAll(".jd-jump[data-money]").forEach(b => { b.style.display = _noMoney ? "none" : ""; }); } catch (e) {}   // 顶部跳转按钮 QT/AI/IV/BI/RE 也隐藏
  try { window.renderJobTimeline(); } catch (e) {}   // 🔄 流程图重画(去掉收钱节点)
  try { if (typeof window.renderFileCenter === "function") window.renderFileCenter(); } catch (e) {}   // 🛠 换类型(如SX)→ 文件中心标签跟着变(SX只留现场图/设计图) (owner 2026-10-07)
  { const pw = $("po-num-wrap"); if (pw) pw.style.display = (t === "SX") ? "none" : ""; }   // 🛠 SX 免费维修不需要客户PO → 隐藏PO号区 (owner 2026-10-07)
  const sw = $("f-stock-wrap"); if (sw) sw.style.display = t === "Stock" ? "" : "none";
  const sfw = $("f-sf-reason-wrap"); if (sfw) sfw.style.display = (t === "SF" || t === "SS") ? "" : "none";   // 🆓SF/🔍SS 显示原因栏
  const sod = $("f-so-date-wrap"); if (sod) sod.style.display = (t === "SF" || t === "SS") ? "none" : "";     // 📅 SO日期: SF/SS 让位给原因栏
  const ssw = $("f-site-date-wrap"); if (ssw) ssw.style.display = (t === "SS") ? "" : "none";   // 🔍SS 看现场预约日期
  const dmw = $("f-dmg-wrap"); if (dmw) dmw.style.display = (t === "SD") ? "" : "none";   // 🛠 SD 损坏重做字段
  try { if (t === "SD" && typeof window._dmgSyncParty === "function") window._dmgSyncParty(); } catch (e) {}   // 责任方→师傅/员工子栏显隐+填师傅下拉
  const doc = $("f-doc-number");
  if (doc) doc.placeholder = t === "SX" ? "เช่น SX6802065 · 维修单号" : t === "SN" ? "เช่น SN6802065 · 例如" : t === "SF" ? "เช่น SF105006 · 免费单号" : t === "SS" ? "เช่น SS105006 · 看现场单号" : t === "SD" ? "เช่น SD6900001 · 损坏重做单号" : t === "Stock" ? "เช่น STOCK001 · 库存编号" : "เช่น SO6802065 · 例如";
  // 📐 SS看现场 / SX维修: 多半无需设计稿(只现场图) → 提示 + 放开设计图上传给业务员
  const ssx = (t === "SS" || t === "SX");
  const dHint = $("design-ssx-hint"); if (dHint) dHint.style.display = ssx ? "" : "none";
  const dMain = $("design-label-main");
  if (dMain) dMain.innerHTML = ssx
    ? `📐 รูปหน้างาน / แบบ · 现场图/设计图 <span style="font-size:10.5px;color:var(--text-muted);font-weight:400;">(เซลล์อัปโหลดได้ · 业务可上传)</span>`
    : `📐 แบบ/ดีไซน์ (PDF) — ให้ฝ่ายผลิต · 设计稿(PDF·给生产) <span style="font-size:10.5px;color:var(--text-muted);font-weight:400;">(ฝ่ายออกแบบวางลิงก์ไฟล์สุดท้าย · 设计部贴最终稿链接)</span>`;
  if (ssx) {
    const dInp = $("f-design-url"); if (dInp) { dInp.disabled = false; dInp.style.background = "#fff"; }
    const db = $("btn-design-drive"); if (db && db.parentNode) db.parentNode.querySelectorAll("button").forEach(b => { b.disabled = false; });   // 放开 📤上传/📂打开 按钮
  }
}
