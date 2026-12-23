import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { FILTER_SELECT_CLASS } from "@/constants/filter";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHead } from "@/components/common/page-head";
import { OutstandingDrill } from "@/features/billing/components/outstanding-drill";
import { OutstandingTable, type OutDrillTarget } from "@/features/billing/components/outstanding-table";
import {
  UNSPEC_CUSTOMER,
  UNSPEC_YEAR,
  computeOutstanding,
  filterOpen,
  groupOptionsOf,
  openProjects,
  yearOptionsOf,
  type OutDrillCat,
} from "@/features/billing/util/outstanding-calc";
import { useOutstandingProjects } from "@/shared/queries/outstanding-projects.query";
import { cn } from "@/util/cn";
import { formatBaht } from "@/util/money";
import { downloadXlsxSheets } from "@/util/xlsx";

const SELECT_CLASS = FILTER_SELECT_CLASS;

const KPIS: Array<{ key: string; cls: string; cat: OutDrillCat }> = [
  { key: "total", cls: "k-total", cat: "total" },
  { key: "so", cls: "k-amount", cat: "so" },
  { key: "iv", cls: "k-wait", cat: "iv" },
  { key: "bi", cls: "k-over", cat: "bi" },
  { key: "other", cls: "k-issue", cat: "other" },
];

export function OutstandingPage() {
  const { t, i18n } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const { data: projects, isLoading, isError } = useOutstandingProjects();
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [group, setGroup] = useState("");
  const [drill, setDrill] = useState<OutDrillTarget>();

  const open = useMemo(() => openProjects(projects ?? []), [projects]);
  const yearOptions = useMemo(() => yearOptionsOf(open), [open]);
  const groupOptions = useMemo(() => groupOptionsOf(open), [open]);
  const monthLabels = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(i18n.language, { month: "short" })),
    [i18n.language],
  );
  const filtered = useMemo(() => filterOpen(open, { search: query, year, month, group }), [open, query, year, month, group]);
  const calc = useMemo(() => computeOutstanding(filtered), [filtered]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !projects) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  const kpiValue = (key: string) => (key === "total" ? calc.all.total : calc.all[key as "so" | "iv" | "bi" | "other"]);

  const exportExcel = () => {
    const unspecYear = (y: string) => (y === UNSPEC_YEAR ? t("outstanding.unspec_year") : y);
    const unspecCust = (c: string) => (c === UNSPEC_CUSTOMER ? t("outstanding.unspec_customer") : c);
    downloadXlsxSheets(`outstanding_${new Date().toISOString().slice(0, 10)}.xlsx`, [
      {
        name: t("outstanding.sheet_year"),
        rows: [
          [t("outstanding.col_year"), t("outstanding.col_jobs"), t("outstanding.col_so"), t("outstanding.col_iv"), t("outstanding.col_bi"), t("outstanding.col_other"), t("outstanding.col_total")],
          ...calc.yearRows.map((r) => [unspecYear(r.year), r.count, r.so, r.iv, r.bi, r.other, r.total]),
          [t("outstanding.total"), calc.sumY.count, calc.sumY.so, calc.sumY.iv, calc.sumY.bi, calc.sumY.other, calc.sumY.total],
        ],
      },
      {
        name: t("outstanding.sheet_customer"),
        rows: [
          ["#", t("outstanding.col_customer"), t("outstanding.col_group"), t("outstanding.col_jobs_short"), t("outstanding.col_so"), t("outstanding.col_iv"), t("outstanding.col_bi"), t("outstanding.col_other"), t("outstanding.col_total")],
          ...calc.custRows.map((r, i) => [i + 1, unspecCust(r.customer), r.group, r.count, r.so, r.iv, r.bi, r.other, r.total]),
          ["", t("outstanding.total"), "", calc.sumC.count, calc.sumC.so, calc.sumC.iv, calc.sumC.bi, calc.sumC.other, calc.sumC.total],
        ],
      },
    ]);
  };

  return (
    <div id="tab-outstanding">
      <PageHead crumb={t("outstanding.crumb")} title={t("outstanding.title")} subtitle={t("outstanding.sub")} />
      <p className="out-drill-hint">{t("outstanding.hint")}</p>
      <div className="sd-kpi-grid">
        {KPIS.map((kpi) => (
          <button
            key={kpi.key}
            type="button"
            className={cn("sd-kpi text-left", kpi.cls)}
            title={t(`outstanding.kpi_title_${kpi.key}`)}
            onClick={() => setDrill({ mode: "all", key: "", cat: kpi.cat })}
          >
            <div className="sd-kpi-lbl">{t(`outstanding.kpi_${kpi.key}`)}</div>
            <div className="sd-kpi-val">{formatBaht(kpiValue(kpi.key))}</div>
            <div className="sd-kpi-sub">
              {kpi.key === "total" ? t("outstanding.kpi_sub_total", { count: calc.all.count }) : t(`outstanding.kpi_sub_${kpi.key}`)}
            </div>
          </button>
        ))}
      </div>
      <div className="filter-bar">
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("outstanding.search")} className="h-8 max-w-xs" />
        <select className={SELECT_CLASS} value={year} onChange={(event) => setYear(event.target.value)}>
          <option value="">{t("chrome.year")}</option>
          {yearOptions.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <select className={SELECT_CLASS} value={month} onChange={(event) => setMonth(event.target.value)}>
          <option value="">{t("chrome.month")}</option>
          {monthLabels.map((label, i) => (
            <option key={label} value={String(i + 1)}>
              {i + 1}. {label}
            </option>
          ))}
        </select>
        <select className={SELECT_CLASS} value={group} onChange={(event) => setGroup(event.target.value)}>
          <option value="">{t("outstanding.all_groups")}</option>
          {groupOptions.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <Button type="button" variant="outline" size="sm" className="text-[12px]" onClick={() => { setQuery(""); setYear(""); setMonth(""); setGroup(""); }}>
          {t("outstanding.reset")}
        </Button>
        <Button type="button" variant="outline" size="sm" className="text-[12px]" onClick={exportExcel}>
          📤 {t("outstanding.export")}
        </Button>
      </div>
      <section className="out-card">
        <div className="out-card-h">
          <h3>{t("outstanding.by_year")}</h3>
          <span>{t("outstanding.open_only")}</span>
        </div>
        <OutstandingTable variant="year" yearRows={calc.yearRows} sum={calc.sumY} empty={t("outstanding.no_data")} onDrill={setDrill} />
      </section>
      <section className="out-card">
        <div className="out-card-h">
          <h3>{t("outstanding.by_customer")}</h3>
          <span>{t("outstanding.sort_amount")}</span>
        </div>
        <OutstandingTable variant="customer" custRows={calc.custRows} sum={calc.sumC} empty={t("outstanding.no_data")} onDrill={setDrill} />
      </section>
      <OutstandingDrill
        target={drill}
        pool={filtered}
        onClose={() => setDrill(undefined)}
        onCat={(cat) => setDrill((cur) => (cur ? { ...cur, cat } : cur))}
      />
    </div>
  );
}
