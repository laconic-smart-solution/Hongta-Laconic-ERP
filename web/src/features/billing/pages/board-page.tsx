import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiGrid } from "@/components/common/kpi-grid";
import { PageHead } from "@/components/common/page-head";
import {
  STAGE_ICONS,
  STAGE_PAGES,
  STUCK_ALERT_DAYS,
  computePipelineOverview,
  isIssue,
  projectAmount,
} from "@/features/billing/legacy/pipeline.legacy";
import { passToolbarFilters } from "@/features/billing/pass-toolbar-filters";
import { canSeeAmount, daysInCurrentStage, passYearMonth } from "@/features/billing/legacy/views.legacy";
import { useViewData } from "@/shared/queries/view-data.query";
import { useUiStore } from "@/shared/stores/ui-store";
import { cn } from "@/util/cn";
import { downloadXlsx, type XlsxCell } from "@/util/xlsx";

const SELECT_CLASS = FILTER_SELECT_CLASS;
const CLOSE_OPTIONS = ["รับชำระเรียบร้อย", "ลดหนี้", "ยกเลิก", "หนี้เสีย"] as const;
const CLOSE_KEYS: Record<(typeof CLOSE_OPTIONS)[number], string> = {
  "รับชำระเรียบร้อย": "close_paid",
  "ลดหนี้": "close_credit",
  "ยกเลิก": "close_cancel",
  "หนี้เสีย": "close_baddebt",
};
const AGE_OPTIONS = ["0-7", "7-14", "14-30", "30-60", "60+"] as const;

function passAge(days: number, age: string) {
  if (!age) return true;
  if (age === "60+") return days > 60;
  const [min, max] = age.split("-").map(Number);
  return days > (min === 0 ? -1 : min) && days <= max;
}

function money(n: number) {
  return canSeeAmount() ? `฿${(Number(n) || 0).toLocaleString()}` : "🔒";
}

export function BoardPage() {
  const { t, i18n } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useViewData();
  const openJob = useUiStore((state) => state.openJob);
  const billingFilter = useUiStore((state) => state.billingFilter);
  const [stageKey, setStageKey] = useState<string>();
  const [search, setSearch] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [group, setGroup] = useState("");
  const [close, setClose] = useState("");
  const [issue, setIssue] = useState("");
  const [age, setAge] = useState("");

  const projects = data?.projects ?? [];
  const filteredProjects = useMemo(
    () => (projects as any[]).filter((p) => passToolbarFilters(p, billingFilter)),
    [billingFilter, projects],
  );
  const overview = useMemo(() => computePipelineOverview(filteredProjects), [filteredProjects]);
  const stageMeta = STAGE_PAGES.find((s) => s.key === stageKey);
  const stageInfo = overview.stages.find((s) => s.key === stageKey);
  const stageItems = stageInfo?.items ?? [];

  const yearOptions = useMemo(
    () => ([...new Set(stageItems.map((p: any) => String(p.year || "").trim()).filter((v: string) => v))] as string[]).sort((a, b) => Number(b) - Number(a)),
    [stageItems],
  );
  const groupOptions = useMemo(
    () => ([...new Set(stageItems.map((p: any) => String(p.group || "").trim()).filter((v: string) => v))] as string[]).sort(),
    [stageItems],
  );
  const monthLabels = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(i18n.language, { month: "short" })),
    [i18n.language],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stageItems.filter((p: any) => {
      if (!passYearMonth(p, year, month)) return false;
      if (group && String(p.group || "") !== group) return false;
      if (close === "__open__" && p.closeStatus) return false;
      if (close && close !== "__open__" && p.closeStatus !== close) return false;
      if (issue === "issue" && !isIssue(p)) return false;
      if (issue === "ok" && isIssue(p)) return false;
      if (!passAge(daysInCurrentStage(p), age)) return false;
      if (q) {
        const hay = [p.customer, p.customerCode, p.docNumber, p.title, p.stages?.QT?.docNumber, p.stages?.SO?.docNumber, p.stages?.IV?.docNumber, p.stages?.BI?.docNumber].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [age, close, group, issue, month, search, stageItems, year]);

  function resetFilters() {
    setSearch("");
    setYear("");
    setMonth("");
    setGroup("");
    setClose("");
    setIssue("");
    setAge("");
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  if (stageKey && stageMeta && stageInfo) {
    return (
      <div>
        <PageHead
          crumb={t(`board.stage_${stageKey}`)}
          title={`${STAGE_ICONS[stageKey as keyof typeof STAGE_ICONS] || ""} ${t(`board.stage_${stageKey}`)} · ${t("board.detail")}`}
          subtitle={t("board.detail_sub")}
          action={
            <Button type="button" variant="outline" onClick={() => { setStageKey(undefined); resetFilters(); }}>
              ← {t("board.back")}
            </Button>
          }
        />
        <KpiGrid
          items={[
            { key: "total", label: t("board.sd_total"), value: filtered.length.toLocaleString(), hint: t("board.sd_total_sub") },
            { key: "amount", label: t("board.sd_amount"), value: money(filtered.reduce((s: number, p: any) => s + projectAmount(p), 0)), hint: t("board.sd_amount_sub") },
            { key: "over", label: t("board.sd_over"), value: String(filtered.filter((p: any) => daysInCurrentStage(p) >= STUCK_ALERT_DAYS && !p.closeStatus).length), hint: t("board.sd_over_sub", { days: STUCK_ALERT_DAYS }) },
            { key: "issue", label: t("board.sd_issue"), value: String(filtered.filter(isIssue).length), hint: t("board.sd_issue_sub") },
            { key: "wait", label: t("board.sd_wait"), value: String(filtered.filter((p: any) => !p.closeStatus).length), hint: t("board.sd_wait_sub") },
            { key: "done", label: t("board.sd_done"), value: String(filtered.filter((p: any) => Boolean(p.closeStatus)).length), hint: t("board.sd_done_sub") },
          ]}
        />
        <div className="filter-bar">
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("board.sd_search")} className="h-8 max-w-xs" />
          <select className={SELECT_CLASS} value={year} onChange={(event) => setYear(event.target.value)}>
            <option value="">{t("chrome.year")}</option>
            {yearOptions.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <select className={SELECT_CLASS} value={month} onChange={(event) => setMonth(event.target.value)}>
            <option value="">{t("chrome.month")}</option>
            {monthLabels.map((label, i) => (
              <option key={label} value={String(i + 1)}>{i + 1}. {label}</option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const rows: XlsxCell[][] = [
                ["#", "SO", "Customer", "Amount", "Stage", "Close"],
                ...filtered.map((p: any, i: number) => [
                  i + 1,
                  p.stages?.SO?.docNumber || p.docNumber || "",
                  p.customer || "",
                  projectAmount(p),
                  p.currentStage || "",
                  p.closeStatus || "",
                ]),
              ];
              downloadXlsx(`pipeline-${stageKey}.xlsx`, "pipeline", rows);
            }}
          >
            📤 {t("board.sd_export")}
          </Button>
          <select className={SELECT_CLASS} value={group} onChange={(event) => setGroup(event.target.value)}>
            <option value="">{t("outstanding.all_groups")}</option>
            {groupOptions.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <select className={SELECT_CLASS} value={close} onChange={(event) => setClose(event.target.value)}>
            <option value="">{t("board.close_all")}</option>
            {CLOSE_OPTIONS.map((value) => (
              <option key={value} value={value}>{t(`board.${CLOSE_KEYS[value]}`)}</option>
            ))}
            <option value="__open__">{t("board.close_open")}</option>
          </select>
          <select className={SELECT_CLASS} value={issue} onChange={(event) => setIssue(event.target.value)}>
            <option value="">{t("board.issue_all")}</option>
            <option value="issue">{t("board.issue_yes")}</option>
            <option value="ok">{t("board.issue_no")}</option>
          </select>
          <select className={SELECT_CLASS} value={age} onChange={(event) => setAge(event.target.value)}>
            <option value="">{t("board.age_all")}</option>
            {AGE_OPTIONS.map((value) => (
              <option key={value} value={value}>{t(`board.age_${value.replace("-", "_").replace("+", "plus")}`)}</option>
            ))}
          </select>
          <Button type="button" variant="outline" size="sm" onClick={resetFilters}>{t("outstanding.reset")}</Button>
        </div>
        <p className="mb-2 text-[11.5px] text-muted-foreground">{t("board.sd_hint")}</p>
        <div className="overflow-x-auto rounded-[10px] border border-border bg-card">
          <table className="w-full text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-border text-[11px] text-muted-foreground">
                <th className="px-2 py-2">#</th>
                <th className="px-2 py-2">SO/SN</th>
                <th className="px-2 py-2">{t("cols.customer")}</th>
                <th className="px-2 py-2 text-right">{t("cols.amount")}</th>
                <th className="px-2 py-2">{t("cols.owner")}</th>
                <th className="px-2 py-2">{t("board.sd_over")}</th>
                <th className="px-2 py-2">{t("cols.close")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">{t("outstanding.no_data")}</td></tr>
              ) : filtered.map((p: any, i: number) => (
                <tr key={p.id} className="cursor-pointer border-t border-border hover:bg-[#eff6ff]" onClick={() => openJob(String(p.id))}>
                  <td className="px-2 py-1.5 text-muted-foreground">{i + 1}</td>
                  <td className="px-2 py-1.5 font-semibold">{p.stages?.SO?.docNumber || p.docNumber || "—"}</td>
                  <td className="px-2 py-1.5">{p.customer || "—"}</td>
                  <td className="px-2 py-1.5 text-right font-semibold">{money(projectAmount(p))}</td>
                  <td className="px-2 py-1.5">{p.stages?.[p.currentStage]?.owner || p.primaryOwner || "—"}</td>
                  <td className="px-2 py-1.5">{daysInCurrentStage(p)}</td>
                  <td className="px-2 py-1.5">{p.closeStatus || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div id="tab-board">
      <div id="pipeline-overview-view">
        <PageHead crumb={t("board.crumb")} title={t("board.title")} subtitle={t("board.sub")} />
        <div className="po-kpi-grid" id="po-kpis">
          <div className="kpi-card kpi-neutral">
            <div className="kpi-icon">📁</div>
            <div className="kpi-body">
              <div className="kpi-label">{t("board.kpi_open")}</div>
              <div className="kpi-value">{overview.open.toLocaleString()} <small>{t("board.kpi_unit")}</small></div>
            </div>
          </div>
          <div className="kpi-card kpi-info">
            <div className="kpi-icon">💰</div>
            <div className="kpi-body">
              <div className="kpi-label">{t("board.kpi_amount")}</div>
              <div className="kpi-value">{money(overview.amount)}</div>
            </div>
          </div>
          <div className="kpi-card kpi-warning">
            <div className="kpi-icon">⏰</div>
            <div className="kpi-body">
              <div className="kpi-label">{t("board.kpi_overdue")}</div>
              <div className="kpi-value">{overview.overdue.toLocaleString()} <small>{t("board.kpi_unit")}</small></div>
            </div>
          </div>
          <div className="kpi-card kpi-danger">
            <div className="kpi-icon">🔴</div>
            <div className="kpi-body">
              <div className="kpi-label">{t("board.kpi_issue")}</div>
              <div className="kpi-value">{overview.issue.toLocaleString()} <small>{t("board.kpi_unit")}</small></div>
            </div>
          </div>
        </div>
        <div className="stage-overview-grid" id="stage-overview-grid">
          {overview.stages.map((item) => {
            const level = item.issues > 0 ? "alert" : item.overdue > 0 ? "watch" : "ok";
            const badTyped = item.badByType.reduce((s, row) => s + row.n, 0);
            const badUnspecified = item.key === "BAD" ? Math.max(0, item.total - badTyped) : 0;
            const icon = STAGE_ICONS[item.key as keyof typeof STAGE_ICONS] || "•";
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => { setStageKey(item.key); resetFilters(); }}
                className={cn("stage-ov-card", `s-${item.key}`, `lv-${level}`)}
              >
                <div className="so-head">
                  <div className={cn("so-icon", `s-${item.key}`)}>{icon}</div>
                  <div className="so-titles">
                    <div className="so-title">{t(`board.stage_${item.key}`)}</div>
                    <div className="so-sub">{t(`board.stage_${item.key}_full`)}</div>
                  </div>
                  <span className={cn("so-level", level)}>
                    {level === "alert" ? `⚠️ ${t("board.level_alert")}` : level === "watch" ? `👀 ${t("board.level_watch")}` : `✓ ${t("board.level_ok")}`}
                  </span>
                  <div className="so-arrow">›</div>
                </div>
                <div className="so-main">
                  <div className="so-count">{item.total.toLocaleString()} <small>{t("board.kpi_unit")}</small></div>
                  <div>
                    <span className="so-amount-lbl">{t("board.so_amount_lbl")}</span>
                    <span className="so-amount">{money(item.amount)}</span>
                  </div>
                </div>
                <div className="so-pills">
                  <span className={cn("so-pill", item.overdue > 0 ? "warn" : "zero")}>⏰ {item.overdue} {t("board.stat_overdue")}</span>
                  <span className={cn("so-pill", item.issues > 0 ? "danger" : "zero")}>🔴 {item.issues} {t("board.stat_issues")}</span>
                  <span className={cn("so-pill", item.closed > 0 ? "success" : "zero")}>✅ {item.closed} {t("board.stat_closed")}</span>
                </div>
                {item.key === "QT" ? (
                  <div className="so-stats">
                    <div className="so-stat">
                      <div className="so-stat-num success">{item.qtApproved}</div>
                      <div className="so-stat-lbl">{t("board.stat_approved")}</div>
                    </div>
                    <div className="so-stat">
                      <div className="so-stat-num warn">{item.qtPending}</div>
                      <div className="so-stat-lbl">{t("board.stat_pending")}</div>
                    </div>
                    <div className="so-stat">
                      <div className="so-stat-num danger">{item.qtRejected}</div>
                      <div className="so-stat-lbl">{t("board.stat_rejected")}</div>
                    </div>
                  </div>
                ) : null}
                {item.key === "BAD" ? (
                  <div style={{ borderTop: "1px dashed #fecaca", marginTop: 6, paddingTop: 6, display: "flex", flexDirection: "column", gap: 3 }}>
                    {item.badByType.map((row, i) => (
                      <div key={row.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                        <span style={{ color: row.color }}>{i + 1}. {t(`board.bad_${row.key}`, { defaultValue: row.label })}</span>
                        <b>{row.n}</b>
                      </div>
                    ))}
                    {badUnspecified ? (
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "#94a3b8" }}>
                        <span>{t("board.bad_unspecified")}</span>
                        <b>{badUnspecified}</b>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <div className="so-action">{t("board.so_action")}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
