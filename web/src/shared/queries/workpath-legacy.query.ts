import { useQuery } from "@tanstack/react-query";

import { getWorkpathLegacy } from "@/shared/services/workpath-legacy.service";

export function useWorkpathLegacy() {
  return useQuery({ queryKey: ["workpath", "legacy"], queryFn: getWorkpathLegacy });
}
