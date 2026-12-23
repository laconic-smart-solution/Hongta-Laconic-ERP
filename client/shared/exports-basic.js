// 🧩 shared/exports-basic.js — 低耦合「只读导出」函数 (重构批3.1, 2026-11-02 从 app.js 搬出)
//    本模块只依赖叶子模块(xlsx.js / utils.js) + 全局 XLSX + window.* 现成导出态 + window.toast。
//    不碰金额遮罩 / 权限 / 业务写库 → 可安全独立。app.js 导入后保留原有事件绑定/window挂载。
//    ⚠️ 版本号与 app.js 对齐(xlsx 5.1124 / utils 5.1123) 以复用同一模块实例, 避免重复加载。
import { makeColWidths, downloadXLSX } from "./xlsx.js?v=5.1124.0";
import { isoDate, _todayStr, displayYear } from "./utils.js?v=5.1123.0";
import { STAGES } from "./constants.js?v=5.1122.0";   // 🧩 重构批3.3c: _outDrillExport 用(阶段短名)

// 📤 应付汇总导出(按年+按客户 2 sheet) — 原 app.js exportOutstandingExcel, 事件绑定 #out-export
export function exportOutstandingExcel() {
  const d = window._outstandingExportData;
  if (!d) { window.toast("ยังไม่มีข้อมูล · 暂无数据", "error"); return; }
  const wb = XLSX.utils.book_new();

  // Sheet 1: by Year
  const yearAOA = [
    ["ปี", "จำนวนงาน", "SO ค้าง", "IV ค้าง", "BI ค้าง", "ขั้นอื่นๆ", "รวมยอดค้าง"]
  ];
  d.yearRows.forEach(([y, x]) => yearAOA.push([y, x.count, x.so, x.iv, x.bi, x.other, x.total]));
  yearAOA.push(["รวม", d.sumY.count, d.sumY.so, d.sumY.iv, d.sumY.bi, d.sumY.other, d.sumY.total]);
  const ws1 = XLSX.utils.aoa_to_sheet(yearAOA);
  ws1["!cols"] = makeColWidths([8, 10, 14, 14, 14, 14, 16]);
  XLSX.utils.book_append_sheet(wb, ws1, "ตามปี");

  // Sheet 2: by Customer
  const custAOA = [
    ["#", "ลูกค้า", "กลุ่ม", "งาน", "SO ค้าง", "IV ค้าง", "BI ค้าง", "ขั้นอื่นๆ", "รวมยอดค้าง"]
  ];
  d.custRows.forEach((x, i) => custAOA.push([i + 1, x.customer, x.group, x.count, x.so, x.iv, x.bi, x.other, x.total]));
  custAOA.push(["", "รวม", "", d.sumC.count, d.sumC.so, d.sumC.iv, d.sumC.bi, d.sumC.other, d.sumC.total]);
  const ws2 = XLSX.utils.aoa_to_sheet(custAOA);
  ws2["!cols"] = makeColWidths([5, 35, 12, 8, 14, 14, 14, 14, 16]);
  XLSX.utils.book_append_sheet(wb, ws2, "ตามลูกค้า");

  const today = new Date().toISOString().slice(0, 10);
  downloadXLSX(wb, `สรุปยอดค้าง_${today}.xlsx`);
  window.toast("ส่งออก · 已导出 Excel", "success");
}

// 📤 对账「只在 Express」导出 — 原 window._exportReconOnlyExp
export function _exportReconOnlyExp() {
  const mt = window._reconMatchState;
  if (!mt || !mt.onlyExp.length) { window.toast("ไม่มีข้อมูลให้ส่งออก · 无数据可导出", "error"); return; }
  const rows = mt.onlyExp.map((r, i) => ({
    "ลำดับ · 序号": i + 1, "เลขที่ SO · SO号": r.so, "ชื่อลูกค้า · 客户": r.cust || "",
    "วันที่ · 日期": r.date || "", "ยอดก่อน VAT (Express) · 税前": Number(r.amt) || 0,
    "หมายเหตุ · 备注": "มีใน Express แต่ไม่มีในระบบ · 只在Express",
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = makeColWidths(Object.keys(rows[0]).map(() => 16));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "มีแต่ใน Express");
  downloadXLSX(wb, `มีแต่ใน_Express_${_todayStr()}.xlsx`);
  window.toast(`ส่งออก · 已导出 ${rows.length} 项`, "success");
}

// 📤 对账「工作金额≠报价」导出 — 原 window._exportQtMismatch
export function _exportQtMismatch() {
  const list = window._qtMismatchList || [];
  if (!list.length) { window.toast("✓ ไม่พบงานที่ยอดเพี้ยน · 没有金额异常的单", "success"); return; }
  const _r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const rows = list
    .map(p => {
      const val = Number(p.value) || 0, qa = Number(p.qtAmount) || 0, pf = Number(p.priceFinal) || 0;
      return { p, val, qa, pf, diff: _r2(val - qa) };
    })
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))   // ต่างมากสุดขึ้นก่อน · 差最多的排前面
    .map((r, i) => ({
      "ลำดับ · 序号": i + 1,
      "QT": r.p.stages?.QT?.docNumber || "",
      "SO/SN": r.p.stages?.SO?.docNumber || r.p.docNumber || "",
      "ลูกค้า · 客户": r.p.customer || "",
      "สาขา · 分店": r.p.branch || "",
      "ผู้ดูแล · 负责人": r.p.primaryOwner || "",
      "ยอดงาน (ที่ระบบใช้) · 工作金额": r.val,
      "ราคาเสนอ (ใบเสนอราคา) · 报价金额": r.qa,
      "ส่วนต่าง · 差额": r.diff,
      "ราคาสุทธิ (บัญชีลง) · 最终价(会计)": r.pf || "",
      "น่าจะผิดไหม · 是否疑似错": r.pf > 0
        ? "ไม่ — บัญชีลงราคาแล้ว ต่างได้ · 否,会计已定价"
        : "⚠ ใช่ — บัญชียังไม่ลงราคา ยอดงานไม่มีที่มา · 是,会计未定价",
      "ควรแก้เป็น · 建议改为": r.pf > 0 ? "" : r.qa,
      "วันที่เปิดงาน · 开单日期": isoDate(r.p.startDate) || "",
    }));
  try {
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = makeColWidths([7, 13, 13, 26, 14, 18, 16, 18, 12, 16, 34, 14, 14]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ยอดเพี้ยน");
    XLSX.writeFile(wb, `ยอดงานไม่ตรงราคาเสนอ_${_todayStr()}.xlsx`);
    window.toast(`📤 ส่งออก ${rows.length} ใบ · 已导出`, "success");
  } catch (e) { window.toast("ส่งออกไม่สำเร็จ · 导出失败: " + (e.message || e), "error"); }
}

// 📥 导入「疑似重复」报告导出 — 原 downloadDuplicateReport, 事件绑定 #btn-download-dup-report
export function downloadDuplicateReport() {
  const report = window._lastDuplicateReport || [];
  if (!report.length) { window.toast("ไม่มีรายการน่าจะซ้ำ · 无重复项", "error"); return; }

  const headers = [
    "แถวที่", "เลขใหม่", "ประเภท", "ลูกค้าใหม่", "ยอดใหม่",
    "ไปซ้ำกับเลข", "งานเดิม", "ลูกค้าเดิม", "ยอดเดิม", "ขั้นปัจจุบัน", "เหตุผล match"
  ];
  const rows = report.map(r => [
    r.rowNumber,
    r.newDocId,
    r.newDocType,
    r.newCustomer,
    r.newAmount,
    r.matchedDocNumber,
    r.matchedTitle,
    r.matchedCustomer,
    r.matchedAmount,
    r.matchedCurrentStage,
    r.matchReason
  ]);

  const meta = [
    [`📋 รายงานรายการน่าจะซ้ำ — จากไฟล์: ${window._lastImportFile || "(ไม่ระบุ)"}`],
    [`วันที่ออกรายงาน: ${new Date().toLocaleString("th-TH")}`],
    [`จำนวน: ${report.length} รายการ`],
    [""],
    headers
  ];
  const aoa = [...meta, ...rows];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = makeColWidths([8, 16, 8, 28, 14, 16, 28, 28, 14, 12, 24]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "รายการน่าจะซ้ำ");

  const ts = new Date().toISOString().slice(0, 19).replace(/:/g, "-");
  downloadXLSX(wb, `รายงานซ้ำ_${ts}.xlsx`);
  window.toast(`ดาวน์โหลดแล้ว · 已下载 ${report.length} รายการ · 项`, "success");
}

// 📥 导入「并入原单」报告导出 — 原 downloadMergeReport, 事件绑定 #btn-download-merge-report
export function downloadMergeReport() {
  const report = window._lastMergeReport || [];
  if (!report.length) { window.toast("ไม่มีรายการผนวก · 无合并项", "error"); return; }

  const headers = [
    "แถวที่", "เลขใหม่", "ประเภท", "ลูกค้า (จากไฟล์)",
    "ผนวกเข้างาน (เลขเดิม)", "ชื่องานเดิม", "ลูกค้าเดิม",
    "ขั้นหลังผนวก", "จับคู่จาก"
  ];
  const rows = report.map(m => [
    m.rowNumber, m.newDocId, m.newDocType, m.newCustomer,
    m.mergedIntoDoc, m.mergedIntoTitle, m.mergedIntoCustomer,
    m.newStage, m.matchReason
  ]);
  const meta = [
    [`🔗 รายงานการผนวกเข้างานเดิม — จากไฟล์: ${window._lastImportFile || "(ไม่ระบุ)"}`],
    [`วันที่ออกรายงาน: ${new Date().toLocaleString("th-TH")}`],
    [`จำนวน: ${report.length} รายการ`],
    [""],
    headers
  ];
  const ws = XLSX.utils.aoa_to_sheet([...meta, ...rows]);
  ws["!cols"] = makeColWidths([8, 16, 8, 28, 18, 28, 28, 12, 22]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "รายการผนวก");
  const ts = new Date().toISOString().slice(0, 19).replace(/:/g, "-");
  downloadXLSX(wb, `รายงานผนวก_${ts}.xlsx`);
  window.toast(`ดาวน์โหลดแล้ว · 已下载 ${report.length} รายการ · 项`, "success");
}

// 📋 客户导入空模板 — 原 downloadCustomerTemplate (重构批3.2 从 app.js 搬出; 纯静态数据, 仅用 makeColWidths/downloadXLSX/XLSX + window.toast/logActivity)
export function downloadCustomerTemplate() {
  const headers = [
    "ลำดับ · 序号", "รหัสลูกค้า * · 客户编号", "ชื่อลูกค้า * · 客户名称", "สาขา · 分店", "กลุ่ม · 组别",
    "ที่อยู่ · 地址", "โทรศัพท์ · 电话", "เลขประจำตัวผู้เสียภาษี · 税号", "พนักงานขาย · 销售员",
    "เครดิต · 账期", "ผู้ติดต่อ · 联系人", "ตำแหน่งผู้ติดต่อ · 联系人职位", "มือถือผู้ติดต่อ · 联系人手机", "หมายเหตุ · 备注"
  ];
  const samples = [
    [1, "01-ค-001", "บริษัท ตัวอย่าง จำกัด", "สำนักงานใหญ่", "general",
     "123 ถ.ตัวอย่าง แขวงตัวอย่าง เขตตัวอย่าง กรุงเทพฯ 10110", "02-123-4567",
     "0105550012345", "MOUY", "30 วัน", "คุณสมชาย", "ฝ่ายจัดซื้อ", "081-111-2222", "ลูกค้าประจำ"],
    [2, "01-ค-002", "บริษัท พรีเมียม จำกัด (มหาชน)", "สาขา 1", "PTG",
     "456 ถ.อื่น แขวง... เขต...", "081-234-5678",
     "0105550067890", "บลู", "60 วัน", "คุณสมหญิง", "ผจก.สาขา", "089-333-4444", ""]
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...samples]);
  ws["!cols"] = makeColWidths([6, 14, 35, 18, 12, 50, 14, 18, 12, 10, 16, 16, 15, 22]);

  // ชีท "คำอธิบาย"
  const desc = [
    ["📋 แบบฟอร์มนำเข้าลูกค้า · 客户导入表单 — HONGTA Billing & Collection"],
    [""],
    ["คอลัมน์ · 列", "ความหมาย · 含义", "จำเป็น · 必填"],
    ["ลำดับ · 序号", "ลำดับที่ (ไม่ต้องใส่ก็ได้) · 序号(可不填)", "ไม่ · 否"],
    ["รหัสลูกค้า · 客户编号", "รหัสไม่ซ้ำของลูกค้า เช่น 01-ค-001 · 客户唯一编号，如 01-ค-001", "✓ ต้อง · 必填"],
    ["ชื่อลูกค้า · 客户名称", "ชื่อเต็มลูกค้า (บริษัท/บุคคล) · 客户全称(公司/个人)", "✓ ต้อง · 必填"],
    ["สาขา · 分店", "ชื่อสาขา/หน้างาน เช่น สำนักงานใหญ่ · 分店/现场名，如 总部", "ไม่ · 否"],
    ["กลุ่ม · 组别", "กลุ่มลูกค้า เช่น PTG, MINOR, general · 客户组别，如 PTG、MINOR、general", "ไม่ · 否"],
    ["ที่อยู่ · 地址", "ที่อยู่ออกใบกำกับ/จัดส่ง · 开票/送货地址", "ไม่ · 否"],
    ["โทรศัพท์ · 电话", "เบอร์ติดต่อ · 联系电话", "ไม่ · 否"],
    ["เลขประจำตัวผู้เสียภาษี · 税号", "13 หลัก · 13位", "ไม่ · 否"],
    ["พนักงานขาย · 销售员", "ชื่อเซลล์ที่ดูแลลูกค้านี้ · 负责该客户的销售", "ไม่ · 否"],
    ["เครดิต · 账期", "เครดิตเทอม เช่น 30 วัน, 60 วัน · 账期，如 30天、60天", "ไม่ · 否"],
    ["ผู้ติดต่อ · 联系人", "ชื่อคนที่ติดต่อในบริษัทลูกค้า · 客户公司的联系人", "ไม่ · 否"],
    ["หมายเหตุ · 备注", "บันทึกเพิ่มเติม · 补充说明", "ไม่ · 否"],
    [""],
    ["💡 หมายเหตุ · 说明:"],
    ["• ระบบใช้ 'รหัสลูกค้า' กันซ้ำ — รหัสที่มีอยู่แล้วจะข้ามอัตโนมัติ · 系统用『รหัสลูกค้า』去重 — 已存在的编号自动跳过"],
    ["• 'กลุ่ม' ถ้ายังไม่มีในระบบ จะสร้างให้อัตโนมัติ (พร้อมเลือกสีให้) · 『กลุ่ม』若系统中没有会自动创建(并配色)"],
    ["• ⭐ ถ้าไม่รู้ว่าลูกค้าอยู่กลุ่มไหน — เว้นไว้ว่าง ระบบจะเดาให้จากชื่อลูกค้า · ⭐ 不确定客户属哪个组 — 留空，系统会按客户名推测"],
    ["    (เช่น มีคำว่า 'เซ็นทรัล' → จัด central, มี 'มากุโระ' → จัด มากุโระ) · (如含『เซ็นทรัล』→归 central，含『มากุโระ』→归 มากุโระ)"],
    ["• คำว่า 'บริษัท', 'จำกัด', '(มหาชน)' ในชื่อ จะถูกลบอัตโนมัติเพื่อให้สั้นลง · 名称中的『บริษัท』『จำกัด』『(มหาชน)』会自动删除以缩短"],
    ["• เครดิตเทอม กรอกเป็นข้อความได้เลย เช่น '30 วัน', '60 วัน' · 账期可直接填文字，如『30天』『60天』"]
  ];
  const wsDesc = XLSX.utils.aoa_to_sheet(desc);
  wsDesc["!cols"] = makeColWidths([25, 50, 10]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "ลูกค้า");
  XLSX.utils.book_append_sheet(wb, wsDesc, "คำอธิบาย");
  downloadXLSX(wb, "แบบฟอร์มลูกค้า_HONGTA.xlsx");
  window.logActivity("export", "template", "customer", "ดาวน์โหลดแบบฟอร์มลูกค้า");
  window.toast("ดาวน์โหลดแบบฟอร์มแล้ว · 模板已下载", "success");
}

// 📋 工作导入空模板 — 原 downloadProjectTemplate (重构批3.2 从 app.js 搬出; 纯静态数据, 仅用 makeColWidths/downloadXLSX/XLSX + window.toast/logActivity)
export function downloadProjectTemplate() {
  const headers = [
    "ลำดับ · 序号", "ประเภท · 类型", "เลขที่เอกสาร * · 单号", "วันที่เอกสาร · 单据日期", "ปี (พ.ศ.) · 年份(佛历)",
    "รหัสลูกค้า · 客户编号", "ชื่อลูกค้า · 客户名称", "กลุ่ม · 组别", "รายละเอียด/พนักงาน · 详情/员工", "ยอดคงค้าง · 应付",
    "QT (ใบเสนอราคา) · 报价单", "SO/SN", "AI (มัดจำ) · 定金", "Capex/GR",
    "IV (ใบกำกับ) · 发票", "BI (ใบวางบิล) · 账单", "RE (รับเงิน) · 收款",
    "สาขา · 分店", "สถานะ · 状态", "หมายเหตุ · 备注"
  ];
  const samples = [
    [1, "SO", "SO6900001", "2569-05-15", 2569,
     "01-ก-099", "บริษัท กาแฟพันธุ์ไทย จำกัด", "PTG", "ป้ายร้านสาขา ABC", 50000,
     "QT69001", "SO6900001", "", "",
     "", "", "",
     "สำนักงานใหญ่", "รอเตรียมเอกสาร", ""],
    [2, "IV", "IV2601001", "2569-04-20", 2569,
     "01-ม-168", "บริษัท มากุโระ กรุ๊ป จำกัด", "MINOR", "งานติดตั้งห้องครัว", 150000,
     "QT69002", "SO6900100", "", "",
     "IV2601001", "", "",
     "สาขา 5", "รอวางบิล", ""],
    [3, "BI", "BI6900001", "2569-06-01", 2569,
     "01-ซ-111", "บริษัท เซ็นทรัล เรสตอรองส์ กรุ๊ป จำกัด", "central", "งานออกแบบ", 80000,
     "QT69003", "SO6900200", "AI69001", "",
     "IV2601020", "BI6900001", "",
     "สาขาสีลม", "รอรับเงิน", ""]
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...samples]);
  ws["!cols"] = makeColWidths([6, 8, 14, 12, 8, 12, 30, 12, 25, 12, 14, 14, 14, 14, 14, 14, 14, 18, 18, 20]);

  const desc = [
    ["📋 แบบฟอร์มนำเข้างาน (Projects) · 工作导入表单 — HONGTA"],
    [""],
    ["คอลัมน์ · 列", "ความหมาย · 含义", "จำเป็น · 必填"],
    ["ลำดับ · 序号", "ลำดับที่ · 序号", "ไม่ · 否"],
    ["ประเภท · 类型", "ประเภทเอกสาร: QT / SO / SN / AI / IV / BI / RE / SR / DR · 单据类型", "ไม่ · 否"],
    ["เลขที่เอกสาร · 单号", "เลขเอกสารหลัก เช่น SO6900001 (ใช้กันซ้ำ) · 主单号，如 SO6900001(用于去重)", "✓ ต้อง · 必填"],
    ["วันที่เอกสาร · 单据日期", "YYYY-MM-DD ใช้ พ.ศ. ได้เลย เช่น 2569-05-15 (ระบบแปลง ค.ศ. ให้อัตโนมัติ) · YYYY-MM-DD 可用佛历，如 2569-05-15(系统自动转公历)", "ไม่ · 否"],
    ["ปี (พ.ศ.) · 年份(佛历)", "ใช้ พ.ศ. เช่น 2569 — ระบบจะแสดงเป็น ค.ศ. (2026) ในเว็บ · 用佛历，如 2569 — 网页显示为公历(2026)", "ไม่ · 否"],
    ["รหัสลูกค้า · 客户编号", "รหัสลูกค้า (ต้องตรงกับในระบบ) · 客户编号(需与系统一致)", "ไม่ · 否"],
    ["ชื่อลูกค้า · 客户名称", "ชื่อลูกค้าเต็ม · 客户全称", "ไม่ · 否"],
    ["กลุ่ม · 组别", "กลุ่มลูกค้า PTG/MINOR/general · 客户组别 PTG/MINOR/general", "ไม่ · 否"],
    ["รายละเอียด/พนักงาน · 详情/员工", "รายละเอียดสินค้า/งาน · 商品/工作详情", "ไม่ · 否"],
    ["ยอดคงค้าง · 应付", "จำนวนเงิน (ตัวเลข ไม่ต้องมีบาท) · 金额(数字，不用加铢)", "ไม่ · 否"],
    ["QT/SO/AI/Capex/IV/BI/RE", "เลขเอกสารของแต่ละขั้น (ถ้ามี) · 各阶段单号(若有)", "ไม่ · 否"],
    ["สาขา · 分店", "สาขาของลูกค้า · 客户分店", "ไม่ · 否"],
    ["สถานะ · 状态", "ข้อความบรรยายสถานะ · 状态描述文字", "ไม่ · 否"],
    ["หมายเหตุ · 备注", "บันทึก · 备注", "ไม่ · 否"],
    [""],
    ["💡 หมายเหตุ · 说明:"],
    ["• ระบบใช้ 'เลขที่เอกสาร' กันซ้ำ · 系统用『เลขที่เอกสาร』去重"],
    ["• ประเภทบอกว่างานอยู่ขั้นไหน เช่น ประเภท SO = ยังอยู่ขั้น SO · 类型表示工作所处阶段，如 类型 SO = 仍在 SO 阶段"],
    ["• ระบบจะดึงข้อมูลลูกค้า/กลุ่มจากรหัสลูกค้าที่มีในระบบ · 系统按已有客户编号带出客户/组别"],
    [""],
    ["📅 เรื่องวันที่และปี · 关于日期与年份:"],
    ["• กรอก พ.ศ. ได้เลย เช่น 2569 (ระบบแปลง ค.ศ. ให้อัตโนมัติ) · 可直接填佛历，如 2569(系统自动转公历)"],
    ["• ถ้า Excel แสดง 'วันที่' เป็น 65, 66, 67... (2 หลัก) ก็ใช้ได้ ระบบเข้าใจ · Excel 若把『日期』显示为 65、66、67…(2位)也可以，系统能识别"],
    ["• สามารถใช้รูปแบบ YYYY-MM-DD หรือ DD/MM/YYYY ก็ได้ · 可用 YYYY-MM-DD 或 DD/MM/YYYY 格式"]
  ];
  const wsDesc = XLSX.utils.aoa_to_sheet(desc);
  wsDesc["!cols"] = makeColWidths([30, 60, 10]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "งาน");
  XLSX.utils.book_append_sheet(wb, wsDesc, "คำอธิบาย");
  downloadXLSX(wb, "แบบฟอร์มงาน_HONGTA.xlsx");
  window.logActivity("export", "template", "project", "ดาวน์โหลดแบบฟอร์มงาน");
  window.toast("ดาวน์โหลดแบบฟอร์มแล้ว · 模板已下载", "success");
}

// 📋 RR-QT-IV 导入空模板 — 原 downloadQRTemplate (重构批3.2 从 app.js 搬出; 纯静态数据, 仅用 makeColWidths/downloadXLSX/XLSX + window.toast/logActivity)
export function downloadQRTemplate() {
  const headers = [
    "ลำดับ", "ปี (พ.ศ.)", "เดือน", "สัปดาห์",
    "SO No.", "QT No. *", "RR No.", "Hongta ติดตั้งเอง (ใช่/ไม่)",
    "วันติดตั้ง", "Brand",
    "QT Sign 1", "QT Sign 2", "QT Sign 3",
    "IV No.", "IV Sign 1", "IV No. 2", "IV Sign 2",
    "AMT", "Discount",
    "PO Customer", "Sales ยืนยันไม่มี PO (ใช่/ไม่)",
    "Credit Note (SR)"
  ];
  const sample = [
    [1, 2569, 6, 23, "SO6900581", "QT6900801", "RR6901196", "ไม่",
     "2569-05-14", "Hitori",
     "2569-05-14", "2569-05-23", "",
     "IV2601392", "2569-06-02", "", "",
     27000, 2000,
     "PO2605010390", "ไม่", ""],
    [2, 2569, 6, 23, "SO6900713", "QT6900961", "RR6901289", "ไม่",
     "2569-05-26", "Jones Salad",
     "2569-05-30", "", "",
     "IV2601399", "2569-06-02", "", "",
     134250, 0,
     "", "ใช่", ""]
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...sample]);
  ws["!cols"] = makeColWidths([6, 8, 6, 6, 14, 14, 14, 12, 12, 14, 12, 12, 12, 14, 12, 14, 12, 10, 10, 16, 14, 14]);

  const desc = [
    ["📋 แบบฟอร์มนำเข้างาน RR-QT-IV — HONGTA"],
    [""],
    ["คอลัมน์", "ความหมาย", "จำเป็น"],
    ["ปี (พ.ศ.)", "ใช้ พ.ศ. เช่น 2569 — ระบบแสดง 2026", "✓"],
    ["เดือน", "1-12", "ไม่"],
    ["สัปดาห์", "1-52", "ไม่"],
    ["SO No.", "เลข SO", "ไม่"],
    ["QT No.", "เลข QT (ใช้กันซ้ำ)", "✓ ต้อง"],
    ["RR No.", "เลข RR (ถ้าผ่านผู้รับเหมา)", "ไม่"],
    ["Hongta ติดตั้งเอง", "ใส่ 'ใช่' ถ้า Hongta ติดตั้งเอง ไม่ใช้ RR", "ไม่"],
    ["วันติดตั้ง", "YYYY-MM-DD (พ.ศ. ก็ได้)", "ไม่"],
    ["Brand", "เช่น Punthai, Hitori, MINOR", "ไม่"],
    ["QT Sign 1/2/3", "วันเซ็น QT (ครั้งที่ 1, 2, 3)", "ไม่"],
    ["IV No.", "เลขใบกำกับ", "ไม่"],
    ["IV Sign 1/2", "วันเซ็น IV", "ไม่"],
    ["AMT / Discount", "ตัวเลข ไม่ต้องมี ฿", "ไม่"],
    ["PO Customer", "เลข PO ลูกค้า", "ไม่"],
    ["Sales ยืนยันไม่มี PO", "ใส่ 'ใช่' ถ้าเซลล์ยืนยันว่าลูกค้าไม่ออก PO", "ไม่"],
    ["Credit Note (SR)", "เลข SR ใบลดหนี้/คืนของ", "ไม่"],
    [""],
    ["📊 ระบบคำนวณให้อัตโนมัติ:"],
    ["• O = QT Sign 1 → วันติดตั้ง (วัน)"],
    ["• P = วันติดตั้ง → IV Sign 1 (วัน)"],
    ["• Q = O + P (วันรวม)"],
    ["• Net = AMT − Discount"],
    ["• สถานะ: รอเซ็น QT / รอติดตั้ง / รอออก IV / เสร็จ / มี Credit Note"],
    ["• 🚩 ล่าช้า = ค้างเกิน 20 วันในขั้นปัจจุบัน"]
  ];
  const wsDesc = XLSX.utils.aoa_to_sheet(desc);
  wsDesc["!cols"] = makeColWidths([28, 50, 10]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "RR-QT-IV");
  XLSX.utils.book_append_sheet(wb, wsDesc, "คำอธิบาย");
  downloadXLSX(wb, "แบบฟอร์ม_RR-QT-IV_HONGTA.xlsx");
  window.logActivity("export", "template", "qrJob", "ดาวน์โหลดแบบฟอร์ม RR-QT-IV");
  window.toast("ดาวน์โหลดแบบฟอร์มแล้ว · 模板已下载", "success");
}

// 📤 对账「SO号填不全」导出 — 原 window._exportSoBad (重构批3.3 从 app.js 搬出; 只读导出, 读 window.* 暂存数据 + 桥接 window.toast/logActivity/_recMoney)
export function _exportSoBad() {
  const list = window._soBadList || [];
  if (!list.length) { window.toast("✓ เลข SO ครบทุกใบ · SO号都完整", "success"); return; }
  const rows = list.map((p, i) => ({
    "ลำดับ · 序号": i + 1,
    "เลขที่กรอกไว้ในขั้น SO · 阶段SO号": p.stages?.SO?.docNumber || "",
    "เลขงานหลัก · 工单号": p.docNumber || "",
    "QT": p.stages?.QT?.docNumber || "",
    "ลูกค้า · 客户": p.customer || "",
    "รายละเอียด · 明细": p.title || "",
    "ผู้ดูแล · 负责人": p.primaryOwner || "",
    "ยอดก่อน VAT · 税前": window._recMoney(p).preVat,
    "ต้องทำอะไร · 待办": "แก้เลขในขั้น SO ให้ครบ แล้วใบนี้จะเข้าการ์ดกระทบยอดเอง · 补全阶段SO号后自动进对账卡",
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = makeColWidths(Object.keys(rows[0]).map(() => 18));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "เลข SO กรอกไม่ครบ");
  downloadXLSX(wb, `เลข_SO_กรอกไม่ครบ_${_todayStr()}.xlsx`);
  window.toast(`ส่งออก · 已导出 ${rows.length} 项`, "success");
}

// 📤 对账「有BI缺IV」导出 — 原 window._exportBiNoIv (重构批3.3 从 app.js 搬出; 只读导出, 读 window.* 暂存数据 + 桥接 window.toast/logActivity/_recMoney)
export function _exportBiNoIv() {
  const list = window._biNoIvList || [];
  if (!list.length) { window.toast("✓ ไม่มีใบที่มี BI แต่ขาด IV · 无此类单", "success"); return; }
  const rows = list.map((p, i) => ({
    "ลำดับ · 序号": i + 1,
    "SO/SN": p.stages?.SO?.docNumber || p.docNumber || "",
    "BI (ใบวางบิล) · 放单号": p.stages?.BI?.docNumber || "",
    "วันที่ BI · BI日期": isoDate(p.stages?.BI?.startDate) || "",
    "IV": "— ยังไม่มี · 缺",
    "ลูกค้า · 客户": p.customer || "",
    "ผู้ดูแล · 负责人": p.primaryOwner || "",
    "ยอดก่อน VAT · 税前": window._recMoney(p).preVat,
    "ต้องทำอะไร · 待办": "เติมเลข IV ให้ครบ แล้วใบนี้จะเข้าการ์ด ② ลูกหนี้คงค้าง A/R เอง · 补IV号后自动进应收卡",
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = makeColWidths(Object.keys(rows[0]).map(() => 18));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "มี BI ไม่มี IV");
  downloadXLSX(wb, `มีBI_ไม่มีIV_${_todayStr()}.xlsx`);
  window.toast(`ส่งออก · 已导出 ${rows.length} 项`, "success");
}

// 📤 「69年未传QT文件」导出 — 原 window._exportNoQtFile69 (重构批3.3 从 app.js 搬出; 只读导出, 读 window.* 暂存数据 + 桥接 window.toast/logActivity/_recMoney)
export function _exportNoQtFile69() {
  const list = window._noQtFile69List || [];
  if (!list.length) { window.toast("✓ ปี 69 แนบไฟล์ QT ครบแล้ว · 69年报价文件已齐", "success"); return; }
  const _key = p => String(p.stages?.SO?.docNumber || p.stages?.QT?.docNumber || p.docNumber || "");
  const rows = list
    .slice()
    .sort((a, b) => _key(a).localeCompare(_key(b)))       // เรียงตามเลขเอกสาร · 按单号排序
    .map((p, i) => ({
      "ลำดับ · 序号": i + 1,
      "SO/SN": p.stages?.SO?.docNumber || "",
      "QT": p.stages?.QT?.docNumber || "",
      "ลูกค้า · 客户": p.customer || "",
      "รายละเอียด · 明细": p.title || "",
      "ผู้ดูแล · 负责人": p.primaryOwner || "",
      "ขั้นตอนปัจจุบัน · 当前阶段": p.currentStage || "",
      "วันที่เปิดงาน · 开单日期": isoDate(p.startDate) || "",
    }));
  try {
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = makeColWidths([7, 13, 13, 26, 30, 16, 18, 16]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ปี69ยังไม่แนบQT");
    downloadXLSX(wb, `งานปี69_ยังไม่แนบไฟล์QT_${_todayStr()}.xlsx`);
    window.logActivity("export", "no-qt-file-69", `${rows.length} รายการ`, "ส่งออกงานปี69 ยังไม่แนบไฟล์ QT");
    window.toast(`📤 ส่งออก ${rows.length} งาน · 已导出`, "success");
  } catch (e) { window.toast("ส่งออกไม่สำเร็จ · 导出失败: " + (e.message || e), "error"); }
}

// 📤 对账「与Express金额不符」导出 — 原 window._exportReconDiff (重构批3.3b 从 app.js 搬出; 只读导出, 空数据时提前返回; 读 window.* 暂存 + 桥接助手)
export function _exportReconDiff() {
  const mt = window._reconMatchState;
  // 🐞 เดิมอ่าน `mt.diff` ซึ่งไม่มีอยู่จริง (state เก็บเป็น {m: การ์ด①, a: การ์ด②}) ⇒ กดส่งออกแล้วขึ้น「ไม่มีข้อมูล」ตลอด
  //    ตอนนี้อ่านจาก 2 กองจริง + ติดคอลัมน์「กลุ่ม」ให้เห็นว่าต่างจริงหรืออธิบายได้
  if (!mt || !(mt.m || mt.a)) { window.toast("ไม่มีข้อมูลให้ส่งออก · 无数据可导出", "error"); return; }
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const rows = [];
  ["m", "a"].forEach(b => {
    const m = mt[b]; if (!m) return;
    const sp = window._recDiffSplit(m, b);
    [...sp.real, ...sp.explained].forEach(d => {
      const bz = b === "a" ? { net: d.myAmt, disc: 0, gross: d.myAmt } : window._recSoBasis(d.p);
      rows.push({
        "ลำดับ · 序号": rows.length + 1,
        "กลุ่ม · 分组": d.why?.ok ? (b === "a" ? "อธิบายได้ด้วยลดหนี้/รับชำระ · 冲销" : "อธิบายได้ด้วยส่วนลดท้ายบิล · 整单折扣") : "ต่างจริง · 真差额",
        "ชนิด · 类型": b === "a" ? "IV (การ์ด ②)" : "SO (การ์ด ①)",
        "เลขที่ · 单号": b === "a" ? window._recIvNo(d.p) : (window._recSoNo(d.p) || d.p.docNumber || ""),
        "ชื่อลูกค้า · 客户": d.p.customer || "",
        "ยอดระบบ หลังหักส่วนลด (ก่อน VAT) · 系统税前": r2(bz.net),
        "ส่วนลดท้ายบิล · 整单折扣": r2(bz.disc),
        "ยอดระบบ ก่อนหักส่วนลด · 系统减前": r2(bz.gross),
        "ยอดใน Express (ก่อน VAT) · Express税前": r2(d.expAmt),
        "ส่วนต่าง · 差额": r2(d.myAmt - d.expAmt),
        "สาเหตุ · 原因": `${d.why?.tag || ""} — ${d.why?.why || ""}`,
      });
    });
  });
  if (!rows.length) { window.toast("ไม่มีข้อมูลให้ส่งออก · 无数据可导出", "error"); return; }
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = makeColWidths(Object.keys(rows[0]).map(() => 18));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "ยอดไม่ตรง");
  downloadXLSX(wb, `ยอดไม่ตรงกับ_Express_${_todayStr()}.xlsx`);
  window.toast(`ส่งออก · 已导出 ${rows.length} 项`, "success");
}

// 📤 对账分桶导出 — 原 window._exportReconcileBucket (重构批3.3b 从 app.js 搬出; 只读导出, 空数据时提前返回; 读 window.* 暂存 + 桥接助手)
export function _exportReconcileBucket(key) {
  const rows = window._reconStripMeta(window._reconBucketRows(key));
  if (!rows.length) { window.toast("ไม่มีข้อมูลให้ส่งออก · 无数据可导出", "error"); return; }
  const meta = window.RECONCILE_BUCKET_META[key] || { title: key };
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = makeColWidths(Object.keys(rows[0]).map(() => 14));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, (meta.title || key).slice(0, 31));
  downloadXLSX(wb, `${meta.title || key}_${_todayStr()}.xlsx`);
  window.logActivity("export", "reconcile", `${rows.length} รายการ`, `ส่งออกตรวจบัญชี: ${meta.title || key}`);
  window.toast(`ส่งออก · 已导出 ${rows.length} 项`, "success");
}

// 📊 导出当前对账明细 — 原 window._reconExportList (重构批3.3c 从 app.js 搬出; 读实时视图状态用 live-getter, 其余逻辑不变)
export function _reconExportList() {
  const __rv = window._getReconListState(), _reconShownRows = __rv.shown, _reconViewRows = __rv.view, _reconViewTitle = __rv.title;   // 🧩 live-getter: 读 app.js 实时视图状态
  const src = (_reconShownRows && _reconShownRows.length) ? _reconShownRows : _reconViewRows;
  const rows = window._reconStripMeta(src);
  if (!rows.length) { window.toast("ไม่มีข้อมูลให้ส่งออก · 无数据可导出", "error"); return; }
  try {
    const name = String(_reconViewTitle || "รายการตรวจบัญชี").replace(/[\\/:*?[\]]/g, " ").replace(/\s+/g, " ").trim();
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = makeColWidths(Object.keys(rows[0]).map(c => Math.max(12, Math.min(46, String(c).length + 6))));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 28) || "รายการ");
    downloadXLSX(wb, `${name}_${_todayStr()}.xlsx`);
    window.logActivity("export", "reconcile-list", `${rows.length} รายการ`, `ส่งออกรายการตรวจบัญชี: ${name}`);
    window.toast(`📤 ส่งออก ${rows.length} รายการ · 已导出`, "success");
  } catch (e) { window.toast("ส่งออกไม่สำเร็จ · 导出失败: " + (e.message || e), "error"); }
}

// 📊 应付下钻导出 — 原 window._outDrillExport (重构批3.3c 从 app.js 搬出; 读实时视图状态用 live-getter, 其余逻辑不变)
export function _outDrillExport() {
  const _outDrill = window._getOutDrill();   // 🧩 live-getter: 读 app.js 实时下钻状态
  const { rows, cols } = _outDrill;
  if (!rows || !rows.length) { window.toast("ยังไม่มีรายการ · 暂无数据", "error"); return; }
  const c = window.OUT_DRILL_CATS.find(x => x.cat === _outDrill.cat) || window.OUT_DRILL_CATS[0];
  const scopeTxt = _outDrill.mode === "year" ? `ปี ${_outDrill.key}`
    : _outDrill.mode === "cust" ? _outDrill.key
      : "ทุกลูกค้าทุกปี";

  const head = ["#", "ลูกค้า", "สาขา", "กลุ่ม", "ขั้นตอนนี้",
    ...cols.map(x => x.th), "ปี", "เดือน", "ยอดค้าง"];
  const aoa = [
    [`สรุปยอดค้าง · เจาะดูรายการ — ${scopeTxt} — ${c.th}`],
    [],
    head,
  ];
  rows.forEach((p, i) => {
    aoa.push([
      i + 1,
      p.customer || "",
      p.branch || "",
      p.group || "",
      (STAGES.find(s => s.key === p.currentStage)?.short) || p.currentStage || "",
      ...cols.map(x => window._outDocNo(p, x.key)),
      displayYear(p.year) || "",
      p.month || "",
      Number(p.value) || 0,
    ]);
  });
  const sum = rows.reduce((s, p) => s + (Number(p.value) || 0), 0);
  aoa.push(["", "รวม", "", "", "", ...cols.map(() => ""), "", "", sum]);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = makeColWidths([5, 32, 16, 12, 12, ...cols.map(() => 16), 8, 8, 16]);
  XLSX.utils.book_append_sheet(wb, ws, "รายการเอกสาร");
  const today = new Date().toISOString().slice(0, 10);
  downloadXLSX(wb, `ยอดค้าง_${String(scopeTxt).replace(/[\\/:*?"<>|\[\]]/g, "-").slice(0, 30)}_${c.th}_${today}.xlsx`);
  window.toast("ส่งออก · 已导出 Excel", "success");
}
