import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { jobKeys } from "@/shared/queries/job.query";
import {
  listPrintReroutePending,
  submitPrintReroute,
  type PrintRerouteRequest,
} from "@/shared/services/print-reroute.service";

export const printRerouteKeys = {
  all: ["print-reroute"] as const,
  pending: () => [...printRerouteKeys.all, "pending"] as const,
};

export function usePrintReroutePending(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: printRerouteKeys.pending(),
    queryFn: listPrintReroutePending,
    enabled: options?.enabled ?? true,
  });
}

export function usePrintReroute() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { projectId: string; itemId: string; body: PrintRerouteRequest }) =>
      submitPrintReroute(input.projectId, input.itemId, input.body),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: jobKeys.detail(vars.projectId) });
      void queryClient.invalidateQueries({ queryKey: jobKeys.all });
      void queryClient.invalidateQueries({ queryKey: printRerouteKeys.all });
    },
  });
}
