import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { JobFileCenter } from "@/features/jobs/components/job-file-center";
import { JobFoldBar, loadJobSectionPrefs, type JobSectionPrefs } from "@/features/jobs/components/job-fold-bar";
import { JobInfoForm } from "@/features/jobs/components/job-info-form";
import { JobJumpBar } from "@/features/jobs/components/job-jump-bar";
import { JobModalFooter } from "@/features/jobs/components/job-modal-footer";
import { JobOwners } from "@/features/jobs/components/job-owners";
import { JobSummaryCard } from "@/features/jobs/components/job-summary-card";
import { JobTimeline } from "@/features/jobs/components/job-timeline";
import { formToJob, jobToForm, NEW_JOB_ID } from "@/features/jobs/job-form-map";
import { jobFormSchema, type JobFormValues } from "@/features/jobs/job-form-schema";
import { useCancelJob, useDeleteJob, useJob, usePinJob, useSaveJob } from "@/shared/queries/job.query";
import { emptyJob } from "@/shared/services/job.service";
import { useUiStore } from "@/shared/stores/ui-store";
import { cn } from "@/util/cn";

function SplitModalTitle({ text }: { text: string }) {
  const sep = text.indexOf(" · ");
  if (sep < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, sep)} <span className="zh text-[0.78em] font-medium text-muted-foreground">{text.slice(sep + 3)}</span>
    </>
  );
}

export function JobModal() {
  const { t } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const openJobId = useUiStore((state) => state.openJobId);
  const draftOrderType = useUiStore((state) => state.draftOrderType);
  const expandedJob = useUiStore((state) => state.expandedJob);
  const closeJob = useUiStore((state) => state.closeJob);
  const toggleExpandedJob = useUiStore((state) => state.toggleExpandedJob);
  const isNew = openJobId === NEW_JOB_ID;
  const { data: loaded, isLoading } = useJob(openJobId);
  const saveJob = useSaveJob();
  const deleteJob = useDeleteJob();
  const cancelJob = useCancelJob();
  const pin = usePinJob();
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [sectionPrefs, setSectionPrefs] = useState<JobSectionPrefs>(() => loadJobSectionPrefs());

  const source = useMemo(() => {
    if (isNew) return emptyJob(draftOrderType);
    return loaded ?? null;
  }, [draftOrderType, isNew, loaded]);

  const form = useForm<JobFormValues>({
    resolver: zodResolver(jobFormSchema),
    defaultValues: jobToForm(emptyJob()),
  });

  useEffect(() => {
    if (source) {
      form.reset(jobToForm(source));
      setSectionsOpen(false);
    }
  }, [form, source]);

  const watched = form.watch();

  async function onSubmit(values: JobFormValues) {
    if (!source) return;
    try {
      const saved = await saveJob.mutateAsync(formToJob(values, source));
      toast.success(t("job.saved"));
      if (isNew) useUiStore.setState({ openJobId: saved.id });
    } catch {
      toast.error(tCommon("error"));
    }
  }

  return (
    <Dialog open={Boolean(openJobId)} onOpenChange={(open) => !open && closeJob()}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "flex flex-col gap-0 overflow-hidden border-0 p-0 sm:max-w-none",
          expandedJob
            ? "h-[100dvh] w-[100vw] max-h-[100dvh] max-w-none rounded-none"
            : "top-[30px] max-h-[calc(100dvh-60px)] w-[min(720px,calc(100%-2rem))] max-w-none translate-y-0 rounded-[10px]",
        )}
      >
        <DialogHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-4 text-left">
          <DialogTitle className="text-[18px] font-bold">
            <SplitModalTitle text={isNew ? t("job.new_title") : t("job.title")} />
          </DialogTitle>
          <DialogDescription className="sr-only">
            {isNew
              ? t("job.new_sub")
              : source
                ? `${source.qtNo || source.soNo || source.code} · ${source.customerName || "—"}`
                : t("job.subtitle")}
          </DialogDescription>
          <div className="flex items-center gap-1.5">
            {!isNew && source?.id ? (
              <button
                type="button"
                className="modal-expand"
                disabled={pin.isPending}
                onClick={() =>
                  pin
                    .mutateAsync({ id: source.id, pinFlag: "Y", pinNote: "pinned" })
                    .then(() => toast.success(t("job.pinned")))
                    .catch(() => toast.error(tCommon("error")))
                }
              >
                {t("job.pin")}
              </button>
            ) : null}
            <button type="button" className="modal-expand" onClick={toggleExpandedJob}>
              ⛶ {expandedJob ? t("job.collapse") : t("job.expand")}
            </button>
            <button type="button" className="modal-close-x" aria-label={t("job.close")} onClick={closeJob}>
              &times;
            </button>
          </div>
        </DialogHeader>

        <div className="jd-bar">
          <div className="jd-jumpbar">
            <JobJumpBar />
          </div>
          <JobModalFooter
            isNew={isNew}
            hasSo={Boolean(watched.soNo?.trim())}
            saving={saveJob.isPending}
            deleting={deleteJob.isPending}
            onCancel={closeJob}
            onPrint={() => {
              window.print();
              toast.message(t("job.print"));
            }}
            onReturn={async () => {
              if (!source?.id || isNew) return;
              try {
                await cancelJob.mutateAsync(source.id);
                toast.success(t("job.returned"));
                closeJob();
              } catch {
                toast.error(tCommon("error"));
              }
            }}
            onDelete={async () => {
              if (isNew || !source?.id) {
                closeJob();
                return;
              }
              if (!window.confirm(t("job.delete_confirm"))) return;
              try {
                await deleteJob.mutateAsync(source.id);
                toast.success(t("job.deleted"));
                closeJob();
              } catch {
                toast.error(tCommon("error"));
              }
            }}
            onRequestSo={async () => {
              if (isNew || !source?.id) {
                toast.error("กรุณาบันทึก QT ก่อนขอเปิด SO · 请先保存QT");
                return;
              }
              const vals = form.getValues();
              if (vals.soNo?.trim()) {
                toast.info("ใบนี้มีเลข SO แล้ว · 此单已有SO号");
                document.getElementById("sec-so")?.scrollIntoView({ behavior: "smooth", block: "start" });
                return;
              }
              if (!vals.qtApproved) {
                toast.error("⚠ รอผู้จัดการ/เจ้านายอนุมัติ QT ก่อน · 等批准QT后再申请开SO");
                document.getElementById("sec-qt")?.scrollIntoView({ behavior: "smooth", block: "start" });
                return;
              }
              const missing: string[] = [];
              if (!vals.designUrl?.trim()) missing.push("แบบ·设计图");
              if (vals.optPo && !vals.poNo?.trim()) missing.push("PO");
              if (missing.length > 0) {
                toast.warning(`ยังขาดเอกสาร: ${missing.join(", ")} — กรุณาแนบหรือกรอกในส่วน SO · 缺少: ${missing.join(", ")}`);
                document.getElementById("sec-so")?.scrollIntoView({ behavior: "smooth", block: "start" });
                return;
              }
              try {
                await saveJob.mutateAsync(formToJob(vals, source));
                toast.success("✅ บันทึกและส่งคำขอเปิด SO แล้ว · 已申请开SO");
                document.getElementById("sec-so")?.scrollIntoView({ behavior: "smooth", block: "start" });
              } catch {
                toast.error(tCommon("error"));
              }
            }}
          />
        </div>

        <div className="jd-body min-h-0 flex-1 overflow-y-auto px-5 py-[18px]">
          {isLoading && !isNew ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{tCommon("loading")}</p>
          ) : !source && !isNew ? (
            <p className="py-8 text-center text-sm text-destructive">{t("job.not_found")}</p>
          ) : (
            <FormProvider {...form}>
              <form id="job-form" onSubmit={form.handleSubmit(onSubmit)}>
                <JobSummaryCard
                  isNew={isNew}
                  job={{
                    ...(source ?? emptyJob()),
                    customerName: watched.customerName,
                    customerCode: watched.customerCode,
                    branch: watched.branch,
                    group: watched.group,
                    qtNo: watched.qtNo,
                    soNo: watched.soNo,
                    owner: watched.owner,
                    amount: Number(watched.amount) || 0,
                    closeStatus: watched.closeStatus,
                    optCapex: watched.optCapex,
                    aiAmount: Number(watched.aiAmount) || 0,
                    aiPaid: Number(watched.aiPaid) || 0,
                    rePaid: Number(watched.rePaid) || 0,
                  }}
                />
                <JobFoldBar
                  open={sectionsOpen}
                  onToggle={() => setSectionsOpen((value) => !value)}
                  prefs={sectionPrefs}
                  onSavePrefs={setSectionPrefs}
                />
                <JobTimeline jobId={isNew ? null : source?.id ?? null} current={source?.currentStage ?? "QT"} />
                <JobFileCenter />
                {!isNew ? (
                  <JobOwners
                    orderId={source?.orderId ? String(source.orderId) : source?.id}
                    stageCode={source?.currentStage ?? "QT"}
                  />
                ) : null}
                <JobInfoForm
                  key={openJobId}
                  tracker={source?.tracker}
                  expanded={sectionsOpen}
                  sectionPrefs={sectionPrefs}
                />
              </form>
            </FormProvider>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
