import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { JobCheckField } from "@/features/jobs/components/job-check-field";
import { JobTextField } from "@/features/jobs/components/job-text-field";
import { NEW_JOB_ID } from "@/features/jobs/job-form-map";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { useAddProdShot, useReleaseProd, useRrCatalog } from "@/shared/queries/rr.query";
import { useUiStore } from "@/shared/stores/ui-store";

export function JobProdPack() {
  const { t } = useTranslation("billing");
  const { register, setValue, watch } = useFormContext<JobFormValues>();
  const jobId = useUiStore((state) => state.openJobId);
  const addShot = useAddProdShot();
  const release = useReleaseProd();
  const catalog = useRrCatalog();
  const qcPassed = watch("qcPassed");
  const hasPhoto = watch("hasPhoto");
  const photoUrl = watch("photoUrl");
  const deliveryDone = watch("deliveryDone");
  const invoiceDone = watch("invoiceDone");

  return (
    <div id="sec-prod" className="flex flex-col gap-2">
      <section className="rounded-[12px] border border-success/40 bg-success/5 p-3">
        <div className="mb-2 text-[13px] font-extrabold text-success">🏭 {t("job.form.prod_release_title")}</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <JobTextField name="startDate" label={`📅 ${t("job.form.start_date")}`} type="date" />
          <JobTextField name="prodNote" label={`📝 ${t("job.form.prod_note")}`} />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2"
          disabled={!jobId || jobId === NEW_JOB_ID || release.isPending}
          onClick={() => {
            if (!jobId || jobId === NEW_JOB_ID) return;
            const productId = catalog.data?.products[0]?.id;
            if (!productId) {
              toast.error(t("job.no_product"));
              return;
            }
            void release.mutateAsync({ projectId: jobId, productId }).then(
              () => toast.success(t("job.release_ok")),
              () => toast.error(t("job.release_fail")),
            );
          }}
        >
          {t("job.release")}
        </Button>
      </section>

      <section id="qc-wrap" className="rounded-[12px] border border-warning/50 bg-warning/10 p-3">
        <div className="jd-card-h">🔍 {t("job.form.qc_title")}</div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={qcPassed ? "outline" : "default"}
            onClick={() => setValue("qcPassed", !qcPassed)}
          >
            {qcPassed ? `↩ ${t("job.form.qc_revoke")}` : `✅ ${t("job.form.qc_pass")}`}
          </Button>
          <span className="text-[12px] font-semibold">
            {qcPassed ? `✅ ${t("job.form.qc_passed_status")}` : `⏳ ${t("job.form.qc_waiting")}`}
          </span>
        </div>
      </section>

      <section className="rounded-[12px] border border-success/40 bg-success/5 p-3">
        <div className="jd-card-h">🖼 {t("job.form.prod_images_title")}</div>
        <textarea
          rows={2}
          className="w-full rounded-md border border-input bg-card px-2 py-1.5 text-[12.5px]"
          placeholder={t("job.form.prod_images_ph")}
          {...register("prodImages")}
        />
      </section>

      <section className="rounded-[12px] border border-info/40 bg-info/10 p-3">
        <JobCheckField name="hasPhoto" className="border-transparent bg-card text-foreground">
          📸 {t("job.form.has_photo")}
        </JobCheckField>
        <p className="mb-2 text-[12px] font-semibold">
          {hasPhoto ? `✅ ${t("job.form.photo_yes")}` : `⚠ ${t("job.form.photo_no")}`}
        </p>
        <JobTextField name="photoUrl" label={`🔗 ${t("job.form.photo_url")}`} />
        <Button
          type="button"
          size="sm"
          className="mt-2"
          disabled={!photoUrl || !jobId || jobId === NEW_JOB_ID || addShot.isPending}
          onClick={() => {
            if (!jobId || !photoUrl) return;
            void addShot.mutateAsync({ projectId: jobId, fileUrl: photoUrl }).then(
              () => toast.success(t("job.shot_ok")),
              () => toast.error(t("job.shot_fail")),
            );
          }}
        >
          {t("job.shot")}
        </Button>
      </section>

      <section className="rounded-[12px] border border-info/50 bg-info/10 p-3">
        <JobCheckField name="deliveryDone" className="border-transparent bg-card text-foreground">
          📦 {t("job.form.delivery_done")}
        </JobCheckField>
        <p className="mb-2 text-[12px] font-semibold">
          {deliveryDone ? `✅ ${t("job.form.delivery_yes")}` : `⚠ ${t("job.form.delivery_no")}`}
        </p>
        <JobTextField name="deliveryUrl" label={`🔗 ${t("job.form.delivery_url")}`} />
        <Button type="button" size="sm" className="mt-2" onClick={() => toast.message(t("job.delivery_mock"))}>
          🧾 {t("job.delivery_mock")}
        </Button>
      </section>

      <section className="rounded-[12px] border border-warning/50 bg-warning/10 p-3">
        <JobCheckField name="invoiceDone" className="border-transparent bg-card text-foreground">
          🧾 {t("job.form.invoice_done")}
        </JobCheckField>
        <p className="mb-2 text-[12px] font-semibold">
          {invoiceDone ? `✅ ${t("job.form.invoice_yes")}` : `⚠ ${t("job.form.invoice_no")}`}
        </p>
        <JobTextField name="invoiceUrl" label={`🔗 ${t("job.form.invoice_url")}`} />
        <div className="mt-2">
          <JobTextField name="otherDocUrl" label={`📎 ${t("job.form.other_doc")}`} />
        </div>
      </section>
    </div>
  );
}
