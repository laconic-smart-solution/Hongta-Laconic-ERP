import { useQuery } from "@tanstack/react-query";

import { listDebtFollowupAlerts } from "@/shared/services/phase2.service";
import { useUiStore } from "@/shared/stores/ui-store";

type Alert = { date: string; days: number; round: number; ids: string[] };

export function DebtFollowupBanner() {
  const openJob = useUiStore((s) => s.openJob);
  const { data = [] } = useQuery({
    queryKey: ["debt-followup-alerts"],
    queryFn: async () => (await listDebtFollowupAlerts()) as Alert[],
  });
  if (!data.length) return null;
  return (
    <section className="mb-3 rounded-[12px] border border-destructive/40 bg-destructive/10 p-3">
      <div className="mb-1 text-[13px] font-extrabold text-destructive">Debt follow-up due</div>
      <ul className="space-y-1 text-[12px]">
        {data.map((alert) => (
          <li key={alert.date} className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{alert.date}</span>
            <span>
              {alert.days < 0 ? `${Math.abs(alert.days)}d overdue` : alert.days === 0 ? "due today" : `in ${alert.days}d`}
            </span>
            <span className="text-muted-foreground">{alert.ids.length} job(s)</span>
            {alert.ids.slice(0, 3).map((id) => (
              <button
                key={id}
                type="button"
                className="underline"
                onClick={() => openJob(id)}
              >
                {id}
              </button>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
