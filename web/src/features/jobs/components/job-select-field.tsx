import { useFormContext } from "react-hook-form";

import { Label } from "@/components/ui/label";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import type { JobFormValues } from "@/features/jobs/job-form-schema";

interface JobSelectFieldProps {
  name: keyof JobFormValues;
  label: string;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
}

export function JobSelectField({ name, label, options, placeholder }: JobSelectFieldProps) {
  const { register } = useFormContext<JobFormValues>();

  return (
    <div className="grid gap-1">
      <Label htmlFor={name} className="text-[12px]">
        {label}
      </Label>
      <select id={name} className={FILTER_SELECT_CLASS} {...register(name)}>
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
