import { httpClient } from "@/app/api/http-client";
import { projectToJob, type Job, type WorkflowKind, type WorkflowStatus } from "@/shared/services/job.service";

type CapexRow = Parameters<typeof projectToJob>[0];

export interface WorkflowKpi {
  key: string;
  label: string;
  count: number;
}

export interface WorkflowOverview {
  kpis: WorkflowKpi[];
  jobs: Job[];
}

export async function getWorkflow(): Promise<WorkflowOverview> {
  const { data } = await httpClient.get<CapexRow[]>("/api/v1/projects/capex-gr");
  const jobs = (data ?? []).map(projectToJob);
  const count = (kind: WorkflowKind, status?: WorkflowStatus) =>
    jobs.filter((job) => job.workflowKind === kind && (!status || job.workflowStatus === status)).length;
  return {
    kpis: [
      { key: "gr", label: "GR", count: count("gr") },
      { key: "capex", label: "Capex", count: count("capex") },
      { key: "mail", label: "Mail", count: 0 },
      { key: "active", label: "active", count: jobs.filter((job) => job.workflowStatus === "active").length },
    ],
    jobs,
  };
}
