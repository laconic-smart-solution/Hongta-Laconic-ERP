// 🧩 shared/prints.js — 打印/文档生成函数 (重构批3.4, 2026-11-03 从 app.js 搬出)
//    工单存档单 _printJob / 生产单 _prodSheet / 客户交付单 _deliveryTemplate / 加急审批表 _rushFormPrint — 用 window.open+document.write 生成 A4 打印页。
//    依赖: escapeHTML/escapeAttr/_driveImageUrl(import utils) + 实时数据 window._getProjects/_getGroups/_getEditingId(live-getter)
//          + 本模块内 _fmtWhen(时间格式化, 2026-11-04 从 app.js 搬进来) + window 桥接助手(_prodImageList/_viewImgUrls/_readQtItemsFromDOM/_brandsForOrder/renderBrandChips/_openJob/toast)。
//    ⚠️ 不改任何逻辑/UI/权限 — 纯结构搬迁, 原 window 挂载+事件绑定保留在 app.js。
//    ⚠️ ?v= 与 app.js 对齐(utils 5.1123) 复用同一模块实例。
import { escapeHTML, escapeAttr, _driveImageUrl } from "./utils.js?v=5.1123.0";

const $ = (id) => document.getElementById(id);   // 与 app.js 同义(纯 DOM 取元素), 无闭包依赖

// 🧩 重构批fmt: 时间戳(含 Firestore Timestamp)→ 泰式日期时间字符串。原在 app.js 只给本模块用, 搬进来并删 window 桥接。纯函数。
function _fmtWhen(x) {
  if (!x) return "";
  try {
    if (typeof x === "object" && typeof x.toDate === "function") x = x.toDate();
    const d = new Date(x);
    if (isNaN(d)) return String(x);
    return d.toLocaleString("th-TH", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  } catch { return String(x); }
}

export function _printJob(id) {
  const projects = window._getProjects();   // 🧩 重构批3.4: live-getter 取实时数据(非快照)
  const p = projects.find(x => x.id === id);
  if (!p) { window.toast("บันทึกงานก่อน · 请先保存工单", "error"); return; }
  const esc = s => escapeHTML(String(s == null ? "" : s));
  const typeLabel = p.orderType === "SX" ? "SX 维修单" : p.orderType === "SN" ? "SN 销售/安装单" : p.orderType === "SF" ? "SF 免费单/样品" : p.orderType === "SS" ? "SS 看现场/勘察" : p.orderType === "Stock" ? "Stock 库存单" : "SO 销售/安装单";
  const st = k => p.stages?.[k]?.docNumber || "";
  // 基本信息行
  const info = [
    ["เลขที่ · 单号", esc(p.docNumber) + ` <b>(${esc(typeLabel)})</b>`],
    ["ลูกค้า · 客户", esc(p.customer) + (p.customerCode ? ` (${esc(p.customerCode)})` : "")],
    ["สาขา · 分店", esc(p.branch)],
    ["กลุ่ม · 组别", esc(p.group)],
    ["ปี/เดือน · 年/月", esc(p.year) + " / " + esc(p.month)],
    ["มูลค่า · 金额", "฿" + (Number(p.value) || 0).toLocaleString()],
    ["ผู้ดูแล · 负责人", esc(p.primaryOwner)],
    ["สถานะ · 状态", esc(p.statusText)],
    ["QT / SO", esc(st("QT")) + " / " + esc(st("SO"))],
    ["IV / BI / RE", esc(st("IV")) + " / " + esc(st("BI")) + " / " + esc(st("PAID"))],
  ];
  if (p.orderType === "Stock") {
    info.push(["ที่มา·来源", p.stockSourceType === "return" ? "客户拆回旧品·ลูกค้าคืน" : "旧SO·จาก SO"], ["มาจาก·来源SO", esc(p.stockSourceSO)],
      ["เนื้อหา·内容", esc(p.stockContent)], ["ขนาด·尺寸", esc(p.stockSize)], ["รับเข้าสต๊อก·入库日", esc(p.stockReceivedDate)],
      ["ใช้กับ·用于SO", esc(p.stockUsedSO)], ["เบิกวันที่·领用日", esc(p.stockUsedDate)], ["ใช้กับลูกค้า·用于客户", esc(p.stockUsedCustomer)],
      ["สาขา·分店", esc(p.stockUsedBranch)], ["ผู้ขอเบิก·申请人", esc(p.stockRequestedBy)]);
  }
  if (p.orderType === "SX") info.push(["ประเภทซ่อม·维修", p.repairType === "paid" ? "收费维修·คิดเงิน" : p.repairType === "free" ? "免费维修·ฟรี" : "ยังไม่ระบุ·未选(收/免)"]);
  if (p.orderType === "SF") info.push(["⭐ ประเภท·类型", "🆓 งานฟรี/ตัวอย่าง · 免费单/做样品"]);
  if (p.orderType === "SS") info.push(["⭐ ประเภท·类型", "🔍 ดูหน้างาน/สำรวจ · 看现场/勘察"]);
  if (p.sfReason) info.push(["📝 สาเหตุ/จุดประสงค์·原因/目的", esc(p.sfReason)]);
  if (p.notes) info.push(["หมายเหตุ·备注", esc(p.notes)]);
  const half = Math.ceil(info.length / 2);
  const infoCol = arr => arr.map(([k, v]) => `<tr><td class="k">${k}</td><td>${v}</td></tr>`).join("");
  const infoLeft = infoCol(info.slice(0, half));
  const infoRight = infoCol(info.slice(half));
  // 流程节点证据
  const steps = [
    ["🏭 放行生产 · ปล่อยผลิต", p.soReleased, p.soReleasedBy, p.soReleasedAt],
    ["✅ QC 通过 · QC ผ่าน", p.qcPassed, p.qcPassedBy, p.qcPassedAt],
    ["↩ 生产退业务 · ส่งกลับฝ่ายขาย", p.productionDone, p.productionDoneBy, p.productionDoneAt],
    ["🔧 安装完成 · ติดตั้งเสร็จ", p.stages?.STEP?.installApproved, "", ""],
    ["✉️ 发放单邮件 · ส่งเมลวางบิล", !!p.billCustEmailDate, "", (p.billCustEmailDate || "").slice(0, 16).replace("T", " ")],
    ["✍ Paul 批准 · อนุมัติ", p.paulSigned, p.paulApprovedBy, p.paulSignDate],
    ["📥 会计接受放单 · บัญชีรับงาน", p.billingAccepted, p.billingAcceptedBy, p.billingAcceptedAt],
  ];
  if (p.orderType === "Stock") {
    steps.push(
      ["📦 生产同意发放 · ผลิตอนุมัติจ่าย", p.stockProdOk, p.stockProdOkBy, p.stockProdOkAt],
      ["✍ 主管批准 · หัวหน้าอนุมัติ", p.stockPaulOk, p.stockPaulOkBy, p.stockPaulOkAt],
      ["🎉 已发放 · จ่ายออกแล้ว", p.stockReleased, "", p.stockReleasedAt],
    );
  }
  const stepRows = steps.map(([label, done, by, at]) =>
    `<tr><td>${label}</td><td class="c">${done ? "✔" : "—"}</td><td>${esc(by)}</td><td>${esc(_fmtWhen(at))}</td></tr>`
  ).join("");
  // 退回记录
  const rets = (p.returns || []).map(r =>
    `<tr><td>${esc(r.to)}</td><td>${esc(r.reason)}</td><td>${esc(r.by)}</td><td>${esc(_fmtWhen(r.at))}</td></tr>`
  ).join("");
  const retBlock = rets ? `<div class="sec">↩ ประวัติส่งคืน · 退回记录</div>
    <table><tr><th>ส่งไป·退给</th><th>เหตุผล·原因</th><th>โดย·经办</th><th>เวลา·时间</th></tr>${rets}</table>` : "";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.docNumber)} 存档</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Tahoma','Microsoft Sans Serif',sans-serif; font-size: 12px; color: #111; margin: 0; }
    h1 { font-size: 18px; margin: 0 0 2px; }
    .sub { color: #555; font-size: 11px; margin-bottom: 8px; }
    .sec { font-weight: 700; background: #f0f0f0; padding: 4px 7px; margin: 10px 0 4px; border-left: 4px solid #1d4ed8; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
    td, th { border: 1px solid #999; padding: 4px 7px; vertical-align: top; }
    th { background: #f3f4f6; text-align: left; font-size: 11px; }
    td.k { background: #f8fafc; font-weight: 600; width: 130px; white-space: nowrap; }
    td.c { text-align: center; width: 38px; font-weight: 700; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }
    .sign { display: flex; justify-content: space-between; margin-top: 26px; gap: 14px; }
    .sign div { flex: 1; text-align: center; border-top: 1px solid #333; padding-top: 5px; font-size: 11px; }
    .foot { margin-top: 10px; font-size: 10px; color: #888; text-align: right; }
    @media print { .noprint { display: none; } }
  </style></head><body>
    <h1>🏢 HONGTA — ใบบันทึกงาน / 工单存档</h1>
    <div class="sub">เลขที่·单号 ${esc(p.docNumber)} · พิมพ์เมื่อ·打印时间 ${_fmtWhen(new Date())}</div>
    <div class="sec">ข้อมูลงาน · 订单信息</div>
    <div class="info-grid">
      <table>${infoLeft}</table>
      <table>${infoRight}</table>
    </div>
    <div class="sec">ขั้นตอน & หลักฐาน · 流程节点证据</div>
    <table><tr><th>ขั้นตอน·流程</th><th class="c">✔</th><th>โดย·经办人</th><th>เวลา·时间</th></tr>${stepRows}</table>
    ${retBlock}
    <div class="sign"><div>ฝ่ายขาย·业务</div><div>ฝ่ายผลิต·生产</div><div>ฝ่ายบัญชี·会计</div><div>หัวหน้า·主管</div></div>
    <div class="foot">HONGTA Tracker · ${esc(p.docNumber)}</div>
  </body></html>`;
  const w = window.open("", "_blank", "width=900,height=1100");
  if (!w) { window.toast("เปิดหน้าต่างพิมพ์ไม่ได้ (ป๊อปอัพถูกบล็อก) · 打印窗口被拦截，请允许弹窗", "error"); return; }
  w.document.write(html); w.document.close(); w.focus();
  setTimeout(() => { try { w.print(); } catch {} }, 300);
}

export async function _prodSheet(id) {
  const projects = window._getProjects();   // 🧩 重构批3.4: live-getter 取实时数据(非快照)
  const editingId = window._getEditingId();   // 🧩 重构批3.4: live-getter
  const p = projects.find(x => x.id === id);
  if (!p) { window.toast("บันทึกงานก่อน · 请先保存工单", "error"); return; }
  const esc = s => escapeHTML(String(s == null ? "" : s));
  const st = k => p.stages?.[k]?.docNumber || "";
  const cur = (editingId === id);   // 当前打开的工单 → 读表单实时值(免先保存)
  const fv = (fid, pf) => (cur ? ($(fid)?.value || "").trim() : "") || (p[pf] || "");
  const docNo = fv("f-doc-number", "docNumber");
  const mapUrl = fv("f-install-map", "installMapUrl");
  const orderType = fv("f-order-type", "orderType") || "SO";
  const orderTitles = {
    SO: "งานใหม่ ติดตั้ง/ส่งของ · 新单安装/送货",
    SN: "งานใหม่ ติดตั้ง/ส่งของ · 新单安装/送货",
    SX: "FIX JOB · งานซ่อม/แก้ไข · 维修/整改",
    SF: "FREE JOB · งานฟรี/ตัวอย่าง · 免费/样品",
    SS: "SURVEY JOB · ดูหน้างาน/สำรวจ · 看现场/勘察",
    Stock: "STOCK JOB · งานสต็อก · 库存单"
  };
  const _prodNote = fv("f-prod-note", "prodNote");
  const _workDetail = p.stages?.STEP?.workDetail || p.title || "";
  const _installDate = fv("f-install-mode-date", "installDate") || fv("f-install-date", "installDate") || p.stages?.STEP?.startDate || "";
  const _installTime = [fv("f-install-tod", "installTimeOfDay"), fv("f-install-time-note", "installTimeNote")].filter(Boolean).join(" ");
  // 🔌 留电线(安装前进场): 取「进场次数」里 wiring 轮次的日期/师傅/备注显示到生产单 (owner 2026-11-12, 替代 PR#262 不另加字段)
  const _wiringRounds = (Array.isArray(p.installRounds) ? p.installRounds : []).filter(r => r && r.type === "wiring" && (r.date || r.installerName || r.note));
  const _wiringTxt = _wiringRounds.length
    ? _wiringRounds.map(r => [r.date || "", r.installerName ? ("· " + r.installerName) : "", r.note ? ("(" + r.note + ")") : ""].filter(Boolean).join(" ")).join(" / ")
    : (p.needWiring ? "ต้องร้อยสายไฟก่อน (ยังไม่ระบุวัน) · 需先留电线(待定日期)" : "");
  const _reason = fv("f-sf-reason", "sfReason");
  const _siteDate = fv("f-site-date", "siteDate");
  const repairBlameLabels = {
    production: "ฝ่ายผลิตทำผิด · 生产做错",
    installer: "ช่างติดตั้งผิด · 安装师傅装错",
    design: "แบบผิด · 设计错误",
    sales: "ฝ่ายขายสั่งผิด/สื่อสารพลาด · 业务下错单/沟通问题",
    customer: "ลูกค้าเปลี่ยนใจ/สาเหตุจากลูกค้า · 客户原因",
    material: "วัสดุ/ซัพพลายเออร์ · 材料/供应商",
    other: "อื่น ๆ · 其他"
  };
  const fieldRows = [
    [`เลขที่ ${orderType} · 单号`, docNo || "-"],
    ["วันที่เปิดงาน · 开单日期", fv("f-so-date", "soDate") || fv("f-start-date", "startDate") || "-"],
    ["ลูกค้า · 客户", fv("f-customer", "customer") || "-"],
    ["สาขา · 分店", fv("f-branch", "branch") || "-"],
    ["แบรนด์ · 品牌", fv("f-brand-tag", "brandTag") || "-"],
    ["วันติดตั้ง/ส่งของ · 安装/送货日期", _installDate || fv("f-delivery-date", "deliveryDate") || "-"],
    ["เวลา · 时间", _installTime || "-"],
    ...(_wiringTxt ? [["🔌 ร้อยสายไฟก่อนติดตั้ง · 留电线(安装前进场)", _wiringTxt]] : []),
    ["CM/ผู้ติดต่อ · 联系人", [fv("f-cm-person-name", "cmPersonName"), fv("f-cm-person-phone", "cmPersonPhone")].filter(Boolean).join(" ") || "-"],
    ...(orderType === "SS" && _siteDate ? [["วันนัดดูหน้างาน · 看现场日期", _siteDate]] : []),
    ...(orderType === "SF" || orderType === "SS" ? [["สาเหตุ/จุดประสงค์ · 原因/目的", _reason || "-"]] : []),
    ...(orderType === "SX" ? [["สาเหตุงานซ่อม · 维修责任", repairBlameLabels[fv("f-repair-blame", "repairBlame")] || "-"]] : []),
    ...(_workDetail ? [["รายละเอียดงาน · 工作内容", _workDetail]] : []),
    ...(_prodNote ? [["รายละเอียดการผลิต · 生产备注", _prodNote]] : []),
    ...(mapUrl ? [["ที่อยู่/แผนที่ · 地址/地图", `<a href="${escapeAttr(mapUrl)}" target="_blank" rel="noopener">📍 เปิดแผนที่ · 打开地图</a>`]] : [])
  ];
  const fieldHtml = fieldRows.map(([label, value]) =>
    `<div class="field"><span class="field-label">${esc(label)}</span><span class="field-value">${label === "ที่อยู่/แผนที่ · 地址/地图" ? value : esc(value)}</span></div>`
  ).join("");
  const photoBoxHeight = Math.max(70, Math.min(145, 215 - fieldRows.length * 8));
  const design = ((cur ? ($("f-design-url")?.value || "") : "") || p.designDraftUrl || "").trim();
  const prodImages = cur ? window._prodImageList() : (Array.isArray(p.prodImages) ? p.prodImages : []);
  const sitePhotos = Array.isArray(p.files) ? p.files.filter(f => f?.tags?.site).map(f => f.url) : [];
  const imgs = [...new Set([
    ...prodImages,
    ...sitePhotos,
    fv("f-photo-url", "photoUrl"),
    fv("f-product-photo-url", "productPhotoUrl"),
    fv("f-modify-photos", "modifyPhotos")
  ].flatMap(url => window._viewImgUrls(url || "")))].map(_driveImageUrl);   // Drive链接→可显示图
  const photoColumns = imgs.length <= 1 ? 1 : imgs.length <= 4 ? 2 : 3;
  const imgHtml = imgs.length
    ? imgs.map((u, i) => `<div class="photo"><img src="${escapeAttr(u)}" alt="รูปประกอบ ${i + 1}" /></div>`).join("")
    : `<div class="empty-photo">พื้นที่รูป/แบบงาน · รูปประกอบหรือสเก็ตช์ · 照片/图纸/草图区域</div>`;
  // 📤 转发给师傅(系统外) — 生成带设计稿+地图+安装信息的文字, LINE分享/复制
  const _cust = fv("f-customer", "customer"), _branch = fv("f-branch", "branch");
  const _cmName = fv("f-cm-person-name", "cmPersonName"), _cmPhone = fv("f-cm-person-phone", "cmPersonPhone");
  const fwdText = [
    "🏭 " + (orderTitles[orderType] || "ใบงานผลิต · 生产单"),
    orderType + ": " + docNo,
    _cust ? "ลูกค้า·客户: " + _cust : "",
    _branch ? "สาขา·分店: " + _branch : "",
    _installDate ? "📅 วันติดตั้ง/ส่งของ·安装/送货日: " + _installDate : "",
    _installTime ? "⏰ เวลา·时间: " + _installTime : "",
    _wiringTxt ? "🔌 ร้อยสายไฟ·留电线: " + _wiringTxt : "",
    (_cmName || _cmPhone) ? "👷 CM: " + _cmName + " " + _cmPhone : "",
    design ? "📐 แบบ/ดีไซน์·设计稿: " + design : "",
    mapUrl ? "📍 แผนที่·地图: " + mapUrl : "📍 แผนที่·地图: — ไม่มีพิกัด·没有定位 —"
  ].filter(Boolean).join("\n");
  const _fwdEnc = encodeURIComponent(fwdText).replace(/'/g, "%27");   // ' 不转会截断下面 onclick 的字符串
  const logoUrl = new URL("LOGO.jpg", window.location.href).href;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(docNo)} 生产单</title>
  <style>
    @page { size:A4 portrait; margin:8mm; }
    * { box-sizing:border-box; }
    body { font-family:Tahoma,"Microsoft Sans Serif",sans-serif; color:#111; font-size:10pt; margin:0; }
    .sheet { height:280mm; display:flex; flex-direction:column; }
    .toolbar { margin-bottom:5mm; }
    .toolbar button { padding:8px 13px; cursor:pointer; }
    .letterhead { display:grid; grid-template-columns:23mm 1fr; align-items:center; gap:4mm; border-bottom:1px solid #222; padding-bottom:2mm; }
    .logo { width:21mm; height:18mm; object-fit:contain; }
    .company { text-align:center; line-height:1.35; }
    .company b { font-size:12pt; }
    .form-title { margin:2.5mm 0 1.5mm; padding:1.7mm 2mm; background:#e5e7eb; text-align:center; font-weight:800; font-size:11pt; }
    .sub { display:flex; justify-content:space-between; gap:4mm; font-size:8.5pt; color:#334155; margin-bottom:2mm; }
    .info { display:grid; grid-template-columns:1fr 1fr; border-top:1px solid #64748b; border-left:1px solid #64748b; }
    .field { min-height:8mm; display:flex; border-right:1px solid #64748b; border-bottom:1px solid #64748b; }
    .field-label { flex:0 0 36%; background:#e5e7eb; padding:1.2mm; font-size:8pt; font-weight:700; }
    .field-value { min-width:0; flex:1; padding:1.2mm 1.6mm; overflow-wrap:anywhere; }
    .photo-title { margin-top:2mm; font-weight:800; font-size:9pt; }
    .photo-box { height:${photoBoxHeight}mm; min-height:70mm; flex:0 0 ${photoBoxHeight}mm; border:1px solid #333; padding:2mm; display:grid; grid-template-columns:repeat(${photoColumns},minmax(0,1fr)); grid-template-rows:repeat(${Math.max(1, Math.ceil(imgs.length / photoColumns))},minmax(0,1fr)); gap:2mm; }
    .photo { min-width:0; min-height:0; display:flex; justify-content:center; align-items:center; overflow:hidden; }
    .photo img { max-width:100%; max-height:100%; object-fit:contain; }
    .empty-photo { grid-column:1/-1; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:10pt; }
    .bottom { margin-top:auto; }
    .design-link { margin-top:2mm; font-size:8.5pt; }
    .signatures { display:grid; grid-template-columns:repeat(3,1fr); gap:8mm; margin-top:8mm; }
    .signature { border-top:1px solid #222; padding-top:1.5mm; text-align:center; font-size:8pt; }
    .foot { margin-top:2mm; font-size:7.5pt; color:#64748b; text-align:right; }
    @media print { .noprint { display:none; } .sheet { height:280mm; } }
  </style></head><body>
    <div class="sheet">
      <div class="noprint toolbar"><button onclick="window.print()">พิมพ์ / บันทึก PDF · 打印/保存 PDF</button> <button onclick="navigator.clipboard.writeText(decodeURIComponent('${_fwdEnc}')).then(function(){alert('คัดลอกแล้ว ✅ · 已复制');}).catch(function(){var t=document.getElementById('fwdbox');t.style.display='block';t.focus();t.select();});">📋 คัดลอกส่งช่าง · 复制给师傅</button><textarea id="fwdbox" style="display:none;width:100%;height:55px;margin-top:4px;">${escapeHTML(fwdText)}</textarea></div>
      <header class="letterhead"><img class="logo" src="${escapeAttr(logoUrl)}" alt="HONGTA"><div class="company"><b>บริษัท หงต๋า อินทีเรีย จำกัด</b><br>Hongta Interior Co., Ltd.<br>ใบสั่งผลิต · 生产单</div></header>
      <div class="form-title">${esc(orderTitles[orderType] || "ใบสั่งผลิต · 生产单")} <span>(ไม่แสดงราคา · 不含金额)</span></div>
      <div class="sub"><span>${esc(orderType)}: <b>${esc(docNo || "-")}</b></span><span>พิมพ์ · 打印: ${esc(_fmtWhen(new Date()))}</span></div>
      <section class="info">${fieldHtml}</section>
      <div class="photo-title">รูปประกอบ/แบบงาน/สเก็ตช์ · 图片 / 图纸 / 草图</div>
      <section class="photo-box">${imgHtml}</section>
      <div class="bottom">
        ${design ? `<div class="design-link">📐 แบบ/ดีไซน์ · 设计稿: <a href="${escapeAttr(design)}" target="_blank" rel="noopener">${esc(design)}</a></div>` : ""}
        <div class="signatures"><div class="signature">ผู้สั่งงาน · 开单</div><div class="signature">ฝ่ายผลิต · 生产</div><div class="signature">ผู้ตรวจ/หัวหน้า · 检查/主管</div></div>
        <div class="foot">HONGTA · ${esc(docNo)} · ${esc(orderType)}</div>
      </div>
    </div>
  </body></html>`;
  const w = window.open("", "_blank", "width=900,height=1100");
  if (!w) { window.toast("ป๊อปอัพถูกบล็อก · 弹窗被拦截，请允许", "error"); return; }
  w.document.write(html); w.document.close(); w.focus();
}

export function _deliveryTemplate(id) {
  const projects = window._getProjects();   // 🧩 重构批3.4: live-getter 取实时数据(非快照)
  const editingId = window._getEditingId();   // 🧩 重构批3.4: live-getter
  const groups = window._getGroups();   // 🧩 重构批3.4: live-getter
  const p = projects.find(x => x.id === id);
  if (!p) { window.toast("บันทึกงานก่อน · 请先保存工单", "error"); return; }
  const cur = editingId === id;
  const esc = value => escapeHTML(String(value == null ? "" : value));
  const field = (fieldId, key) => cur
    ? (($(fieldId)?.value || "").trim() || p[key] || "")
    : (p[key] || "");
  const docNo = field("f-doc-number", "docNumber");
  const customer = field("f-customer", "customer");
  const customerCode = field("f-customer-code", "customerCode");
  const branch = field("f-branch", "branch");
  const groupCode = field("f-group", "group");
  const brandTag = field("f-brand-tag", "brandTag");
  const group = groups.find(g => (g.groupCode || g.id) === groupCode);
  const category = group?.groupName || groupCode || "ยังไม่ระบุกลุ่ม · 未分类";
  const deliveryDate = field("f-delivery-date", "deliveryDate");
  const qtItems = cur && typeof window._readQtItemsFromDOM === "function"
    ? window._readQtItemsFromDOM()
    : (Array.isArray(p.qtItems) ? p.qtItems : []);
  const itemRows = qtItems.filter(it => it && (it.desc || it.productName)).map(it => `
    <tr>
      <td>${esc(it.desc || it.productName)}</td>
      <td>${esc(it.size || "")}</td>
      <td class="center">${esc(it.qty || "")}</td>
      <td class="center">${esc(it.unit || "")}</td>
    </tr>`).join("");
  const prodPhotos = [...new Set((cur ? window._prodImageList() : (Array.isArray(p.prodImages) ? p.prodImages : []))
    .map(url => String(url || "").trim()).filter(Boolean))];
  const photos = [...new Set([
    ...prodPhotos,
    field("f-photo-url", "photoUrl"),
    field("f-product-photo-url", "productPhotoUrl"),
    ...field("f-modify-photos", "modifyPhotos").split(/[\n,]+/)
  ].map(url => String(url || "").trim()).filter(Boolean))];
  const normalizeBrand = value => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\u0E00-\u0E7F]/g, "");
  const minorBrands = [
    { file: "Basil.png", names: ["Basil"] },
    { file: "Hey Gusto.png", names: ["Hey Gusto"] },
    { file: "Sizzler.png", names: ["Sizzler"] },
    { file: "เดลี่ควีน.png", names: ["DQ", "Dairy Queen", "เดลี่ควีน"] },
    { file: "Staek and More.png", names: ["Steak and More", "Staek and More"] },
    { file: "Swensen's.png", names: ["Swensen's", "Swensens"] },
    { file: "THE COFFEE CLUB.png", names: ["The Coffee Club"] },
    { file: "THE Pizza.png", names: ["The Pizza"] },
    { file: "กร๊อบกรอบ.png", names: ["กร๊อบกรอบ"] },
    { file: "บอนชอน.png", names: ["บอนชอน"] }
  ];
  const isMinorGroup = normalizeBrand(groupCode).includes("minor") || normalizeBrand(group?.groupName).includes("minor");
  let brandSources = (brandTag ? [brandTag] : [customer, branch]).map(value => String(value || "").trim()).filter(Boolean);
  const matchBrand = brandList => brandList.find(brand => brandSources.some(source =>
      brand.names.some(name => {
        const rawName = String(name || "").trim();
        const key = normalizeBrand(rawName);
        const normalizedSource = normalizeBrand(source);
        const escapedName = rawName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return normalizedSource === key
          || (key.length > 3 && normalizedSource.includes(key))
          || (key.length <= 3 && new RegExp(`(^|[^a-z0-9])${escapedName}($|[^a-z0-9])`, "i").test(source));
      })
    ));
  const otherBrands = [
    { file: "AB.png", names: ["AB"] },
    { file: "BBQ.png", names: ["BBQ"] },
    { file: "CRG.png", names: ["CRG"] },
    { file: "CW.png", names: ["CW"] },
    { file: "DD.png", names: ["DD"] },
    { file: "GF.png", names: ["GF"] },
    { file: "I'm matcha.png", names: ["I'm matcha", "Im matcha"] },
    { file: "IP.png", names: ["IP"] },
    { file: "KOURAKUEN.png", names: ["Kourakuen"] },
    { file: "KSi.png", names: ["KSi"] },
    { file: "Maxmart.png", names: ["Maxmart"] },
    { file: "Maxnitron.png", names: ["Maxnitron"] },
    { file: "MINUTE COFFEE.png", names: ["Minute Coffee"] },
    { file: "ONE TO TWO.png", names: ["One to Two"] },
    { file: "PL.png", names: ["PL"] },
    { file: "Sushi.png", names: ["Sushi"] },
    { file: "Wine Connection.png", names: ["Wine Connection"] },
    { file: "Yoguruto.png", names: ["Yoguruto"] }
  ];
  const blockPresentBrands = [
    { file: "BlockPresent-Punthai Coffee_0.png", names: ["Punthai Coffee", "Punthai"] },
    { file: "BlockPresent-Robinson_0.png", names: ["Robinson"] },
    { file: "BlockPresent-Sharp_0.png", names: ["Sharp"] },
    { file: "BlockPresent-SiamChai_0.png", names: ["SiamChai", "Siam Chai"] },
    { file: "BlockPresent-SoftAir_0.png", names: ["SoftAir", "Soft Air"] },
    { file: "BlockPresent-Suki House_0.png", names: ["Suki House"] },
    { file: "BlockPresent-Mr.Donut _ Arigato_0.png", names: ["Mr.Donut", "Mr Donut", "Arigato"] },
    { file: "BlockPresent-Nexen_0.png", names: ["Nexen"] },
    { file: "BlockPresent-NTB_0.png", names: ["NTB"] },
    { file: "BlockPresent-NTL_0.png", names: ["NTL"] },
    { file: "BlockPresent-Ootoya_0.png", names: ["Ootoya"] },
    { file: "BlockPresent-Lawson_0.png", names: ["Lawson"] },
    { file: "BlockPresent-LH Bank_0.png", names: ["LH Bank", "LHBank"] },
    { file: "BlockPresent-MatsumotoKiyoshi_0.png", names: ["MatsumotoKiyoshi", "Matsumoto Kiyoshi"] },
    { file: "BlockPresent-MaxCAMP_0.png", names: ["MaxCAMP", "Max CAMP"] },
    { file: "BlockPresent-Mr.D.I.Y_0.png", names: ["Mr.D.I.Y", "Mr DIY"] },
    { file: "BlockPresent-Flash Express_0.png", names: ["Flash Express"] },
    { file: "BlockPresent-FoodHeaven_0.png", names: ["FoodHeaven", "Food Heaven"] },
    { file: "BlockPresent-For U Pharma_0.png", names: ["For U Pharma", "ForU Pharma"] },
    { file: "BlockPresent-FSL_0.png", names: ["FSL"] },
    { file: "BlockPresent-Hi Kool_0.png", names: ["Hi Kool", "Hi-Kool"] },
    { file: "BlockPresent-Hitachi_0.png", names: ["Hitachi"] },
    { file: "BlockPresent-Index_0.png", names: ["Index"] },
    { file: "BlockPresent-Inthanin_0.png", names: ["Inthanin"] },
    { file: "BlockPresent-Kastuya_0.png", names: ["Katsuya", "Kastuya"] },
    { file: "BlockPresent-KFC_0.png", names: ["KFC"] },
    { file: "BlockPresent-BlackCanyon_0.png", names: ["BlackCanyon", "Black Canyon"] },
    { file: "BlockPresent-BonCafe_0.png", names: ["BonCafe", "Bon Cafe"] },
    { file: "BlockPresent-BonEatery_0.png", names: ["BonEatery", "Bon Eatery"] },
    { file: "BlockPresent-Burger king 310564_0.png", names: ["Burger king 310564", "Burger King 310564"] },
    { file: "BlockPresent-Burger king_0.png", names: ["Burger King", "Burger king"] },
    { file: "BlockPresent-Chabuton_0.png", names: ["Chabuton"] },
    { file: "BlockPresent-CoffeeWorld_0.png", names: ["CoffeeWorld", "Coffee World"] },
    { file: "BlockPresent-CRG_0.png", names: ["CRG"] },
    { file: "BlockPresent-Daikin_0.png", names: ["Daikin"] },
    { file: "BlockPresent-Fanslink_0.png", names: ["Fanslink"] },
    { file: "BlockPresent-Oppo_0.png", names: ["Oppo"] },
    { file: "BlockPresent-Otteri_0.png", names: ["Otteri"] },
    { file: "BlockPresent-PepperLunch_0.png", names: ["PepperLunch", "Pepper Lunch"] },
    { file: "BlockPresent-PT_0.png", names: ["PT"] }
  ];
  const brandOptions = window._brandsForOrder(customer, customerCode, groupCode);
  const selectedBrandOption = brandOptions?.find(brand => normalizeBrand(brand) === normalizeBrand(brandTag));
  if (brandOptions?.length > 1 && !selectedBrandOption) {
    window.toast("ชื่อลูกค้านี้มีหลายแบรนด์ กรุณาเพิ่มรายชื่อแบรนด์ในฐานลูกค้า แล้วเลือกแบรนด์ก่อนสร้างใบส่งมอบ · 此客户名称有多个品牌，请先在客户资料添加品牌列表，并在工单中选择品牌", "error");
    if (cur) {
      window.renderBrandChips();
      $("f-brand-tag")?.scrollIntoView({ block: "center", behavior: "smooth" });
      $("f-brand-tag")?.focus();
    } else if (typeof window._openJob === "function") {
      window._openJob(id);
    }
    return;
  }
  const effectiveBrand = selectedBrandOption || (brandOptions?.length === 1 ? brandOptions[0] : "");
  brandSources = (effectiveBrand ? [effectiveBrand] : [customer, branch]).map(value => String(value || "").trim()).filter(Boolean);
  const selectedMinorBrand = matchBrand(minorBrands);
  const selectedBlockPresentBrand = matchBrand(blockPresentBrands);
  const selectedOtherBrand = matchBrand(otherBrands);
  if (selectedMinorBrand || selectedBlockPresentBrand || selectedOtherBrand || isMinorGroup) {
    const templatePhotos = prodPhotos.length ? prodPhotos : photos;
    const templateFile = selectedMinorBrand?.file || selectedBlockPresentBrand?.file || selectedOtherBrand?.file || (isMinorGroup ? "MINOR.png" : "");
    const templateFolder = selectedMinorBrand ? "minor" : selectedBlockPresentBrand ? "block-present" : selectedOtherBrand ? "brands" : "minor";
    const templateUrl = new URL(`assets/delivery-templates/${templateFolder}/${encodeURIComponent(templateFile)}`, window.location.href).href;
    const columns = templatePhotos.length <= 1 ? 1 : templatePhotos.length <= 4 ? 2 : 3;
    const photoHtml = templatePhotos.length
      ? templatePhotos.map((url, index) => `<div class="photo"><a href="${escapeAttr(url)}" target="_blank" rel="noopener"><img src="${escapeAttr(_driveImageUrl(url))}" alt="รูปงาน ${index + 1}" onerror="this.parentElement.parentElement.style.display='none'"></a></div>`).join("")
      : `<div class="no-photo">ไม่มีรูปงาน · 暂无工作照片</div>`;
    const templateHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(docNo)} ใบส่งมอบงาน</title>
    <style>
      @page { size:A4 landscape; margin:0; }
      * { box-sizing:border-box; }
      html,body { width:297mm; height:210mm; margin:0; padding:0; }
      body { font-family:Tahoma,"Microsoft Sans Serif",sans-serif; color:#172033; }
      .sheet { width:297mm; height:210mm; position:relative; overflow:hidden; print-color-adjust:exact; -webkit-print-color-adjust:exact; }
      .paper { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; }
      .photos { position:absolute; top:5mm; left:7mm; right:7mm; height:140mm; display:grid; grid-template-columns:repeat(${columns},minmax(0,1fr)); grid-auto-rows:minmax(0,1fr); gap:3mm; align-items:stretch; }
      .photo { min-width:0; min-height:0; display:flex; justify-content:center; align-items:center; overflow:hidden; }
      .photo a { width:100%; height:100%; display:flex; justify-content:center; align-items:center; }
      .photo img { max-width:100%; max-height:100%; object-fit:contain; }
      .no-photo { grid-column:1/-1; display:flex; align-items:center; justify-content:center; color:#64748b; font-size:14pt; }
      .details { position:absolute; overflow:hidden; color:#111; display:flex; flex-direction:column; justify-content:center; font-size:12pt; line-height:1.15; }
      .details.minor-details { left:43.5%; right:2.3%; top:86.7%; height:8.5%; padding:0 2mm; gap:.6mm; }
      .details.brand-details { left:61%; right:2%; top:86%; height:8.5%; padding:0 2mm; gap:.8mm; }
      .details.block-details { left:58.5%; right:2%; top:85.2%; height:11%; padding:0 2mm; }
      .detail-line { display:flex; align-items:center; justify-content:center; flex:1 1 0; min-width:0; min-height:0; overflow:hidden; white-space:nowrap; }
      .detail-value { min-width:0; overflow:hidden; text-overflow:ellipsis; }
      .noprint { position:fixed; top:8px; left:8px; z-index:2; }
      @media print { .noprint { display:none; } }
    </style></head><body>
      <div class="noprint"><button onclick="window.print()">พิมพ์ / บันทึกเป็น PDF · 打印/保存为 PDF</button></div>
      <main class="sheet">
        <img class="paper" src="${escapeAttr(templateUrl)}" alt="">
        <section class="photos" style="grid-template-columns:repeat(${columns},minmax(0,1fr))">${photoHtml}</section>
        <section class="details ${templateFolder === "minor" ? "minor-details" : templateFolder === "block-present" ? "block-details" : "brand-details"}">
          <div class="detail-line"><strong>งาน:</strong><span class="detail-value">${esc(docNo || "-")}</span></div>
          <div class="detail-line"><strong>สาขา:</strong><span class="detail-value">${esc(branch || "-")}</span></div>
        </section>
      </main>
    </body></html>`;
    const w = window.open("", "_blank", "width=1200,height=850");
    if (!w) { window.toast("เปิดหน้าต่างพิมพ์ไม่ได้ (ป๊อปอัพถูกบล็อก) · 打印窗口被拦截，请允许弹窗", "error"); return; }
    w.addEventListener("load", () => setTimeout(() => { try { w.print(); } catch (e) { console.warn("delivery template print", e); } }, 300), { once: true });
    w.document.write(templateHtml); w.document.close(); w.focus();
    return;
  }
  const photoHtml = photos.length
    ? `<div class="photos">${photos.map(url => `<a href="${escapeAttr(url)}" target="_blank" rel="noopener"><img src="${escapeAttr(_driveImageUrl(url))}" alt="รูปงาน" onerror="this.parentElement.style.display='none'"></a>`).join("")}</div>`
    : `<p class="empty">ยังไม่มีรูปงาน · 暂无工作照片</p>`;
  const note = field("f-notes", "notes") || field("f-prod-note", "prodNote") || "-";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(docNo)} ใบส่งมอบงาน</title>
  <style>
    @page { size:A4; margin:14mm; }
    * { box-sizing:border-box; }
    body { font-family:Tahoma,"Microsoft Sans Serif",sans-serif; color:#172033; margin:0; font-size:12px; }
    header { border:2px solid #172033; padding:15px 18px; display:flex; justify-content:space-between; align-items:flex-start; gap:16px; }
    h1 { font-size:21px; margin:0 0 5px; }
    .brand { font-size:11px; color:#64748b; }
    .category { border:1px solid #334155; border-radius:20px; padding:6px 11px; font-weight:700; white-space:nowrap; }
    .meta { margin:12px 0; display:grid; grid-template-columns:1fr 1fr; gap:7px 18px; }
    .meta div { border-bottom:1px solid #cbd5e1; padding:5px 2px; }
    .label { color:#64748b; font-size:10px; margin-right:6px; }
    h2 { font-size:13px; background:#eef2f7; border-left:4px solid #334155; padding:7px 9px; margin:16px 0 7px; }
    table { width:100%; border-collapse:collapse; }
    th,td { border:1px solid #94a3b8; padding:7px; text-align:left; vertical-align:top; }
    th { background:#f1f5f9; }
    .center { text-align:center; }
    .photos { display:grid; grid-template-columns:repeat(2,1fr); gap:9px; }
    .photos a { display:block; text-align:center; }
    .photos img { max-width:100%; max-height:260px; object-fit:contain; }
    .empty { color:#64748b; }
    .signatures { display:grid; grid-template-columns:1fr 1fr; gap:34px; margin-top:38px; }
    .signature { border-top:1px solid #334155; padding-top:7px; text-align:center; min-height:40px; }
    footer { margin-top:20px; border-top:1px solid #cbd5e1; padding-top:7px; text-align:right; color:#64748b; font-size:9px; }
    .toolbar { margin:12px 0; }
    .toolbar button { padding:8px 14px; cursor:pointer; }
    @media print { .noprint { display:none; } }
  </style></head><body>
    <div class="noprint toolbar"><button onclick="window.print()">พิมพ์ / บันทึกเป็น PDF · 打印/保存为 PDF</button></div>
    <header>
      <div><h1>ใบส่งมอบงาน · งานเสร็จสมบูรณ์</h1><div class="brand">HONGTA · ใบส่งมอบงานลูกค้า · 客户交付单</div></div>
      <div class="category">หมวดหมู่ · 分类: ${esc(category)}</div>
    </header>
    <section class="meta">
      <div><span class="label">เลขที่งาน · 单号</span><strong>${esc(docNo || "-")}</strong></div>
      <div><span class="label">ประเภทงาน · 工单类型</span>${esc(field("f-order-type", "orderType") || "-")}</div>
      <div><span class="label">ลูกค้า · 客户</span>${esc(customer || "-")}</div>
      <div><span class="label">สาขา · 分店</span>${esc(branch || "-")}</div>
      <div><span class="label">วันที่ส่งมอบ · 交付日期</span>${esc(deliveryDate || "-")}</div>
      <div><span class="label">ผู้รับผิดชอบ · 负责人</span>${esc(field("f-primary-owner", "primaryOwner") || "-")}</div>
    </section>
    <h2>รายการงาน · 工作项目</h2>
    <table><thead><tr><th>รายการ · 项目</th><th>ขนาด · 尺寸</th><th class="center">จำนวน · 数量</th><th class="center">หน่วย · 单位</th></tr></thead>
      <tbody>${itemRows || `<tr><td colspan="4" class="center">ไม่มีรายการสินค้าในใบงาน · 工单中没有产品明细</td></tr>`}</tbody>
    </table>
    <h2>รูปงาน · 工作照片</h2>
    ${photoHtml}
    <h2>หมายเหตุ · 备注</h2>
    <div>${esc(note).replace(/\n/g, "<br>")}</div>
    <div class="signatures"><div class="signature">ผู้ส่งมอบ · 交付人</div><div class="signature">ผู้รับมอบ · 接收人</div></div>
    <footer>HONGTA Tracker · ${esc(docNo)} · สร้างเมื่อ ${esc(_fmtWhen(new Date()))}</footer>
  </body></html>`;
  const w = window.open("", "_blank", "width=900,height=1100");
  if (!w) { window.toast("เปิดหน้าต่างพิมพ์ไม่ได้ (ป๊อปอัพถูกบล็อก) · 打印窗口被拦截，请允许弹窗", "error"); return; }
  w.document.write(html); w.document.close(); w.focus();
  setTimeout(() => { try { w.print(); } catch (e) { console.warn("delivery template print", e); } }, 300);
}

export function _rushFormPrint() {
  const currentUser = window._getCurrentUser();   // 🧩 重构批3.5: live-getter 取当前登录用户(非快照)
  if (!window._rfHas()) return;
  const esc = s => escapeHTML(String(s == null ? "" : s));
  const rows = window._rfAutoRows();
  const g = k => (rows.find(r => r[0] === k) || [])[1] || "";
  const c = window._rfCust();
  const box = on => `<span style="display:inline-block;min-width:34px;border:1.2px solid #444;text-align:center;font-weight:900;color:#0b5cab;">${on ? "✔" : "&nbsp;"}</span>`;
  const line = (v, w) => `<span style="display:inline-block;min-width:${w || 110}px;border-bottom:1px dotted #444;padding:0 4px;font-weight:700;color:#0b5cab;">${esc(v) || "&nbsp;"}</span>`;
  const isRush = window._rfRadio("rf-kind") === "rush";
  const kindLabel = (typeof window.RUSH_KINDS === "object" && window.RUSH_KINDS[window._rfRadio("rf-rushkind")]) ? window.RUSH_KINDS[window._rfRadio("rf-rushkind")].label : "";
  const lead = window._rfLeadDays();
  const ck = id => !!$(id)?.checked;
  const place = window._rfRadio("rf-place"), credit = window._rfRadio("rf-credit"), debt = window._rfRadio("rf-debt");
  const debtAmt = Number(window._rfV("rf-debt-amt")) || 0;
  const condCells = [
    ["มี PO", ck("rf-c-po")], ["มัดจำ", ck("rf-c-deposit")], ["ลูกค้า เซ็นใบ<br>เสนอราคา", ck("rf-c-sign")],
    ["อนุมัติสั่งงานทาง<br>LINE", ck("rf-c-line")], ["อนุมัติสั่งงานทาง<br>E-Mail", ck("rf-c-mail")],
    ["อนุมัติโดย<br>ฝากค.ฝ่ายขาย<br>(ก.แม่)", ck("rf-c-proxy")], ["อนุมัติโดยผู้บริหาร<br>หงต๋า", ck("rf-c-exec")],
  ];
  const creditCells = [
    ["ดี", credit === "good"], ["ไม่ดี", credit === "bad"],
    ["ไม่มียอดค้าง", debt === "none"],
    [`มียอดค้างชำระ${debt === "has" && debtAmt > 0 ? `<br><b style="color:#c00;">฿${debtAmt.toLocaleString()}</b>` : ""}`, debt === "has"],
  ];
  const tbl = cells => `<table style="width:100%;border-collapse:collapse;margin-bottom:9px;font-size:11px;">
    <tr>${cells.map(([t]) => `<th style="border:1.2px solid #444;padding:5px 6px;background:#f1f5f9;font-weight:800;font-size:10.5px;">${t}</th>`).join("")}</tr>
    <tr style="height:34px;">${cells.map(([, on]) => `<td style="border:1.2px solid #444;text-align:center;font-size:15px;font-weight:900;color:#0b5cab;">${on ? "✔" : "&nbsp;"}</td>`).join("")}</tr>
  </table>`;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>ขออนุมัติงานด่วน ${esc(g("SO · 单号") || window._rfV("f-doc-number"))}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Tahoma','Microsoft Sans Serif',sans-serif; font-size: 12.5px; color: #111; margin: 0; }
    .head { display:flex; align-items:center; gap:12px; justify-content:center; margin-bottom:12px; }
    .logo { width:44px; height:44px; border:2px solid #b8232f; color:#b8232f; font-weight:900; font-size:24px; display:flex; align-items:center; justify-content:center; border-radius:4px; }
    .co { font-size:17px; font-weight:800; }
    .title { border:2px solid #2f5597; padding:8px; text-align:center; margin-bottom:12px; background:#f8fafc; }
    .title b { font-size:16px; color:#2f5597; }
    .title div { font-size:11.5px; color:#c00; margin-top:2px; }
    .r { display:flex; flex-wrap:wrap; align-items:baseline; gap:5px; margin-bottom:7px; }
    .k { font-weight:700; }
    .k.red { color:#c00; }
    .bx { border:1.4px solid #444; padding:8px 10px; margin-bottom:9px; }
    .sign { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-top:30px; text-align:center; font-size:11px; }
    .sign .l { border-top:1px solid #333; margin-top:36px; padding-top:4px; }
    .foot { margin-top:14px; font-size:10px; color:#888; text-align:right; }
    @media print { .noprint { display:none; } }
  </style></head><body>
    <div class="head"><div class="logo">H</div><div class="co">บริษัท หงต๋า อินทีเรีย จำกัด</div></div>
    <div class="title"><b>แบบฟอร์ม ขออนุมัติงาน ผลิต - ติดตั้งด่วน</b><div>( ระยะเวลาผลิตมาตรฐาน 15 วัน แต่ไม่น้อยกว่า 7 วัน )</div></div>
    <div class="r"><span class="k">รหัสลูกค้า</span>${line(g("รหัสลูกค้า · 客户编号"), 140)}<span class="k">ชื่อบริษัท</span>${line(g("ชื่อบริษัท · 公司名称"), 250)}</div>
    <div class="r"><span class="k">สาขา</span>${line(g("สาขา · 分公司"), 200)}<span class="k red">วันที่รันงาน</span>${line(g("วันที่รันงาน · 开单日期"), 95)}<span class="k red">วันติดตั้งงาน</span>${line(g("วันติดตั้งงาน · 安装日期"), 95)}</div>
    <div class="r"><span class="k">งานปกติ</span>${box(!isRush)}<span class="k red">งานด่วน</span>${box(isRush)}<span class="k">จำนวนวันผลิตทั้งหมด</span>${line(lead == null ? "" : lead, 46)}<span>วัน</span></div>
    <div class="r"><span class="k red">ประเภทงาน ด่วน</span>${line(isRush ? kindLabel : "", 380)}</div>
    <div class="bx"><div class="r" style="margin:0;"><span class="k" style="min-width:58px;">สถานที่</span><span style="flex:1;">
      <div class="r" style="margin-bottom:4px;"><span style="min-width:150px;">กรุงเทพ -ปริมณฑล</span>${box(place === "bkk")}</div>
      <div class="r" style="margin:0;"><span style="min-width:150px;color:#c00;">ต่างจังหวัด</span>${box(place === "up")}${line(place === "up" ? window._rfV("rf-province") : "", 200)}</div>
    </span></div></div>
    <div class="r"><span class="k">ชื่อผู้ติดต่อ</span>${line(g("ชื่อผู้ติดต่อ · 联系人"), 190)}<span class="k">ตำแหน่ง</span>${line(window._rfV("rf-contact-pos"), 180)}</div>
    <div class="r"><span class="k">Tel.</span>${line(g("Tel · 电话"), 190)}<span class="k">LINE</span>${line(window._rfV("rf-contact-line"), 180)}</div>
    <div class="r"><span class="k">E-Mail</span>${line(g("E-Mail"), 400)}</div>
    <div class="r"><span class="k">QT</span>${line(g("เลขที่ QT · QT号"), 120)}<span class="k red">ยอดเงินสุทธิ</span>${line(g("ยอดเงินสุทธิ · 净额"), 120)}<span class="k">${esc(window._rfV("f-order-type") || "SO")}</span>${line(window._rfV("f-doc-number"), 120)}</div>
    <div class="r"><span class="k red" style="min-width:175px;">ข้อมูล QT ในระบบออนไลน์</span>
      <span>มีข้อมูล</span>${box(ck("rf-qt-has"))}<span>ยอดเงินตรง</span>${box(ck("rf-qt-match"))}<span>ยอดเงินไม่ตรง</span>${box(ck("rf-qt-mismatch"))}<span>ไม่มีข้อมูล</span>${box(ck("rf-qt-none"))}</div>
    <div style="font-weight:800;color:#c00;font-size:11px;margin:4px 0 3px;">เงื่อนไขการสั่งงาน</div>
    ${tbl(condCells)}
    <div style="font-weight:800;color:#c00;font-size:11px;margin:4px 0 3px;">เครดิต</div>
    ${tbl(creditCells)}
    <div class="r"><span class="k red">สาเหตุ</span>${line(window._rfV("rf-reason"), 520)}</div>
    <div class="sign">
      <div><div class="l">ประสานงานฝ่ายขาย</div></div>
      <div><div class="l">บัญชี / ตรวจสอบ</div></div>
      <div><div class="l">หัวหน้าฝ่ายขาย</div></div>
      <div><div class="l">ผู้อนุมัติ</div></div>
    </div>
    <div class="foot">HONGTA Tracker · ${esc(window._rfV("f-doc-number") || window._rfV("f-qt-number"))} · พิมพ์เมื่อ ${esc((typeof _fmtWhen === "function") ? _fmtWhen(new Date()) : new Date().toLocaleString())} · ${esc(currentUser?.name || "")}</div>
  </body></html>`;
  const w = window.open("", "_blank", "width=900,height=1150");
  if (!w) { window.toast("เปิดหน้าต่างพิมพ์ไม่ได้ (ป๊อปอัพถูกบล็อก) · 打印窗口被拦截，请允许弹窗", "error"); return; }
  w.document.write(html); w.document.close(); w.focus();
  setTimeout(() => { try { w.print(); } catch (e) {} }, 300);
}
