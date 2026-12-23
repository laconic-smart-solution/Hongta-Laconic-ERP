import { useTranslation } from "react-i18next";

interface PagePlaceholderProps {
  title: string;
}

export function PagePlaceholder({ title }: PagePlaceholderProps) {
  const { t } = useTranslation("common");

  return (
    <section className="rounded-[10px] border border-border bg-card p-6 shadow-sm">
      <h1 className="text-[15px] font-bold text-foreground">{title}</h1>
      <p className="mt-2 text-[13px] text-muted-foreground">{t("coming_soon")}</p>
    </section>
  );
}
