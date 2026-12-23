import { cn } from "@/util/cn";

export interface KpiItem {
  key: string;
  label: string;
  value: string;
  hint?: string;
  tone?: "total" | "amount" | "done" | "wait" | "over" | "issue";
}

interface KpiGridProps {
  items: KpiItem[];
}

export function KpiGrid({ items }: KpiGridProps) {
  return (
    <div className="sd-kpi-grid">
      {items.map((item) => (
        <div key={item.key} className={cn("sd-kpi", item.tone ? `k-${item.tone}` : "k-total")}>
          <div className="sd-kpi-lbl">{item.label}</div>
          <div className="sd-kpi-val">{item.value}</div>
          {item.hint ? <div className="sd-kpi-sub">{item.hint}</div> : null}
        </div>
      ))}
    </div>
  );
}
