import { useTranslation } from "react-i18next";

import { LanguageSwitcher } from "@/components/core/language-switcher";
import { SubTabs } from "@/components/core/sub-tabs";
import { UserMenu } from "@/components/core/user-menu";
import { UtilityNav } from "@/components/core/utility-nav";
import { WorkspaceSwitcher } from "@/components/core/workspace-switcher";
import type { WorkspaceConfig } from "@/constants/workspaces";
import type { SessionUser } from "@/shared/services/auth.service";

interface AppHeaderProps {
  user: SessionUser;
  workspace?: WorkspaceConfig;
}

export function AppHeader({ user, workspace }: AppHeaderProps) {
  const { t, i18n } = useTranslation("common");
  const showZh = i18n.language === "original";

  return (
    <>
      <header className="top-header sticky top-0 z-50 flex flex-nowrap items-center gap-4 overflow-x-auto border-b border-border bg-card px-6 py-2.5 shadow-app [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="page-meta flex shrink-0 items-center gap-2.5">
          <img src="/logo.jpg" alt="HONGTA" className="size-[38px] rounded-[10px] object-cover" />
          <div className="leading-tight">
            <div className="page-title text-[15px] font-bold text-primary">
              {t("app_name")}
              {showZh ? <span className="text-[0.85em] font-medium text-muted-foreground"> {t("app_name_zh")}</span> : null}
            </div>
            <div className="page-sub mt-0.5 text-[11px] text-muted-foreground">{t("app_subtitle")}</div>
          </div>
        </div>
        <WorkspaceSwitcher activeId={workspace?.id} />
        <UtilityNav />
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <LanguageSwitcher />
          <UserMenu user={user} />
        </div>
      </header>
      {workspace ? <SubTabs tabs={workspace.tabs} /> : null}
    </>
  );
}
