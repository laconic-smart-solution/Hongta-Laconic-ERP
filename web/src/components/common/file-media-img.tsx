import type { ImgHTMLAttributes } from "react";

import { useFileObjectUrl } from "@/shared/hooks/use-file-object-url";

interface FileMediaImgProps extends ImgHTMLAttributes<HTMLImageElement> {
  value?: string;
}

/** Renders a stored relativePath / legacy Drive URL / data URL as an image. */
export function FileMediaImg({ value, alt = "", ...rest }: FileMediaImgProps) {
  const src = useFileObjectUrl(value);
  if (!src) return null;
  return <img src={src} alt={alt} {...rest} />;
}
