import { httpClient } from "@/app/api/http-client";

export interface OwnerRow {
  id: string;
  orderId: string;
  stageCode: string;
  employeeId?: string;
  employeeName: string;
}

interface OwnerDto {
  ownerId: number;
  orderId: number;
  stageCode?: string;
  employeeId?: number;
  employeeName?: string;
}

function map(row: OwnerDto): OwnerRow {
  return {
    id: String(row.ownerId),
    orderId: String(row.orderId),
    stageCode: row.stageCode || "",
    employeeId: row.employeeId ? String(row.employeeId) : undefined,
    employeeName: row.employeeName || "",
  };
}

export async function listOwners(orderId: string) {
  const { data } = await httpClient.get<OwnerDto[]>("/api/v1/owners", { params: { orderId } });
  return (data ?? []).map(map);
}

export async function saveOwner(input: {
  orderId: string;
  stageCode: string;
  employeeName: string;
  employeeId?: string;
}) {
  const { data } = await httpClient.put<OwnerDto[]>("/api/v1/owners", {
    orderId: Number(input.orderId),
    stageCode: input.stageCode,
    employeeName: input.employeeName,
    employeeId: input.employeeId ? Number(input.employeeId) : undefined,
  });
  return (data ?? []).map(map);
}
