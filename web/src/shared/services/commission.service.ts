import { httpClient } from "@/app/api/http-client";
import { emptyJob, type CommissionState, type Job } from "@/shared/services/job.service";

export interface CommissionChip {
  state: CommissionState;
  label: string;
  count: number;
}

export interface CommissionOverview {
  chips: CommissionChip[];
  jobs: Job[];
}

interface CommissionDto {
  projectId: number;
  eoNo?: string;
  ownerName?: string;
  soDate?: string;
  ivDate?: string;
  withinThreeMonths?: boolean;
  amount?: number;
}

const CHIP_LABEL: Record<CommissionState, string> = {
  warn: "warn",
  overdue: "overdue",
  ontrack: "ontrack",
  ok: "ok",
  late: "late",
};

function stateOf(row: CommissionDto): CommissionState {
  if (row.ivDate && row.withinThreeMonths) return "ok";
  if (row.ivDate && !row.withinThreeMonths) return "late";
  if (!row.ivDate) return "overdue";
  return "ontrack";
}

export async function getCommission(): Promise<CommissionOverview> {
  const { data } = await httpClient.get<CommissionDto[]>("/api/v1/projects/commission");
  const jobs: Job[] = (data ?? []).map((row) => ({
    ...emptyJob("SO"),
    id: String(row.projectId),
    soNo: row.eoNo || "",
    code: row.eoNo || String(row.projectId),
    owner: row.ownerName || "",
    soDate: row.soDate || "",
    ivDate: row.ivDate || "",
    date: row.soDate || "",
    amount: Number(row.amount) || 0,
    commissionState: stateOf(row),
  }));
  const chips = (Object.keys(CHIP_LABEL) as CommissionState[]).map((state) => ({
    state,
    label: CHIP_LABEL[state],
    count: jobs.filter((job) => job.commissionState === state).length,
  }));
  return { chips, jobs };
}
