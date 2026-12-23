import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { PageHead } from "@/components/common/page-head";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import {
  STAGES,
  STAGE_DEPT,
  _isParkedTracking,
  _myDepts,
  canSeeAmount,
  daysInCurrentStage,
  displayDate,
  docLabel,
  isOutstandingTracking,
  passYearMonth,
  permIsAdmin,
  workYear,
} from "@/features/billing/legacy/views.legacy";
import { useViewData } from "@/shared/queries/view-data.query";
import { useUiStore } from "@/shared/stores/ui-store";
import { cn } from "@/util/cn";
import { downloadXlsx, type XlsxCell } from "@/util/xlsx";

const SELECT_CLASS = FILTER_SELECT_CLASS;

interface Enriched {
  p: any;
  stage: any;
  stageKey: string;
  owner: string;
  dept: string;
  days: number;
  severity: "high" | "mid" | "low";
  missingDesc: boolean;
  missingStage: boolean;
  missingCause: boolean;
  missingOwner: boolean;
}

export function IssuesPage() {
  const { t, i18n } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useViewData();
  const openJob = useUiStore((state) => state.openJob);
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [filter, setFilter] = useState("all");

  const items = useMemo(() => {
    if (!data) return [] as any[];
    let list = data.projects.filter((p) => {
      if (!isOutstandingTracking(p)) return false;
      if (_isParkedTracking(p)) return false;
      return p.status === "issue" || (p.eventType && p.eventType !== "");
    });
    if (!permIsAdmin() && _myDepts().length > 0 && _myDepts().every((d: string) => d === "ฝ่ายผลิต/หน้างาน")) {
      list = list.filter((p) => {
        const sk = p.issueStage || p.currentStage;
        return ((STAGE_DEPT as Record<string, string[]>)[sk] || []).includes("ฝ่ายผลิต/หน้างาน") || p.returnedTo === "ฝ่ายผลิต/หน้างาน";
      });
    }
    return list;
  }, [data]);

  const yearOptions = useMemo(() => {
    const ys = new Set<string>();
    items.forEach((p) => {
      const y = workYear(p);
      if (y) ys.add(String(y));
    });
    return [...ys].sort((a, b) => Number(b) - Number(a));
  }, [items]);
  const monthLabels = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(i18n.language, { month: "short" })),
    [i18n.language],
  );

  const enriched: Enriched[] = useMemo(
    () =>
      items
        .filter((p) => passYearMonth(p, year, month))
        .map((p) => {
          const stageKey = p.issueStage || p.currentStage;
          const stage = STAGES.find((s: any) => s.key === stageKey);
          const owner = p.stages?.[stageKey]?.owner || p.stages?.[p.currentStage]?.owner || "";
          const dept = p.stages?.[stageKey]?.dept || p.stages?.[p.currentStage]?.dept || "";
          const days = daysInCurrentStage(p);
          let severity: Enriched["severity"] = "low";
          if (p.status === "cancelled" || /หนี้เสีย/.test(p.statusText || "") || days >= 30) severity = "high";
          else if (p.status === "issue" || days >= 14) severity = "mid";
          const isIssue = p.status === "issue" || p.eventType === "issue";
          return {
            p,
            stage,
            stageKey,
            owner,
            dept,
            days,
            severity,
            missingDesc: !p.eventDesc || !String(p.eventDesc).trim(),
            missingStage: isIssue && !p.issueStage,
            missingCause: isIssue && !p.issueCause,
            missingOwner: !owner,
          };
        }),
    [items, year, month],
  );

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  const money = (n: unknown) => (canSeeAmount() ? `฿${(Number(n) || 0).toLocaleString()}` : "🔒");
  const high = enriched.filter((x) => x.severity === "high").length;
  const noDesc = enriched.filter((x) => x.missingDesc).length;
  const noStage = enriched.filter((x) => x.missingStage).length;
  const noCause = enriched.filter((x) => x.missingCause).length;
  const noOwner = enriched.filter((x) => x.missingOwner).length;
  const totalVal = enriched.reduce((s, x) => s + (Number(x.p.value) || 0), 0);
  const stageCount: Record<string, number> = {};
  enriched.forEach((x) => {
    const k = x.stageKey || "?";
    stageCount[k] = (stageCount[k] || 0) + 1;
  });

  const eventLabel = (p: any) =>
    p.eventType ? t(`issues.event_${p.eventType}`, { defaultValue: p.eventType }) : p.status === "cancelled" ? t("issues.event_cancel") : t("issues.event_issue");
  const stageName = (key: string) => {
    const label = t(`job.form.stage_${String(key).toLowerCase()}`, { defaultValue: "" });
    return label.includes(" — ") ? label.split(" — ")[1] : label;
  };

  let displayed = enriched;
  if (filter === "high") displayed = enriched.filter((x) => x.severity === "high");
  else if (filter === "needs-stage") displayed = enriched.filter((x) => x.missingStage);
  else if (filter === "needs-cause") displayed = enriched.filter((x) => x.missingCause);
  else if (filter === "needs-desc") displayed = enriched.filter((x) => x.missingDesc);
  else if (filter === "needs-owner") displayed = enriched.filter((x) => x.missingOwner);
  else if (filter.startsWith("stage:")) displayed = enriched.filter((x) => x.stageKey === filter.slice(6));

  const chips = [
    { val: "all", label: `${t("issues.f_all")} (${enriched.length})` },
    { val: "high", label: `⚠ ${t("issues.f_high")} (${high})` },
    { val: "needs-stage", label: `🎯 ${t("issues.f_stage")} (${noStage})` },
    { val: "needs-cause", label: `⚡ ${t("issues.f_cause")} (${noCause})` },
    { val: "needs-desc", label: `📝 ${t("issues.f_desc")} (${noDesc})` },
    { val: "needs-owner", label: `👤 ${t("issues.f_owner")} (${noOwner})` },
    ...Object.entries(stageCount).map(([k, v]) => ({
      val: `stage:${k}`,
      label: `${STAGES.find((x: any) => x.key === k)?.short || k} (${v})`,
    })),
  ];

  const exportIssues = () => {
    const rows: XlsxCell[][] = [
      ["#", t("issues.x_doc"), t("issues.x_customer"), t("issues.x_title"), t("issues.x_type"), t("issues.x_stage"), t("issues.x_cause"), t("issues.x_owner"), t("issues.x_days"), t("issues.x_value"), t("issues.x_desc")],
      ...enriched.map((x, i) => [
        i + 1,
        docLabel(x.p),
        x.p.customer || "",
        x.p.title || "",
        eventLabel(x.p),
        x.stage?.short || x.stageKey || "",
        x.p.issueCause || "",
        x.owner || x.p.primaryOwner || "",
        x.days,
        Number(x.p.value) || 0,
        x.p.eventDesc || "",
      ]),
    ];
    downloadXlsx(`issues_${new Date().toISOString().slice(0, 10)}.xlsx`, "issues", rows);
  };

  const ownerRow = (x: Enriched, withPrimary: boolean) => (
    <>
      <div className={cn("ic-stuck-owner", x.missingOwner && "missing")}>
        <span className="ic-stuck-label owner-lbl">👤 {t("issues.go_to")}</span>
        <span className="ic-stuck-value owner-val">
          {x.missingOwner ? (
            <span style={{ color: "var(--danger)", fontStyle: "italic" }}>⚠ {t("issues.no_owner")}</span>
          ) : (
            <>
              <b>{x.owner}</b>
              {x.dept ? <> <small className="ic-dept-chip">{x.dept}</small></> : null}
            </>
          )}
        </span>
      </div>
      {withPrimary && x.p.primaryOwner && x.p.primaryOwner !== x.owner ? (
        <div className="ic-stuck-owner secondary">
          <span className="ic-stuck-label owner-lbl">⭐ {t("issues.lead")}</span>
          <span className="ic-stuck-value owner-val"><b>{x.p.primaryOwner}</b></span>
        </div>
      ) : null}
    </>
  );

  return (
    <div id="tab-issues" className="legacy-vars">
      <PageHead crumb={t("issues.crumb")} title={t("issues.title")} subtitle={t("issues.sub")} />
      <div className="filter-bar">
        <select className={SELECT_CLASS} value={year} onChange={(e) => setYear(e.target.value)}>
          <option value="">{t("chrome.year")}</option>
          {yearOptions.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <select className={SELECT_CLASS} value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="">{t("chrome.month")}</option>
          {monthLabels.map((label, i) => (
            <option key={label} value={String(i + 1)}>{i + 1}. {label}</option>
          ))}
        </select>
        <button type="button" className="btn-secondary-lg" onClick={exportIssues}>📤 {t("board.sd_export")}</button>
      </div>
      {enriched.length === 0 ? (
        <div style={{ padding: 60, textAlign: "center", color: "var(--text-muted)", fontSize: 16 }}>🎉 {t("issues.none")}</div>
      ) : (
        <>
          <div className="issues-summary">
            <div className="is-kpi danger"><div className="is-kpi-lbl">🚩 {t("issues.k_total")}</div><div className="is-kpi-val">{enriched.length}</div></div>
            <div className="is-kpi danger"><div className="is-kpi-lbl">⚠ {t("issues.f_high")}</div><div className="is-kpi-val">{high}</div></div>
            <div className="is-kpi warn"><div className="is-kpi-lbl">📝 {t("issues.k_nodesc")}</div><div className="is-kpi-val">{noDesc}</div></div>
            <div className="is-kpi warn"><div className="is-kpi-lbl">👤 {t("issues.k_noowner")}</div><div className="is-kpi-val">{noOwner}</div></div>
            <div className="is-kpi info"><div className="is-kpi-lbl">💰 {t("issues.k_value")}</div><div className="is-kpi-val" style={{ fontSize: 16 }}>฿{totalVal.toLocaleString()}</div></div>
          </div>
          <div className="issues-filter">
            {chips.map((c) => (
              <button key={c.val} type="button" className={cn("if-chip", filter === c.val && "active")} onClick={() => setFilter(c.val)}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="issues-list-v2">
            {displayed.map((x) => {
              const { p, stage, stageKey, days, severity } = x;
              const daysCls = days >= 30 ? "alert" : days >= 14 ? "warn" : "fresh";
              const explicit = Boolean(p.issueStage);
              const needsAttention = x.missingStage || x.missingCause || x.missingDesc;
              const phone = p.phone || "";
              const ownerPhone = p.stages?.[stageKey]?.phone || p.stages?.[p.currentStage]?.phone || "";
              const hasDoc = Boolean(p.docNumber || p.stages?.QT?.docNumber);
              return (
                <div key={p.id} className={`issue-card severity-${severity}`} onClick={() => openJob(p.id)}>
                  <div className="ic-head">
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                      <span className={`ic-stage-badge stage-${stageKey || "QT"}`}>{stage?.short || stageKey || "?"}</span>
                      <span className={`ic-days-pill ${daysCls}`}>⏱ {t("issues.days", { count: days })}</span>
                    </div>
                    <span className="ic-issue-type">{eventLabel(p)}</span>
                  </div>
                  <div className="ic-title">
                    {hasDoc ? <><code style={{ fontSize: 11, color: "var(--text-muted)" }}>{docLabel(p)}</code>{" "}</> : null}
                    {p.title || t("issues.no_title")}
                  </div>
                  <div className="ic-customer">👤 {p.customer || "-"}{p.branch ? ` · ${p.branch}` : ""}</div>
                  {explicit || p.issueCause ? (
                    <div className="ic-stuck-block">
                      <div className="ic-stuck-stage">
                        <span className="ic-stuck-label">🎯 {t("issues.stuck_at")}</span>
                        <span className="ic-stuck-value">{stage?.short || stageKey || "?"} — {stageName(stageKey)}</span>
                      </div>
                      {p.issueCause ? (
                        <div className="ic-stuck-cause">
                          <span className="ic-stuck-label">⚡ {t("issues.cause")}</span>
                          <span className="ic-stuck-value">{p.issueCause}</span>
                        </div>
                      ) : (
                        <div className="ic-stuck-cause missing">
                          <span className="ic-stuck-label">⚡ {t("issues.cause")}</span>
                          <span className="ic-stuck-value">⚠ {t("issues.unspecified")}</span>
                        </div>
                      )}
                      {ownerRow(x, true)}
                      {phone ? (
                        <div className="ic-stuck-owner customer">
                          <span className="ic-stuck-label customer-lbl">☎ {t("issues.customer")}</span>
                          <span className="ic-stuck-value">
                            <a href={`tel:${phone}`} className="ic-stuck-tel" onClick={(e) => e.stopPropagation()}>📞 {phone}</a>
                          </span>
                        </div>
                      ) : null}
                      {ownerPhone ? (
                        <div className="ic-stuck-owner">
                          <span className="ic-stuck-label owner-lbl">📞</span>
                          <span className="ic-stuck-value"><a href={`tel:${ownerPhone}`} className="ic-stuck-tel" onClick={(e) => e.stopPropagation()}>{ownerPhone}</a></span>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="ic-stuck-block missing">
                      <div style={{ textAlign: "center", color: "var(--danger)", fontWeight: 600, fontSize: 12, padding: 6 }}>⚠ {t("issues.missing_stage_cause")}</div>
                      {ownerRow(x, false)}
                      {p.primaryOwner ? (
                        <div className="ic-stuck-owner secondary">
                          <span className="ic-stuck-label owner-lbl">⭐ {t("issues.lead")}</span>
                          <span className="ic-stuck-value owner-val"><b>{p.primaryOwner}</b></span>
                        </div>
                      ) : null}
                    </div>
                  )}
                  {x.missingDesc ? (
                    <div className="ic-problem-box empty">
                      <div className="ic-problem-label">📝 {t("issues.desc_empty")}</div>
                      <div>👉 {t("issues.click_fill")}</div>
                    </div>
                  ) : (
                    <div className="ic-problem-box">
                      <div className="ic-problem-label">📝 {t("issues.desc_label")}</div>
                      <div>{p.eventDesc}</div>
                    </div>
                  )}
                  <div className="ic-meta-grid">
                    <div className="ic-meta"><span className="ic-meta-lbl">{t("issues.m_value")}</span><span className="ic-meta-val">{money(p.value)}</span></div>
                    <div className="ic-meta"><span className="ic-meta-lbl">{t("issues.m_group")}</span><span className="ic-meta-val">{p.group || "-"}</span></div>
                    <div className="ic-meta"><span className="ic-meta-lbl">{t("issues.m_start")}</span><span className="ic-meta-val">{displayDate(p.startDate) || "-"}</span></div>
                    <div className="ic-meta"><span className="ic-meta-lbl">{t("issues.m_doc")}</span><span className="ic-meta-val">{hasDoc ? <code>{docLabel(p)}</code> : "-"}</span></div>
                  </div>
                  <button className="ic-jump-btn" type="button">
                    {needsAttention ? `📝 ${t("issues.jump_fill")}` : `🔍 ${t("issues.jump_view")}`} →
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
