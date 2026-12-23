import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useHeaderModals } from "@/features/ops/lib/header-modals";
import { isQtApprover } from "@/features/ops/lib/qt-approver";
import { useSession } from "@/shared/queries/auth.query";
import { useProfileUser } from "@/shared/queries/store.query";

const DISMISS_KEY = "signNudgeDismissed";

export function SignNudge() {
  const { t } = useTranslation("ops");
  const openSignature = useHeaderModals((s) => s.openSignature);
  const { data: session } = useSession();
  const { data: profile } = useProfileUser();
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  const signature = String((profile?.profile as Record<string, unknown> | undefined)?.signatureUrl ?? "").trim();
  if (hidden) return null;
  if (!isQtApprover(session?.email)) return null;
  if (signature) return null;

  return (
    <div className="sign-nudge" id="sign-nudge">
      <span>✍ {t("chrome.sign_nudge")}</span>
      <button
        type="button"
        className="sign-nudge-go"
        onClick={() => {
          setHidden(true);
          openSignature();
        }}
      >
        {t("chrome.sign_now")}
      </button>
      <button
        type="button"
        className="sign-nudge-later"
        onClick={() => {
          try {
            sessionStorage.setItem(DISMISS_KEY, "1");
          } catch {
            /* ignore */
          }
          setHidden(true);
        }}
      >
        {t("chrome.sign_later")}
      </button>
    </div>
  );
}
