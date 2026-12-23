import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router-dom";
import { z } from "zod";

import { AuthCard } from "@/components/common/auth-card";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useChangePassword, useLogout, useSession } from "@/shared/queries/auth.query";
import { AuthError } from "@/shared/services/auth.service";

export function PasswordChangePage() {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const { data: session, isLoading } = useSession();
  const changePassword = useChangePassword();
  const logout = useLogout();

  const schema = z
    .object({
      currentPassword: z.string().min(1, t("validation.required")),
      newPassword: z.string().min(8, t("password_change.too_short")),
      confirmPassword: z.string().min(8, t("password_change.too_short")),
    })
    .refine((values) => values.newPassword === values.confirmPassword, {
      message: t("password_change.mismatch"),
      path: ["confirmPassword"],
    });

  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  if (isLoading) return null;
  if (!session) return <Navigate to="/login" replace />;

  async function onSubmit(values: Values) {
    try {
      const next = await changePassword.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      if (next.needsProfile) {
        navigate("/profile", { replace: true });
        return;
      }
      if (next.pendingApproval) {
        navigate("/pending-approval", { replace: true });
        return;
      }
      navigate("/billing/dashboard", { replace: true });
    } catch (error) {
      if (error instanceof AuthError && error.message === "password_too_short") {
        form.setError("newPassword", { message: t("password_change.too_short") });
        return;
      }
      form.setError("currentPassword", { message: t("login.invalid") });
    }
  }

  const fieldClass =
    "h-auto rounded-[9px] px-3 py-[11px] text-[15px] focus-visible:border-primary focus-visible:ring-primary/20";

  const isForced = Boolean(session.mustChangePassword);
  const noteZh = t("password_change.note_zh", { defaultValue: "" });

  function handleBack() {
    if (isForced) {
      logout.mutate(undefined, { onSettled: () => navigate("/login", { replace: true }) });
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/billing/dashboard", { replace: true });
    }
  }

  return (
    <AuthCard
      className="max-w-[440px]"
      title={t(isForced ? "password_change.title" : "password_change.title_voluntary")}
      titleZh={t(isForced ? "password_change.title_zh" : "password_change.title_voluntary_zh")}
      subtitle={t(isForced ? "password_change.subtitle" : "password_change.subtitle_voluntary")}
    >
      <Form {...form}>
        <form className="flex flex-col gap-1.5 text-left" onSubmit={form.handleSubmit(onSubmit)}>
          <FormField
            control={form.control}
            name="currentPassword"
            render={({ field }) => (
              <FormItem className="gap-1">
                <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">
                  {t("password_change.current")}
                </FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    autoComplete="current-password"
                    placeholder={t("password_change.current_placeholder")}
                    className={fieldClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="newPassword"
            render={({ field }) => (
              <FormItem className="gap-1">
                <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">
                  {t("password_change.new")}
                </FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder={t("password_change.new_placeholder")}
                    className={fieldClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem className="gap-1">
                <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">
                  {t("password_change.confirm")}
                </FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder={t("password_change.confirm_placeholder")}
                    className={fieldClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="submit"
            disabled={changePassword.isPending}
            className="mt-4 h-auto w-full rounded-[9px] py-[13px] text-[15.5px] font-bold"
          >
            {t("password_change.submit")}
          </Button>
        </form>
      </Form>
      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          className="text-[12.5px] font-semibold text-primary underline"
          onClick={handleBack}
        >
          {t(isForced ? "password_change.logout" : "password_change.cancel_back")}
        </button>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        {t("password_change.note")}
        {noteZh && (
          <>
            <br />
            <span className="text-muted-foreground/80">{noteZh}</span>
          </>
        )}
      </p>
    </AuthCard>
  );
}
