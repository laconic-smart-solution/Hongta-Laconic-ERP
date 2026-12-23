import { httpClient } from "@/app/api/http-client";

export interface DocFile {
  id: string;
  name: string;
  url: string;
  type: string;
}

interface DocFileDto {
  fileId: number;
  fileName?: string;
  fileUrl?: string;
  fileType?: string;
}

export async function listDocFiles(sourceType: string, sourceId: string) {
  const { data } = await httpClient.get<DocFileDto[]>("/api/v1/doc-files", {
    params: { sourceType, sourceId },
  });
  return (data ?? []).map((row) => ({
    id: String(row.fileId),
    name: row.fileName || row.fileUrl || "",
    url: row.fileUrl || "",
    type: row.fileType || "",
  }));
}

export async function addDocFile(sourceType: string, sourceId: string, fileUrl: string, fileName = "") {
  const { data } = await httpClient.post<DocFileDto>("/api/v1/doc-files", {
    sourceType,
    sourceId: Number(sourceId),
    fileUrl,
    fileName: fileName || fileUrl,
    fileType: "url",
  });
  return {
    id: String(data.fileId),
    name: data.fileName || fileUrl,
    url: data.fileUrl || fileUrl,
    type: data.fileType || "url",
  };
}

export async function removeDocFile(id: string) {
  await httpClient.delete(`/api/v1/doc-files/${id}`);
}
