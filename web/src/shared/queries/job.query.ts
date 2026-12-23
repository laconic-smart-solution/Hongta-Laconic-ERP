import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { StageKey } from "@/constants/stages";
import { NEW_JOB_ID } from "@/features/jobs/job-form-map";
import { commissionKeys } from "@/shared/queries/commission.query";
import { dashboardKeys } from "@/shared/queries/dashboard.query";
import { docflowKeys } from "@/shared/queries/docflow.query";
import { outstandingKeys } from "@/shared/queries/outstanding.query";
import { pipelineKeys } from "@/shared/queries/pipeline.query";
import { workpathKeys } from "@/shared/queries/workpath.query";
import { workflowKeys } from "@/shared/queries/workflow.query";
import { cancelJob, deleteJob, getJob, listJobs, listUrgentJobs, pinJob, saveJob, setJobStage } from "@/shared/services/job.service";
import { useUiStore } from "@/shared/stores/ui-store";
import { filterJobs } from "@/util/filter-jobs";

export const jobKeys = {
  all: ["jobs"] as const,
  list: () => [...jobKeys.all, "list"] as const,
  detail: (id: string) => [...jobKeys.all, "detail", id] as const,
};

export function useJobs(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: jobKeys.list(),
    queryFn: listJobs,
    enabled: options?.enabled ?? true,
  });
}

export function useFilteredJobs(options?: { enabled?: boolean }) {
  const query = useJobs(options);
  const filter = useUiStore((state) => state.billingFilter);
  const data = useMemo(() => filterJobs(query.data, filter), [filter, query.data]);
  return { ...query, data, all: query.data };
}

export function useJob(id: string | null) {
  return useQuery({
    queryKey: jobKeys.detail(id ?? ""),
    queryFn: () => getJob(id ?? ""),
    enabled: Boolean(id) && id !== NEW_JOB_ID,
  });
}

export function useSaveJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveJob,
    onSuccess: (job) => {
      queryClient.setQueryData(jobKeys.detail(job.id), job);
      void queryClient.invalidateQueries({ queryKey: jobKeys.all });
      void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      void queryClient.invalidateQueries({ queryKey: outstandingKeys.all });
      void queryClient.invalidateQueries({ queryKey: pipelineKeys.all });
      void queryClient.invalidateQueries({ queryKey: workpathKeys.all });
      void queryClient.invalidateQueries({ queryKey: commissionKeys.all });
      void queryClient.invalidateQueries({ queryKey: workflowKeys.all });
      void queryClient.invalidateQueries({ queryKey: docflowKeys.all });
    },
  });
}

function invalidateJobCaches(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: jobKeys.all });
  void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
  void queryClient.invalidateQueries({ queryKey: outstandingKeys.all });
  void queryClient.invalidateQueries({ queryKey: pipelineKeys.all });
  void queryClient.invalidateQueries({ queryKey: workpathKeys.all });
  void queryClient.invalidateQueries({ queryKey: commissionKeys.all });
  void queryClient.invalidateQueries({ queryKey: workflowKeys.all });
  void queryClient.invalidateQueries({ queryKey: docflowKeys.all });
}

export function useDeleteJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteJob,
    onSuccess: (_ok, id) => {
      queryClient.removeQueries({ queryKey: jobKeys.detail(id) });
      invalidateJobCaches(queryClient);
    },
  });
}

export function useCancelJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelJob,
    onSuccess: () => invalidateJobCaches(queryClient),
  });
}

export function useSetJobStage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: StageKey }) => setJobStage(id, stage),
    onSuccess: (job) => {
      queryClient.setQueryData(jobKeys.detail(job.id), job);
      invalidateJobCaches(queryClient);
    },
  });
}

export function useUrgentJobs() {
  return useQuery({
    queryKey: [...jobKeys.all, "urgent"] as const,
    queryFn: listUrgentJobs,
  });
}

export function usePinJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, pinFlag, pinNote }: { id: string; pinFlag: "Y" | "N"; pinNote?: string }) =>
      pinJob(id, pinFlag, pinNote),
    onSuccess: (job) => {
      queryClient.setQueryData(jobKeys.detail(job.id), job);
      invalidateJobCaches(queryClient);
    },
  });
}
