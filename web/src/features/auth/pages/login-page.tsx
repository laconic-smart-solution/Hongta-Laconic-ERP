import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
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
import { useLogin, useRegister, useSession } from "@/shared/queries/auth.query";
import { AuthError } from "@/shared/services/auth.service";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const fieldInputClass =
  "h-auto rounded-[9px] px-3 py-[11px] text-[15px] focus-visible:border-primary focus-visible:ring-primary/20";

export function LoginPage() {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const login = useLogin();
  const register = useRegister();
  const { data: session, isLoading } = useSession();
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loginError, setLoginError] = useState<string | null>(null);
  const pending = login.isPending || register.isPending;

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  if (isLoading) return null;
  if (session?.mustChangePassword) return <Navigate to="/change-password" replace />;
  if (session?.needsProfile) return <Navigate to="/profile" replace />;
  if (session?.pendingApproval) return <Navigate to="/pending-approval" replace />;
  if (session) return <Navigate to="/billing/dashboard" replace />;

  async function onSubmit(values: LoginFormValues) {
    setLoginError(null);
    try {
      const next = mode === "signup" ? await register.mutateAsync(values) : await login.mutateAsync(values);
      if (next.mustChangePassword) {
        navigate("/change-password", { replace: true });
        return;
      }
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
      const message = t("login.invalid");
      setLoginError(message);
      if (error instanceof AuthError) {
        form.setError("password", { message });
        return;
      }
      form.setError("password", { message });
    }
  }

  return (
    <AuthCard title={t("login.title")} titleZh={t("login.title_zh")} subtitle={t("login.subtitle")}>
      <Form {...form}>
        <form className="flex flex-col gap-2 text-left" onSubmit={form.handleSubmit(onSubmit)}>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="gap-1">
                <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">{t("login.email")}</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="username"
                    placeholder={t("login.email_placeholder")}
                    className={`${fieldInputClass} mt-2`}
                    {...field}
                    onChange={(event) => {
                      setLoginError(null);
                      field.onChange(event);
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem className="gap-1">
                <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">{t("login.password")}</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder={t("login.password_placeholder")}
                      className={`${fieldInputClass} pr-11 mt-2`}
                      {...field}
                      onChange={(event) => {
                        setLoginError(null);
                        field.onChange(event);
                      }}
                    />
                    <button
                      type="button"
                      className="absolute top-1/2 right-1 -translate-y-1/2 px-2 py-1.5 text-[17px] leading-none opacity-55 hover:opacity-100"
                      aria-label={t("login.show_password")}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      👁
                    </button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="submit"
            disabled={pending}
            className="mt-4 h-auto w-full rounded-[9px] py-[13px] text-[15.5px] font-bold"
          >
            {mode === "signup" ? t("login.signup") : t("login.submit")}
          </Button>
        </form>
      </Form>
      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          className="text-[12.5px] font-semibold text-primary underline"
          onClick={() => {
            if (!form.getValues("email").trim()) {
              setLoginError(t("login.forgot_need_email"));
              return;
            }
            setLoginError(t("login.forgot_unavailable"));
          }}
        >
          {t("login.forgot")}
        </button>
        <span className="text-xs text-border">|</span>
        <button
          type="button"
          className="text-[12.5px] font-semibold text-primary underline"
          onClick={() => {
            setLoginError(null);
            setMode((value) => (value === "login" ? "signup" : "login"));
          }}
        >
          {mode === "login" ? t("login.signup") : t("login.submit")}
        </button>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        {t("login.note")}
        <br />
        <span className="text-[0.85em] font-medium">{t("login.note_zh")}</span>
      </p>
      {loginError ? (
        <div
          id="login-err-box"
          role="alert"
          className="mt-3 rounded-[10px] border-[1.5px] border-[#fca5a5] bg-[#fef2f2] px-3 py-2.5 text-left text-[12.5px] leading-[1.6] break-words whitespace-pre-wrap text-[#b91c1c]"
        >
          ❌ {loginError}
        </div>
      ) : null}
    </AuthCard>
  );
}
