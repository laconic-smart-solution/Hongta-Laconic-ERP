import { httpClient } from "@/app/api/http-client";

export async function getCustomer(id: string) {
  const { data } = await httpClient.get(`/api/v1/customers/${id}`);
  return data;
}

export async function createCustomer(input: {
  customerCode: string;
  customerName: string;
  tel?: string;
  address?: string;
  siteName?: string;
  contactPerson?: string;
}) {
  const { data } = await httpClient.post("/api/v1/customers", input);
  return data;
}

export async function updateCustomer(
  id: string,
  input: {
    customerCode: string;
    customerName: string;
    tel?: string;
    address?: string;
    siteName?: string;
    contactPerson?: string;
  },
) {
  const { data } = await httpClient.put(`/api/v1/customers/${id}`, input);
  return data;
}

export async function getGroup(id: string) {
  const { data } = await httpClient.get(`/api/v1/groups/${id}`);
  return data;
}

export async function createGroup(input: { groupCode: string; groupName: string; description?: string }) {
  const { data } = await httpClient.post("/api/v1/groups", input);
  return data;
}

export async function updateGroup(id: string, input: { groupCode: string; groupName: string; description?: string }) {
  const { data } = await httpClient.put(`/api/v1/groups/${id}`, input);
  return data;
}

export async function getFollowup(id: string) {
  const { data } = await httpClient.get(`/api/v1/followups/${id}`);
  return data;
}

export async function updateFollowup(
  id: string,
  input: { title: string; docNo?: string; statusCode?: string; assigneeName?: string; dueDate?: string; note?: string },
) {
  const { data } = await httpClient.put(`/api/v1/followups/${id}`, input);
  return data;
}

export async function getKnowledge(id: string) {
  const { data } = await httpClient.get(`/api/v1/knowledge/${id}`);
  return data;
}

export async function updateKnowledge(id: string, input: { categoryName?: string; question: string; answer?: string }) {
  const { data } = await httpClient.put(`/api/v1/knowledge/${id}`, input);
  return data;
}

export async function answerKnowledgeAsk(id: string, answer: string) {
  await httpClient.post(`/api/v1/knowledge/asks/${id}/answer`, { question: answer });
}

export async function getPriceItem(id: string) {
  const { data } = await httpClient.get(`/api/v1/price-items/${id}`);
  return data;
}

export async function updatePriceItem(
  id: string,
  input: { itemName: string; sizeText?: string; brandName?: string; signPrice?: number; unitName?: string },
) {
  const { data } = await httpClient.put(`/api/v1/price-items/${id}`, input);
  return data;
}

export async function getSupportTicket(id: string) {
  const { data } = await httpClient.get(`/api/v1/support/tickets/${id}`);
  return data;
}

export async function updateSupportTicket(
  id: string,
  input: { title: string; body?: string; statusCode?: string; assigneeEmail?: string; replyText?: string },
) {
  const { data } = await httpClient.put(`/api/v1/support/tickets/${id}`, input);
  return data;
}
