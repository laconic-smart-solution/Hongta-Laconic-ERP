import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useHeaderModals } from "@/features/ops/lib/header-modals";
import { useLogout } from "@/shared/queries/auth.query";
import type { SessionUser } from "@/shared/services/auth.service";

interface UserMenuProps {
  user: SessionUser;
}

export function UserMenu({ user }: UserMenuProps) {
  const { t, i18n } = useTranslation("nav");
  const showZh = i18n.language === "original";
  const navigate = useNavigate();
  const logout = useLogout();
  const openReport = useHeaderModals((s) => s.openReport);
  const openOps = useHeaderModals((s) => s.openOps);
  const openSignature = useHeaderModals((s) => s.openSignature);
  const initial = user.displayName.slice(0, 1).toUpperCase();

  async function onLogout() {
    await logout.mutateAsync();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <button type="button" onClick={openReport} className="hdr-btn hdr-btn-report" title={t("actions.report")}>
        🆘 {t("actions.report")}
        {showZh ? <small className="ml-1 inline-block text-[0.78em] font-normal opacity-70">{t("actions.report_zh")}</small> : null}
      </button>
      <button type="button" onClick={openOps} className="hdr-btn hdr-btn-ops" title={t("actions.ops")}>
        🗣 {t("actions.ops")}
        {showZh ? <small className="ml-1 inline-block text-[0.78em] font-normal opacity-70">{t("actions.ops_zh")}</small> : null}
      </button>
      <button type="button" className="relative size-10 rounded-full bg-background text-lg" aria-label="notifications">
        🔔
        <span className="absolute top-1 right-1 min-w-4 rounded-[10px] bg-destructive px-1 py-px text-center text-[9px] font-bold text-destructive-foreground">
          0
        </span>
      </button>
      <div className="flex items-center gap-2">
        <Avatar className="size-8">
          <AvatarFallback>{initial}</AvatarFallback>
        </Avatar>
        <span className="text-[13px] font-medium">
          {user.displayName}
          {user.department ? ` (${user.department})` : ""}
        </span>
        <button type="button" onClick={openSignature} className="hdr-btn hdr-btn-sig" title={t("actions.signature")}>
          ✍ {t("actions.signature")}
          {showZh ? <small className="ml-1 inline-block text-[0.78em] font-normal opacity-70">{t("actions.signature_zh")}</small> : null}
        </button>
        <button
          type="button"
          className="hdr-btn hdr-btn-pw"
          title={t("actions.password")}
          onClick={() => navigate("/change-password")}
        >
          🔑 {t("actions.password")}
          {showZh ? <small className="ml-1 inline-block text-[0.78em] font-normal opacity-70">{t("actions.password_zh")}</small> : null}
        </button>
        <button type="button" className="px-2 py-1 text-xs text-muted-foreground hover:text-destructive" onClick={() => void onLogout()}>
          {t("actions.logout")}
        </button>
      </div>
    </div>
  );
}
