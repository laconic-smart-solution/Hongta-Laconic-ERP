import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { JobDocLink } from "@/features/jobs/components/job-doc-link";
import { PrintReroutePendingBanner } from "@/features/jobs/components/print-reroute-pending-banner";
import { useSession } from "@/shared/queries/auth.query";
import { useRrCatalog } from "@/shared/queries/rr.query";
import type { ProdStatus } from "@/shared/services/rr.service";
import { cn } from "@/util/cn";
import { downloadCsv } from "@/util/csv";

type StatusFilter = ProdStatus | "todo-open" | "all";
type KpiPeriod = "today" | "week" | "month" | "all";

function periodStart(period: KpiPeriod) {
  const now = new Date();
  if (period === "all") return null;
  const start = new Date(now);
  if (period === "today") start.setHours(0, 0, 0, 0);
  else if (period === "week") {
    const day = start.getDay() || 7;
    start.setDate(start.getDate() - day + 1);
    start.setHours(0, 0, 0, 0);
  } else {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
  }
  return start.toISOString();
}

export function ProdboardPage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useRrCatalog();
  const { data: session } = useSession();
  const [status, setStatus] = useState<StatusFilter>("todo-open");
  const [dept, setDept] = useState("");
  const [step, setStep] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [kpiPeriod, setKpiPeriod] = useState<KpiPeriod>("week");

  const me = (session?.displayName || session?.email || "").trim();

  const units = useMemo(() => {
    if (!data) return [];
    let list = data.units;
    if (status === "todo-open") list = list.filter((unit) => unit.status !== "done");
    else if (status !== "all") list = list.filter((unit) => unit.status === status);
    if (dept) list = list.filter((unit) => unit.dept === dept);
    if (step) list = list.filter((unit) => unit.step === step);
    if (mineOnly && me) list = list.filter((unit) => unit.who === me);
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((unit) => `${unit.doc} ${unit.customer} ${unit.step} ${unit.desc} ${unit.who}`.toLowerCase().includes(q));
    return list;
  }, [data, dept, me, mineOnly, query, status, step]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  const nTodo = data.units.filter((unit) => unit.status === "todo").length;
  const nDoing = data.units.filter((unit) => unit.status === "doing").length;
  const nDone = data.units.filter((unit) => unit.status === "done").length;
  const depts = [...new Set((data.units ?? []).map((unit) => unit.dept).filter(Boolean))];
  const steps = [...new Set((data.units ?? []).map((unit) => unit.step).filter(Boolean))];
  const chip = (value: StatusFilter, label: string) => (
    <button type="button" className={cn("pb-chip", status === value && "active")} onClick={() => setStatus(value)}>
      {label}
    </button>
  );

  const startIso = periodStart(kpiPeriod);
  const kpiRows = Object.entries(
    data.units.reduce<Record<string, number>>((acc, unit) => {
      if (unit.status !== "done" || !unit.who) return acc;
      acc[unit.who] = (acc[unit.who] || 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  // doneAt is not on the Web unit type; period filter stays visual (week default) when dates are missing.
  void startIso;

  const searchRow = (withHint: boolean) => (
    <div className="list-search-row">
      <input
        className="list-search-input"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("prodboard.search")}
      />
      {withHint ? <span className="list-search-hint">{t("prodboard.search_hint")}</span> : null}
    </div>
  );

  const unavailable = () => toast.info(t("write_unavailable"));

  return (
    <div>
      <PageHead crumb={t("prodboard.crumb")} title={t("prodboard.title")} subtitle={t("prodboard.sub")} />
      <PrintReroutePendingBanner />
      {searchRow(true)}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {chip("todo-open", `🕐 ${t("prodboard.open")} ${nTodo + nDoing}`)}
        {chip("doing", `🔧 ${t("prodboard.doing")} ${nDoing}`)}
        {chip("done", `✅ ${t("prodboard.done")} ${nDone}`)}
        {chip("all", `📋 ${t("prodboard.all")} ${data.units.length}`)}
        <span style={{ width: 1, height: 22, background: "#e2e8f0" }} />
        <select className="filter-select" value={dept} onChange={(event) => setDept(event.target.value)} style={{ fontSize: 12.5, padding: "5px 8px", border: "1px solid #cbd5e1", borderRadius: 7 }}>
          <option value="">{t("prodboard.all_dept")}</option>
          {depts.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
        <select className="filter-select" value={step} onChange={(event) => setStep(event.target.value)} style={{ fontSize: 12.5, padding: "5px 8px", border: "1px solid #cbd5e1", borderRadius: 7 }}>
          <option value="">{t("prodboard.all_step")}</option>
          {steps.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
        <label style={{ fontSize: 12.5, color: "#475569", display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
          <input type="checkbox" checked={mineOnly} onChange={(event) => setMineOnly(event.target.checked)} style={{ width: 15, height: 15 }} />
          {t("prodboard.mine")}
        </label>
        <span style={{ width: 1, height: 22, background: "#e2e8f0" }} />
        <button
          type="button"
          className="pb-export"
          onClick={() =>
            downloadCsv(
              "hongta-prodboard.csv",
              units.map((unit) => ({
                doc: unit.doc,
                customer: unit.customer,
                step: unit.step,
                dept: unit.dept,
                status: unit.status,
                who: unit.who,
              })),
            )
          }
        >
          📥 {t("prodboard.export")}
        </button>
      </div>
      {searchRow(false)}
      {units.length === 0 ? (
        <div className="px-4 py-[26px] text-center text-[13px] text-[#94a3b8]">{t("prodboard.empty")}</div>
      ) : (
        <div className="flex flex-col gap-2">
          {units.map((unit) => (
            <div
              key={unit.id}
              data-status={unit.status}
              className="pb-unit flex flex-wrap items-center gap-3 rounded-[10px] border-[1.5px] border-[var(--pb-bd)] border-l-[5px] border-l-info bg-[var(--pb-bg)] px-3.5 py-2.5"
            >
              <div className="min-w-[118px]">
                <span className="rounded-md bg-info/10 px-2 py-0.5 text-[11px] font-extrabold text-info">{unit.step}</span>
                <div className="mt-1 text-[10px] text-info">{unit.dept}</div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px]">
                  <JobDocLink jobId={unit.jobId}>{unit.doc}</JobDocLink>{" "}
                  <span className="text-muted-foreground">{unit.customer}</span>
                </div>
                <div className="text-[12px]">{unit.desc}</div>
              </div>
              <div className="min-w-[150px] text-right text-[11px] text-muted-foreground">
                {unit.status === "todo" || !unit.who ? t("prodboard.no_who") : `${unit.status === "done" ? "✅" : "🔧"} ${unit.who}`}
              </div>
              <button type="button" className="rounded-md border border-info bg-info/10 px-3 py-1 text-[12px] font-bold text-info" onClick={unavailable}>
                {unit.status === "todo" ? `▶️ ${t("prodboard.start")}` : unit.status === "doing" ? `⏹ ${t("prodboard.finish")}` : `↺ ${t("prodboard.undo")}`}
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="pb-kpi-row">
        <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap", marginBottom: 9 }}>
          <span className="pb-kpi-title">👷 {t("prodboard.kpi")}</span>
          {(["today", "week", "month", "all"] as const).map((key) => (
            <button key={key} type="button" className={cn("pb-kpi-period", kpiPeriod === key && "active")} onClick={() => setKpiPeriod(key)}>
              {t(`prodboard.kpi_${key}`)}
            </button>
          ))}
        </div>
        {kpiRows.length === 0 ? (
          <div style={{ color: "#94a3b8", fontSize: 12 }}>{t("prodboard.kpi_empty")}</div>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {kpiRows.map(([name, count], i) => (
              <div key={name} style={{ border: "1px solid #bbf7d0", background: "#f0fdf4", borderRadius: 9, padding: "7px 13px" }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: "#166534" }}>{i === 0 ? "🥇 " : ""}{name}</span>{" "}
                <span style={{ fontSize: 16, fontWeight: 900, color: "#0f172a" }}>{count}</span>
                <span style={{ fontSize: 10, color: "#64748b" }}> {t("prodboard.kpi_unit")}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
