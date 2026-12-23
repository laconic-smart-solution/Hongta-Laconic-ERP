import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { JobCheckField } from "@/features/jobs/components/job-check-field";
import { JobTextField } from "@/features/jobs/components/job-text-field";
import type { JobFormValues } from "@/features/jobs/job-form-schema";

export function JobSoFlags() {
  const { t } = useTranslation("billing");
  const { watch } = useFormContext<JobFormValues>();
  const isSupplement = watch("isSupplement");
  const billOnly = watch("billOnly");

  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-[12px] border border-warning/40 bg-warning/10 p-3">
        <JobCheckField name="isSupplement" className="mb-0 border-transparent bg-transparent p-0 text-warning">
          ➕ {t("job.form.supplement")}
        </JobCheckField>
        {isSupplement ? (
          <div className="mt-2">
            <JobTextField name="parentSo" label={`🔗 ${t("job.form.parent_so")}`} placeholder={t("job.form.parent_so_ph")} />
            <JobCheckField name="billOnly" className="mt-2 border-transparent bg-transparent p-0 text-warning">
              💰 {t("job.form.bill_only")}
            </JobCheckField>
          </div>
        ) : null}
      </div>
      <div className="rounded-[12px] border border-warning/50 bg-warning/10 p-3">
        <JobCheckField name="noProd" className="mb-0 border-transparent bg-transparent p-0 text-warning">
          ⏭ {t("job.form.no_prod")}
        </JobCheckField>
        {billOnly ? <p className="mt-1 text-[11.5px] text-warning">{t("job.form.bill_only_hint")}</p> : null}
      </div>
    </div>
  );
}
