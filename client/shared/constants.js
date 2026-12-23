// 🧩 重构批2 (2026-11-02): 纯数据常量从 app.js 搬到这里集中管理 (ES模块 export)
// 铁律: 只是搬家, 值一字不改 — app.js 顶部 import 回去, 全站引用照旧, 行为不变。
// ⚠️ 改这个文件必须跟 app.js/index.html 一起升 ?v= 版本号, 否则浏览器用旧缓存。

// ===== 税率 (原来 0.07/1.07 散落3处硬编码, 集中一处; 税率变了只改这里) =====
export const VAT_RATE = 0.07;   // ภาษีมูลค่าเพิ่ม 7% · 增值税 7%
export const WHT_RATE = 0.03;   // หัก ณ ที่จ่าย 3% — ธุรกิจบริการ ลูกค้าหักทุกครั้งที่จ่ายเงิน · 预扣税 3%(服务业,客户每次付款都扣)

// ===== 单据阶段 STAGES (真实流程阶段; 表格/Pipeline 用) =====
export const STAGES = [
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

// 🧭 ลำดับแสดงผลในหน้ารายละเอียดงาน (modal) — QT → SO/SN → PO → ... → BI → SR → DR → RE
// ใช้เฉพาะการแสดงผลใน popup รายละเอียดงานเท่านั้น — ไม่กระทบ STAGES จริง / ตารางรายการ / Pipeline
export const MODAL_FLOW_ORDER = ["QT", "SS", "SO", "EDITSO", "PO", "STEP", "FIXWORK", "SF", "SX", "CM", "WAITCAPEX", "CAPEX", "AI", "IVWAIT", "IV", "BI", "SR", "DR", "PAID"];
// ขั้นพิเศษเฉพาะในหน้ารายละเอียดงาน (ไม่อยู่ใน STAGES จริง — ไม่กระทบตารางรายการ)
export const MODAL_EXTRA_STAGES = {
  EDITSO:    { key: "EDITSO",    short: "แก้ไข SO",   label: "แก้ไข SO (รออนุมัติ) · 修改 SO",  optional: true, flag: "editSoNeeded" },
  FIXWORK:   { key: "FIXWORK",   short: "รอแก้ไขงาน", label: "รอแก้ไขงาน · 等待返工",          optional: true, flag: "fixNeeded" },
  WAITCAPEX: { key: "WAITCAPEX", short: "รอ Capex/GR",   label: "รอ Capex/GR (รออนุมัติงบ/GR) · 等待 Capex/GR", optional: true, flag: "capexNeeded" },
  IVWAIT:    { key: "IVWAIT",    short: "รอเปิด IV",  label: "รอเปิด IV (รอบัญชีออกใบแจ้งหนี้) · 等待开发票", optional: true, flag: "ivWaitNeeded" },
  SR: { key: "SR", short: "SR", label: "SR — ลดหนี้/คืนของ · 退货/减债", optional: true, flag: "srNeeded" },
  DR: { key: "DR", short: "DR", label: "DR — เพิ่มหนี้ · 增债",          optional: true, flag: "drNeeded" },
  // 🔍🆓🛠 ขั้นเสริม modal-only — SS (ดูหน้างาน) ใช้ flag needSiteVisit เดิม, SF (งานฟรี), SX (งานซ่อม มีฟรี/เก็บเงิน)
  SS: { key: "SS", short: "SS", label: "SS — ดูหน้างาน · 看现场", optional: true, flag: "needSiteVisit" },
  SF: { key: "SF", short: "SF", label: "SF — งานฟรี · 免费单",   optional: true, flag: "sfNeeded" },
  SX: { key: "SX", short: "SX", label: "SX — งานซ่อม · 维修单",  optional: true, flag: "sxNeeded" },
};

// ====== ตัวเลือกสถานะ CM ======
export const CM_STATUS_OPTIONS = [
  { value: "send-wait",     label: "ส่งเอกสารรอเซ็นกลับ · 已送等回签" },
  { value: "signed",        label: "เซ็นเอกสารเรียบร้อยแล้ว · 已签字完成" },
  { value: "no-doc-needed", label: "ไม่ต้องใช้เอกสาร · 无需文件" },
  { value: "wait-deliver",  label: "รอเอกสารส่งมอบ · 等文件交付" },
  { value: "sig-1",         label: "มีลายเซ็น CM 1 ช่อง · 有 1 个 CM 签字" },
  { value: "sig-2",         label: "มีลายเซ็น CM 2 ช่อง · 有 2 个 CM 签字" },
  { value: "sig-3",         label: "มีลายเซ็น CM 3 ช่อง · 有 3 个 CM 签字" }
];

// ====== ตัวเลือกสถานะงาน (พิมพ์เพิ่มเองได้) ======
export const PROJECT_STATUS_OPTIONS = [
  "รอแก้ไขงาน · 待修改",
  "รอติดตั้ง · 等安装",
  "รอเตรียมเอกสาร · 等备文件",
  "รอ Capex · 等 Capex",
  "รอจบ · 等结案",
  "รอ Oracle · 等 Oracle",
  "วางบิลแล้ว · 已开账单",
  "จ่ายเงินแล้ว · 已付款",
  "หนี้เสีย · 坏账",
  "Cancel · 取消"
];

// สถานะปิดงาน
export const CLOSE_STATUSES = ["รับชำระเรียบร้อย", "ลดหนี้", "ยกเลิก", "หนี้เสีย"];

export const EVENT_LABEL = {
  "": "",
  credit: "ลดหนี้ (CN) · 减债",
  debit:  "เพิ่มหนี้ (DR) · 增债",
  return: "คืนสินค้า (SR) · 退货",
  cancel: "ยกเลิก · 取消",
  issue:  "ติดปัญหา · 有问题",
  waitmerge: "รอบวก (รอนำไปรวม SO อื่น) · 待合并(并进别的SO)"
};

// วันที่ค้าง "นาน" — เด่นเป็นสีเหลือง/แดงในหน้า Dashboard
export const STUCK_WARN_DAYS = 7;
export const STUCK_ALERT_DAYS = 14;
// 🆕 SLA: จำนวนวันสูงสุดที่ค้างได้ในแต่ละขั้น (ตาม current stage) ก่อนถือว่าเกินกำหนด · 各阶段超期天数
// SO=30(เปิด SO→ติดตั้ง), STEP=7(ติดตั้งเสร็จ→รูป/ใบส่งมอบ/เมล), CAPEX=3(GR กลับ→บัญชีออก IV), IV=30(→ออก BI วางบิล)
export const STAGE_SLA = { SO: 30, STEP: 7, CAPEX: 3, IV: 30, BI: 35 };
// ⏰ เตือนงานค้างฝั่งลูกค้า (เฟส 1) · 客户端超期跟进提醒
export const QT_FOLLOW_DAYS = 3;   // QT ส่งแล้วลูกค้ายังไม่ยืนยัน/ยังไม่เปิด SO เกินกี่วันให้เตือน · 报价单未确认超N天提醒
export const MAIL_WAIT_DAYS = 2;   // ส่งเมลวางบิล/ขอตอบรับแล้วลูกค้ายังไม่ตอบเกินกี่วัน (สเปก: เคลียร์ใน 2 วัน) · 放单/GR邮件未回复超N天
export const DOC_WAIT_DAYS = 7;    // ขอเอกสารจากลูกค้า (รูป/PO) แล้วยังไม่ได้เกินกี่วัน (สเปก: ไม่ควรเกิน 1 อาทิตย์) · 向客户要资料未收到超N天
export const WHT_DOC_DAYS = 30;    // ลูกค้าหัก 3% แล้ว ควรได้หนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ) ภายในกี่วันนับจากวันรับเงิน · 客户扣了3%后N天内应给预扣税凭证
// สถานะที่จัดเป็นงานฝ่ายขาย(业务) — Oracl 同时匹配 Oracla/Oracle
export const BIZ_STATUS_RE = /ติดตาม\s*PO|รอเตรียมเอกสาร|รอ\s*Capex|รอ\s*GR|รอ\s*Oracl|รอส่งขอ\s*GR/i;

// ============ 🏭 生产工序/部门 = owner ERP 编码的 A–G + 外包 + 收尾 ============
// (owner 2026-09-24, 替换旧13步; 编号第2位「流程码」按这些字母组合)
export const PRODUCTION_STEPS = [
  // 🎨 设计 = 每单自动的第1道工序 (owner 2026-10-09「设计是生产的一道工序」A方案): auto=不给手动选(自动插最前), 做完才解锁后面工序; 放最前→部门排序也在最左
  { key: "design",   label: "ออกแบบ · 设计",             dept: "设计·ออกแบบ", auto: true },
  // ✂️🖨 กราฟิก (อัง/พี่กุ้ง 2026-10-29): กราฟิกรับแค่ 2 งาน — ไดคัทสติกเกอร์ (ทำเองจบแล้วไปติดสติกเกอร์/QC/แพ็ค) + งานพิมพ์ (ส่งร้าน→จัดซื้อ แล้วกลับมาผลิตทำต่อ)
  //    ตั้งอัตโนมัติจากสินค้า (_gfxDefault) ฝ่ายผลิตติ๊กเพิ่ม/เอาออกได้ตอนจัดคิว (it.gfx) · 取代旧「设计」自动步
  { key: "diecut",   label: "ไดคัท · 模切",               dept: "设计·ออกแบบ", auto: true },
  { key: "print",    label: "งานพิมพ์ · 喷绘",            dept: "设计·ออกแบบ", auto: true },
  // 🏭 工序拆开 (owner 2026-10-07): 每个工序=独立一道, 各分一个部门(一个部门可含多工序). 不再把 laser+围边、放灯+组装 合并
  { key: "laser",    label: "เลเซอร์ตัด · laser切割",     dept: "laser切割·เลเซอร์" },
  { key: "edge",     label: "เก็บขอบ · 围边",             dept: "围边·เก็บขอบ" },
  { key: "B",        label: "ตัดอะคริลิค · 亚克力切割",    dept: "亚克力·อะคริลิค" },
  { key: "H",        label: "CNC ตัด · CNC切割",           dept: "CNC切割·ซีเอ็นซี" },
  { key: "C",        label: "พ่นสี · 喷漆",                dept: "喷漆·พ่นสี" },
  { key: "D",        label: "ติดสติกเกอร์ · 贴贴纸",        dept: "贴贴纸·สติกเกอร์" },
  { key: "light",    label: "ใส่ไฟ · 放灯",               dept: "放灯·ใส่ไฟ" },
  { key: "assemble", label: "ประกอบ · 组装",              dept: "组装·ประกอบ" },
  // 🆕 工序 (owner 2026-10-08, 产品工序核对导入): 外送折边(铁框外发折边)/灯光布(灯箱布面)/买轮子(带轮子的采购)
  { key: "foldedge", label: "พับขอบ(ส่งนอก) · 外送折边",  dept: "外送·จ้างนอก" },
  { key: "flexface", label: "ผ้าไฟ(หน้าตู้) · 灯光布",     dept: "组装·ประกอบ" },
  { key: "buywheel", label: "ซื้อล้อ · 买轮子",            dept: "采购·จัดซื้อ" },
  { key: "warehouse", label: "เบิก/จ่ายของคลัง · 仓库领料/发料", dept: "仓库·คลังสินค้า" },   // 📦 仓库发料 (owner 2026-10-09): 改灯等要仓库发电源/变压器→现场装; 仓库填「发了什么+几个」
  { key: "F",        label: "เชื่อมโครงเหล็ก · 焊框架",    dept: "焊框架·โครงเหล็ก" },
  { key: "G",        label: "รีโนเวท · 翻新",              dept: "翻新·รีโนเวท" },
  { key: "outsource", label: "จ้างผลิตนอก · 外包",        dept: "外送·จ้างนอก" },
  { key: "qc",   label: "ขึ้นรูป/QC · 成型QC",            dept: "QC" },
  { key: "pack", label: "แพ็ค · 打包",                    dept: "打包·แพ็ค" },
  // 🕰 旧合并工序(A=字壳围边→已拆laser+围边; E=放灯组装→已拆放灯+组装) — legacy隐藏不给选, 仅供迁移前老数据/老单显示 (owner 2026-10-07)
  { key: "A", label: "ทำตัวอักษร/เก็บขอบ · 字壳围边",  dept: "字壳围边·ตัวอักษร", legacy: true },
  { key: "E", label: "ใส่ไฟ/ประกอบ · 放灯组装",        dept: "放灯组装·ใส่ไฟ", legacy: true },
];
// 📤 外发类型(厂外做的, ≠内部A-G工序) — 部分外发下拉用; owner 2026-09-25「外包项目里都是不对的」(原来错列了内部工序) — 待owner确认/补充
export const OUTSOURCE_TYPES = [
  { key: "print",  label: "พิมพ์/อิงค์เจ็ท · 喷绘印刷" },
  { key: "etch",   label: "กัดกรด · 腐蚀" },
  { key: "vacuum", label: "ดูดพลาสติก(สุญญากาศ) · 吸塑" },
  { key: "oframe", label: "โครงสำเร็จ/งานเหล็กนอก · 成品框架/铁件外发" },
  { key: "olaser", label: "ตัดเลเซอร์(ส่งนอก) · 激光切割外发" },
  { key: "ocnc",   label: "CNC(ส่งนอก) · CNC外发" },
];
// ขั้นของกราฟิก (design = แบบเก่า เก็บไว้ให้ใบที่เริ่มไปแล้ว)
export const _GFX_KEYS = ["design", "diecut", "print"];
// 收尾: 成型QC/打包 → 自动最后 (组装已并入E放灯组装, owner 2026-09-24)
export const _FINISH_STEP_KEYS = ["qc", "pack"];

// ============ 批2余量 (2026-11-02, v5.1122): 其余零散纯常量 ============
// ===== 库存/仓库 =====
export const WH_NOTWANT_REASONS = ["ผลิตผิด", "ลูกค้าเปลี่ยนแบบ", "ลูกค้าคืนของเก่า"];
export const WH_IDLE_DAYS = 30;    // ⏳ ไม่ขยับกี่วันถึงเรียกว่า「ค้าง」(รายงาน 呆料 ใช้ 90 วัน = ค้างนานมาก คนละระดับกัน)
export const _WH_SALES_TYPES = ["SO", "SN", "SX", "SF", "SS"];   // 库存对接销售单类型

// ===== 客户组颜色轮盘 =====
export const GROUP_COLOR_PALETTE = [
  "#fef3c7", "#dbeafe", "#dcfce7", "#fce7f3", "#ede9fe",
  "#fee4e2", "#e0f2fe", "#f3f4f6", "#fef9c3", "#cffafe"
];

// ===== 跟进状态 (工作跟进模块) =====
export const FU_STATUS = ['ยังไม่เริ่ม','กำลังดำเนินการ','รอลูกค้า','รอภายใน','ติดขัด','รอดำเนินการ','รอประชุม','หนี้เสีย','เสร็จแล้ว'];
export const FU_DONE = 'เสร็จแล้ว';
export const FU_STATUS_ZH = { 'ยังไม่เริ่ม':'未开始','กำลังดำเนินการ':'进行中','รอลูกค้า':'等客户','รอภายใน':'等内部','ติดขัด':'卡住','รอดำเนินการ':'待处理','รอประชุม':'等开会','หนี้เสีย':'坏账','เสร็จแล้ว':'已完成' };
export const FU_EVE_HOUR = 17;   // 下班提醒时间(可改): 此点后弹「明天要做的事」

// ===== 知识库问答分类 =====
export const PKB_CATS = ["วัสดุ·材质", "ราคา·价格", "ระยะเวลา·工期", "การติดตั้ง·安装", "การรับประกัน·保修", "สเปคสินค้า·产品规格", "การชำระเงิน·付款", "อื่นๆ·其他"];

// ===== 单据号前缀 + 开单字段默认占位 + 联系人字段 =====
export const _DOC_PFX = { SO: "SO", SN: "SN", SX: "SX", SF: "SF", SS: "SS", SD: "SD", Stock: "STOCK" };   // 🛠 SD = 损坏重做单(员工/师傅过错, 不收客户)
export const _SO_FIELD_PH_DEFAULT = "เปิดงานใหม่ปล่อยว่างไว้ก่อน · 开新单先留空(等授权人填)";
export const CC_FIELDS = ["name", "position", "phone", "line", "note"];
