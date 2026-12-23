import { httpClient } from "@/app/api/http-client";
import { FILE_GET_PATH } from "@/util/file-url";

export type UploadFolder = "signatures" | "petty" | "po" | "design" | "support" | "idcard";

export interface UploadResult {
  relativePath: string;
  originalFileName?: string;
  storedFileName?: string;
}

/** Upload a file through Hongta API → Laconic file service. Returns relativePath to persist. */
export async function uploadFile(file: File | Blob, folder: UploadFolder, fileName?: string): Promise<UploadResult> {
  const body = new FormData();
  const name = fileName || (file instanceof File ? file.name : "upload.bin");
  body.append("file", file, name);
  const { data } = await httpClient.post<UploadResult>("/api/v1/uploads", body, {
    params: { folder },
    timeout: 120_000,
  });
  if (!data?.relativePath) throw new Error("Upload did not return relativePath");
  return data;
}

export async function getFileBlob(relativePath: string, signal?: AbortSignal): Promise<Blob> {
  const response = await httpClient.get<Blob>(FILE_GET_PATH, {
    params: { relativePath },
    responseType: "blob",
    headers: { Accept: "*/*" },
    timeout: 120_000,
    signal,
  });
  return response.data;
}

/** Map old Drive kind names used by petty legacy uploads. */
export function folderFromDriveKind(kind: string | undefined): UploadFolder {
  switch ((kind || "").toLowerCase()) {
    case "pettycash":
    case "petty":
      return "petty";
    case "po":
      return "po";
    case "design":
      return "design";
    case "idcard":
      return "idcard";
    case "support":
      return "support";
    case "signatures":
    case "signature":
      return "signatures";
    default:
      return "support";
  }
}
