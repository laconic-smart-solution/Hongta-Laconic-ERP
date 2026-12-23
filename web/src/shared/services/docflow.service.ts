import { qrAvg, qrCalc } from "@/features/docflow/legacy/qr.legacy";
import { storeList } from "@/shared/services/store.service";

export type DocflowStatus = "wait-install" | "wait-qt" | "wait-iv" | "done" | "credit";

export interface DocflowJob {
  id: string;
  jobId: string;
  yearWeek: string;
  so: string;
  qt: string;
  rr: string;
  brand: string;
  installDate: string;
  qtSign: string;
  iv: string;
  amount: number;
  discount: number;
  net: number;
  daysO: number;
  daysP: number;
  daysQ: number;
  po: string;
  sr: string;
  status: DocflowStatus;
}

export interface DocflowKpi {
  key: string;
  label: string;
  value: string;
}

export interface RankItem {
  label: string;
  value: string;
}

export interface DocflowOverview {
  kpis: DocflowKpi[];
  avgDays: Array<{ key: string; label: string; days: number; max: number }>;
  statuses: Array<{ key: DocflowStatus; label: string; count: number }>;
  brands: RankItem[];
  stuck: RankItem[];
  monthly: Array<{ key: string; count: number; tone?: "success" | "warn" | "danger" }>;
  jobs: DocflowJob[];
}

const STATUS_LABEL: Record<DocflowStatus, string> = {
  "wait-install": "wait_install",
  "wait-qt": "wait_qt",
  "wait-iv": "wait_iv",
  done: "done",
  credit: "credit",
};

function str(value: unknown) {
  return value == null ? "" : String(value);
}

export async function getDocflow(): Promise<DocflowOverview> {
  let jobs = await storeList("qrJobs");
  if (jobs.length === 0) {
    const projects = await storeList("projects");
    jobs = projects
      .filter((p) => {
        const stages = (p.stages && typeof p.stages === "object" ? p.stages : {}) as Record<
          string,
          Record<string, unknown> | undefined
        >;
        return Boolean(p.installDate || p.qtApprovedAt || stages.IV?.docNumber || stages.QT?.docNumber);
      })
      .map((p) => {
        const stages = (p.stages && typeof p.stages === "object" ? p.stages : {}) as Record<
          string,
          Record<string, unknown> | undefined
        >;
        return {
          id: p.id,
          jobId: p.id,
          yearWeek: p.year,
          soNumber: stages.SO?.docNumber ?? p.docNumber ?? "",
          qtNumber: stages.QT?.docNumber ?? p.qtNumber ?? "",
          rrNumber: p.rrNumber ?? "",
          brand: p.brand ?? "",
          installDate: p.installDate ?? "",
          qtSign1Date: p.qtApprovedAt ?? stages.QT?.date ?? "",
          ivNumber: stages.IV?.docNumber ?? "",
          ivSign1Date: stages.IV?.date ?? "",
          amount: Number(p.priceGross || p.value) || 0,
          discount: Number(p.priceDiscount) || 0,
          poNumber: p.poNumber ?? stages.PO?.docNumber ?? "",
          creditNote: p.creditNote ?? "",
        };
      });
  }
  const calculated = jobs.map((job) => {
    const calc = qrCalc(job);
    const install = str(job.installDate);
    return {
      raw: job,
      calc,
      mapped: {
        id: str(job.id),
        jobId: str(job.jobId ?? job.projectId ?? job.id),
        yearWeek: str(job.yearWeek ?? job.year ?? ""),
        so: str(job.soNumber ?? job.soNo ?? job.so ?? ""),
        qt: str(job.qtNumber ?? job.qtNo ?? job.qt ?? ""),
        rr: str(job.rrNumber ?? job.rr ?? ""),
        brand: str(job.brand ?? ""),
        installDate: install,
        qtSign: str(job.qtSign1Date ?? ""),
        iv: str(job.ivNumber ?? job.ivNo ?? job.iv ?? ""),
        amount: Number(job.amount) || 0,
        discount: Number(job.discount) || 0,
        net: Number(calc.net) || 0,
        daysO: calc.o ?? 0,
        daysP: calc.p ?? 0,
        daysQ: calc.q ?? calc.waitDays ?? 0,
        po: str(job.poNumber ?? job.poNo ?? job.po ?? ""),
        sr: str(job.creditNote ?? ""),
        status: calc.status as DocflowStatus,
      } satisfies DocflowJob,
    };
  });
  const mapped = calculated.map((row) => row.mapped);
  const statuses = (Object.keys(STATUS_LABEL) as DocflowStatus[]).map((key) => ({
    key,
    label: STATUS_LABEL[key],
    count: mapped.filter((job) => job.status === key).length,
  }));
  const waitQt = calculated.filter((row) => row.calc.status === "wait-qt").length;
  const waitIv = calculated.filter((row) => row.calc.status === "wait-iv").length;
  const overdue = calculated.filter((row) => row.calc.overdue).length;
  const oVals = calculated.map((row) => row.calc.o).filter((x): x is number => x !== null && x !== undefined);
  const pVals = calculated.map((row) => row.calc.p).filter((x): x is number => x !== null && x !== undefined);
  const qVals = calculated.map((row) => row.calc.q).filter((x): x is number => x !== null && x !== undefined);
  const brandMap = new Map<string, number>();
  mapped.forEach((job) => {
    if (job.brand) brandMap.set(job.brand, (brandMap.get(job.brand) ?? 0) + 1);
  });
  const monthly = {
    totalRR: 0,
    totalQTSign: 0,
    waitQT: 0,
    ivSign: 0,
    waitIVsign: 0,
    rrOver20: 0,
    qtOver20: 0,
  };
  calculated.forEach((row) => {
    const job = row.raw;
    const c = row.calc;
    if (job.installDate || job.installByHongta) monthly.totalRR += 1;
    if (job.qtSign1Date) monthly.totalQTSign += 1;
    if (c.status === "wait-qt") monthly.waitQT += 1;
    if (job.ivSign1Date) monthly.ivSign += 1;
    if (c.status === "wait-iv") monthly.waitIVsign += 1;
    if (c.status === "wait-qt" && (c.waitDays || 0) > 20) monthly.rrOver20 += 1;
    if (c.status === "wait-iv" && (c.waitDays || 0) > 20) monthly.qtOver20 += 1;
  });
  const done = calculated.filter((row) => row.calc.status === "done").length;
  const totalNet = calculated.reduce((sum, row) => sum + (Number(row.calc.net) || 0), 0);
  const stuck = calculated
    .filter((row) => row.calc.status === "wait-qt" || row.calc.status === "wait-iv")
    .sort((a, b) => (b.calc.waitDays || 0) - (a.calc.waitDays || 0))
    .slice(0, 5)
    .map((row) => ({
      label: `${row.mapped.qt || row.mapped.so || "-"} ${row.mapped.brand}`.trim(),
      value: String(row.calc.waitDays || 0),
    }));
  return {
    kpis: [
      { key: "all", label: "all", value: String(mapped.length) },
      { key: "wait-qt", label: "wait_qt", value: String(waitQt) },
      { key: "wait-iv", label: "wait_iv", value: String(waitIv) },
      { key: "done", label: "done", value: String(done) },
      { key: "overdue", label: "overdue", value: String(overdue) },
      { key: "net", label: "net", value: `฿${totalNet.toLocaleString()}` },
    ],
    avgDays: [
      { key: "o", label: "o", days: qrAvg(oVals), max: oVals.length ? Math.max(...oVals) : 0 },
      { key: "p", label: "p", days: qrAvg(pVals), max: pVals.length ? Math.max(...pVals) : 0 },
      { key: "q", label: "q", days: qrAvg(qVals), max: qVals.length ? Math.max(...qVals) : 0 },
    ],
    statuses,
    brands: [...brandMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value]) => ({ label, value: String(value) })),
    stuck,
    monthly: [
      { key: "rr", count: monthly.totalRR },
      { key: "qt_signed", count: monthly.totalQTSign, tone: "success" },
      { key: "wait_qt", count: monthly.waitQT, tone: "warn" },
      { key: "iv", count: monthly.ivSign, tone: "success" },
      { key: "wait_iv", count: monthly.waitIVsign, tone: "warn" },
      { key: "qt_over", count: monthly.rrOver20, tone: "danger" },
      { key: "iv_over", count: monthly.qtOver20, tone: "danger" },
    ],
    jobs: mapped,
  };
}
