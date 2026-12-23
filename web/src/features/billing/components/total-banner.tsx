import { useTranslation } from "react-i18next";


interface TotalBannerProps {
  openCount: number;
  openAmount: number;
  closedCount: number;
}

export function TotalBanner({ openCount, openAmount, closedCount }: TotalBannerProps) {
  const { t } = useTranslation("billing");

  return (
    <div className="sys-total-banner mt-8 mb-4 flex flex-wrap items-center gap-4 rounded-[14px] px-5 py-[13px]">
      <span className="text-[30px] leading-none">🏢</span>
      <div className="min-w-[180px] flex-1">
        <div className="sys-title text-[13.5px] font-extrabold">{t("dashboard.sys_title")}</div>
        <div className="text-[11px] text-muted-foreground">{t("dashboard.sys_sub")}</div>
      </div>
      <div className="text-right">
        <div className="text-[32px] leading-none font-black text-foreground">
          {openCount.toLocaleString()}
          <span className="text-sm font-semibold text-muted-foreground"> {t("dashboard.sys_unit")}</span>
        </div>
        <div className="sys-amt text-[13px] font-semibold">฿{openAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
      </div>
      <div className="sys-rule pl-4 text-right">
        <div className="sys-closed text-[11px]">{t("dashboard.sys_closed")}</div>
        <div className="sys-closed-val text-lg font-bold">{closedCount.toLocaleString()}</div>
      </div>
    </div>
  );
}
