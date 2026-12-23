import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { JobTextField } from "@/features/jobs/components/job-text-field";
import { calcVat } from "@/features/jobs/job-form-map";
import type { JobFormValues } from "@/features/jobs/job-form-schema";

export function JobPriceBreakdown() {
  const { t } = useTranslation("billing");
  const { watch, setValue } = useFormContext<JobFormValues>();
  const noVat = watch("noVat");
  const orderType = watch("orderType");
  const qtGross = watch("qtGross");
  const qtDiscount = watch("qtDiscount");
  const priceFinal = watch("priceFinal");
  const amount = watch("amount");
  const skipVat = noVat || orderType === "SN" || orderType === "SF" || orderType === "SS";

  return (
    <section id="price-breakdown-wrap" className="rounded-[12px] border border-border bg-muted p-3">
      <div className="jd-card-h">🧾 {t("job.form.price_title")}</div>
      <div className="grid gap-2 sm:grid-cols-2">
        <JobTextField name="priceGross" label={t("job.form.price_gross")} type="number" />
        <JobTextField name="priceDiscount" label={t("job.form.price_discount")} type="number" />
        <JobTextField name="priceVat" label={t("job.form.price_vat")} type="number" />
        <JobTextField name="priceFinal" label={t("job.form.price_final")} type="number" />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const money = calcVat(qtGross, qtDiscount, skipVat);
            setValue("priceGross", qtGross);
            setValue("priceDiscount", qtDiscount);
            setValue("priceVat", money.vat);
            setValue("priceFinal", money.amount);
          }}
        >
          ↧ {t("job.form.price_from_qt")}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setValue("amount", Number(priceFinal) || 0)}>
          ↧ {t("job.form.price_use_final")}
        </Button>
      </div>
      {Math.abs((Number(priceFinal) || 0) - (Number(amount) || 0)) > 0.01 ? (
        <p className="mt-2 text-[12px] font-bold text-warning">{t("job.form.price_mismatch")}</p>
      ) : null}
    </section>
  );
}
