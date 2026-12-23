import { useTranslation } from "react-i18next";

import { STAGES } from "@/constants/stages";
import type { Job } from "@/shared/services/job.service";

interface JobSummaryCardProps {
  job: Job;
  isNew?: boolean;
}

type BillMethod = "capex" | "gr" | "mail" | "general";

const BILL_METHOD_STYLE: Record<BillMethod, { bg: string; color: string }> = {
  capex: { bg: "#fef3c7", color: "#b45309" },
  gr: { bg: "#dbeafe", color: "#1e40af" },
  mail: { bg: "#ede9fe", color: "#6d28d9" },
  general: { bg: "#f1f5f9", color: "#475569" },
};

/** Testing `_billMethodOf` / `projectNeedsCapex|GR|Mail`, using fields the job form already has. */
function billMethodOf(job: Job): BillMethod {
  if (job.optCapex || job.workflowKind === "capex") return "capex";
  if (job.workflowKind === "gr") return "gr";
  if (job.workflowKind === "mail") return "mail";
  return "general";
}

/**
 * Testing `renderJobSummary()` outstanding:
 * max(0, SO − SR + DR + SX − AI deposit − RE received),
 * zero when close status is รับชำระเรียบร้อย / ยกเลิก / ลดหนี้.
 * The job form has no SR/DR/SX amount fields yet, so those terms are 0 until the stages editor is ported.
 */
function summaryOutstanding(job: Job) {
  const so = Number(job.amount) || 0;
  const sr = 0;
  const dr = 0;
  const sx = 0;
  const amt = Number(job.aiAmount) || 0;
  const paid = Number(job.aiPaid) || 0;
  const rawAi = paid || amt;
  const ai = rawAi > 0 && so > 0 && rawAi > so + 0.5 ? 0 : rawAi;
  const re = Number(job.rePaid) || 0;
  const close = job.closeStatus.trim();
  let value = Math.max(0, so - sr + dr + sx - ai - re);
  if (close === "รับชำระเรียบร้อย" || close === "ยกเลิก" || close === "ลดหนี้") value = 0;
  return { value, so, sr, dr, sx, ai, re };
}

function stageLabel(job: Job, closed: string, closedLbl: string) {
  const short = STAGES.find((s) => s.key === job.currentStage)?.short;
  if (short) return short;
  if (job.currentStage) return job.currentStage;
  return closed ? closedLbl : "-";
}

function closeBadgeKind(closed: string) {
  if (closed === "รับชำระเรียบร้อย") return "ok";
  if (closed === "หนี้เสีย" || closed === "ยกเลิก") return "bad";
  return "";
}

/** Testing `renderJobSummary()`: title + doc line + bill/stage/close pills, then Group / Outstanding / Owner / Status. */
export function JobSummaryCard({ job, isNew }: JobSummaryCardProps) {
  const { t } = useTranslation("billing");
  const closed = job.closeStatus.trim();
  const closedKind = closeBadgeKind(closed);
  const method = billMethodOf(job);
  const methodStyle = BILL_METHOD_STYLE[method];
  const out = summaryOutstanding(job);
  const sxTip = out.sx ? ` + SX ${out.sx.toLocaleString()}` : "";
  const branch = job.branch.trim();

  return (
    <div id="job-summary-card" className="jd-summary">
      <div className="jd-sm-top">
        <div>
          <div className="jd-sm-cust">{job.customerName.trim() || t("job.form.sum_no_customer")}</div>
          <div className="jd-sm-doc">
            {job.soNo ? (
              <>📄 {job.soNo}</>
            ) : job.qtNo ? (
              <>
                📝 {job.qtNo} <small>({t("job.form.sum_qt_only")})</small>
              </>
            ) : (
              t("job.form.sum_no_doc")
            )}
            {branch ? ` · 🏢 ${branch}` : ""}
          </div>
        </div>
        <div className="jd-sm-badges">
          <span className="jd-sm-badge" style={{ background: methodStyle.bg, color: methodStyle.color, fontWeight: 800 }}>
            {method === "capex"
              ? `💰 ${t("job.form.sum_bm_capex")}`
              : method === "gr"
                ? `📦 ${t("job.form.sum_bm_gr")}`
                : method === "mail"
                  ? `📧 ${t("job.form.sum_bm_mail")}`
                  : `🧾 ${t("job.form.sum_bm_general")}`}
          </span>
          <span className="jd-sm-badge">📍 {isNew ? "-" : stageLabel(job, closed, t("job.form.sum_closed"))}</span>
          {closed ? (
            <span className={`jd-sm-badge ${closedKind}`}>{closed}</span>
          ) : (
            <span className="jd-sm-badge warn">{t("job.form.sum_not_closed")}</span>
          )}
        </div>
      </div>
      <div className="jd-sm-grid">
        <div className="jd-sm-cell">
          <div className="jd-sm-k">{t("job.form.sum_group")}</div>
          <div className="jd-sm-v">{job.group || "-"}</div>
        </div>
        <div
          className="jd-sm-cell js-amt"
          title={t("job.form.sum_outstanding_tip", {
            so: out.so.toLocaleString(),
            sr: out.sr.toLocaleString(),
            dr: out.dr.toLocaleString(),
            sx: sxTip,
            ai: out.ai.toLocaleString(),
            re: out.re.toLocaleString(),
          })}
        >
          <div className="jd-sm-k">{t("job.form.sum_outstanding")}</div>
          <div className="jd-sm-v big">{out.value.toLocaleString()}</div>
        </div>
        <div className="jd-sm-cell">
          <div className="jd-sm-k">{t("job.form.sum_owner")}</div>
          <div className="jd-sm-v">{job.owner || "-"}</div>
        </div>
        <div className="jd-sm-cell">
          <div className="jd-sm-k">{t("job.form.sum_status")}</div>
          <div className="jd-sm-v">{job.statusText || "-"}</div>
        </div>
      </div>
    </div>
  );
}
