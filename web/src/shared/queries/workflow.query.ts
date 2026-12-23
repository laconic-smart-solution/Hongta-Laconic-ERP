import { useQuery } from "@tanstack/react-query";

import { getWorkflow } from "@/shared/services/workflow.service";

export const workflowKeys = {
  all: ["workflow"] as const,
  overview: () => [...workflowKeys.all, "overview"] as const,
};

export function useWorkflow() {
  return useQuery({
    queryKey: workflowKeys.overview(),
    queryFn: getWorkflow,
  });
}
