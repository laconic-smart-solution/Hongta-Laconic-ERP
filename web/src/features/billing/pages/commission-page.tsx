import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { PageHead } from "@/components/common/page-head";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import {
  COMM_META,
  COMM_WARN_DAYS,
  _commMonthlyData,
  _commPeriodDefault,
  _ownerGroups,
  _ownerIsMe,
  _ownerMatch,
  canSeeCommissionSummary,
  commissionStatus,
  docLabel,
} from "@/features/billing/legacy/views.legacy";
import { useViewData } from "@/shared/queries/view-data.query";
import { useUiStore } from "@/shared/stores/ui-store";
import { formatBaht } from "@/util/money";
import { downloadXlsx, type XlsxCell } from "@/util/xlsx";

const SELECT_CLASS = FILTER_SELECT_CLASS;
const STATES = ["warn", "overdue", "ontrack", "ok", "late"] as const;
type State = (typeof STATES)[number];
const ORDER: Record<string, number> = { overdue: 0, warn: 1, ontrack: 2, late: 3, ok: 4 };

export function CommissionPage() {
  const { t } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useViewData();
  const openJob = useUiStore((state) => state.openJob);
  const [owner, setOwner] = useState("");
  const [state, setState] = useState<State | "">("");
  const def = useMemo(() => (data ? _commPeriodDefault() : { start: "", end: "" }), [data]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  const seeAll = Boolean(data) && canSeeCommissionSummary();
  const owners = useMemo(
    () => (data ? _ownerGroups(data.projects.map((p) => String(p.primaryOwner || "").trim()).filter(Boolean)) : []),
    [data],
  );

  const calc = useMemo(() => {
    if (!data) return { rows: [] as Array<{ p: any; s: any }>, counts: {} as Record<string, number> };
    const fOwner = seeAll ? owner : "";
    const mine = (p: any) => seeAll || _ownerIsMe(p.primaryOwner);
    const all: Array<{ p: any; s: any }> = [];
    data.projects.forEach((p) => {
      if (p.closeStatus === "ยกเลิก") return;
      const s = commissionStatus(p);
      if (!s || !mine(p) || !_ownerMatch(p.primaryOwner, fOwner)) return;
      all.push({ p, s });
    });
    const counts: Record<string, number> = { ok: 0, late: 0, overdue: 0, warn: 0, ontrack: 0 };
    all.forEach(({ s }) => (counts[s.state] += 1));
    const rows = all
      .filter(({ s }) => !state || s.state === state)
      .sort((a, b) => ORDER[a.s.state] - ORDER[b.s.state] || a.s.daysLeft - b.s.daysLeft);
    return { rows, counts };
  }, [data, owner, seeAll, state]);

  const reminder = useMemo(() => {
    let warn = 0;
    let overdue = 0;
    let minLeft = Infinity;
    (data?.projects ?? []).forEach((p) => {
      const s = commissionStatus(p);
      if (!s) return;
      if (s.state === "warn") {
        warn += 1;
        if (s.daysLeft < minLeft) minLeft = s.daysLeft;
      } else if (s.state === "overdue") {
        overdue += 1;
      }
    });
    return { warn, overdue, minLeft: Number.isFinite(minLeft) ? minLeft : 0 };
  }, [data]);

  const pStart = start || def.start;
  const pEnd = end || def.end;
  const monthly = useMemo(() => (data && seeAll ? _commMonthlyData(pStart, pEnd) : []), [data, seeAll, pStart, pEnd]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  const stateLabel = (k: string) => t(`commission.chip_${k}`);
  const exportList = () => {
    const rows: XlsxCell[][] = [
      ["SO", t("commission.col_customer"), t("commission.col_owner"), t("commission.col_so"), t("commission.col_deadline"), "IV", t("commission.col_iv_date"), t("commission.col_left"), t("commission.col_status")],
      ...calc.rows.map(({ p, s }) => [
        docLabel(p),
        p.customer || "",
        p.primaryOwner || "",
        s.soIso,
        s.deadline,
        s.ivNum || t("commission.iv_none"),
        s.ivIso || "",
        s.ivNum ? "" : s.daysLeft,
        stateLabel(s.state),
      ]),
    ];
    downloadXlsx(`commission_${new Date().toISOString().slice(0, 10)}.xlsx`, "commission", rows);
  };
  const exportMonthly = () => {
    downloadXlsx(`commission-monthly_${pStart}_${pEnd}.xlsx`, "monthly", [
      [t("commission.m_owner"), t("commission.m_count"), t("commission.m_amount"), t("commission.m_merged")],
      ...monthly.map((x: any) => [x.owner, x.n, x.amt, x.raws.length > 1 ? x.raws.join(" / ") : ""]),
    ]);
  };
  const totN = monthly.reduce((sum: number, x: any) => sum + x.n, 0);
  const totAmt = monthly.reduce((sum: number, x: any) => sum + x.amt, 0);
  const warnColor = (s: State) => COMM_META[s];

  return (
    <div id="tab-commission" className="legacy-vars">
      <PageHead crumb={t("commission.crumb")} title={t("commission.title")} subtitle={t("commission.sub")} />
      {reminder.warn > 0 || reminder.overdue > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-[10px] border-[1.5px] border-[#fdba74] bg-[#fff7ed] px-3.5 py-2.5">
          <b className="text-[14px] text-[#c2410c]">💰 ค่าคอม·佣金时限提醒</b>
          {reminder.warn > 0 ? (
            <span className="font-bold text-[#d97706]">
              ⚠ ใกล้ครบ·快超时(还没IV): {reminder.warn} 单 — เร็วสุดเหลือ·最快剩 {reminder.minLeft} 天
            </span>
          ) : null}
          {reminder.overdue > 0 ? (
            <span className="font-bold text-[#dc2626]">❌ เกินแล้ว·已超时: {reminder.overdue} 单</span>
          ) : null}
          <span className="text-[12px] text-[#9a3412]">
            เปิด SO ภายใน 3 เดือนต้องออก IV · 开SO后3个月内要开IV才有佣金
          </span>
          <button
            type="button"
            onClick={() => setState(reminder.warn > 0 ? "warn" : "overdue")}
            className="ml-auto cursor-pointer rounded-md border-0 bg-[#ea580c] px-3 py-1 text-[12px] font-bold text-white hover:bg-[#c2410c]"
          >
            ดู·查看 →
          </button>
        </div>
      ) : null}
      <div className="filter-bar">
        {seeAll ? (
          <select className={SELECT_CLASS} value={owner} onChange={(event) => setOwner(event.target.value)}>
            <option value="">{t("commission.owner_all")}</option>
            {owners.map((g) => (
              <option key={g.key} value={g.raws[0]}>
                {g.label}
              </option>
            ))}
          </select>
        ) : null}
        <select className={SELECT_CLASS} value={state} onChange={(event) => setState(event.target.value as State | "")}>
          <option value="">{t("commission.all")}</option>
          {STATES.map((k) => (
            <option key={k} value={k}>
              {stateLabel(k)}
            </option>
          ))}
        </select>
        <button type="button" className="btn-secondary-lg" onClick={exportList}>
          📤 {t("board.sd_export")}
        </button>
      </div>

      {seeAll ? (
        <div className="comm-monthly">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <b className="text-[14px] text-[#c2410c]">💰 {t("commission.monthly_title")}</b>
            <span className="ml-1.5 text-[12px] text-[#9a3412]">{t("commission.period")}</span>
            <input type="date" className={SELECT_CLASS} style={{ maxWidth: 160 }} value={pStart} onChange={(e) => setStart(e.target.value)} />
            <span className="text-[#9a3412]">→</span>
            <input type="date" className={SELECT_CLASS} style={{ maxWidth: 160 }} value={pEnd} onChange={(e) => setEnd(e.target.value)} />
            <button type="button" className="btn-secondary-lg text-[12px]" onClick={() => { setStart(""); setEnd(""); }}>
              ↺ {t("commission.period_reset")}
            </button>
            <button type="button" className="btn-secondary-lg text-[12px]" onClick={exportMonthly}>
              📤 {t("commission.export")}
            </button>
          </div>
          <div className="mb-2 text-[11.5px] text-[#9a3412]">{t("commission.monthly_note")}</div>
          {monthly.length === 0 ? (
            <div className="text-[13px] text-[#9a3412]">{t("commission.monthly_empty")}</div>
          ) : (
            <div className="overflow-auto rounded-lg border border-[#fed7aa] bg-white">
              <table className="w-full border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-[#ffedd5]">
                    {[t("commission.m_owner"), t("commission.m_count"), t("commission.m_amount")].map((h) => (
                      <th key={h} className="border-b-2 border-[#fdba74] px-[11px] py-1.5 text-left text-[11.5px] whitespace-nowrap text-[#7c2d12]">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {monthly.map((x: any) => (
                    <tr key={x.owner} className="border-t border-[#fed7aa]">
                      <td className="px-[11px] py-1.5">
                        <b>{x.owner}</b>
                        {x.raws.length > 1 ? (
                          <div className="mt-px text-[10.5px] font-semibold text-[#9a3412]">{t("commission.m_merged_n", { count: x.raws.length })}: {x.raws.join(" / ")}</div>
                        ) : null}
                      </td>
                      <td className="px-[11px] py-1.5">{x.n}</td>
                      <td className="px-[11px] py-1.5 font-extrabold text-[#16a34a]">{formatBaht(x.amt)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-[#fdba74] bg-[#fff7ed]">
                    <td className="px-[11px] py-1.5 font-extrabold">{t("outstanding.total")}</td>
                    <td className="px-[11px] py-1.5 font-extrabold">{totN}</td>
                    <td className="px-[11px] py-1.5 font-extrabold text-[#16a34a]">{formatBaht(totAmt)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      <div className="mb-3.5 flex flex-wrap gap-2.5">
        {STATES.map((k) => {
          const m = warnColor(k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => setState(state === k ? "" : k)}
              className="min-w-[120px] cursor-pointer rounded-[10px] px-3.5 py-[9px] text-left"
              style={{ border: `1.5px solid ${m.c}55`, background: state === k ? m.bg : "#fff" }}
            >
              <div className="text-[11.5px] font-bold" style={{ color: m.c }}>{stateLabel(k)}</div>
              <div className="text-[22px] font-extrabold text-[#0f172a]">
                {calc.counts[k] ?? 0}
                <span className="text-[10px] font-normal text-[#64748b]"> {t("commission.unit")}</span>
              </div>
            </button>
          );
        })}
      </div>

      {calc.rows.length === 0 ? (
        <div className="p-5 text-center text-[14px] text-[#94a3b8]">{t("commission.empty")}</div>
      ) : (
        <div className="max-h-[72vh] overflow-auto rounded-[10px] border border-[#e5e7eb]">
          <table className="w-full border-collapse text-[12.5px]">
            <thead>
              <tr className="bg-[#f8fafc]">
                {["SO", t("commission.col_customer"), t("commission.col_owner"), t("commission.col_so"), t("commission.col_deadline"), "IV", t("commission.col_left"), t("commission.col_status")].map((h) => (
                  <th key={h} className="border-b-2 border-[#e2e8f0] px-2.5 py-[7px] text-left text-[11.5px] whitespace-nowrap text-[#475569]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {calc.rows.map(({ p, s }) => {
                const m = COMM_META[s.state as State];
                const hot = s.state === "overdue" || s.state === "warn";
                return (
                  <tr key={p.id} className="cursor-pointer border-t border-[#f1f5f9]" style={{ background: hot ? m.bg : "#fff" }} onClick={() => openJob(p.id)}>
                    <td className="px-2.5 py-[7px] whitespace-nowrap"><b>{docLabel(p)}</b></td>
                    <td className="px-2.5 py-[7px]">{String(p.customer || "").slice(0, 24)}</td>
                    <td className="px-2.5 py-[7px] whitespace-nowrap">{p.primaryOwner || ""}</td>
                    <td className="px-2.5 py-[7px] whitespace-nowrap">{s.soIso}</td>
                    <td className="px-2.5 py-[7px] font-bold whitespace-nowrap" style={{ color: hot ? m.c : "#475569" }}>{s.deadline}</td>
                    <td className="px-2.5 py-[7px]">
                      {s.ivNum ? (
                        <span className="font-bold text-[#16a34a]">{s.ivNum}{s.ivIso ? ` (${s.ivIso})` : ""}</span>
                      ) : (
                        <span className="font-bold text-[#dc2626]">{t("commission.iv_none")}</span>
                      )}
                    </td>
                    <td className="px-2.5 py-[7px] whitespace-nowrap">
                      {s.ivNum ? (
                        "—"
                      ) : s.daysLeft < 0 ? (
                        <b className="text-[#dc2626]">{t("commission.over_days", { count: -s.daysLeft })}</b>
                      ) : (
                        <b style={{ color: s.daysLeft <= COMM_WARN_DAYS ? "#d97706" : "#16a34a" }}>{t("commission.days", { count: s.daysLeft })}</b>
                      )}
                    </td>
                    <td className="px-2.5 py-[7px] whitespace-nowrap">
                      <span className="rounded-md px-2 py-0.5 text-[11px] font-bold" style={{ color: m.c, background: m.bg }}>{stateLabel(s.state)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
