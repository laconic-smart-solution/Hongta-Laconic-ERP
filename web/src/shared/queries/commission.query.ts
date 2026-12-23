import { useQuery } from "@tanstack/react-query";

import { getCommission } from "@/shared/services/commission.service";

export const commissionKeys = {
  all: ["commission"] as const,
  overview: () => [...commissionKeys.all, "overview"] as const,
};

export function useCommission() {
  return useQuery({
    queryKey: commissionKeys.overview(),
    queryFn: getCommission,
  });
}
