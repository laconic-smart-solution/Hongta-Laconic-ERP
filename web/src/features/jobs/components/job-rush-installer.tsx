import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { JobCheckField } from "@/features/jobs/components/job-check-field";
import { JobTextField } from "@/features/jobs/components/job-text-field";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { useRrCatalog } from "@/shared/queries/rr.query";

export function JobRushInstaller() {
  const { t } = useTranslation("billing");
  const { watch, setValue } = useFormContext<JobFormValues>();
  const { data } = useRrCatalog();
  const rush = watch("rush");

  return (
    <>
      <section id="sec-rush" className="rounded-[12px] border border-warning/40 bg-warning/5 p-3">
        <div className="jd-card-h">⚡ {t("job.form.rush_title")}</div>
        <JobCheckField name="rush" className="border-warning/50 bg-warning/10 text-warning">
          {t("job.form.rush_check")}
        </JobCheckField>
        {rush ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <JobTextField name="rushDate" label={`📅 ${t("job.form.rush_date")}`} type="date" />
            <JobTextField name="rushNote" label={t("job.form.rush_note")} />
          </div>
        ) : null}
      </section>

      <section id="sec-installer" className="jd-card">
        <div className="jd-card-h">🔧 {t("job.form.installer_title")}</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="grid gap-1">
            <label htmlFor="installerName" className="text-[12px] font-medium">
              {t("job.form.installer_name")}
            </label>
            <input
              id="installerName"
              list="job-installers"
              className="h-8 rounded-md border border-input bg-card px-2 text-[12.5px]"
              value={watch("installerName")}
              onChange={(event) => {
                const name = event.target.value;
                setValue("installerName", name);
                const hit = data?.installers.find((row) => row.name === name);
                if (hit) setValue("installerPhone", hit.phone);
              }}
            />
            <datalist id="job-installers">
              {(data?.installers ?? []).map((row) => (
                <option key={row.id} value={row.name} />
              ))}
            </datalist>
          </div>
          <JobTextField name="installerPhone" label={t("job.form.installer_phone")} />
        </div>
      </section>
    </>
  );
}
