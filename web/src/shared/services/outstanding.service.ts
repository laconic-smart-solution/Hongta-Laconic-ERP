import { httpClient } from "@/app/api/http-client";
import { listJobs, type Job } from "@/shared/services/job.service";

export interface OutstandingBucket {
  so: number;
  iv: number;
  bi: number;
  other: number;
}

export interface OutstandingRow extends OutstandingBucket {
  key: string;
  label: string;
  sub?: string;
  count: number;
  total: number;
  jobIds: string[];
}

export interface OutstandingKpi {
  key: string;
  label: string;
  count: number;
  amount: number;
}

export interface OutstandingOverview {
  kpis: OutstandingKpi[];
  byYear: OutstandingRow[];
  byCustomer: OutstandingRow[];
}

interface ApiOutstanding {
  bucket?: string;
  customerName?: string;
  year?: number;
  balance?: number;
  jobs?: number;
}

function emptyBucket(): OutstandingBucket {
  return { so: 0, iv: 0, bi: 0, other: 0 };
}

function addAmount(bucket: OutstandingBucket, stage: string, amount: number) {
  if (stage === "SO") bucket.so += amount;
  else if (stage === "IV") bucket.iv += amount;
  else if (stage === "BI") bucket.bi += amount;
  else bucket.other += amount;
}

export function toRow(key: string, label: string, sub: string | undefined, jobs: Job[]): OutstandingRow {
  const bucket = emptyBucket();
  jobs.forEach((job) => addAmount(bucket, job.currentStage, job.amount));
  return {
    key,
    label,
    sub,
    count: jobs.length,
    jobIds: jobs.map((job) => job.id),
    ...bucket,
    total: bucket.so + bucket.iv + bucket.bi + bucket.other,
  };
}

export async function getOutstanding(): Promise<OutstandingOverview> {
  const [open, apiRows] = await Promise.all([
    listJobs().then((jobs) => jobs.filter((job) => !job.closeStatus)),
    httpClient
      .get<ApiOutstanding[]>("/api/v1/projects/outstanding")
      .then((res) => res.data ?? [])
      .catch(() => [] as ApiOutstanding[]),
  ]);
  const years = [...new Set(open.map((job) => job.year))].sort((a, b) => b - a);
  const customers = [...new Set(open.map((job) => job.customerName).filter(Boolean))];
  const byYear = years.map((year) => {
    const jobs = open.filter((job) => job.year === year);
    const row = toRow(String(year), String(year), undefined, jobs);
    const hit = apiRows.find((item) => item.year === year || item.bucket === String(year));
    if (hit) {
      row.count = Number(hit.jobs) || row.count;
      row.total = Number(hit.balance) || row.total;
    }
    return row;
  });
  const byCustomer = customers
    .map((name) => {
      const jobs = open.filter((job) => job.customerName === name);
      const row = toRow(name, name, jobs[0]?.group, jobs);
      const hit = apiRows.find((item) => item.customerName === name || item.bucket === name);
      if (hit) {
        row.count = Number(hit.jobs) || row.count;
        row.total = Number(hit.balance) || row.total;
      }
      return row;
    })
    .sort((a, b) => b.total - a.total);
  const totals = toRow("all", "all", undefined, open);
  return {
    kpis: [
      { key: "jobs", label: "jobs", count: totals.count, amount: totals.total },
      { key: "so", label: "so", count: open.filter((job) => job.currentStage === "SO").length, amount: totals.so },
      { key: "iv", label: "iv", count: open.filter((job) => job.currentStage === "IV").length, amount: totals.iv },
      { key: "bi", label: "bi", count: open.filter((job) => job.currentStage === "BI").length, amount: totals.bi },
    ],
    byYear,
    byCustomer,
  };
}
