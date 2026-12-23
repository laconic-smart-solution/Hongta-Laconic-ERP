import { useQuery } from "@tanstack/react-query";

import { getWorkpath } from "@/shared/services/workpath.service";

export const workpathKeys = {
  all: ["workpath"] as const,
  overview: () => [...workpathKeys.all, "overview"] as const,
};

export function useWorkpath() {
  return useQuery({
    queryKey: workpathKeys.overview(),
    queryFn: getWorkpath,
  });
}
