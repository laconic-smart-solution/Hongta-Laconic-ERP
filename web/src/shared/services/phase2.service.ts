import { httpClient } from "@/app/api/http-client";

export async function createSoVariation(projectId: string, body: Record<string, unknown>) {
  const { data } = await httpClient.post(`/api/v1/projects/${projectId}/so-variations`, body);
  return data ?? {};
}

export async function approveReleaseSoVariation(projectId: string, variationId: string) {
  const { data } = await httpClient.post(
    `/api/v1/projects/${projectId}/so-variations/${encodeURIComponent(variationId)}/approve-release`,
  );
  return data ?? {};
}

export async function getInstallTimeline(projectId: string) {
  const { data } = await httpClient.get(`/api/v1/projects/${projectId}/install-rounds/timeline`);
  return data ?? [];
}

export async function getPurchasingQueues(projectId: string) {
  const { data } = await httpClient.get(`/api/v1/projects/${projectId}/install-rounds/purchasing-queues`);
  return data ?? {};
}

export async function upsertInstallRound(projectId: string, body: Record<string, unknown>) {
  const { data } = await httpClient.post(`/api/v1/projects/${projectId}/install-rounds`, body);
  return data ?? {};
}

export async function getOnlineDocSettings() {
  const { data } = await httpClient.get("/api/v1/online-documents/settings");
  return data ?? {};
}

export async function saveOnlineDocSettings(body: Record<string, unknown>) {
  const { data } = await httpClient.put("/api/v1/online-documents/settings", body);
  return data ?? {};
}

export async function allocateOnlineDoc(kind: "QT" | "SO") {
  const { data } = await httpClient.post(`/api/v1/online-documents/allocate/${kind}`);
  return data ?? {};
}

export async function listDebtFollowupAlerts() {
  const { data } = await httpClient.get("/api/v1/debt-followups/alerts");
  return data ?? [];
}

export async function getErpRegistry() {
  const { data } = await httpClient.get("/api/v1/erp-codes");
  return data ?? {};
}

export async function allocateErpCode(kind: string, body: Record<string, unknown>) {
  const { data } = await httpClient.post(`/api/v1/erp-codes/${encodeURIComponent(kind)}/allocate`, body);
  return data ?? {};
}

export async function createDamageOrder(body: Record<string, unknown>) {
  const { data } = await httpClient.post("/api/v1/damage-orders", body);
  return data ?? {};
}

export async function applySdDeduction(sdProjectId: string, body: Record<string, unknown>) {
  const { data } = await httpClient.post(`/api/v1/damage-orders/sd/${sdProjectId}/deduct`, body);
  return data ?? {};
}

export async function saveAccountingInvoice(body: Record<string, unknown>) {
  const { data } = await httpClient.post("/api/v1/accounting/invoices", body);
  return data ?? {};
}

export async function saveAccountingSettlement(body: Record<string, unknown>) {
  const { data } = await httpClient.post("/api/v1/accounting/settlements", body);
  return data ?? {};
}

export async function getDepartmentLayout(deptCode: string) {
  const { data } = await httpClient.get(`/api/v1/departments/${encodeURIComponent(deptCode)}/layout`);
  return data ?? {};
}

export async function saveDepartmentLayout(deptCode: string, body: Record<string, unknown>) {
  const { data } = await httpClient.put(`/api/v1/departments/${encodeURIComponent(deptCode)}/layout`, body);
  return data ?? {};
}

export async function saveDepartmentWork(deptCode: string, workId: string, body: Record<string, unknown>) {
  const { data } = await httpClient.put(
    `/api/v1/departments/${encodeURIComponent(deptCode)}/work/${encodeURIComponent(workId)}`,
    body,
  );
  return data ?? {};
}

export async function saveProjectQc(projectId: string, body: Record<string, unknown>) {
  const { data } = await httpClient.post(`/api/v1/projects/${projectId}/qc`, body);
  return data ?? {};
}
