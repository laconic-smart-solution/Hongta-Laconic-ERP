import type { Job } from "@/shared/services/job.service";

export interface JobListFilter {
  year: string;
  month: string;
  owner: string;
  doctype: string;
  stage?: string;
  group?: string;
  status?: string;
  close?: string;
  dept?: string;
  search?: string;
}

export const EMPTY_JOB_FILTER: JobListFilter = {
  year: "",
  month: "",
  owner: "",
  doctype: "",
  stage: "",
  group: "",
  status: "",
  close: "",
  dept: "",
  search: "",
};

function jobMonth(job: Job) {
  const date = job.date || job.qtDate || "";
  const month = date.slice(5, 7);
  return month ? String(Number(month)) : "";
}

export function matchesJobFilter(job: Job, filter: JobListFilter) {
  if (filter.year && String(job.year) !== filter.year) return false;
  if (filter.month && jobMonth(job) !== String(Number(filter.month))) return false;
  if (filter.owner && job.owner !== filter.owner) return false;
  if (filter.doctype === "IV" && !job.ivNo) return false;
  if (filter.doctype === "BI" && !job.biNo) return false;
  if (filter.doctype === "SO" && !job.soNo && job.orderType !== "SO") return false;
  if (filter.doctype && !["IV", "BI", "SO"].includes(filter.doctype) && job.orderType !== filter.doctype) {
    return false;
  }
  return true;
}

export function filterJobs(jobs: Job[] | undefined, filter: JobListFilter) {
  return (jobs ?? []).filter((job) => matchesJobFilter(job, filter));
}
