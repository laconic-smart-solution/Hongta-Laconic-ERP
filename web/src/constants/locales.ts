export const APP_LOCALES = ["original", "th", "zh", "en"] as const;

export type AppLocale = (typeof APP_LOCALES)[number];
