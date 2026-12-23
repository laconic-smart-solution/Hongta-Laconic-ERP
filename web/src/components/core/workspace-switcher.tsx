import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { cn } from "@/util/cn";
import { WORKSPACES, workspaceHref, type WorkspaceId } from "@/constants/workspaces";
import { pageOfTab, useDeptView } from "@/features/billing/lib/dept-view";

interface WorkspaceSwitcherProps {
  activeId?: WorkspaceId;
}

export function WorkspaceSwitcher({ activeId }: WorkspaceSwitcherProps) {
  const { t, i18n } = useTranslation();
  const showZh = i18n.language === "original";
  const { canSeePage } = useDeptView();

  return (
    <nav className="ws-tabs ml-auto flex shrink-0 gap-1.5 rounded-[14px] bg-background p-[5px]">
      {WORKSPACES.map((workspace) => {
        const visibleTabs = workspace.tabs.filter((tab) =>
          canSeePage(pageOfTab(tab.id === "index" ? workspace.id : tab.id)),
        );
        if (!visibleTabs.length) return null;
        const isActive = activeId === workspace.id;
        const targetPath =
          visibleTabs.find((tab) => tab.id === workspace.defaultTab)?.path ??
          visibleTabs[0]?.path ??
          workspaceHref(workspace);

        return (
          <NavLink
            key={workspace.id}
            to={targetPath}
            className={cn(
              "ws-btn relative z-10 flex items-center gap-2 rounded-[10px] px-4 py-2 text-left transition-all hover:-translate-y-px hover:bg-card hover:shadow-sm",
              isActive && "active bg-primary shadow-brand hover:bg-primary-dark hover:translate-y-0",
            )}
          >
            <span className={cn("ws-icon text-[22px]", isActive ? "grayscale-0" : "grayscale-[0.3]")}>{workspace.icon}</span>
            <span className="ws-text flex flex-col leading-tight">
              <b className={cn("text-[13px] font-bold", isActive ? "text-primary-foreground" : "text-foreground")}>
                {t(workspace.titleKey)}{" "}
                {showZh ? (
                  <span className={cn("text-[0.85em] font-medium", isActive ? "text-primary-foreground/90" : "text-muted-foreground")}>
                    {t(workspace.zhKey)}
                  </span>
                ) : null}
              </b>
              <small className={cn("text-[10px]", isActive ? "text-primary-foreground/85" : "text-muted-foreground")}>
                {t(workspace.subtitleKey)}
              </small>
            </span>
          </NavLink>
        );
      })}
    </nav>
  );
}
