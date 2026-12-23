import { httpClient } from "@/app/api/http-client";

export async function getUser(id: string) {
  const { data } = await httpClient.get(`/api/v1/users/${id}`);
  return data;
}

export async function replaceUserAccess(id: string, pages: string[], caps: string[]) {
  const { data } = await httpClient.put(`/api/v1/users/${id}/access`, { pages, caps });
  return data;
}

export async function passwordAdmin(action: string, uid: string) {
  const { data } = await httpClient.post<Record<string, unknown>>("/api/v1/users/password-admin", { action, uid });
  return data ?? {};
}

export async function applyUserPreset(id: string, positionKey: string) {
  const { data } = await httpClient.post(`/api/v1/users/${id}/preset/${encodeURIComponent(positionKey)}`);
  return data;
}
