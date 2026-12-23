import { httpClient } from "@/app/api/http-client";

export interface MailTrack {
  id: string;
  projectId?: string;
  mailType: string;
  note: string;
  status?: string;
}

export interface CreditWait {
  id: string;
  projectId?: string;
  docNo: string;
  amount: number;
  note: string;
}

export async function listFollowupMails(openOnly = true) {
  const { data } = await httpClient.get<Array<{ mailId?: number; id?: number; projectId?: number; mailType?: string; note?: string; statusCode?: string }>>(
    "/api/v1/followups/mail",
    { params: { openOnly } },
  );
  return (data ?? []).map((row) => ({
    id: String(row.mailId ?? row.id),
    projectId: row.projectId ? String(row.projectId) : undefined,
    mailType: row.mailType || "",
    note: row.note || "",
    status: row.statusCode,
  })) satisfies MailTrack[];
}

export async function addFollowupMail(input: { projectId?: string; mailType: string; note?: string }) {
  const { data } = await httpClient.post<number>("/api/v1/followups/mail", null, {
    params: {
      projectId: input.projectId ? Number(input.projectId) : undefined,
      mailType: input.mailType,
      note: input.note,
    },
  });
  return String(data);
}

export async function resolveFollowupMail(id: string) {
  await httpClient.post(`/api/v1/followups/mail/${id}/resolve`);
}

export async function listCreditNotes() {
  const { data } = await httpClient.get<Array<{ creditId?: number; id?: number; projectId?: number; docNo?: string; amount?: number; note?: string }>>(
    "/api/v1/followups/credit-notes",
  );
  return (data ?? []).map((row) => ({
    id: String(row.creditId ?? row.id),
    projectId: row.projectId ? String(row.projectId) : undefined,
    docNo: row.docNo || "",
    amount: Number(row.amount) || 0,
    note: row.note || "",
  })) satisfies CreditWait[];
}

export async function addCreditNote(input: { projectId?: string; docNo?: string; amount?: number; note?: string }) {
  const { data } = await httpClient.post<number>("/api/v1/followups/credit-notes", null, {
    params: {
      projectId: input.projectId ? Number(input.projectId) : undefined,
      docNo: input.docNo,
      amount: input.amount,
      note: input.note,
    },
  });
  return String(data);
}
