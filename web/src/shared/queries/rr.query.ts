import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addProdShot,
  createInstaller,
  createProduct,
  createSubcontractor,
  getRrCatalog,
  releaseProd,
  setProdUnitStatus,
  updateInstaller,
  updateProduct,
  updateSubcontractor,
  type ProdStatus,
} from "@/shared/services/rr.service";

export const rrKeys = {
  all: ["rr"] as const,
  catalog: () => [...rrKeys.all, "catalog"] as const,
};

function invalidateRr(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: rrKeys.catalog() });
}

export function useRrCatalog() {
  return useQuery({
    queryKey: rrKeys.catalog(),
    queryFn: getRrCatalog,
  });
}

export function useSetProdUnitStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ProdStatus; who?: string }) =>
      setProdUnitStatus(id, status),
    onSuccess: () => invalidateRr(queryClient),
  });
}

export function useAddProdShot() {
  return useMutation({
    mutationFn: ({ projectId, fileUrl }: { projectId: string; fileUrl: string }) => addProdShot(projectId, fileUrl),
  });
}

export function useReleaseProd() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, productId }: { projectId: string; productId: string }) =>
      releaseProd(projectId, productId),
    onSuccess: () => invalidateRr(queryClient),
  });
}

export function useCreateInstaller() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createInstaller,
    onSuccess: () => invalidateRr(queryClient),
  });
}

export function useUpdateInstaller() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; installerName: string; phone?: string; lineId?: string; zoneName?: string; notes?: string }) =>
      updateInstaller(id, input),
    onSuccess: () => invalidateRr(queryClient),
  });
}

export function useCreateSubcontractor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSubcontractor,
    onSuccess: () => invalidateRr(queryClient),
  });
}

export function useUpdateSubcontractor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; subName: string; phone?: string; zoneName?: string; notes?: string; sourceText?: string }) =>
      updateSubcontractor(id, input),
    onSuccess: () => invalidateRr(queryClient),
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createProduct,
    onSuccess: () => invalidateRr(queryClient),
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: {
      id: string;
      productCode?: string;
      productName: string;
      categoryName?: string;
      unitName?: string;
      price?: number;
      notes?: string;
    }) => updateProduct(id, input),
    onSuccess: () => invalidateRr(queryClient),
  });
}
