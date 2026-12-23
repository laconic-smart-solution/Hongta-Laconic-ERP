import { useFieldArray, useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { formatBaht } from "@/util/money";

export function JobVariations() {
  const { t } = useTranslation("billing");
  const { control, register, watch } = useFormContext<JobFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "variations" });
  const rows = watch("variations");
  const total = (rows ?? []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  return (
    <section id="sec-info" className="rounded-[12px] border border-success/40 bg-success/5 p-3">
      <div className="jd-card-h">🧩 {t("job.form.variations_title")}</div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mb-2"
        onClick={() => append({ id: `var-${Date.now()}`, desc: "", amount: 0 })}
      >
        {t("job.form.variations_add")}
      </Button>
      <div className="flex flex-col gap-1.5">
        {fields.map((field, index) => (
          <div key={field.id} className="flex gap-1.5">
            <Input className="h-8 flex-1 text-[12px]" placeholder={t("job.form.variations_ph")} {...register(`variations.${index}.desc`)} />
            <Input
              type="number"
              className="h-8 w-28 text-[12px]"
              {...register(`variations.${index}.amount`, { setValueAs: (value) => Number(value) || 0 })}
            />
            <button type="button" className="text-destructive" onClick={() => remove(index)}>
              ✕
            </button>
          </div>
        ))}
      </div>
      <div className="mt-1 text-right text-[12px] font-bold">
        {t("job.form.variations_total")} {formatBaht(total)}
      </div>
    </section>
  );
}
