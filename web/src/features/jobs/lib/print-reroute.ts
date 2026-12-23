/** Pure print-reroute helpers (behavior from phase2 shared/print-reroute.js). */

export type OutsourceInfo = {
  active?: boolean;
  route?: string;
  paid?: boolean;
  paidAmount?: number;
  paidAt?: string;
  lastPS?: unknown;
  payments?: unknown[];
  [key: string]: unknown;
};

export type ProdStep = {
  osOut?: boolean;
  osSettled?: boolean;
  osPaid?: boolean;
  claimedAt?: string;
  doneAt?: string;
  [key: string]: unknown;
};

export type PrintRerouteInfo = {
  active?: boolean;
  reason?: string;
  by?: string;
  at?: string;
  previousOutsource?: OutsourceInfo;
};

export type PrintRerouteQtItem = {
  id?: string;
  feeItem?: boolean;
  pickStock?: boolean;
  oldStock?: { use?: boolean };
  outsource?: OutsourceInfo;
  gfx?: { print?: boolean; diecut?: boolean };
  prodSteps?: Record<string, ProdStep>;
  printReroute?: PrintRerouteInfo;
  [key: string]: unknown;
};

export function printRerouteBlock(item: PrintRerouteQtItem | null | undefined): string {
  const o = item?.outsource;
  if (!o?.active) return "รายการนี้ไม่ได้อยู่เส้นทางผู้รับเหมา";
  if (o.paid || Number(o.paidAmount) > 0 || o.paidAt || o.lastPS || (o.payments || []).length) {
    return "มีประวัติการจ่ายแล้ว ให้บัญชีตรวจสอบก่อน";
  }
  if (item?.feeItem || item?.pickStock || item?.oldStock?.use) {
    return "รายการบริการหรือสต๊อกต้องตรวจสอบแยก";
  }
  if (
    Object.values(item?.prodSteps || {}).some(
      (s) => s && (s.osOut || s.osSettled || s.osPaid || s.claimedAt || s.doneAt),
    )
  ) {
    return "มีงานหรือค่าพิมพ์ดำเนินการแล้ว ให้ตรวจรายการเดิมก่อน";
  }
  return "";
}

export function reroutePrintItem(
  item: PrintRerouteQtItem,
  opts: { diecut?: boolean; reason: string; by: string; at: string },
): PrintRerouteQtItem {
  const blocked = printRerouteBlock(item);
  if (blocked) throw new Error(blocked);
  if (!String(opts.reason || "").trim()) throw new Error("ต้องระบุเหตุผล");
  return {
    ...item,
    outsource: { ...item.outsource, active: false },
    gfx: { print: true, diecut: !!opts.diecut },
    printReroute: {
      active: true,
      reason: opts.reason.trim(),
      by: opts.by,
      at: opts.at,
      previousOutsource: { ...(item.outsource || {}) },
    },
  };
}

export function pendingPrintReroute(item: PrintRerouteQtItem | null | undefined): boolean {
  if (!item?.printReroute?.active || item.outsource?.active) return false;
  const steps = item.prodSteps || {};
  if (!steps.print?.doneAt) return true;
  if (item.gfx?.diecut && !steps.diecut?.doneAt) return true;
  return false;
}

export function hasPendingPrintReroute(project: {
  status?: string;
  projectStatus?: string;
  cancelPending?: boolean;
  cancelStatus?: string;
  qtItems?: PrintRerouteQtItem[];
}): boolean {
  const status = project.status ?? project.projectStatus;
  if (status === "cancelled") return false;
  if (project.cancelPending) return false;
  const cancel = String(project.cancelStatus || "").trim();
  if (cancel && cancel.toUpperCase() !== "N" && cancel.toLowerCase() !== "none") return false;
  return (project.qtItems || []).some(pendingPrintReroute);
}

export function routingStamp(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v as Record<string, unknown>)
            .sort()
            .map((k) => [k, (v as Record<string, unknown>)[k]]),
        )
      : v,
  );
}

export function itemRoutingStamp(item: PrintRerouteQtItem): string {
  return routingStamp({
    outsource: item.outsource,
    gfx: item.gfx,
    prodSteps: item.prodSteps,
    printReroute: item.printReroute,
  });
}
