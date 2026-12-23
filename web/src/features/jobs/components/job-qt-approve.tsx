import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { JobFormValues } from "@/features/jobs/job-form-schema";

export function JobQtApprove() {
  const { t } = useTranslation("billing");
  const { watch, setValue } = useFormContext<JobFormValues>();
  const approved = watch("qtApproved");
  const at = watch("qtApprovedAt");

  return (
    <section id="sec-qt-approve" className="rounded-[12px] border border-success/30 bg-success/5 p-3">
      <div className="jd-card-h">✅ {t("job.form.qt_approve_title")}</div>
      {approved ? (
        <p className="mb-2 text-[12.5px] text-success">
          {t("job.form.qt_approved")} {at}
        </p>
      ) : (
        <p className="mb-2 text-[12.5px] text-muted-foreground">{t("job.form.qt_not_approved")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          className="bg-success text-success-foreground hover:bg-success/90"
          onClick={() => {
            setValue("qtApproved", true);
            setValue("qtApprovedAt", new Date().toISOString().slice(0, 16).replace("T", " "));
            toast.success(t("job.approved"));
          }}
        >
          ✅ {t("job.form.qt_approve_btn")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setValue("qtApproved", false);
            setValue("qtApprovedAt", "");
          }}
        >
          ↺ {t("job.form.qt_revoke")}
        </Button>
      </div>
    </section>
  );
}
