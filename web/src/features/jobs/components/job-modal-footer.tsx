import { useTranslation } from "react-i18next";

interface JobModalFooterProps {
  isNew: boolean;
  hasSo?: boolean;
  saving: boolean;
  deleting?: boolean;
  onCancel: () => void;
  onPrint: () => void;
  onReturn: () => void;
  onDelete: () => void;
  onRequestSo?: () => void;
}

/** Testing `.modal-footer` row: [Delete (existing jobs only)] … [.footer-right icon buttons + QT→SO button]. */
export function JobModalFooter({
  isNew,
  hasSo,
  saving,
  deleting,
  onCancel,
  onPrint,
  onReturn,
  onDelete,
  onRequestSo,
}: JobModalFooterProps) {
  const { t } = useTranslation("billing");

  return (
    <>
      {!isNew ? (
        <button type="button" className="jd-btn-danger" disabled={deleting} onClick={onDelete}>
          {t("job.delete")}
        </button>
      ) : null}
      <div className="footer-right">
        <button
          type="button"
          className="btn-ico border-[#93c5fd]! text-[#1d4ed8]"
          title={t("job.print")}
          aria-label={t("job.print")}
          onClick={onPrint}
        >
          🖨
        </button>
        <button
          type="button"
          className="btn-ico border-[#fca5a5]! text-[#b91c1c]"
          title={t("job.return")}
          aria-label={t("job.return")}
          onClick={onReturn}
        >
          ↩️
        </button>
        <button type="button" className="btn-ico" title={t("job.close")} aria-label={t("job.close")} onClick={onCancel}>
          ✕
        </button>
        <button
          type="submit"
          form="job-form"
          className="btn-ico btn-ico-save"
          disabled={saving}
          title={t("job.save")}
          aria-label={t("job.save")}
        >
          💾
        </button>
        {!hasSo ? (
          <button
            type="button"
            disabled={isNew}
            onClick={onRequestSo}
            className={
              isNew
                ? "h-9 cursor-not-allowed whitespace-nowrap rounded-lg border border-[#94a3b8] bg-[#94a3b8] px-3 text-[12.5px] font-bold text-white"
                : "h-9 cursor-pointer whitespace-nowrap rounded-lg border border-[#d97706] bg-[#d97706] px-3 text-[12.5px] font-bold text-white hover:bg-[#b45309]"
            }
            title="QT批准+传完设计图/PO → 申请开SO"
          >
            {isNew ? "📨 ยังไม่บันทึก·先存QT" : "📨 ขอเปิด SO·申请SO"}
          </button>
        ) : null}
      </div>
    </>
  );
}
