import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { cn } from "@/util/cn";
import { UTILITY_LINKS } from "@/constants/workspaces";
import { useDeptView } from "@/features/billing/lib/dept-view";
import { useStoreDocs } from "@/shared/queries/store.query";

export function UtilityNav() {
  const { t, i18n } = useTranslation();
  const showZh = i18n.language === "original";
  const { canSeePage } = useDeptView();
  const ticketsQ = useStoreDocs("supportTickets");
  const openSupportCount = (ticketsQ.data ?? []).filter(
    (doc) => String(doc.kind ?? "") !== "ops" && (String(doc.status ?? "open").toLowerCase() || "open") === "open",
  ).length;

  return (
    <nav className="util-tabs flex shrink-0 flex-nowrap items-center gap-1.5">
      {UTILITY_LINKS.filter((link) => canSeePage(link.id)).map((link) => (
        <NavLink
          key={link.id}
          to={link.path}
          className={({ isActive }) =>
            cn(
              "util-btn relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium whitespace-nowrap transition-all",
              isActive
                ? "active bg-primary text-primary-foreground shadow-brand"
                : "bg-background text-foreground hover:-translate-y-px hover:bg-card hover:shadow-util",
            )
          }
        >
          <span className="text-lg">{link.icon}</span>
          <span>
            {t(link.titleKey)}
            {showZh ? <small className="ml-1 inline-block text-[0.78em] font-normal opacity-70">{t(link.zhKey)}</small> : null}
          </span>
          {link.id === "support" && openSupportCount > 0 ? (
            <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] leading-4 text-center font-bold">
              {openSupportCount}
            </span>
          ) : null}
        </NavLink>
      ))}
    </nav>
  );
}
