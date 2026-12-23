import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  approveWarehouseMove,
  approveWarehouseMove2,
  createWarehouseItem,
  getWarehouse,
  issueWarehouse,
  listIdleWarehouseItems,
  openWarehouseJob,
  receiveWarehouse,
} from "@/shared/services/warehouse.service";

export const warehouseKeys = {
  all: ["warehouse"] as const,
  overview: () => [...warehouseKeys.all, "overview"] as const,
};

export function useWarehouse() {
  return useQuery({
    queryKey: warehouseKeys.overview(),
    queryFn: getWarehouse,
  });
}

export function useWarehouseMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: warehouseKeys.all });
  const create = useMutation({
    mutationFn: createWarehouseItem,
    onSuccess: invalidate,
  });
  const receive = useMutation({
    mutationFn: ({ itemId, qty, reason, so }: { itemId: string; qty: number; reason: string; so?: string }) =>
      receiveWarehouse(itemId, qty, reason, so),
    onSuccess: invalidate,
  });
  const issue = useMutation({
    mutationFn: ({ itemId, qty, reason, so }: { itemId: string; qty: number; reason: string; so?: string }) =>
      issueWarehouse(itemId, qty, reason, so),
    onSuccess: invalidate,
  });
  const approve = useMutation({
    mutationFn: (moveId: string) => approveWarehouseMove(moveId),
    onSuccess: invalidate,
  });
  const approve2 = useMutation({
    mutationFn: (moveId: string) => approveWarehouseMove2(moveId),
    onSuccess: invalidate,
  });
  const openJob = useMutation({
    mutationFn: ({ itemId, qty, eoNo }: { itemId: string; qty: number; eoNo?: string }) =>
      openWarehouseJob(itemId, qty, eoNo),
    onSuccess: invalidate,
  });
  return { create, receive, issue, approve, approve2, openJob };
}

export function useIdleWarehouseItems() {
  return useQuery({
    queryKey: [...warehouseKeys.all, "idle"] as const,
    queryFn: listIdleWarehouseItems,
  });
}
