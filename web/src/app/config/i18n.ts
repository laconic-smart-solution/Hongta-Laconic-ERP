import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import type { AppLocale } from "@/constants/locales";
import { APP_LOCALES } from "@/constants/locales";
import enAuth from "@/locales/en/auth.json";
import enBilling from "@/locales/en/billing.json";
import enCommon from "@/locales/en/common.json";
import enNav from "@/locales/en/nav.json";
import enOps from "@/locales/en/ops.json";
import originalAuth from "@/locales/original/auth.json";
import originalBilling from "@/locales/original/billing.json";
import originalCommon from "@/locales/original/common.json";
import originalNav from "@/locales/original/nav.json";
import originalOps from "@/locales/original/ops.json";
import thAuth from "@/locales/th/auth.json";
import thBilling from "@/locales/th/billing.json";
import thCommon from "@/locales/th/common.json";
import thNav from "@/locales/th/nav.json";
import thOps from "@/locales/th/ops.json";
import zhAuth from "@/locales/zh/auth.json";
import zhBilling from "@/locales/zh/billing.json";
import zhCommon from "@/locales/zh/common.json";
import zhNav from "@/locales/zh/nav.json";
import zhOps from "@/locales/zh/ops.json";

const LOCALE_KEY = "hongta.locale";

function initialLocale(): AppLocale {
  if (typeof window === "undefined") return "original";
  const stored = window.localStorage.getItem(LOCALE_KEY);
  if (stored && (APP_LOCALES as readonly string[]).includes(stored)) {
    return stored as AppLocale;
  }
  return "original";
}

void i18n.use(initReactI18next).init({
  lng: initialLocale(),
  fallbackLng: "original",
  ns: ["common", "auth", "nav", "billing", "ops"],
  defaultNS: "common",
  interpolation: { escapeValue: false },
  resources: {
    original: { common: originalCommon, auth: originalAuth, nav: originalNav, billing: originalBilling, ops: originalOps },
    en: { common: enCommon, auth: enAuth, nav: enNav, billing: enBilling, ops: enOps },
    th: { common: thCommon, auth: thAuth, nav: thNav, billing: thBilling, ops: thOps },
    zh: { common: zhCommon, auth: zhAuth, nav: zhNav, billing: zhBilling, ops: zhOps },
  },
});

export { i18n };
