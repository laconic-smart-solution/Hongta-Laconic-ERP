import { useQuery } from "@tanstack/react-query";

import { getPipeline } from "@/shared/services/pipeline.service";

export const pipelineKeys = {
  all: ["pipeline"] as const,
  overview: () => [...pipelineKeys.all, "overview"] as const,
};

export function usePipeline() {
  return useQuery({
    queryKey: pipelineKeys.overview(),
    queryFn: getPipeline,
  });
}
