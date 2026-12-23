import { useTranslation } from "react-i18next";

import { JobDocLink } from "@/features/jobs/components/job-doc-link";
import type { DocflowJob } from "@/shared/services/docflow.service";
import { formatBaht } from "@/util/money";

interface UrgentBlockProps {
  title: string;
  sub: string;
  jobs: DocflowJob[];
  empty: string;
  extra?: (job: DocflowJob) => string;
}

export function UrgentBlock({ title, sub, jobs, empty, extra }: UrgentBlockProps) {
  const { t } = useTranslation("ops");

  return (
    <section className="mb-3 rounded-[12px] border border-border bg-card">
      <div className="border-b border-border px-4 py-3">
        <h3 className="text-[14px] font-extrabold">{title}</h3>
        <p className="text-[11px] text-muted-foreground">{sub}</p>
      </div>
      <div className="px-4 py-3">
        {jobs.length === 0 ? (
          <p className="py-2 text-center text-[12px] text-muted-foreground">{empty}</p>
        ) : (
          jobs.map((job) => (
            <div key={job.id} className="flex flex-wrap items-center gap-3 border-b border-border py-2 text-[13px] last:border-0">
              <code className="min-w-[110px] font-bold text-info">
                <JobDocLink jobId={job.jobId}>{job.qt || "-"}</JobDocLink>
              </code>
              <div className="min-w-[160px] flex-1">
                <b>{job.brand || "-"}</b>
                <div className="text-[11px] text-muted-foreground">
                  {job.so || "-"} • Net {formatBaht(job.net)}
                </div>
              </div>
              <div className="text-[11.5px] text-muted-foreground">
                {job.installDate ? <div>{t("urgent.installed")}: {job.installDate}</div> : null}
                {job.qtSign ? <div>{t("urgent.qt_signed")}: {job.qtSign}</div> : null}
                {extra ? <div className="font-semibold text-foreground">{extra(job)}</div> : null}
              </div>
              {(job.status === "wait-qt" ? job.daysO : job.status === "wait-iv" ? job.daysP : 0) > 20 ? (
                <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-[11.5px] font-bold text-destructive">
                  {t("days", { count: job.status === "wait-qt" ? job.daysO : job.daysP })}
                </span>
              ) : null}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
