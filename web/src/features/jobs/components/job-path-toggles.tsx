import { useTranslation } from "react-i18next";

import { JobCheckField } from "@/features/jobs/components/job-check-field";

const TOGGLES = [
  { name: "optPo", key: "path_opt_po", prefix: "" },
  { name: "optEditso", key: "path_opt_editso", prefix: "✏ " },
  { name: "optStep", key: "path_opt_step", prefix: "" },
  { name: "optFix", key: "path_opt_fix", prefix: "🛠 " },
  { name: "optCm", key: "path_opt_cm", prefix: "" },
  { name: "optCapex", key: "path_opt_capex", prefix: "" },
  { name: "optIvwait", key: "path_opt_ivwait", prefix: "🕓 " },
  { name: "optAi", key: "path_opt_ai", prefix: "💰 " },
  { name: "optBilling", key: "path_opt_billing", prefix: "" },
  { name: "optSr", key: "path_opt_sr", prefix: "➖ " },
  { name: "optDr", key: "path_opt_dr", prefix: "➕ " },
] as const;

export function JobPathToggles({ embedded }: { embedded?: boolean }) {
  const { t } = useTranslation("billing");

  const body = (
    <div className="grid gap-1 sm:grid-cols-2">
      {TOGGLES.map((item) => (
        <JobCheckField key={item.name} name={item.name} className="mb-0 border-border bg-muted py-1.5 font-semibold">
          {`${item.prefix}${t(`job.form.${item.key}`)}`}
        </JobCheckField>
      ))}
    </div>
  );

  if (embedded) return body;

  return (
    <section className="jd-card">
      <div className="jd-card-h">🛤️ {t("job.form.path_title")}</div>
      <p className="mb-2 text-[11.5px] text-muted-foreground">{t("job.form.path_hint")}</p>
      {body}
    </section>
  );
}
