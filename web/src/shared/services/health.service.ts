import { httpClient } from "@/app/api/http-client";

export async function getHealth() {
  const { data } = await httpClient.get<Record<string, unknown>>("/api/v1/health");
  return data ?? {};
}
