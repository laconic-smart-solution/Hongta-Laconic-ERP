// @ts-nocheck
/* eslint-disable */
/**
 * Legacy outstanding-summary predicates — VERBATIM port of Hongta-Laconic-Testing client/app.js
 * (isOutstandingTracking, _outCatOf, workYear/monthOf/passYearMonth, drill-down constants and
 * every helper they reference, extracted mechanically with an AST walk). Do not hand-edit:
 * they must stay identical to Testing so the outstanding numbers match. Regenerate from Testing.
 */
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

function displayYear(y) {
  const fixed = fixYear(y);
  return fixed || "";
}

function fixYear(y) {
  const n = Number(y);
  if (!n) return null;
  if (n >= 2400 && n < 2700) return n - 543;       // พ.ศ. 4 หลัก → ค.ศ.
  if (n >= 1900 && n < 2000) return n + 57;        // เลข 2 หลักที่ Excel mis-parse
  if (n >= 50 && n < 100) return 1957 + n;         // 🆕 ปี พ.ศ. 2 หลัก (69→2026, 68→2025, 67→2024, 66→2023) → ค.ศ. 统一公历
  return n;                                          // ค.ศ. หรือค่าอื่น ๆ
}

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

function _outCatOf(p) {
  const s = p?.currentStage;
  if (s === "SO") return "so";
  if (s === "IV") return "iv";
  if (s === "BI") return "bi";
  return "other"; // QT, PO, CM, CAPEX, PAID อื่นๆ (PAID ถูก filter ออกแล้ว)
}

const OUT_DRILL_DOC_STAGES = [
  { key: "QT",    th: "QT",        zh: "报价单" },
  { key: "PO",    th: "PO",        zh: "客户订单" },
  { key: "SO",    th: "SO/SN",     zh: "销售单" },
  { key: "AI",    th: "AI มัดจำ",  zh: "预收款" },
  { key: "CM",    th: "ใบส่งมอบ",  zh: "送货单" },
  { key: "CAPEX", th: "Capex/GR",  zh: "投资/收货" },
  { key: "IV",    th: "IV",        zh: "发票" },
  { key: "BI",    th: "BI",        zh: "账单" },
  { key: "SR",    th: "SR ลดหนี้", zh: "减债" },
  { key: "DR",    th: "DR เพิ่มหนี้", zh: "增债" },
];

const OUT_DRILL_CATS = [
  { cat: "total", th: "รวมทุกขั้น", zh: "全部阶段", color: "#b91c1c" },
  { cat: "so",    th: "SO ค้าง",    zh: "SO 未付",  color: "#b45309" },
  { cat: "iv",    th: "IV ค้าง",    zh: "IV 未付",  color: "#1d4ed8" },
  { cat: "bi",    th: "BI ค้าง",    zh: "BI 未付",  color: "#6d28d9" },
  { cat: "other", th: "ขั้นอื่นๆ",  zh: "其他阶段", color: "#64748b" },
];

function _outDocNo(p, key) {
  let v = String(p?.stages?.[key]?.docNumber || "").trim();
  if (!v && key === "SO") v = String(p?.docNumber || "").trim();
  return v;
}

export { OUT_DRILL_CATS, OUT_DRILL_DOC_STAGES, STAGES, _outCatOf, _outDocNo, displayYear, isOutstandingTracking, monthOf, passYearMonth, workYear };
