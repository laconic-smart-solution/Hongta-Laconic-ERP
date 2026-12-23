// Copied verbatim from the old client (client/app.js: PERM_PAGES, PERM_CAPS, POSITIONS).
import { DEPARTMENTS } from "@/constants/departments";

export interface PermItem {
  key: string;
  label: string;
}

export interface PermPosition {
  key: string;
  label: string;
  role: string;
  dept: string;
  pages: string[];
  caps: Record<string, boolean>;
  editDepts: string[];
}

export const PERM_PAGES: PermItem[] = [
  { key: "dashboard",   label: "Dashboard · 仪表盘" },
  { key: "outstanding", label: "สรุปยอดค้าง · 应付汇总" },
  { key: "workpath",    label: "เส้นทางงาน · 工作流程" },
  { key: "board",       label: "Pipeline · 流程" },
  { key: "list",        label: "รายการ · 清单" },
  { key: "workflow",    label: "ขั้นตอนพิเศษ · 特殊流程" },
  { key: "issues",      label: "ติดปัญหา · 问题" },
  { key: "commission",  label: "ค่าคอม · 佣金时限" },
  { key: "activity",    label: "ประวัติการใช้งาน · 历史" },
  { key: "customers",   label: "ลูกค้า · 客户" },
  { key: "groups",      label: "กลุ่ม · 分组" },
  { key: "qtrriv",      label: "RR-QT-IV Flow · 单据流程" },
  { key: "installers",  label: "ช่างติดตั้ง · 安装师傅" },
  { key: "subcontractors", label: "ผู้รับเหมา/ซัพพลายเออร์ · 分包商/供应商" },
  { key: "products",    label: "สินค้า/ผลิตภัณฑ์ · 产品库" },
  { key: "prodboard",   label: "กระดานงานผลิต · 生产分派看板" },
  { key: "followups",   label: "งานติดตาม · 工作跟进" },
  { key: "assistant",   label: "ผู้ช่วย AI · AI助理" },
  { key: "productkb",   label: "คลังความรู้สินค้า · 产品知识库" },
  { key: "pricelist",   label: "ราคากลาง · 价目表" },
  { key: "opsissues",   label: "ปัญหาในงาน · 工作问题(收集)" },
  { key: "warehouse",   label: "📦 คลังสินค้า · 库存" },
];

export const PERM_CAP_GROUPS: Array<{ id: string; label: string }> = [
  { id: "common", label: "🟦 ทั่วไป (ทุกฝ่าย) · 通用(各部门都可能用)" },
  { id: "sales",  label: "💼 ฝ่ายขาย · 业务能做的" },
  { id: "prod",   label: "🏭 ฝ่ายผลิต · 生产能做的" },
  { id: "stock",  label: "📦 คลังสินค้า · 库存(入库/出库/审批)" },
  { id: "purch",  label: "🛒 ฝ่ายจัดซื้อ · 采购能做的" },
  { id: "acct",   label: "🧾 ฝ่ายบัญชี/การเงิน · 会计/财务能做的" },
  { id: "design", label: "🎨 ฝ่ายออกแบบ · 设计能做的" },
  { id: "support", label: "🛠 ซัพพอร์ต · 技术支持(接报障)" },
  { id: "danger", label: "⚠️ ระวัง · 危险(慎给)" },
];

export const PERM_CAPS: Array<PermItem & { group: string }> = [
  // 🟦 通用(各部门都可能用)
  { key: "edit",            group: "common", label: "บันทึก/แก้ไข · 保存/编辑(做自己部门的活)" },
  { key: "editAllOrders",   group: "common", label: "แก้งานของคนอื่นได้ · 可改别人的单(否则只能改自己负责的)" },
  { key: "pinPriority",     group: "common", label: "📌 ปักหมุด「ทำก่อนวันนี้」 · 打钩指派优先处理(追款/Capex卡, 给主管)" },
  { key: "editLockedDoc",   group: "common", label: "✏ แก้ PO/รูป/ใบส่งมอบที่อัปโหลดแล้ว · 改已上传的PO/图片/送货签收(给主管)" },
  { key: "editInstall",     group: "common", label: "🔧 แก้สถานะ/วันติดตั้งในลิสต์ · 列表里改安装状态/日期(给业务经理 แน็ค)" },
  { key: "seeAmount",       group: "common", label: "💰 ดูราคา/ยอดเงิน · 看价格/金额(不勾则🔒)" },
  { key: "seeCustomer",     group: "common", label: "ดูข้อมูลลูกค้า · 看客户资料" },
  { key: "seeGroup",        group: "common", label: "ดูคอลัมน์ Group · 看 Group 栏" },
  { key: "export",          group: "common", label: "ส่งออก Excel / รายงาน · 导出/报表" },
  { key: "print",           group: "common", label: "พิมพ์เอกสารเก็บ · 打印存档" },
  { key: "allowMobile",     group: "common", label: "📱 ใช้บนมือถือได้ · 允许用手机(不勾=只能用电脑,省额度)" },
  { key: "pettyApprove",    group: "common", label: "💵 หัวหน้าแผนก: อนุมัติเงินสดย่อยของลูกน้องในแผนกตัวเอง · 部门主管:批准本部门备用金申请(按资料里的部门匹配)" },
  // 💼 业务
  { key: "create",          group: "sales",  label: "เปิดงานใหม่ · 开新单(开QT)" },
  { key: "editData",        group: "sales",  label: "แก้ข้อมูลพื้นฐาน(ไม่รวมยอดเงิน) · 改基本资料(不含金额)" },
  // 🏭 生产
  { key: "releaseProduction", group: "prod", label: "🏭 ปล่อยเข้าผลิต (รันงาน) · 放行给生产" },
  { key: "qc",                group: "prod", label: "🔍 ตรวจ QC ก่อนออกงาน · QC出厂质检" },
  { key: "manageProducts",    group: "prod", label: "📦 จัดการคลังสินค้า/ตั้ง flow · 管理产品库(加产品/定流程)" },
  { key: "prodOps",           group: "prod", label: "🏭 ทำงานฝ่ายผลิตได้(รับงาน/จัดงาน/ผลิตเสร็จ/ส่งกลับ) · 可操作生产(接收/派工/生产完成/退回业务)-给跨部门主管(如oh), 本部门不变" },
  { key: "floorOnly",         group: "prod", label: "🏭 เห็นเฉพาะกระดานงานผลิต · 只看制作卡·现场工人(เริ่ม/จบงานได้ · กดดูรายละเอียดงานไม่ได้ · 开始/结束工作,不能点进看单据)" },
  // 📦 库存(入库低风险直接记; 出库=有价值→双签: 审批sig1 + Paul/主管sig2)
  { key: "stockReceive",      group: "stock", label: "📥 รับเข้าคลัง · 入库(记入库+附图)" },
  { key: "stockIssue",        group: "stock", label: "📤 ขอเบิกออก · 申请出库(领用/报废/样品)" },
  { key: "stockApprove",      group: "stock", label: "✅ อนุมัติจ่ายออก(ลายเซ็น) · 批准出库(发放签名)" },
  // 🛒 采购
  { key: "manageInstallers",  group: "purch", label: "🔧 จัดการช่างติดตั้ง · 管理安装师傅(排师傅/填费)" },
  // 🧾 会计/财务
  { key: "manageCustomers",   group: "acct",  label: "จัดการฐานลูกค้า/กลุ่ม · 管理客户/分组" },
  { key: "acceptBilling",     group: "acct",  label: "📥 บัญชีรับวางบิล · 会计接受放单" },
  { key: "enterSO",           group: "acct",  label: "กรอกเลข SO · 填写SO号(业务不可)" },
  { key: "enterPO",           group: "acct",  label: "🛍 กรอกเลข PO ลูกค้า · 填写客户PO号" },
  { key: "editAmount",        group: "acct",  label: "💰 แก้ราคา/ยอดเงิน SO · 改SO价格/金额" },
  { key: "editWorkflow",      group: "acct",  label: "✏️ แก้ความคืบหน้า Capex/GR · 改Capex/GR放单进度" },
  { key: "pettyPay",          group: "acct",  label: "💵 บัญชีเงินสดย่อย: โอนจ่าย/แนบสลิป/ตั้งวงเงิน/รับเงินทอน · 备用金出纳:转账/回单/额度/收余款" },
  { key: "pettyDoc",          group: "acct",  label: "📑 เอกสารเงินสดย่อย: ใส่เลข Express/ทำใบเบิกชดเชย/บันทึกเงินเติม+สลิป (โอนจ่ายไม่ได้) · 备用金文员:填Express号/补充单/登记补充(不能转账)" },
  // 🎨 设计
  { key: "editDesign",        group: "design", label: "ใส่แบบ/ดีไซน์เท่านั้น · 只存设计稿(设计部)" },
  // 🛠 技术支持
  { key: "techSupport",       group: "support", label: "🛠 ดูแลรับแจ้งปัญหา · 处理报障(技术支持,不碰单据/权限)" },
  // ⚠️ 危险
  { key: "delete",            group: "danger", label: "ลบงาน · 删除(建议只给主管/老板)" },
  { key: "cancelOrder",       group: "danger", label: "⏳ ยกเลิกงาน / ส่งเข้ารอยกเลิก · 取消单/标记待取消(≠删除, 单独勾给指定的人)" },
  { key: "managePerms",       group: "danger", label: "🔑 แก้สิทธิ์พนักงาน · 改员工权限(能进用户管理设权限)" },
  { key: "viewAllPages",      group: "danger", label: "👁 เปิดดูทุกหน้า(อ่านอย่างเดียว) · 可看所有页面(只读观察/程序员; 进得去看结构, 金额仍遮, 不能改)" },
];

export const PERM_POSITIONS: PermPosition[] = [
  { key: "sales", label: "พนักงานขาย · 业务员", role: "member", dept: "ฝ่ายขาย",
    pages: ["dashboard", "outstanding", "board", "list", "issues", "warehouse"],
    caps: { create: true, edit: true, editData: true, enterSO: false, editDesign: false, editAllOrders: false, delete: false, export: false, print: true, manageCustomers: false, seeCustomer: true, seeGroup: false, seeAmount: true },
    editDepts: [] },
  { key: "sales_mgr", label: "ผู้จัดการฝ่ายขาย · 业务经理", role: "member", dept: "ฝ่ายขาย",
    pages: ["dashboard", "outstanding", "board", "list", "issues", "activity", "warehouse"],
    caps: { create: false, edit: true, editData: true, enterSO: false, editDesign: false, editAllOrders: true, delete: false, export: false, print: true, manageCustomers: false, seeCustomer: true, seeGroup: false, seeAmount: true, editInstall: true },
    editDepts: ["ฝ่ายขาย"] },
  { key: "purchasing", label: "ฝ่ายจัดซื้อ · 采购(排师傅/安装费)", role: "member", dept: "ฝ่ายจัดซื้อ",
    pages: ["dashboard", "issues", "installers"],
    caps: { create: false, edit: true, editData: false, enterSO: false, editDesign: false, editAllOrders: true, delete: false, export: false, print: true, manageCustomers: false, seeCustomer: false, seeGroup: false, manageInstallers: true },
    editDepts: ["ฝ่ายจัดซื้อ"] },
  // 🏭 生产部 3 档 (权限逐级递增); QC 生产部自动可做(isQcStaff认部门), 这里也勾上更明确
  { key: "production_mgr", label: "ฝ่ายผลิต - ผู้จัดการ · 生产部管理", role: "member", dept: "ฝ่ายผลิต/หน้างาน",
    pages: ["dashboard", "board", "list", "issues", "activity", "products", "warehouse"],
    caps: { create: false, edit: true, editData: true, enterSO: false, editDesign: false, editAllOrders: true, delete: false, export: true, print: true, manageCustomers: false, seeCustomer: false, seeGroup: false, releaseProduction: true, qc: true, manageProducts: true, stockReceive: true, stockIssue: true, stockApprove: true },
    editDepts: ["ฝ่ายผลิต/หน้างาน"] },
  { key: "production_head", label: "ฝ่ายผลิต - หัวหน้าฝ่าย · 生产部主管", role: "member", dept: "ฝ่ายผลิต/หน้างาน",
    pages: ["dashboard", "board", "list", "issues", "activity", "products", "warehouse"],
    caps: { create: false, edit: true, editData: false, enterSO: false, editDesign: false, editAllOrders: true, delete: false, export: false, print: true, manageCustomers: false, seeCustomer: false, seeGroup: false, releaseProduction: true, qc: true, manageProducts: true, stockReceive: true, stockIssue: true, stockApprove: true },
    editDepts: ["ฝ่ายผลิต/หน้างาน"] },
  { key: "production_staff", label: "ฝ่ายผลิต - พนักงาน · 生产部职员", role: "member", dept: "ฝ่ายผลิต/หน้างาน",
    pages: ["dashboard", "board", "list", "issues", "warehouse"],
    caps: { create: false, edit: true, editData: false, enterSO: false, editDesign: false, editAllOrders: true, delete: false, export: false, print: true, manageCustomers: false, seeCustomer: false, seeGroup: false, releaseProduction: false, qc: false, stockReceive: true, stockIssue: true },
    editDepts: ["ฝ่ายผลิต/หน้างาน"] },
  // 🏭 生产现场工人(各工序部门的工人: วางไฟ/พ่นสี/CNC/สต็อก/เชื่อม-ประกอบ/ขับรถติดตั้ง) — 只看「制作卡」, 能开始/结束自己的工序(记时), 不能点进看单据资料 (owner 2026-10-12)
  { key: "prod_floor", label: "🏭 ฝ่ายผลิต·คนหน้างาน(เฉพาะกระดานงาน) · 生产现场工人·只看制作卡(开始/结束工作,不能点进看单据)", role: "member", dept: "ฝ่ายผลิต/หน้างาน",
    pages: ["dashboard"],
    caps: { floorOnly: true, allowMobile: true, create: false, edit: true, editData: false, enterSO: false, editDesign: false, editAllOrders: true, delete: false, cancelOrder: false, export: false, print: false, manageCustomers: false, seeCustomer: false, seeGroup: false, releaseProduction: false, qc: false, manageProducts: false, stockReceive: true, stockIssue: true, stockApprove: false, managePerms: false, seeAmount: false },
    editDepts: ["ฝ่ายผลิต/หน้างาน"] },
  { key: "accounting", label: "ฝ่ายบัญชี/การเงิน · 会计/财务", role: "member", dept: "ฝ่ายบัญชี",
    pages: ["dashboard", "outstanding", "board", "list", "issues", "qtrriv", "customers", "groups", "warehouse"],
    caps: { create: false, edit: true, editData: false, enterSO: true, enterPO: true, editAmount: true, editDesign: false, editAllOrders: true, delete: false, export: false, print: true, manageCustomers: true, seeCustomer: true, seeGroup: true, acceptBilling: true, editWorkflow: true, seeAmount: true },
    editDepts: ["ฝ่ายบัญชี", "ฝ่ายการเงิน"] },
  { key: "exec", label: "ผู้บริหาร · 管理层/主管(看全部)", role: "member", dept: "ผู้บริหาร",
    pages: ["dashboard", "outstanding", "board", "list", "issues", "qtrriv", "activity", "warehouse"],
    caps: { create: true, edit: true, editData: true, enterSO: true, enterPO: true, editAmount: true, editDesign: false, editAllOrders: true, delete: false, export: true, print: true, manageCustomers: true, seeCustomer: true, seeGroup: true, releaseProduction: true, acceptBilling: true, qc: true, editWorkflow: true, manageInstallers: true, seeAmount: true, manageProducts: true, stockReceive: true, stockIssue: true, stockApprove: true, pinPriority: true },
    editDepts: [...DEPARTMENTS] },
  // 👁 只读观察(审计/ERP/外部合作) — 看全部页面+全部单+可导出报表, 但一律不能改
  { key: "readonly", label: "👁 ผู้ดูอย่างเดียว(ตรวจ/ERP) · 只读观察(审计/ERP，只看+下载报表)", role: "member", dept: "ผู้บริหาร",
    pages: PERM_PAGES.map((p) => p.key),
    caps: { create: false, edit: false, editData: false, enterSO: false, editDesign: false, editAllOrders: false, delete: false, export: true, print: true, manageCustomers: false, seeCustomer: true, seeGroup: true, releaseProduction: false, acceptBilling: false, qc: false, editWorkflow: false, manageInstallers: false, seeAmount: true },
    editDepts: [] },
  // 👁 只读观察·不看钱 (程序员/外部/顾问看整体结构, 不看金额+不看Express对账+不看佣金, 一律不能改) (owner 2026-10-12)
  // 🏢 部门用 ฝ่ายไอที: 既对程序员; 又在 _NO_AMOUNT_DEPTS 里(金额双保险); 且不触发佣金页(ผู้บริหาร会露佣金)
  { key: "readonly_nomoney", label: "👁 ผู้ดูอย่างเดียว·ไม่เห็นยอดเงิน(ดูโครงสร้าง) · 只读观察·不看金额(看整体结构, 不能改)", role: "member", dept: "ฝ่ายไอที",
    pages: PERM_PAGES.map((p) => p.key),
    caps: { create: false, edit: false, editData: false, enterSO: false, enterPO: false, editDesign: false, editAllOrders: false, delete: false, cancelOrder: false, export: false, print: true, manageCustomers: false, seeCustomer: true, seeGroup: false, releaseProduction: false, acceptBilling: false, qc: false, editWorkflow: false, manageInstallers: false, manageProducts: false, stockReceive: false, stockIssue: false, stockApprove: false, managePerms: false, seeAmount: false },
    editDepts: [] },
  // 🛠🎨 IT + 设计 (一人兼两职) — IT视野(看全部去向/技术支持/不看钱) + 能在任何单上传设计稿(只碰设计)
  { key: "it_design", label: "🛠🎨 IT + ออกแบบ · IT+设计(看全部+技术支持+可存设计稿·不看钱)", role: "member", dept: "ฝ่ายไอที",
    pages: PERM_PAGES.map((p) => p.key),
    caps: { create: false, edit: true, editData: false, enterSO: false, editDesign: true, editAllOrders: true, delete: false, export: false, print: false, manageCustomers: false, seeCustomer: true, seeGroup: true, releaseProduction: false, acceptBilling: false, qc: false, editWorkflow: false, manageInstallers: false, managePerms: false, techSupport: true, seeAmount: false },
    editDepts: [] },
];

export const DEPT_TO_PRESET: Record<string, string> = { "ฝ่ายขาย": "sales", "ฝ่ายบัญชี": "accounting", "ฝ่ายการเงิน": "accounting", "ฝ่ายจัดซื้อ": "purchasing", "ฝ่ายออกแบบ": "it_design", "ฝ่ายผลิต/หน้างาน": "production_staff", "ฝ่ายไอที": "it_design", "ผู้บริหาร": "exec" };

export const NO_AMOUNT_DEPTS: string[] = ["ฝ่ายผลิต/หน้างาน", "ฝ่ายออกแบบ", "ฝ่ายจัดซื้อ", "ฝ่ายไอที"];
