import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { JobTextField } from "@/features/jobs/components/job-text-field";
import type { JobFormValues } from "@/features/jobs/job-form-schema";

const STAGES = [
  { value: "QT", key: "stage_qt" },
  { value: "PO", key: "stage_po" },
  { value: "SO", key: "stage_so" },
  { value: "STEP", key: "stage_step" },
  { value: "IV", key: "stage_iv" },
  { value: "BI", key: "stage_bi" },
  { value: "PAID", key: "stage_paid" },
] as const;

const CAUSES = [
  { value: "รอ PO จากลูกค้า", key: "cause_wait_po" },
  { value: "เอกสารไม่ครบ/ผิด", key: "cause_docs" },
  { value: "ลูกค้าผัดผ่อนการจ่าย", key: "cause_payment" },
  { value: "รอข้อมูลจากลูกค้า", key: "cause_info" },
  { value: "แก้งาน/ปัญหาคุณภาพ", key: "cause_quality" },
  { value: "ปัญหาอื่นๆ", key: "cause_other" },
] as const;

/** Testing `🏁 ปิดงาน & หมายเหตุ 结案 & 备注` (inside the `close` fold). */
export function JobCloseCard() {
  const { register } = useFormContext<JobFormValues>();

  return (
    <section className="jd-card">
      <div className="jd-card-h">
        <span className="jd-ic">🏁</span> ปิดงาน &amp; หมายเหตุ <span className="zh-inline">结案 &amp; 备注</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="closeStatus">
            สถานะปิดงาน · 结案状态 <small className="font-normal text-muted-foreground">(🔒 ระบบรันอัตโนมัติ · 自动)</small>
          </label>
          <select id="closeStatus" className={FILTER_SELECT_CLASS} {...register("closeStatus")}>
            <option value="">- ยังไม่ปิดงาน · 未结案 -</option>
            <option value="รับชำระเรียบร้อย">รับชำระเรียบร้อย · 已收款结案</option>
            <option value="ยกเลิก">ยกเลิก · 已取消</option>
            <option value="ลดหนี้">ลดหนี้ · 已减债</option>
            <option value="หนี้เสีย">หนี้เสีย · 坏账</option>
          </select>
        </div>
        <div>
          <label>
            วันที่ปิดสถานะ · 结案日期 <small className="font-normal text-muted-foreground">(🔒 อัตโนมัติ)</small>
          </label>
          <input type="date" readOnly />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="notes">หมายเหตุงาน · 工作备注</label>
          <textarea
            id="notes"
            rows={2}
            placeholder="รายละเอียดเพิ่มเติม · 补充说明"
            {...register("notes")}
          />
        </div>
      </div>
    </section>
  );
}

/** Testing collapsible `▸ 🚩 เหตุการณ์พิเศษ / ติดปัญหา` — always visible at the bottom even when folds are collapsed. */
export function JobIssueBanner() {
  const { t } = useTranslation("billing");
  const { register, watch } = useFormContext<JobFormValues>();
  const issue = watch("issue");
  const issueCause = watch("issueCause");
  const hasIssue = Boolean(issue?.trim() || issueCause?.trim());
  const [issueOpen, setIssueOpen] = useState(hasIssue);

  return (
    <section className="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] p-3">
      <button
        type="button"
        onClick={() => setIssueOpen((v) => !v)}
        className="flex w-full cursor-pointer flex-wrap items-center gap-2 border-0 bg-transparent p-0 text-left"
      >
        <span className="text-[12px] text-[#b91c1c]">{issueOpen ? "▾" : "▸"}</span>
        <span className="text-[13px] font-extrabold text-[#b91c1c]">
          🚩 เหตุการณ์พิเศษ / ติดปัญหา <span className="zh-inline">特殊事件/问题</span>
        </span>
        <span className="ml-auto text-[11.5px] font-semibold text-[#64748b]">
          {hasIssue ? `⚠ ${issueCause || issue}` : "— ไม่มีปัญหา·无问题 (กดเปิดเพื่อแจ้ง·点开报问题)"}
        </span>
      </button>

      {issueOpen ? (
        <div className="mt-3 grid gap-2 border-t border-dashed border-[#fecaca] pt-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <label className="text-[12px]" htmlFor="issueStage">
              🎯 {t("job.form.issue_stage")}
            </label>
            <select id="issueStage" className={FILTER_SELECT_CLASS} {...register("issueStage")}>
              <option value="">{t("job.form.issue_stage_ph")}</option>
              {STAGES.map((item) => (
                <option key={item.value} value={item.value}>
                  {t(`job.form.${item.key}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1">
            <label className="text-[12px]" htmlFor="issueCause">
              ⚡ {t("job.form.issue_cause")}
            </label>
            <select id="issueCause" className={FILTER_SELECT_CLASS} {...register("issueCause")}>
              <option value="">{t("job.form.issue_cause_ph")}</option>
              {CAUSES.map((item) => (
                <option key={item.value} value={item.value}>
                  {t(`job.form.${item.key}`)}
                </option>
              ))}
            </select>
          </div>
          <JobTextField name="issue" label={`📝 ${t("job.form.issue_detail")}`} />
          <JobTextField name="issueOwner" label={`🙋 ${t("job.form.issue_owner")}`} />
          <JobTextField name="issueStart" label={`📅 ${t("job.form.issue_start")}`} type="date" />
          <JobTextField name="issueDue" label={`⏰ ${t("job.form.issue_due")}`} type="date" />
          <JobTextField name="issueResult" label={`✅ ${t("job.form.issue_result")}`} className="sm:col-span-2" />
        </div>
      ) : null}
    </section>
  );
}

export function JobIssueDetail() {
  return (
    <div className="flex flex-col gap-3">
      <JobCloseCard />
      <JobIssueBanner />
    </div>
  );
}
