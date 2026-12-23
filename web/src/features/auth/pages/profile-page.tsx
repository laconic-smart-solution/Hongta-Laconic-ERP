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
import { DEPARTMENTS, POSITIONS } from "@/constants/departments";
import { useLogout, useSaveProfile, useSession } from "@/shared/queries/auth.query";

const profileSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  nickname: z.string().min(1),
  phone: z.string(),
  department: z.string().min(1),
  position: z.string().min(1),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const fieldClass =
  "h-auto rounded-[9px] px-3 py-[11px] text-[15px] focus-visible:border-primary focus-visible:ring-primary/20";

export function ProfilePage() {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const { data: session, isLoading } = useSession();
  const saveProfile = useSaveProfile();
  const logout = useLogout();

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      nickname: "",
      phone: "",
      department: "",
      position: "",
    },
  });

  if (isLoading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (session.mustChangePassword) return <Navigate to="/change-password" replace />;
  if (session.pendingApproval && !session.needsProfile) {
    return <Navigate to="/pending-approval" replace />;
  }

  async function onSubmit(values: ProfileFormValues) {
    const next = await saveProfile.mutateAsync({
      firstName: values.firstName,
      lastName: values.lastName,
      nickname: values.nickname,
      phone: values.phone,
      department: values.department,
      position: values.position,
    });
    if (next.pendingApproval) {
      navigate("/pending-approval", { replace: true });
      return;
    }
    navigate("/billing/dashboard", { replace: true });
  }

  return (
    <AuthCard
      className="max-w-[480px]"
      title={t("profile.title")}
      titleZh={t("profile.title_zh")}
      subtitle={t("profile.subtitle")}
    >
      <div className="mb-2 rounded-md bg-muted px-2 py-2 text-left text-[12px] text-muted-foreground">
        <b className="text-foreground">{t("profile.email")}:</b> {session.email}
      </div>
      <Form {...form}>
        <form className="flex flex-col gap-1.5 text-left" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="grid gap-2 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="firstName"
              render={({ field }) => (
                <FormItem className="gap-1">
                  <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">
                    {t("profile.first_name")} <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input className={fieldClass} placeholder={t("profile.ph_first")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="lastName"
              render={({ field }) => (
                <FormItem className="gap-1">
                  <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">
                    {t("profile.last_name")} <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input className={fieldClass} placeholder={t("profile.ph_last")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="nickname"
            render={({ field }) => (
              <FormItem className="gap-1">
                <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">
                  {t("profile.nickname")} <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input className={fieldClass} placeholder={t("profile.ph_nick")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem className="gap-1">
                <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">
                  📞 {t("profile.phone")}{" "}
                  <span className="font-normal text-muted-foreground">({t("profile.phone_hint")})</span>
                </FormLabel>
                <FormControl>
                  <Input className={fieldClass} placeholder={t("profile.ph_phone")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="department"
              render={({ field }) => (
                <FormItem className="gap-1">
                  <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">
                    {t("profile.department")} <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <select className={fieldClass + " w-full border border-input bg-card"} {...field}>
                      <option value="">{t("profile.ph_dept")}</option>
                      {DEPARTMENTS.map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="position"
              render={({ field }) => (
                <FormItem className="gap-1">
                  <FormLabel className="mt-2 text-[12.5px] font-semibold text-muted-foreground">
                    {t("profile.position")} <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <select className={fieldClass + " w-full border border-input bg-card"} {...field}>
                      <option value="">{t("profile.ph_pos")}</option>
                      {POSITIONS.map((value) => (
                        <option key={value} value={value}>
                          {t(`profile.pos_${value}`)}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <Button
            type="submit"
            disabled={saveProfile.isPending}
            className="mt-4 h-auto w-full rounded-[9px] py-[13px] text-[15.5px] font-bold"
          >
            {t("profile.submit")}
          </Button>
        </form>
      </Form>
      <button
        type="button"
        className="mt-2 w-full text-[12.5px] font-semibold text-muted-foreground underline"
        onClick={() => logout.mutate(undefined, { onSettled: () => navigate("/login", { replace: true }) })}
      >
        {t("profile.cancel")}
      </button>
    </AuthCard>
  );
}
