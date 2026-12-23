import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { PageHead } from "@/components/common/page-head";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import {
  WF_META,
  calcWFProgress,
  canSeeAmount,
  docLabel,
  findCustomerByCode,
  getAllSalespeople,
  getOwnerName,
  passYearMonth,
  projectNeedsCapex,
  projectNeedsGR,
  projectNeedsMail,
  wfHasBI,
  wfIsDone,
  wfSearchHaystack,
  workYear,
} from "@/features/billing/legacy/views.legacy";
import { useViewData } from "@/shared/queries/view-data.query";
import { useUiStore } from "@/shared/stores/ui-store";
import { cn } from "@/util/cn";
import { downloadXlsx, type XlsxCell } from "@/util/xlsx";

const SELECT_CLASS = FILTER_SELECT_CLASS;
type WfType = "gr" | "capex" | "mail";
const ROLE_MAP: Record<string, string> = {
  sales: "ฝ่ายขาย",
  paul: "คุณพอล",
  oh: "โอ๋ (ฝ่ายขาย)",
  vrm: "ระบบ VRM",
  nan: "ฝ่ายบัญชี",
  customer: "ลูกค้า Minor",
};

export function WorkflowPage() {
  const { t, i18n } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useViewData();
  const openJob = useUiStore((state) => state.openJob);
  const [type, setType] = useState<WfType>("gr");
  const [status, setStatus] = useState<"active" | "done">("active");
  const [search, setSearch] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [stage, setStage] = useState("");
  const [owner, setOwner] = useState("");

  // Testing writes "th · zh" in its data; show the part for the current language (Thai for th/en).
  const lang = (s: string) => {
    const parts = String(s || "").split(" · ");
    return i18n.language.startsWith("zh") ? parts[parts.length - 1] : parts[0];
  };
  const monthLabels = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(i18n.language, { month: "short" })),
    [i18n.language],
  );

  const lists = useMemo(() => {
    if (!data) return { gr: [] as any[], capex: [] as any[], mail: [] as any[] };
    return {
      gr: data.projects.filter(projectNeedsGR),
      capex: data.projects.filter(projectNeedsCapex),
      mail: data.projects.filter(projectNeedsMail),
    };
  }, [data]);

  const allOfType = lists[type];
  const progMap = useMemo(() => {
    const m = new Map<string, any>();
    allOfType.forEach((p) => m.set(p.id, calcWFProgress(p, type)));
    return m;
  }, [allOfType, type]);
  const activeList = useMemo(() => allOfType.filter((p) => !wfIsDone(p, type)), [allOfType, type]);
  const doneList = useMemo(() => allOfType.filter((p) => wfIsDone(p, type)), [allOfType, type]);
  const salespeople = useMemo(() => (data ? (getAllSalespeople() as string[]) : []), [data]);
  const yearOptions = useMemo(() => {
    const ys = new Set<string>();
    allOfType.forEach((p) => {
      const y = workYear(p);
      if (y) ys.add(String(y));
    });
    return [...ys].sort((a, b) => Number(b) - Number(a));
  }, [allOfType]);

  const searching = Boolean(search.trim() || stage || owner || year || month);
  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    const base = searching ? allOfType : status === "done" ? doneList : activeList;
    return base.filter((p) => {
      const prog = progMap.get(p.id) ?? calcWFProgress(p, type);
      if (kw && !wfSearchHaystack(p).includes(kw)) return false;
      if (!passYearMonth(p, year, month)) return false;
      if (stage === "early" && prog.percent >= 30) return false;
      if (stage === "middle" && (prog.percent < 30 || prog.percent >= 70)) return false;
      if (stage === "near-done" && (prog.percent < 70 || prog.percent === 100)) return false;
      if (stage === "done" && prog.percent < 100) return false;
      if (owner) {
        if (owner.startsWith("sp:")) {
          const cust = findCustomerByCode(p.customerCode);
          if (cust?.salesperson !== owner.slice(3)) return false;
        } else {
          const cp = prog.phases[prog.currentPhase];
          if (!cp || cp.owner !== ROLE_MAP[owner]) return false;
        }
      }
      return true;
    });
  }, [allOfType, activeList, doneList, progMap, search, searching, status, year, month, stage, owner, type]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  const money = (n: unknown) => (canSeeAmount() ? `฿${(Number(n) || 0).toLocaleString()}` : "🔒");
  const completed = doneList.length;
  const inProgress = activeList.filter((p) => (progMap.get(p.id)?.percent ?? 0) > 0).length;
  const notStarted = activeList.filter((p) => (progMap.get(p.id)?.percent ?? 0) === 0).length;
  const totalValue = allOfType.reduce((s, p) => s + (Number(p.value) || 0), 0);
  const typeLabel = t(`workflow.type_${type}`);

  const exportWf = () => {
    const rows: XlsxCell[][] = [
      [t("workflow.x_doc"), t("workflow.x_customer"), t("workflow.x_title"), t("workflow.x_value"), t("workflow.x_progress"), t("workflow.x_phase"), t("workflow.x_wait"), t("workflow.x_days")],
      ...filtered.map((p) => {
        const prog = progMap.get(p.id) ?? calcWFProgress(p, type);
        const phase = prog.phases[Math.min(prog.currentPhase, prog.phases.length - 1)];
        return [docLabel(p), p.customer || "", p.title || p.group || "", Number(p.value) || 0, `${prog.percent}%`, lang(phase.title), lang(getOwnerName(phase.owner, p)), prog.stuckDays];
      }),
    ];
    downloadXlsx(`workflow-${type}_${new Date().toISOString().slice(0, 10)}.xlsx`, type, rows);
  };

  return (
    <div id="tab-workflow" className="legacy-vars">
      <PageHead crumb={t("workflow.crumb")} title={t("workflow.title")} subtitle={t("workflow.sub")} />
      <div className="sd-kpi-grid">
        <div className="sd-kpi k-total" style={{ cursor: "default" }}>
          <div className="sd-kpi-lbl">{t("workflow.k_all")}</div>
          <div className="sd-kpi-val">{allOfType.length}</div>
          <div className="sd-kpi-sub">{typeLabel}</div>
        </div>
        <div className="sd-kpi k-amount" style={{ cursor: "default" }}>
          <div className="sd-kpi-lbl">{t("workflow.k_value")}</div>
          <div className="sd-kpi-val">{money(totalValue)}</div>
          <div className="sd-kpi-sub">{t("workflow.baht")}</div>
        </div>
        <div className="sd-kpi k-wait" style={{ cursor: "default" }}>
          <div className="sd-kpi-lbl">{t("workflow.k_progress")}</div>
          <div className="sd-kpi-val">{inProgress}</div>
          <div className="sd-kpi-sub">{t("workflow.items")}</div>
        </div>
        <div className="sd-kpi k-over" style={{ cursor: "default" }}>
          <div className="sd-kpi-lbl">{t("workflow.k_notstarted")}</div>
          <div className="sd-kpi-val">{notStarted}</div>
          <div className="sd-kpi-sub">{t("workflow.items")}</div>
        </div>
        <div className="sd-kpi k-done" style={{ cursor: "default" }}>
          <div className="sd-kpi-lbl">{t("workflow.k_done")}</div>
          <div className="sd-kpi-val">{completed}</div>
          <div className="sd-kpi-sub">{t("workflow.items")}</div>
        </div>
      </div>

      <div className="wf-subtabs">
        {(["gr", "capex", "mail"] as const).map((k) => (
          <button key={k} type="button" className={cn("wf-subtab", type === k && "active")} onClick={() => setType(k)}>
            {WF_META[k].icon} {k === "gr" ? "GR" : k === "capex" ? "Capex" : "Mail"} Workflow <span className="wf-count">{lists[k].length}</span>
          </button>
        ))}
      </div>
      <div className="wf-statustabs">
        <button type="button" data-wfstatus="active" className={cn("wf-statustab", status === "active" && "active")} onClick={() => setStatus("active")}>
          ⏳ {t("workflow.s_active")} <span className="wf-count">{activeList.length}</span>
        </button>
        <button type="button" data-wfstatus="done" className={cn("wf-statustab", status === "done" && "active")} onClick={() => setStatus("done")}>
          ✅ {t("workflow.s_done")} <span className="wf-count">{doneList.length}</span>
        </button>
      </div>

      <div className="sd-filter-bar">
        <input className="search-input" type="text" placeholder={t("workflow.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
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
        <button type="button" className="btn-secondary-lg" onClick={exportWf}>📤 {t("board.sd_export")}</button>
        <select className={SELECT_CLASS} value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">{t("workflow.f_stage_all")}</option>
          <option value="early">{t("workflow.f_early")}</option>
          <option value="middle">{t("workflow.f_middle")}</option>
          <option value="waiting">{t("workflow.f_waiting")}</option>
          <option value="near-done">{t("workflow.f_near")}</option>
          <option value="done">{t("workflow.f_done")}</option>
        </select>
        <select className={SELECT_CLASS} value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">{t("workflow.f_owner_all")}</option>
          <optgroup label={t("workflow.f_roles")}>
            {Object.keys(ROLE_MAP).map((k) => (
              <option key={k} value={k}>{t(`workflow.role_${k}`)}</option>
            ))}
          </optgroup>
          {salespeople.length ? (
            <optgroup label={t("workflow.f_people", { count: salespeople.length })}>
              {salespeople.map((s) => (
                <option key={s} value={`sp:${s}`}>{s}</option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </div>

      <div className="wf-list">
        {filtered.slice(0, 200).map((p) => {
          const prog = progMap.get(p.id) ?? calcWFProgress(p, type);
          const phase = prog.phases[Math.min(prog.currentPhase, prog.phases.length - 1)];
          const isDone = prog.percent === 100;
          const passedByBI = !isDone && wfHasBI(p);
          const cust = findCustomerByCode(p.customerCode);
          const salesPerson = cust?.salesperson || "-";
          const detail = prog.phaseDetails[Math.min(prog.currentPhase, prog.phaseDetails.length - 1)];
          return (
            <div key={p.id} className={cn("wf-card", (progMap.get(p.id)?.stuckDays ?? 0) >= 14 && "is-overdue")} onClick={() => openJob(p.id)}>
              <div className="wf-card-head">
                <div className="wf-card-doc">{docLabel(p)}</div>
                <div className="wf-card-info">
                  <div className="wf-card-customer">{p.customer || "-"}</div>
                  <div className="wf-card-detail">
                    {p.title || p.group || "-"}
                    {salesPerson !== "-" ? <> • <b style={{ color: "var(--primary)" }}>{t("workflow.sales")}: {salesPerson}</b></> : null}
                  </div>
                </div>
                <div className="wf-card-amount">{money(p.value)}</div>
                <span className={cn("wf-card-type", type === "capex" && "capex", type === "mail" && "mail")}>
                  {WF_META[type].icon} {WF_META[type].short}
                </span>
              </div>
              <div className={cn("wf-progress", isDone && "done")}>
                <div className="wf-progress-fill" style={{ width: `${prog.percent}%` }} />
              </div>
              <div className="wf-timeline">
                {prog.phases.map((ph: any, i: number) => {
                  let cls = "";
                  if (i < prog.currentPhase) cls = "done";
                  else if (i === prog.currentPhase && !isDone) cls = "current";
                  const pd = prog.phaseDetails[i];
                  const sub = i < prog.currentPhase ? `✓ ${t("workflow.p_done")}` : i === prog.currentPhase && !isDone ? `${pd.done}/${pd.total}` : t("workflow.p_wait");
                  return (
                    <div key={ph.num} className={cn("wf-step", cls)}>
                      <div className="wf-step-dot">{i < prog.currentPhase ? "✓" : ph.num}</div>
                      <div className="wf-step-label">{lang(ph.title)}</div>
                      <div className="wf-step-sub">{sub}</div>
                    </div>
                  );
                })}
              </div>
              {isDone ? (
                <div className="wf-done-banner">✓ {t("workflow.all_done")}</div>
              ) : passedByBI ? (
                <div className="wf-done-banner" style={{ background: "#eef2ff", color: "#3730a3", borderColor: "#c7d2fe" }}>✅ {t("workflow.passed_bi")}</div>
              ) : (
                <div className="wf-status-banner">
                  <div className="wf-status-line">
                    <span className="wf-stuck-tag">🔴 {t("workflow.stuck_at", { n: phase.num })}: {lang(phase.title)}</span>
                    {prog.stuckDays > 0 ? (
                      <span className={cn("wf-stuck-badge", prog.stuckDays >= 14 ? "alert" : prog.stuckDays >= 7 ? "warn" : "")}>⏱ {t("workflow.stuck_days", { count: prog.stuckDays })}</span>
                    ) : null}
                  </div>
                  <div className="wf-status-line">
                    <b>🔔 {t("workflow.waiting")}:</b>{" "}
                    <span style={{ color: "var(--primary)", fontWeight: 600 }}>{lang(getOwnerName(phase.owner, p))}</span>
                  </div>
                  {detail.missing.length > 0 ? (
                    <div className="wf-missing-box">
                      <div className="wf-missing-title">⚠ {t("workflow.todo_here")}:</div>
                      <div className="wf-missing-list">
                        {detail.missing.map((m: string) => (
                          <span key={m} className="wf-missing-chip">☐ {lang(m)}</span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
              <div className="wf-card-meta">
                <span>📊 {t("workflow.total")} <b>{prog.done}/{prog.total}</b> {t("workflow.steps")} ({prog.percent}%)</span>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="sd-empty" style={{ padding: 24, textAlign: "center", color: "var(--text-muted)" }}>
          <div style={{ fontSize: 44, marginBottom: 8 }}>{searching ? "🔍" : allOfType.length === 0 ? "📭" : status === "active" ? "✅" : "⏳"}</div>
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>
            {searching
              ? t("workflow.empty_search", { q: search })
              : allOfType.length === 0
                ? t("workflow.empty_none", { type: typeLabel })
                : status === "active"
                  ? t("workflow.empty_active")
                  : t("workflow.empty_done")}
          </div>
          {!searching && allOfType.length === 0 ? (
            <div style={{ fontSize: 12, lineHeight: 1.8, textAlign: "left", maxWidth: 520, margin: "14px auto", background: "#fef3c7", padding: "14px 18px", borderRadius: 8, border: "1px solid #fcd34d" }}>
              <b>💡 {t("workflow.why_none")}</b>
              <br />
              {t("workflow.why_body")}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
