// @ts-nocheck
/**
 * Testing Pipeline STAGE_PAGES filters and overview predicates, ported verbatim from client/app.js.
 */
import { daysInCurrentStage } from "@/features/billing/legacy/views.legacy";

export const STUCK_ALERT_DAYS = 14;

export const STAGE_SORT_ORDER = { QT: 1, SO: 2, EDITSO: 2.5, PO: 3, STEP: 4, FIXWORK: 4.5, CM: 5, WAITCAPEX: 5.5, CAPEX: 6, AI: 6, IVWAIT: 6.5, IV: 7, BI: 8, SR: 8.3, DR: 8.6, PAID: 9 };

export const BAD_DEBT_TYPES = [
  { key: "nack", label: "หนี้เสีย แน็ค", color: "#dc2626" },
  { key: "blue100", label: "หนี้เสีย บลู — ความผิด 100%", color: "#b91c1c" },
  { key: "blue_notrack", label: "หนี้เสีย บลู — ผิดที่ไม่ได้ติดตาม", color: "#9f1239" },
  { key: "blue_coord", label: "หนี้เสีย บลู — ประสานงาน", color: "#e11d48" },
  { key: "acct_coord", label: "หนี้เสีย บัญชี — ประสานงาน", color: "#be123c" },
  { key: "blue_took", label: "หนี้เสีย บลู — เก็บเงินไป · 钱被บลู收走", color: "#7f1d1d" },
];

const _spActive = (p) => !p.closeStatus && p.status !== "cancelled" && !p.cancelPending;

/** Testing STAGE_PAGES — filters verbatim. Visibility gating is applied by the page. */
export const STAGE_PAGES = [
  { key: "QT", filter: (p) => p.currentStage === "QT" && _spActive(p) },
  { key: "SO", filter: (p) => p.currentStage === "SO" && _spActive(p) },
  { key: "EDITSO", filter: (p) => p.currentStage === "EDITSO" && _spActive(p) },
  { key: "PO", filter: (p) => _spActive(p) && (p.currentStage === "PO" || (p.currentStage === "CM" && p.poNeeded && p.cmNeeded)) },
  { key: "STEP", filter: (p) => p.currentStage === "STEP" && _spActive(p) },
  { key: "FIXWORK", filter: (p) => p.currentStage === "FIXWORK" && _spActive(p) },
  { key: "PHOTO", filter: (p) => _spActive(p) && ["STEP", "FIXWORK", "CM"].includes(p.currentStage) && !(p.photoUrl || p.hasPhoto || p.cmHasPhoto) },
  { key: "CM", filter: (p) => _spActive(p) && (p.currentStage === "CM" || (p.currentStage === "PO" && p.poNeeded && p.cmNeeded)) },
  { key: "WAITCAPEX", filter: (p) => p.currentStage === "WAITCAPEX" && _spActive(p) },
  { key: "CAPEX", filter: (p) => p.currentStage === "CAPEX" && _spActive(p) },
  { key: "IVWAIT", filter: (p) => p.currentStage === "IVWAIT" && _spActive(p) },
  { key: "IV", filter: (p) => p.currentStage === "IV" && _spActive(p) },
  { key: "BI", filter: (p) => p.currentStage === "BI" && _spActive(p) },
  { key: "PAID", filter: (p) => p.currentStage === "PAID" || p.closeStatus === "รับชำระเรียบร้อย" },
  { key: "SR", filter: (p) => p.eventType === "return" || p.docType === "SR" },
  { key: "DR", filter: (p) => p.eventType === "debit" || p.docType === "DR" },
  { key: "CANCELPENDING", filter: (p) => p.cancelPending && !p.closeStatus && p.status !== "cancelled" },
  { key: "CANCELLED", filter: (p) => p.status === "cancelled" || p.closeStatus === "ยกเลิก" },
  { key: "BAD", filter: (p) => p.closeStatus === "หนี้เสีย" || /หนี้เสีย/.test(p.statusText || "") },
  { key: "CREDIT", filter: (p) => p.closeStatus === "ลดหนี้" },
];

export const STAGE_ICONS = {
  QT: "📝", SO: "📋", EDITSO: "✏", PO: "🛍", STEP: "🔧", FIXWORK: "🛠", PHOTO: "📸", CM: "✍",
  WAITCAPEX: "⏳", CAPEX: "🛒", IVWAIT: "🕓", IV: "🧾", BI: "💳", PAID: "✅", SR: "↩", DR: "➕",
  CANCELPENDING: "⏳", CANCELLED: "🚫", BAD: "⚠", CREDIT: "➖",
};

export function projectAmount(p) {
  return Number(p.value) || 0;
}

export function isIssue(p) {
  return p.status === "issue" || !!p.eventType;
}

export function computePipelineOverview(list) {
  const open = (list || []).filter((p) => !p.closeStatus && p.status !== "cancelled");
  const amount = open.reduce((s, p) => s + projectAmount(p), 0);
  const overdue = open.filter((p) => daysInCurrentStage(p) >= STUCK_ALERT_DAYS).length;
  const issue = open.filter(isIssue).length;
  const stages = STAGE_PAGES.map((sp) => {
    const items = (list || []).filter(sp.filter);
    return {
      key: sp.key,
      items,
      total: items.length,
      amount: items.reduce((s, p) => s + projectAmount(p), 0),
      issues: items.filter(isIssue).length,
      overdue: items.filter((p) => daysInCurrentStage(p) >= STUCK_ALERT_DAYS && !p.closeStatus).length,
      closed: items.filter((p) => p.closeStatus).length,
      qtApproved: items.filter((p) => p.qtApproved).length,
      qtPending: items.filter((p) => !p.qtApproved && !p.qtRejected).length,
      qtRejected: items.filter((p) => p.qtRejected).length,
      badByType: BAD_DEBT_TYPES.map((t) => ({ key: t.key, label: t.label, color: t.color, n: items.filter((p) => p.badDebtType === t.key).length })),
    };
  });
  return { open: open.length, amount, overdue, issue, stages };
}

export function sortByStageThenDate(a, b) {
  const sa = STAGE_SORT_ORDER[a.currentStage] || 99;
  const sb = STAGE_SORT_ORDER[b.currentStage] || 99;
  if (sa !== sb) return sa - sb;
  const da = String(a.startDate || a.soDate || "");
  const db_ = String(b.startDate || b.soDate || "");
  if (!da && !db_) return 0;
  if (!da) return 1;
  if (!db_) return -1;
  return db_.localeCompare(da);
}

export { _spActive };

export const STAGE_SLA = { SO: 30, STEP: 7, CAPEX: 3, IV: 30, BI: 35 };

export function isDualPoCmWait(p) {
  return !!(p?.poNeeded && p?.cmNeeded) && !p.closeStatus && p.status !== "cancelled"
    && (p.currentStage === "PO" || p.currentStage === "CM");
}

export function slaStatus(p) {
  if (!p || p.closeStatus || p.status === "paid" || p.status === "cancelled") return null;
  const limit = STAGE_SLA[p.currentStage];
  if (!limit) return null;
  const days = daysInCurrentStage(p);
  return { limit, days, over: days - limit, overdue: days > limit, dueSoon: days > limit * 0.7 && days <= limit };
}

export function closeColor(s) {
  return ({
    "รับชำระเรียบร้อย": "color:#16a34a;font-weight:600;",
    "ลดหนี้": "color:#92400e;",
    "ยกเลิก": "color:#dc2626;",
    "หนี้เสีย": "color:#7c2d12;font-weight:600;",
  }[s] || "");
}

export function requiredFlags(p) {
  const flags = [];
  if (p.poNeeded) flags.push("PO");
  if (p.stepNeeded) flags.push("STEP");
  if (p.cmNeeded) flags.push("CM");
  if (p.aiNeeded) flags.push("AI");
  if (p.capexNeeded) flags.push("CAPEX");
  if (p.billingNeeded) flags.push("BI");
  return flags;
}
