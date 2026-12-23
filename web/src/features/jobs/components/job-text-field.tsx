import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { cn } from "@/util/cn";

interface JobTextFieldProps {
  name: keyof JobFormValues;
  label: string;
  type?: string;
  readOnly?: boolean;
  placeholder?: string;
  className?: string;
}

export function JobTextField({
  name,
  label,
  type = "text",
  readOnly,
  placeholder,
  className,
}: JobTextFieldProps) {
  const { t } = useTranslation("billing");
  const { register, formState } = useFormContext<JobFormValues>();
  const raw = formState.errors[name]?.message;
  const error = typeof raw === "string" ? (raw.startsWith("job.") ? t(raw) : raw) : undefined;

  return (
    <div className={cn("grid gap-1", className)}>
      <Label htmlFor={name} className="text-[12px]">
        {label}
      </Label>
      <Input
        id={name}
        type={type}
        readOnly={readOnly}
        placeholder={placeholder}
        step={type === "number" ? "0.01" : undefined}
        className={cn("h-8 text-[12.5px]", readOnly && "bg-muted")}
        {...register(name, {
          setValueAs: (value) => (type === "number" ? Number(value) || 0 : value),
        })}
      />
      {error ? <p className="text-[11px] text-destructive">{error}</p> : null}
    </div>
  );
}
