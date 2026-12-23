import type { ReactNode } from "react";
import { useFormContext } from "react-hook-form";

import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { cn } from "@/util/cn";

interface JobCheckFieldProps {
  name: keyof JobFormValues;
  children: ReactNode;
  className?: string;
}

export function JobCheckField({ name, children, className }: JobCheckFieldProps) {
  const { register } = useFormContext<JobFormValues>();

  return (
    <label className={cn("mb-2 flex cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-2 text-[12.5px] font-bold", className)}>
      <input type="checkbox" className="size-4 accent-primary" {...register(name)} />
      <span>{children}</span>
    </label>
  );
}
