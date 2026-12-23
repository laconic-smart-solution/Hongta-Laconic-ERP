import { useTranslation } from "react-i18next";

import { JobDocLink } from "@/features/jobs/components/job-doc-link";
import type { Job } from "@/shared/services/job.service";
import { formatBaht } from "@/util/money";

interface JobWideTableProps {
  jobs: Job[];
  emptyLabel: string;
  variant?: "list" | "stage";
}

const REQUIRED_FLAGS: Array<[keyof Job, string]> = [
  ["optPo", "PO"],
  ["optStep", "STEP"],
  ["optFix", "FIX"],
  ["optCm", "CM"],
  ["optCapex", "Capex"],
  ["optAi", "AI"],
  ["optBilling", "BI"],
  ["optSr", "SR"],
  ["optDr", "DR"],
];

function requiredPath(job: Job) {
  const flags = REQUIRED_FLAGS.filter(([key]) => Boolean(job[key])).map(([, label]) => label);
  return flags.length > 0 ? flags.join(" · ") : "—";
}

export function JobWideTable({ jobs, emptyLabel, variant = "list" }: JobWideTableProps) {
  const { t } = useTranslation("billing");

  if (jobs.length === 0) {
    return <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">{emptyLabel}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-[10px] border border-border bg-card">
      <table className="app-table w-max min-w-full">
        <thead>
          <tr className="text-left text-[11px] text-muted-foreground">
            <th>#</th>
            <th>{t("cols.year")}</th>
            <th>{t("cols.date")}</th>
            <th>{t("cols.code")}</th>
            <th>{t("cols.customer")}</th>
            <th>{t("cols.branch")}</th>
            <th>{t("cols.group")}</th>
            <th>{t("cols.detail")}</th>
            <th className="num">{t("cols.amount")}</th>
            <th className="bg-destructive/10 text-destructive">{t("cols.issue")}</th>
            <th>{t("cols.owner")}</th>
            <th>{t("cols.dept")}</th>
            <th>QT</th>
            <th>PO</th>
            <th>SO/SN</th>
            <th>{t(variant === "stage" ? "cols.install" : "cols.required")}</th>
            <th>{t("cols.delivery")}</th>
            <th>{t("cols.photo")}</th>
            <th>AI</th>
            <th>IV</th>
            <th>BI</th>
            <th>RE</th>
            <th>{t("cols.close")}</th>
            <th>{t("cols.close_date")}</th>
            <th>{t("cols.main_owner")}</th>
            <th>{t("cols.notes")}</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((job, index) => (
            <tr key={job.id} className="border-t border-border text-foreground">
              <td className="text-muted-foreground">{index + 1}</td>
              <td>{job.year}</td>
              <td className="whitespace-nowrap">{job.date}</td>
              <td className="font-semibold">{job.code}</td>
              <td>{job.customerName}</td>
              <td>{job.branch}</td>
              <td>{job.group}</td>
              <td className="max-w-[220px] truncate">{job.description}</td>
              <td className="num">{formatBaht(job.amount)}</td>
              <td className="text-destructive">{job.issue || "—"}</td>
              <td>{job.owner}</td>
              <td>{job.dept}</td>
              <td className="font-medium text-info">
                {job.qtNo ? <JobDocLink jobId={job.id}>{job.qtNo}</JobDocLink> : "—"}
              </td>
              <td>{job.poNo || "—"}</td>
              <td>{job.soNo || "—"}</td>
              <td>{variant === "stage" ? job.installerName || "—" : requiredPath(job)}</td>
              <td>{job.deliveryDone ? "✓" : "—"}</td>
              <td>{job.hasPhoto || job.photoUrl ? "📸" : "—"}</td>
              <td>{job.aiNo || "—"}</td>
              <td>{job.ivNo || "—"}</td>
              <td>{job.biNo || "—"}</td>
              <td>{job.reNo || "—"}</td>
              <td>{job.closeStatus || "—"}</td>
              <td className="whitespace-nowrap">{job.closeDate || "—"}</td>
              <td>{job.owner || "—"}</td>
              <td className="max-w-[220px] truncate">{job.notes || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
