import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import type { StageKey } from "@/constants/stages";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { useSetJobStage } from "@/shared/queries/job.query";
import { cn } from "@/util/cn";

interface JobTimelineProps {
  current: StageKey;
  jobId: string | null;
}

/** Exact port of Testing `JOB_TIMELINE_STEPS` (client/app.js). */
const JOB_TIMELINE_STEPS: Array<{
  key: string;
  stageKey?: StageKey;
  ic: string;
  label: string;
  zh: string;
}> = [
  { key: "QT", stageKey: "QT", ic: "📝", label: "QT", zh: "报价" },
  { key: "SO", stageKey: "SO", ic: "📋", label: "SO/SN", zh: "销售单" },
  { key: "EDITSO", ic: "✏", label: "แก้ไข SO", zh: "修改 SO" },
  { key: "PO", stageKey: "PO", ic: "🛍", label: "PO", zh: "客户订单" },
  { key: "STEP", stageKey: "STEP", ic: "🔧", label: "ติดตั้งงาน", zh: "安装" },
  { key: "FIXWORK", ic: "🛠", label: "รอแก้ไขงาน", zh: "返工" },
  { key: "DELIVERY", ic: "📦", label: "ส่งมอบงาน", zh: "交付" },
  { key: "APPROVE", ic: "✍", label: "อนุมัติ/เซ็นรับ", zh: "签收" },
  { key: "CM", stageKey: "CM", ic: "📄", label: "ใบส่งมอบ", zh: "送货单" },
  { key: "WAITCAPEX", ic: "⏳", label: "รอ Capex/GR", zh: "等待 Capex/GR" },
  { key: "CAPEX", stageKey: "CAPEX", ic: "🛒", label: "Capex/GR/Mail", zh: "投资/收货/邮件" },
  { key: "IVWAIT", ic: "🕓", label: "รอเปิด IV", zh: "等开票" },
  { key: "IV", stageKey: "IV", ic: "🧾", label: "IV", zh: "发票" },
  { key: "BI", stageKey: "BI", ic: "💳", label: "BI", zh: "账单" },
  { key: "PAID", stageKey: "PAID", ic: "✅", label: "RE", zh: "收据" },
  { key: "CLOSE", ic: "🏁", label: "ปิดงาน", zh: "结案" },
];

const MONEY_TL = new Set(["QT", "WAITCAPEX", "CAPEX", "IVWAIT", "IV", "BI", "PAID"]);

export function JobTimeline({ current, jobId }: JobTimelineProps) {
  const { t } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const { watch } = useFormContext<JobFormValues>();
  const setStage = useSetJobStage();

  const orderType = watch("orderType");
  const closeStatus = (watch("closeStatus") || "").trim();
  const steps = ["SX", "SF", "SS"].includes(orderType)
    ? JOB_TIMELINE_STEPS.filter((s) => !(MONEY_TL.has(s.key) || (orderType === "SX" && s.key === "PO")))
    : JOB_TIMELINE_STEPS;

  const currentIdx = jobId ? steps.findIndex((s) => s.stageKey === current) : -1;

  const heading = t("job.timeline");
  const sep = heading.indexOf(" · ");

  return (
    <section className="jd-card">
      <div className="jd-card-h">
        <span className="jd-ic">🧭</span>{" "}
        {sep >= 0 ? (
          <>
            {heading.slice(0, sep)} <span className="zh-inline">{heading.slice(sep + 3)}</span>
          </>
        ) : (
          heading
        )}
      </div>
      <div className="jd-timeline">
        {steps.map((step, index) => {
          let state: "done" | "current" | "pending" = "pending";
          if (step.key === "CLOSE" && closeStatus) {
            state = "done";
          } else if (currentIdx >= 0) {
            if (index < currentIdx) state = "done";
            else if (index === currentIdx) state = "current";
          }

          return (
            <button
              key={step.key}
              type="button"
              disabled={!jobId || !step.stageKey || setStage.isPending}
              className={cn("jd-tl-step", state)}
              onClick={() => {
                if (!jobId || !step.stageKey) return;
                void setStage.mutateAsync({ id: jobId, stage: step.stageKey }).catch(() => toast.error(tCommon("error")));
              }}
            >
              <div className="jd-tl-dot">{state === "done" ? "✓" : step.ic}</div>
              <div className="jd-tl-label">{step.label}</div>
              <div className="jd-tl-zh">{step.zh}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
