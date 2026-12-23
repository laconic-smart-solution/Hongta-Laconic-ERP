import { httpClient } from "@/app/api/http-client";

export async function postLumiLineLog(body: string, signature = "") {
  const { data } = await httpClient.post("/api/v1/lumi/line/log", body, {
    headers: {
      "Content-Type": "text/plain",
      "x-line-signature": signature,
    },
  });
  return data;
}

export async function postLumiLineWebhook(body: string, signature = "") {
  const { data } = await httpClient.post("/api/v1/lumi/line/webhook", body, {
    headers: {
      "Content-Type": "text/plain",
      "x-line-signature": signature,
    },
  });
  return data;
}

export async function getLumiChatLog(params?: { since?: string; until?: string; limit?: number }) {
  const { data } = await httpClient.get<Record<string, unknown>>("/api/v1/lumi/chat-log", { params });
  return data ?? {};
}

export async function ingestLumiMail(body: Record<string, unknown>, secret = "") {
  const { data } = await httpClient.post<Record<string, unknown>>("/api/v1/lumi/mail/ingest", body, {
    headers: secret ? { "x-mail-secret": secret } : undefined,
  });
  return data ?? {};
}

export async function pokeLumiDailyReport(force = false, secret = "") {
  const { data } = await httpClient.post<Record<string, unknown>>(
    "/api/v1/lumi/report/daily",
    { force },
    { headers: secret ? { "x-mail-secret": secret } : undefined },
  );
  return data ?? {};
}
