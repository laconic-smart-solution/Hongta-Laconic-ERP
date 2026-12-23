const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export const FILE_GET_PATH = "/api/v1/files";

export function toAssetUrl(pathOrUrl: string): string {
  const raw = pathOrUrl.trim();
  if (!raw) return "";
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  if (raw.startsWith("//")) return `${window.location.protocol}${raw}`;
  if (raw.startsWith("/")) return `${API_BASE}${raw}`;
  return raw;
}

function isFileGetUrl(pathname: string) {
  return pathname.replace(/\/+$/, "").endsWith(FILE_GET_PATH);
}

/** File-service relativePath inside a stored value, or undefined for absolute/data URLs. */
export function extractRelativePath(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const raw = value.trim();
  if (!raw) return undefined;
  if (raw.startsWith("data:") || raw.startsWith("blob:")) return undefined;

  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith(FILE_GET_PATH)) {
    try {
      const parsed = new URL(toAssetUrl(raw));
      return isFileGetUrl(parsed.pathname) ? (parsed.searchParams.get("relativePath") ?? undefined) : undefined;
    } catch {
      return undefined;
    }
  }

  if (raw.startsWith("/")) return undefined;
  return raw;
}

/** URL an <img> can load for absolute/data URLs; relativePaths need the auth blob helper. */
export function resolveMediaUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const raw = value.trim();
  if (!raw) return undefined;
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  const relativePath = extractRelativePath(raw);
  if (!relativePath) return raw.startsWith("/") ? toAssetUrl(raw) : undefined;
  return toAssetUrl(`${FILE_GET_PATH}?relativePath=${encodeURIComponent(relativePath)}`);
}

/** Legacy Drive thumbnail rewrite; pass-through otherwise. */
export function legacyDriveImageUrl(value: string | undefined): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  const match = raw.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (match && /drive\.google\.com/.test(raw)) {
    return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1600`;
  }
  return raw;
}
