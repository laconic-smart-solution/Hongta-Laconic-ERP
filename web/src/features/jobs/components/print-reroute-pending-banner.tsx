import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { usePrintReroutePending } from "@/shared/queries/print-reroute.query";
import { useUiStore } from "@/shared/stores/ui-store";

/** Compact pending print-reroute list for production / billing dashboards. */
export function PrintReroutePendingBanner() {
  const { t } = useTranslation("billing");
  const { data = [], isLoading } = usePrintReroutePending();
  const openJob = useUiStore((s) => s.openJob);

  if (isLoading || data.length === 0) return null;

  return (
    <section className="mb-3 rounded-[12px] border border-warning/50 bg-warning/10 p-3">
      <div className="mb-1 text-[13px] font-extrabold text-warning">
        {t("job.form.print_reroute_pending_title", { count: data.length })}
      </div>
      <ul className="space-y-1.5">
        {data.slice(0, 8).map((row) => (
          <li key={row.projectId} className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="font-semibold">{row.eoNo || row.projectId}</span>
            <span className="text-muted-foreground">{row.customerName}</span>
            <span className="text-muted-foreground">
              {t("job.form.print_reroute_pending_items", { count: row.pendingItems.length })}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[11px]"
              onClick={() => openJob(row.projectId)}
            >
              {t("job.form.print_reroute_open")}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
