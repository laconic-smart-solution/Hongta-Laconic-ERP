import { httpClient } from "@/app/api/http-client";
import { listJobs, type Job } from "@/shared/services/job.service";

export interface WorkpathStep {
  key: string;
  title: string;
  zh: string;
  count: number;
  amount: number;
  jobIds: string[];
}

export interface WorkpathDept {
  id: string;
  title: string;
}

export interface WorkpathOverview {
  depts: WorkpathDept[];
  steps: WorkpathStep[];
  jobs: Job[];
}

const STEPS: Array<Omit<WorkpathStep, "count" | "amount" | "jobIds"> & { stages: Job["currentStage"][] }> = [
  { key: "qt", title: "qt", zh: "", stages: ["QT"] },
  { key: "so", title: "so", zh: "", stages: ["SO", "PO"] },
  { key: "prod", title: "prod", zh: "", stages: ["STEP", "CM"] },
  { key: "iv", title: "iv", zh: "", stages: ["IV", "CAPEX", "AI"] },
  { key: "bi", title: "bi", zh: "", stages: ["BI"] },
  { key: "re", title: "re", zh: "", stages: ["PAID"] },
];

interface WorkPathDto {
  projectId: number;
  eoNo?: string;
  stage?: string;
  customerName?: string;
  soDate?: string;
  ageDays?: number;
  slaDays?: number;
  overSla?: boolean;
}

export async function getWorkpath(): Promise<WorkpathOverview> {
  const [jobs, apiRows] = await Promise.all([
    listJobs(),
    httpClient
      .get<WorkPathDto[]>("/api/v1/projects/work-path")
      .then((res) => res.data ?? [])
      .catch(() => [] as WorkPathDto[]),
  ]);
  const ageById = new Map(apiRows.map((row) => [String(row.projectId), row]));
  const enriched = jobs.map((job) => {
    const hit = ageById.get(job.id);
    return hit ? { ...job, ageDays: Number(hit.ageDays) || job.ageDays } : job;
  });
  const steps = STEPS.map((step) => {
    const matched = enriched.filter((job) => step.stages.includes(job.currentStage) && !job.closeStatus);
    return {
      key: step.key,
      title: step.title,
      zh: step.zh,
      count: matched.length,
      amount: matched.reduce((sum, job) => sum + job.amount, 0),
      jobIds: matched.map((job) => job.id),
    };
  });
  return {
    depts: [
      { id: "all", title: "all" },
      { id: "sales", title: "sales" },
      { id: "production", title: "production" },
      { id: "accounting", title: "accounting" },
    ],
    steps,
    jobs: enriched,
  };
}
