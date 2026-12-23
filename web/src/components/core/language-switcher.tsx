import { useTranslation } from "react-i18next";

import { i18n } from "@/app/config/i18n";
import { APP_LOCALES, type AppLocale } from "@/constants/locales";
import { useUiStore } from "@/shared/stores/ui-store";
import { cn } from "@/util/cn";

const LABELS: Record<AppLocale, string> = {
  original: "Original",
  th: "TH",
  zh: "中文",
  en: "EN",
};

export function LanguageSwitcher() {
  const { t } = useTranslation("common");
  const locale = useUiStore((state) => state.locale);
  const setLocale = useUiStore((state) => state.setLocale);

  function onChange(next: AppLocale) {
    setLocale(next);
    void i18n.changeLanguage(next);
  }

  return (
    <div className="flex items-center gap-0.5" aria-label={t("language")}>
      {APP_LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => onChange(code)}
          className={cn(
            "rounded-md px-2 py-1 text-[11px] font-semibold",
            locale === code ? "bg-primary text-primary-foreground" : "text-current opacity-70 hover:opacity-100",
          )}
        >
          {LABELS[code]}
        </button>
      ))}
    </div>
  );
}
