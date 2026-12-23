import { getAllPages, httpClient } from "@/app/api/http-client";

export async function storeList(collection: string) {
  return getAllPages<Record<string, unknown>>(`/api/v1/store/${encodeURIComponent(collection)}`);
}

export async function storeGet(collection: string, id: string) {
  const { data } = await httpClient.get<Record<string, unknown>>(
    `/api/v1/store/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`,
  );
  return data ?? {};
}

export async function storeSave(collection: string, id: string, body: Record<string, unknown>) {
  const { data } = await httpClient.put<Record<string, unknown>>(
    `/api/v1/store/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`,
    body,
  );
  return data ?? body;
}

export async function storeCreate(collection: string, body: Record<string, unknown>) {
  const { data } = await httpClient.post<Record<string, unknown>>(
    `/api/v1/store/${encodeURIComponent(collection)}`,
    body,
  );
  return data ?? body;
}

export async function storeRemove(collection: string, id: string) {
  await httpClient.delete(`/api/v1/store/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`);
}

export async function storeBatch(
  collection: string,
  items: Array<{ id: string; data?: Record<string, unknown>; delete?: boolean }>,
) {
  const { data } = await httpClient.post<string[]>(`/api/v1/store/${encodeURIComponent(collection)}/batch`, {
    items: items.map((item) => ({ id: item.id, data: item.data ?? {}, delete: Boolean(item.delete) })),
  });
  return data ?? [];
}
