import { STAGES } from "@/constants/stages";
import { httpClient } from "@/app/api/http-client";
import { listJobs } from "@/shared/services/job.service";

export interface PipelineKpi {
  key: string;
  label: string;
  value: string;
}

export interface PipelineStage {
  key: string;
  short: string;
  count: number;
  amount: number;
  jobIds: string[];
}

export interface PipelineOverview {
  kpis: PipelineKpi[];
  stages: PipelineStage[];
}

interface StageCountDto {
  stage?: string;
  count?: number;
}

export async function getPipeline(): Promise<PipelineOverview> {
  const [jobs, apiStages] = await Promise.all([
    listJobs(),
    httpClient.get<StageCountDto[]>("/api/v1/projects/pipeline").then((res) => res.data ?? []).catch(() => [] as StageCountDto[]),
  ]);
  const open = jobs.filter((job) => !job.closeStatus);
  const countByStage = new Map(apiStages.map((row) => [row.stage || "", Number(row.count) || 0]));
  const stages = STAGES.map((stage) => {
    const matched = open.filter((job) => job.currentStage === stage.key);
    return {
      key: stage.key,
      short: stage.short,
      count: countByStage.get(stage.key) ?? matched.length,
      amount: matched.reduce((sum, job) => sum + job.amount, 0),
      jobIds: matched.map((job) => job.id),
    };
  });
  return {
    kpis: [
      { key: "open", label: "open", value: String(open.length) },
      { key: "amount", label: "amount", value: `฿${open.reduce((sum, job) => sum + job.amount, 0).toLocaleString()}` },
      { key: "issue", label: "issue", value: String(open.filter((job) => job.issue).length) },
      { key: "closed", label: "closed", value: String(jobs.filter((job) => job.closeStatus).length) },
    ],
    stages,
  };
}
