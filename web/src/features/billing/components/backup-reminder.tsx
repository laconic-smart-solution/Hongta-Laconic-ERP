import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { isPaulApprover } from "@/constants/approvers";
import { useLastBackup } from "@/shared/queries/backup.query";
import { useSession } from "@/shared/queries/auth.query";
import { exportMasterBackup } from "@/shared/services/backup.service";
import { useUiStore } from "@/shared/stores/ui-store";

const DAY_MS = 86_400_000;

/** Days since lastBackup, or 999 when never / unreadable — same as Testing checkBackupReminder. */
export function daysSinceBackup(lastBackup: string | null | undefined) {
  if (!lastBackup) return 999;
  const then = new Date(lastBackup).getTime();
  if (!Number.isFinite(then)) return 999;
  return Math.floor((Date.now() - then) / DAY_MS);
}

/**
 * Weekly backup reminder — Testing #backup-reminder.
 * Shows on billing pages for Paul / thanaporn only, when last shared backup is 7+ days ago.
 * "Later" snoozes for this tab session (in-memory, like Testing _backupSnoozed).
 * Download is a client-side XLSX; the settings/backup write is intentionally not ported.
 */
export function BackupReminder() {
  const { t } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const { data: session } = useSession();
  const viewDept = useUiStore((state) => state.viewDept);
  const canBackup = isPaulApprover(session?.email) && !viewDept;
  const { data: lastBackup, isFetched } = useLastBackup(canBackup);
  const [snoozed, setSnoozed] = useState(false);
  const [exportedThisSession, setExportedThisSession] = useState(false);
  const [busy, setBusy] = useState(false);

  const days = daysSinceBackup(exportedThisSession ? new Date().toISOString() : lastBackup);
  const visible = canBackup && isFetched && !snoozed && days >= 7;

  if (!visible) return null;

  const info = lastBackup
    ? t("backup.last", { date: String(lastBackup).slice(0, 10), days })
    : t("backup.never");

  async function onDownload() {
    if (!canBackup) {
      toast.error(t("backup.forbidden"));
      return;
    }
    setBusy(true);
    try {
      await exportMasterBackup();
      toast.success(t("backup.exported"));
      // In-memory hide only — do not write settings/backup (Testing's recordBackup does a setDoc).
      setExportedThisSession(true);
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="backup-reminder mb-[14px] flex flex-wrap items-center gap-3 rounded-[10px] border border-[#fcd34d] bg-[#fffbeb] px-3.5 py-2.5">
      <b className="text-[14px] text-[#92400e]">⏰ {t("backup.title")}</b>
      <span className="text-xs text-[#b45309]">{info}</span>
      <span className="flex-1" />
      <button
        type="button"
        disabled={busy}
        onClick={() => void onDownload()}
        className="rounded-sm bg-[#d97706] px-3.5 py-[7px] text-[13px] font-medium text-white disabled:opacity-50"
      >
        📥 {t("backup.download")}
      </button>
      <button
        type="button"
        onClick={() => setSnoozed(true)}
        className="rounded-sm border border-border bg-card px-[11px] py-[7px] text-[12px] font-medium text-foreground hover:bg-background"
      >
        {t("backup.later")}
      </button>
    </div>
  );
}
