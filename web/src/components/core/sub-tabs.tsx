import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { cn } from "@/util/cn";
import type { WorkspaceTab } from "@/constants/workspaces";
import { pageOfTab, useDeptView } from "@/features/billing/lib/dept-view";

interface SubTabsProps {
  tabs: WorkspaceTab[];
}

export function SubTabs({ tabs }: SubTabsProps) {
  const { t, i18n } = useTranslation();
  const showZh = i18n.language === "original";
  const { canSeePage } = useDeptView();
  const visible = tabs.filter((tab) => canSeePage(pageOfTab(tab.id === "index" ? (tab.path === "/warehouse" ? "warehouse" : tab.path === "/petty" ? "petty" : tab.id) : tab.id)));

  if (!visible.length) return null;

  return (
    <nav className="sub-tabs sticky top-16 z-40 flex items-center gap-1 overflow-x-auto border-b border-border bg-card px-6 py-[6px] shadow-sub">
      {visible.map((tab) => (
        <NavLink
          key={tab.id}
          to={tab.path}
          className={({ isActive }) =>
            cn(
              "tab-btn shrink-0 rounded-lg px-3.5 py-[7px] text-[13px] font-medium whitespace-nowrap transition-colors",
              isActive
                ? "active bg-primary text-primary-foreground"
                : "bg-transparent text-muted-foreground hover:bg-background hover:text-foreground",
            )
          }
        >
          {tab.icon} {t(tab.titleKey)}{" "}
          {showZh ? <span className="inline-block text-[0.78em] font-normal opacity-70">{t(tab.zhKey)}</span> : null}
        </NavLink>
      ))}
    </nav>
  );
}
