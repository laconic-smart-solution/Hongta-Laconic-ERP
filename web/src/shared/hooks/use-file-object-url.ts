import { useEffect, useState } from "react";

import { getFileBlob } from "@/shared/services/file.service";
import { extractRelativePath, legacyDriveImageUrl, resolveMediaUrl } from "@/util/file-url";

/**
 * Resolves a stored file value to an <img> src.
 * relativePath → authenticated blob URL; Drive/https/data → direct URL.
 */
export function useFileObjectUrl(value: string | undefined): string | undefined {
  const [src, setSrc] = useState<string | undefined>(undefined);

  useEffect(() => {
    const raw = value?.trim();
    if (!raw) {
      setSrc(undefined);
      return;
    }

    const relativePath = extractRelativePath(raw);
    if (!relativePath) {
      setSrc(legacyDriveImageUrl(raw) || resolveMediaUrl(raw));
      return;
    }

    let revoked = false;
    let objectUrl: string | undefined;
    const controller = new AbortController();
    void getFileBlob(relativePath, controller.signal)
      .then((blob) => {
        if (revoked) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (!revoked) setSrc(undefined);
      });

    return () => {
      revoked = true;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [value]);

  return src;
}
