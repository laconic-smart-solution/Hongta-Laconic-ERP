import { getFileBlob, uploadFile } from "@/shared/services/file.service";
import { extractRelativePath } from "@/util/file-url";

type BillDocTarget = { kind: "link"; url: string } | { kind: "stored"; relativePath: string };

// Only these open in the browser. Anything else, such as HTML, could run code as our site, so it is downloaded.
const PREVIEW_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

/** Uploads a customer's billing document and returns the value to save in billDocUrl. */
export async function uploadBillDoc(file: File): Promise<string> {
  // "po" is the folder the old client uses for this document.
  const { relativePath } = await uploadFile(file, "po");
  return relativePath;
}

/** Where a saved billDocUrl points, or null when it cannot be opened (for example an old "blob:" value). */
export function resolveBillDoc(value: string): BillDocTarget | null {
  const raw = value.trim();
  const relativePath = extractRelativePath(raw);
  if (relativePath && !/^[a-z][a-z0-9+.-]*:/i.test(relativePath)) return { kind: "stored", relativePath };
  return /^https?:\/\//i.test(raw) ? { kind: "link", url: raw } : null;
}

export function billDocPreviewType(relativePath: string): string | undefined {
  return PREVIEW_TYPES[relativePath.split(".").pop()?.toLowerCase() ?? ""];
}

/** Opens a saved billing document in a new tab, or downloads it when it is not a PDF or image. */
export async function openBillDoc(value: string): Promise<void> {
  const target = resolveBillDoc(value);
  if (!target) throw new Error("Billing document cannot be opened");
  if (target.kind === "link") {
    window.open(target.url, "_blank", "noopener,noreferrer");
    return;
  }

  const type = billDocPreviewType(target.relativePath);
  // Open the tab before waiting for the file, or the browser blocks it as a pop-up.
  const tab = type ? window.open("", "_blank") : null;
  try {
    const blob = await getFileBlob(target.relativePath);
    const url = URL.createObjectURL(type ? new Blob([blob], { type }) : blob);
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      const link = document.createElement("a");
      link.href = url;
      link.download = target.relativePath.split("/").pop() ?? "billing-document";
      link.click();
    }
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab?.close();
    throw error;
  }
}
