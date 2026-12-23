import {
  _outCatOf,
  displayYear,
  isOutstandingTracking,
  passYearMonth,
  workYear,
} from "@/features/billing/legacy/outstanding.legacy";
import type { OutstandingProject } from "@/shared/services/outstanding-projects.service";

export type OutCat = "so" | "iv" | "bi" | "other";
export type OutDrillCat = "total" | OutCat;

export interface OutBucket {
  count: number;
  so: number;
  iv: number;
  bi: number;
  other: number;
  total: number;
}

export interface OutYearRow extends OutBucket {
  year: string;
}

export interface OutCustRow extends OutBucket {
  customer: string;
  group: string;
}

export interface OutFilters {
  search: string;
  year: string;
  month: string;
  group: string;
}

/** Testing's "unspecified" bucket keys (kept as data keys; only the display text is translated). */
export const UNSPEC_YEAR = "ไม่ระบุ";
export const UNSPEC_CUSTOMER = "(ไม่ระบุลูกค้า)";

const amountOf = (p: OutstandingProject) => Number(p.value) || 0;
const emptyBucket = (): OutBucket => ({ count: 0, so: 0, iv: 0, bi: 0, other: 0, total: 0 });

export const yearKeyOf = (p: OutstandingProject) => String(displayYear(p.year) || UNSPEC_YEAR);
export const customerKeyOf = (p: OutstandingProject) => (p.customer || "").trim() || UNSPEC_CUSTOMER;

/** Same list as Testing's `renderOutstandingSummary(list)`: open jobs only (`isOutstandingTracking`). */
export function openProjects(projects: OutstandingProject[]) {
  return projects.filter((p) => isOutstandingTracking(p));
}

export function yearOptionsOf(open: OutstandingProject[]) {
  const years = new Set<string>();
  open.forEach((p) => {
    const y = workYear(p);
    if (y) years.add(String(y));
  });
  return [...years].sort((a, b) => Number(b) - Number(a));
}

export function groupOptionsOf(open: OutstandingProject[]) {
  const groups = new Set<string>();
  open.forEach((p) => {
    if (p.group) groups.add(p.group);
  });
  return [...groups].sort();
}

export function filterOpen(open: OutstandingProject[], f: OutFilters) {
  const kw = f.search.trim().toLowerCase();
  return open.filter((p) => {
    if (!passYearMonth(p, f.year, f.month)) return false;
    if (f.group && (p.group || "") !== f.group) return false;
    if (kw) {
      const hay = [p.customer, p.group, p.customerCode, p.branch, p.title].join(" ").toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
}

function addTo(bucket: OutBucket, p: OutstandingProject) {
  const v = amountOf(p);
  bucket.count += 1;
  bucket.total += v;
  bucket[_outCatOf(p) as OutCat] += v;
}

function sumRows(rows: OutBucket[]) {
  return rows.reduce((acc, d) => {
    acc.count += d.count;
    acc.so += d.so;
    acc.iv += d.iv;
    acc.bi += d.bi;
    acc.other += d.other;
    acc.total += d.total;
    return acc;
  }, emptyBucket());
}

export function computeOutstanding(filtered: OutstandingProject[]) {
  const all = emptyBucket();
  filtered.forEach((p) => addTo(all, p));

  const byYear = new Map<string, OutYearRow>();
  const byCust = new Map<string, OutCustRow>();
  filtered.forEach((p) => {
    const y = yearKeyOf(p);
    if (!byYear.has(y)) byYear.set(y, { year: y, ...emptyBucket() });
    addTo(byYear.get(y)!, p);
    const c = customerKeyOf(p);
    if (!byCust.has(c)) byCust.set(c, { customer: c, group: p.group || "-", ...emptyBucket() });
    addTo(byCust.get(c)!, p);
  });

  const yearRows = [...byYear.values()].sort((a, b) => {
    if (a.year === UNSPEC_YEAR) return 1;
    if (b.year === UNSPEC_YEAR) return -1;
    return Number(b.year) - Number(a.year);
  });
  const custRows = [...byCust.values()].sort((a, b) => b.total - a.total);
  return { all, yearRows, custRows, sumY: sumRows(yearRows), sumC: sumRows(custRows) };
}
