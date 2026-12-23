import { useQuery } from "@tanstack/react-query";

import { getDocflow } from "@/shared/services/docflow.service";

export const docflowKeys = {
  all: ["docflow"] as const,
  overview: () => [...docflowKeys.all, "overview"] as const,
};

export function useDocflow() {
  return useQuery({
    queryKey: docflowKeys.overview(),
    queryFn: getDocflow,
  });
}
