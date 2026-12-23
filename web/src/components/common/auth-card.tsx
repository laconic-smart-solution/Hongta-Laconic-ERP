import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "@/util/cn";

interface AuthCardProps {
  title: string;
  titleZh?: string;
  subtitle: string;
  className?: string;
  children: ReactNode;
}

export function AuthCard({ title, titleZh, subtitle, className, children }: AuthCardProps) {
  const { t } = useTranslation("auth");

  return (
    <div className={cn("w-full max-w-[400px] rounded-xl bg-card px-9 py-10 text-center shadow-login", className)}>
      <div className="mb-7">
        <img
          src="/logo.jpg"
          alt={t("login.title")}
          className="mx-auto mb-3 size-24 rounded-[14px] object-cover shadow-brand"
        />
        <h1 className="mt-2.5 mb-1 text-[22px] font-semibold text-foreground">
          {title}
          {titleZh && titleZh !== title ? (
            <span className="zh ml-1 text-[0.85em] font-medium text-muted-foreground">{titleZh}</span>
          ) : null}
        </h1>
        <p className="m-0 text-[13px] text-muted-foreground">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}
