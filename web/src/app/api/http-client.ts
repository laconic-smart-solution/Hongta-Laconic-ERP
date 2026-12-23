import axios, { AxiosError, type AxiosResponse } from "axios";

import { queryClient } from "@/app/config/query-client";

export const TOKEN_KEY = "hongta.token";

interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export function getAccessToken() {
  return window.sessionStorage.getItem(TOKEN_KEY) ?? "";
}

export function setAccessToken(token: string) {
  if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
  else window.sessionStorage.removeItem(TOKEN_KEY);
}

export const httpClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "",
  timeout: 20_000,
});

httpClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

httpClient.interceptors.response.use(
  (response: AxiosResponse<ApiEnvelope<unknown> | unknown>) => {
    const body = response.data;
    if (body && typeof body === "object" && "success" in body) {
      const envelope = body as ApiEnvelope<unknown>;
      if (envelope.success === false) {
        return Promise.reject(new Error(envelope.message || "Request failed"));
      }
      response.data = envelope.data;
    }
    return response;
  },
  (error: AxiosError<ApiEnvelope<unknown>>) => {
    if (error.response?.status === 401) {
      setAccessToken("");
      queryClient.setQueryData(["auth", "session"], null);
    }
    const payload = error.response?.data;
    const message =
      payload && typeof payload === "object" && typeof payload.message === "string"
        ? payload.message
        : error.message;
    return Promise.reject(new Error(message));
  },
);

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

async function getWithRetry<T>(url: string, params: Record<string, string | number | boolean | undefined>) {
  try {
    return await httpClient.get<PageResult<T>>(url, { params });
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status && status >= 500) {
      await new Promise((r) => setTimeout(r, 250));
      return await httpClient.get<PageResult<T>>(url, { params });
    }
    throw err;
  }
}

export async function getAllPages<T>(url: string, extra?: Record<string, string | number | boolean | undefined>) {
  const size = 200;
  const { data } = await getWithRetry<T>(url, { page: 1, size, ...extra });
  const items = [...(data?.items ?? [])];
  const total = data?.total ?? items.length;
  const pageSize = data?.size || size;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  for (let page = 2; page <= pages; page += 1) {
    const next = await getWithRetry<T>(url, { page, size: pageSize, ...extra });
    items.push(...(next.data?.items ?? []));
  }
  return items;
}

export async function getAllPagesSafe<T>(url: string, extra?: Record<string, string | number | boolean | undefined>) {
  try {
    return await getAllPages<T>(url, extra);
  } catch {
    return [] as T[];
  }
}
