import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { loadCollectionSafe, loadCurrentUser } from "@/shared/services/dashboard.service";
import { storeBatch, storeCreate, storeGet, storeRemove, storeSave } from "@/shared/services/store.service";

export const storeKeys = {
  all: ["store"] as const,
  col: (name: string) => [...storeKeys.all, name] as const,
  doc: (name: string, id: string) => [...storeKeys.all, name, id] as const,
  me: () => [...storeKeys.all, "me"] as const,
};

export function useStoreDocs(name: string) {
  return useQuery({
    queryKey: storeKeys.col(name),
    queryFn: () => loadCollectionSafe(name),
  });
}

export function useStoreDoc(name: string, id: string, enabled = true) {
  return useQuery({
    queryKey: storeKeys.doc(name, id),
    queryFn: async () => {
      try {
        return await storeGet(name, id);
      } catch {
        return {};
      }
    },
    enabled: enabled && Boolean(id),
  });
}

export function useProfileUser() {
  return useQuery({
    queryKey: storeKeys.me(),
    queryFn: loadCurrentUser,
  });
}

export function invalidateStore(queryClient: ReturnType<typeof useQueryClient>, name?: string) {
  if (name) {
    void queryClient.invalidateQueries({ queryKey: storeKeys.col(name) });
    return;
  }
  void queryClient.invalidateQueries({ queryKey: storeKeys.all });
}

export function useStoreSave(name: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => storeSave(name, id, body),
    onSuccess: () => {
      invalidateStore(queryClient, name);
      if (name === "userProfiles") void queryClient.invalidateQueries({ queryKey: storeKeys.me() });
    },
  });
}

export function useStoreCreate(name: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => storeCreate(name, body),
    onSuccess: () => invalidateStore(queryClient, name),
  });
}

export function useStoreRemove(name: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => storeRemove(name, id),
    onSuccess: () => invalidateStore(queryClient, name),
  });
}

export function useStoreBatch(name: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: Array<{ id: string; data?: Record<string, unknown>; delete?: boolean }>) => storeBatch(name, items),
    onSuccess: () => invalidateStore(queryClient, name),
  });
}
