import { useQuery } from "@tanstack/react-query";

import { bindViewData, loadViewData } from "@/shared/services/view-data.service";

export function useViewData(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["views", "legacy-data"],
    queryFn: loadViewData,
    enabled: options?.enabled ?? true,
    select: (data) => {
      bindViewData(data);
      return data;
    },
  });
}
