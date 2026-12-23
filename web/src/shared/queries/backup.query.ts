import { useQuery } from "@tanstack/react-query";

import { loadLastBackup } from "@/shared/services/backup.service";

export const backupKeys = {
  all: ["backup"] as const,
  last: () => [...backupKeys.all, "last"] as const,
};

export function useLastBackup(enabled: boolean) {
  return useQuery({
    queryKey: backupKeys.last(),
    queryFn: loadLastBackup,
    enabled,
    staleTime: 60_000,
  });
}
