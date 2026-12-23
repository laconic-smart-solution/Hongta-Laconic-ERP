import { httpClient } from "@/app/api/http-client";
import type { PrintRerouteQtItem } from "@/features/jobs/lib/print-reroute";

export type PrintRerouteRequest = {
  diecut: boolean;
  reason: string;
  expectedStamp?: string;
};

export type PrintReroutePendingRow = {
  projectId: string;
  eoNo: string;
  customerName: string;
  pendingItems: PrintRerouteQtItem[];
};

export async function submitPrintReroute(
  projectId: string,
  itemId: string,
  body: PrintRerouteRequest,
): Promise<Record<string, unknown>> {
  const { data } = await httpClient.post<Record<string, unknown>>(
    `/api/v1/projects/${encodeURIComponent(projectId)}/qt-items/${encodeURIComponent(itemId)}/print-reroute`,
    body,
  );
  return data ?? {};
}

export async function listPrintReroutePending(): Promise<PrintReroutePendingRow[]> {
  const { data } = await httpClient.get<PrintReroutePendingRow[]>("/api/v1/projects/print-reroute-pending");
  return data ?? [];
}
