import { useQuery } from "@tanstack/react-query";

import { getOutstanding } from "@/shared/services/outstanding.service";

export const outstandingKeys = {
  all: ["outstanding"] as const,
  overview: () => [...outstandingKeys.all, "overview"] as const,
};

export function useOutstanding() {
  return useQuery({
    queryKey: outstandingKeys.overview(),
    queryFn: getOutstanding,
  });
}
