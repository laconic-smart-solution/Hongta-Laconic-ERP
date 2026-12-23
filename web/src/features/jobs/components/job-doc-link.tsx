import type { ReactNode } from "react";

import { cn } from "@/util/cn";
import { useUiStore } from "@/shared/stores/ui-store";

interface JobDocLinkProps {
  jobId: string;
  children: ReactNode;
  className?: string;
}

export function JobDocLink({ jobId, children, className }: JobDocLinkProps) {
  const openJob = useUiStore((state) => state.openJob);

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        openJob(jobId);
      }}
      className={cn("cursor-pointer font-bold text-info underline", className)}
    >
      {children}
    </button>
  );
}
