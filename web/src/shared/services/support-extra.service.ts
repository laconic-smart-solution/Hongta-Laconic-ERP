import { httpClient } from "@/app/api/http-client";

export interface QrJob {
  id: string;
  projectId?: string;
  qrCode: string;
  note: string;
}

export async function listQrJobs() {
  const { data } = await httpClient.get<Array<{ qrId?: number; id?: number; projectId?: number; qrCode?: string; note?: string }>>(
    "/api/v1/qr-jobs",
  );
  return (data ?? []).map((row) => ({
    id: String(row.qrId ?? row.id),
    projectId: row.projectId ? String(row.projectId) : undefined,
    qrCode: row.qrCode || "",
    note: row.note || "",
  })) satisfies QrJob[];
}

export async function addQrJob(input: { projectId?: string; qrCode?: string; note?: string }) {
  const { data } = await httpClient.post<number>("/api/v1/qr-jobs", null, {
    params: {
      projectId: input.projectId ? Number(input.projectId) : undefined,
      qrCode: input.qrCode,
      note: input.note,
    },
  });
  return String(data);
}

export async function addMobileUsage(device = "web") {
  const { data } = await httpClient.post<number>("/api/v1/mobile-usage", null, { params: { device } });
  return String(data);
}
