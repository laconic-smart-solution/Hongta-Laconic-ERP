import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface PageHeadProps {
  crumb: string;
  title: ReactNode;
  subtitle: string;
  action?: ReactNode;
  root?: string;
}

export function PageHead({ crumb, title, subtitle, action, root }: PageHeadProps) {
  const { t, i18n } = useTranslation("common");
  const rootLabel = root ?? t("home");
  const zhSplit = i18n.language === "original" && typeof title === "string" ? title.split(" · ") : [title];
  const mainTitle = zhSplit[0];
  const zhTitle = zhSplit.length === 2 ? zhSplit[1] : "";

  return (
    <div className="page-head mb-[18px] flex flex-wrap items-start gap-3.5">
      <div className="min-w-0 flex-1">
        <div className="breadcrumb mb-1 text-[12px] text-muted-foreground">
          {rootLabel} › <b className="font-semibold text-foreground">{crumb}</b>
        </div>
        <h2 className="page-h m-0 text-[22px] leading-tight font-bold text-foreground">
          {mainTitle}
          {zhTitle ? <span className="ml-1.5 text-[0.78em] font-medium text-muted-foreground">{zhTitle}</span> : null}
        </h2>
        {subtitle ? <p className="page-h-sub mt-0.5 text-[13px] text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}
