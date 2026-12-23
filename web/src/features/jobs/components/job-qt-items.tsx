import { useState } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JobTextField } from "@/features/jobs/components/job-text-field";
import { NEW_JOB_ID } from "@/features/jobs/job-form-map";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import {
  itemRoutingStamp,
  pendingPrintReroute,
  printRerouteBlock,
  type PrintRerouteQtItem,
} from "@/features/jobs/lib/print-reroute";
import { usePrintReroute } from "@/shared/queries/print-reroute.query";
import type { QtItem } from "@/shared/services/job.service";
import { useUiStore } from "@/shared/stores/ui-store";
import { formatBaht } from "@/util/money";

export function JobQtItems() {
  const { t } = useTranslation("billing");
  const openJobId = useUiStore((state) => state.openJobId);
  const { control, register, watch, setValue } = useFormContext<JobFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "qtItems" });
  const items = watch("qtItems");
  const total = (items ?? []).reduce((sum, item) => sum + (Number(item.qty) || 0) * (Number(item.price) || 0), 0);
  const printReroute = usePrintReroute();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function onReroute(index: number) {
    if (!openJobId || openJobId === NEW_JOB_ID) {
      toast.error(t("job.form.print_reroute_save_first"));
      return;
    }
    const item = items?.[index] as QtItem | undefined;
    if (!item) return;
    const blocked = printRerouteBlock(item as PrintRerouteQtItem);
    if (blocked) {
      toast.error(blocked);
      return;
    }
    const diecut = window.confirm(t("job.form.print_reroute_diecut_confirm"));
    const reason = window.prompt(t("job.form.print_reroute_reason_prompt"), "");
    if (reason == null) return;
    if (!reason.trim()) {
      toast.error(t("job.form.print_reroute_reason_required"));
      return;
    }
    if (!window.confirm(t("job.form.print_reroute_confirm"))) return;

    const itemKey = item.id || String(index);
    setBusyId(itemKey);
    try {
      const saved = await printReroute.mutateAsync({
        projectId: openJobId,
        itemId: itemKey,
        body: {
          diecut,
          reason: reason.trim(),
          expectedStamp: itemRoutingStamp(item as PrintRerouteQtItem),
        },
      });
      const nextItems = (saved.qtItems as QtItem[] | undefined) ?? items ?? [];
      setValue("qtItems", nextItems as JobFormValues["qtItems"], { shouldDirty: true });
      toast.success(t("job.form.print_reroute_ok"));
    } catch (err) {
      const message = err instanceof Error ? err.message : t("job.form.print_reroute_fail");
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section id="qt-items-wrap" className="rounded-[12px] border border-success/40 bg-success/5 p-3">
      <div className="mb-2 text-[13px] font-extrabold text-success">📋 {t("job.form.qt_items_title")}</div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            append({ id: `qi-${Date.now()}`, desc: "", size: "", qty: 1, unit: "", price: 0 })
          }
        >
          {t("job.form.qt_items_add")}
        </Button>
        <span className="text-[11.5px] text-muted-foreground">{t("job.form.qt_items_count", { count: fields.length })}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-[12px]">
          <thead>
            <tr className="text-left text-[11px] text-muted-foreground">
              <th className="px-1 py-1">{t("job.form.col_item")}</th>
              <th className="px-1 py-1">{t("job.form.col_size")}</th>
              <th className="px-1 py-1 w-16">{t("job.form.col_qty")}</th>
              <th className="px-1 py-1 w-16">{t("job.form.col_unit")}</th>
              <th className="px-1 py-1 w-24">{t("job.form.col_price")}</th>
              <th className="px-1 py-1 w-24 text-right">{t("job.form.col_total")}</th>
              <th className="px-1 py-1 w-36">{t("job.form.col_route")}</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {fields.map((field, index) => {
              const row = items?.[index] as QtItem | undefined;
              const qty = Number(row?.qty) || 0;
              const price = Number(row?.price) || 0;
              const blocked = printRerouteBlock(row as PrintRerouteQtItem);
              const canReroute = Boolean(row?.outsource?.active) && !blocked;
              const pending = pendingPrintReroute(row as PrintRerouteQtItem);
              const itemKey = row?.id || String(index);
              return (
                <tr key={field.id} className="border-t border-border/60 align-top">
                  <td className="px-1 py-1">
                    <Input className="h-8 text-[12px]" {...register(`qtItems.${index}.desc`)} />
                    {pending ? (
                      <div className="mt-1 text-[10.5px] font-semibold text-warning">
                        {t("job.form.print_reroute_pending_badge")}
                        {row?.printReroute?.reason ? ` · ${row.printReroute.reason}` : ""}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-1 py-1">
                    <Input className="h-8 text-[12px]" {...register(`qtItems.${index}.size`)} />
                  </td>
                  <td className="px-1 py-1">
                    <Input
                      type="number"
                      className="h-8 text-[12px]"
                      {...register(`qtItems.${index}.qty`, { setValueAs: (value) => Number(value) || 0 })}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <Input className="h-8 text-[12px]" {...register(`qtItems.${index}.unit`)} />
                  </td>
                  <td className="px-1 py-1">
                    <Input
                      type="number"
                      className="h-8 text-[12px]"
                      {...register(`qtItems.${index}.price`, { setValueAs: (value) => Number(value) || 0 })}
                    />
                  </td>
                  <td className="px-1 py-1 text-right font-semibold">{formatBaht(qty * price)}</td>
                  <td className="px-1 py-1">
                    {canReroute ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-[11px]"
                        disabled={busyId === itemKey || printReroute.isPending}
                        onClick={() => void onReroute(index)}
                        title={blocked || undefined}
                      >
                        {t("job.form.print_reroute_btn")}
                      </Button>
                    ) : row?.outsource?.active && blocked ? (
                      <span className="text-[10.5px] text-muted-foreground">{blocked}</span>
                    ) : pending ? (
                      <span className="text-[10.5px] text-warning">{t("job.form.print_reroute_to_print")}</span>
                    ) : row?.outsource?.active ? (
                      <span className="text-[10.5px] text-muted-foreground">{t("job.form.print_reroute_outsource")}</span>
                    ) : null}
                  </td>
                  <td className="px-1 py-1">
                    <button type="button" className="text-destructive" onClick={() => remove(index)}>
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-1 text-right text-[12px] font-extrabold">
        {t("job.form.qt_items_total")} {formatBaht(total)}
      </div>
      <div className="mt-2 rounded-md border border-dashed border-warning bg-warning/10 p-2.5">
        <JobTextField name="creditNote" label={`➖ ${t("job.form.credit_note")}`} />
        <div className="mt-2 max-w-[180px]">
          <JobTextField name="creditAmt" label={`💵 ${t("job.form.credit_amt")}`} type="number" />
        </div>
      </div>
    </section>
  );
}
