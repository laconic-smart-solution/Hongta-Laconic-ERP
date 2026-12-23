import type { CSSProperties } from "react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  calcWFProgress,
  canSeeAmount,
  displayDate,
  displayYear,
  findCustomerByCode,
  isOutstandingTracking,
  projectNeedsCapex,
  projectNeedsGR,
} from "@/features/billing/legacy/views.legacy";
import {
  isDualPoCmWait,
  projectAmount,
  requiredFlags,
  slaStatus,
  sortByStageThenDate,
} from "@/features/billing/legacy/pipeline.legacy";
import { passToolbarFilters } from "@/features/billing/pass-toolbar-filters";
import { useViewData } from "@/shared/queries/view-data.query";
import { useUiStore } from "@/shared/stores/ui-store";
import { cn } from "@/util/cn";


function closeStyle(s: string): CSSProperties {
  if (s === "รับชำระเรียบร้อย") return { color: "#16a34a", fontWeight: 600 };
  if (s === "ลดหนี้") return { color: "#92400e" };
  if (s === "ยกเลิก") return { color: "#dc2626" };
  if (s === "หนี้เสีย") return { color: "#7c2d12", fontWeight: 600 };
  return {};
}

function money(n: number) {
  return canSeeAmount() ? (Number(n) || 0).toLocaleString() : "🔒";
}

function stageTip(st: any, short: string) {
  if (!st) return short;
  const owner = st.owner ? `owner: ${st.owner}` : "";
  const dept = st.dept ? `dept: ${st.dept}` : "";
  return [`[${short}]`, owner, dept].filter(Boolean).join("\n");
}

function StageCell({ st, short }: { st: any; short: string }) {
  if (!st || (!st.docNumber && !st.owner && !st.dept)) {
    return <span className="text-muted-foreground">-</span>;
  }
  return (
    <span title={stageTip(st, short)} className={st.owner ? "font-medium" : "text-muted-foreground"}>
      {st.docNumber ? <code className="text-[11px]">{st.docNumber}</code> : "·"}
    </span>
  );
}

function Thumb({ url, alt }: { url?: string; alt: string }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="mr-1 inline-block align-middle">
      <img src={url} alt={alt} className="h-7 w-7 rounded border border-[#cbd5e1] object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
    </a>
  );
}

export function ListPage() {
  const { t } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useViewData();
  const openJob = useUiStore((state) => state.openJob);
  const filter = useUiStore((state) => state.billingFilter);
  const [showClosed, setShowClosed] = useState(false);

  const projects = data?.projects ?? [];

  const { visible, hiddenClosed, years } = useMemo(() => {
    const passed = (projects as any[]).filter((p) => passToolbarFilters(p, filter));
    const open = passed.filter((p) => isOutstandingTracking(p)).sort(sortByStageThenDate);
    const closed = passed.filter((p) => !isOutstandingTracking(p)).sort(sortByStageThenDate);
    const showAll = showClosed || Boolean(filter.close) || Boolean(filter.search?.trim());
    const visible = showAll ? [...open, ...closed] : open;
    const yearSet = new Set(projects.map((p: any) => String(displayYear(p.year) || "").trim()).filter(Boolean));
    return { visible, hiddenClosed: closed.length, years: [...yearSet].sort((a, b) => Number(b) - Number(a)) };
  }, [filter, projects, showClosed]);

  void years;

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  return (
    <div>
      <div className="list-hint">{t("list.hint")}</div>
      <div className="list-wrap">
        <table className="list-table list-table-wide">
          <thead>
            <tr>
              <th>#</th>
              <th>{t("cols.year")}</th>
              <th>{t("cols.date")}</th>
              <th>{t("cols.code")}</th>
              <th>{t("cols.customer")}</th>
              <th>{t("cols.branch")}</th>
              <th>{t("cols.group")}</th>
              <th>{t("cols.detail")}</th>
              <th className="num">{t("cols.amount")}</th>
              <th style={{ background: "#fee2e2", color: "#991b1b" }}>{t("cols.issue")}</th>
              <th>{t("cols.owner")}</th>
              <th>{t("cols.dept")}</th>
              <th>{t("cols.qt")}</th>
              <th>{t("cols.po")}</th>
              <th>{t("cols.so")}</th>
              <th>{t("cols.required")}</th>
              <th>{t("cols.delivery")}</th>
              <th>{t("cols.signer")}</th>
              <th>{t("cols.photo")}</th>
              <th>{t("cols.capex")}</th>
              <th>{t("cols.ai")}</th>
              <th>{t("cols.iv")}</th>
              <th>{t("cols.bi")}</th>
              <th>{t("cols.re")}</th>
              <th>{t("cols.close")}</th>
              <th>{t("cols.close_date")}</th>
              <th>{t("cols.main_owner")}</th>
              <th>{t("cols.notes")}</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={28} className="px-3 py-8 text-center text-muted-foreground">
                  {showClosed ? t("list.empty") : t("list.empty_open")}
                  {!showClosed ? <div className="mt-1 text-[11px]">{t("list.empty_closed_hint")}</div> : null}
                </td>
              </tr>
            ) : visible.map((p: any, idx: number) => {
              const issue = p.status === "issue" || p.eventType;
              const sla = slaStatus(p);
              const rowCls = cn(
                "border-t border-border hover:bg-[#eff6ff]",
                p.closeStatus === "รับชำระเรียบร้อย" && "row-paid",
                issue && "row-issue",
                isDualPoCmWait(p) && "row-dual",
                sla?.overdue && "row-overdue",
              );
              const flags = requiredFlags(p);
              const wantsGR = projectNeedsGR(p) || findCustomerByCode?.(p?.customerCode)?.requiresGR;
              const wantsCapex = projectNeedsCapex(p) || findCustomerByCode?.(p?.customerCode)?.requiresCapex;
              const grProg = (wantsGR || p.capexNeeded) ? calcWFProgress(p, "gr") : null;
              const cxProg = (wantsCapex || p.capexNeeded) ? calcWFProgress(p, "capex") : null;
              const noteText = p.notes || p.statusText || "ยังไม่ระบุสถานะ · 未指定状态";
              return (
                <tr key={p.id} className={rowCls}>
                  <td className="whitespace-nowrap">
                    <button
                      type="button"
                      title={t("job.edit")}
                      aria-label={t("job.edit")}
                      onClick={() => openJob(String(p.id))}
                      className="mr-1.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#bfdbfe] bg-[#eff6ff] text-[13px] text-[#2563eb] hover:bg-[#dbeafe]"
                    >
                      ✏️
                    </button>
                    <span>{idx + 1}</span>
                  </td>
                  <td>{displayYear(p.year) || "-"}</td>
                  <td>{displayDate(p.startDate || p.soDate) || "-"}</td>
                  <td>{p.customerCode || "-"}</td>
                  <td>{p.customer || "-"}</td>
                  <td>{p.branch || "-"}</td>
                  <td>{p.group || "-"}</td>
                  <td className="max-w-[220px] truncate" title={p.title || p.detail || ""}>{p.title || p.detail || "-"}</td>
                  <td className="num">{money(projectAmount(p))}</td>
                  <td>{issue ? (p.eventType || p.statusText || "issue") : "-"}</td>
                  <td>{p.stages?.[p.currentStage]?.owner || p.primaryOwner || "-"}</td>
                  <td>{p.stages?.[p.currentStage]?.dept || p.dept || "-"}</td>
                  <td><StageCell st={p.stages?.QT} short="QT" /></td>
                  <td>{p.poNumber ? <code className="text-[11px]">{p.poNumber}</code> : <span className="text-muted-foreground">-</span>}</td>
                  <td><StageCell st={p.stages?.SO} short="SO/SN" /></td>
                  <td>
                    {flags.length ? flags.map((f) => (
                      <span key={f} className="mr-0.5 inline-block rounded bg-[#eff6ff] px-1 text-[10px] font-semibold text-[#1d4ed8]">{f}</span>
                    )) : <span className="text-muted-foreground">-</span>}
                  </td>
                  <td>
                    <Thumb url={p.cmImageUrl} alt="CM" />
                    {p.cmStatus ? <small className="rounded bg-[#fef3c7] px-1.5 py-0.5 text-[10px]">{String(p.cmStatus).split(" · ")[0]}</small> : (p.cmImageUrl ? null : <span className="text-muted-foreground">-</span>)}
                  </td>
                  <td>{p.cmName ? <small>{p.cmName}</small> : <span className="text-muted-foreground">-</span>}</td>
                  <td>
                    {p.photoUrl ? <Thumb url={p.photoUrl} alt="Work" /> : (p.hasPhoto || p.cmHasPhoto ? <span className="font-bold text-emerald-600">✓</span> : <span className="text-muted-foreground">-</span>)}
                  </td>
                  <td>
                    {wantsGR && grProg ? <small className="mb-0.5 block rounded bg-[#dbeafe] px-1 text-[9px] text-[#1e40af]">GR {grProg.percent}%</small> : null}
                    {wantsCapex && cxProg ? <small className="block rounded bg-[#fef3c7] px-1 text-[9px] text-[#92400e]">CX {cxProg.percent}%</small> : null}
                    {!wantsGR && !wantsCapex && !p.capexNeeded ? <span className="text-muted-foreground">-</span> : null}
                  </td>
                  <td><StageCell st={p.stages?.AI} short="AI" /></td>
                  <td><StageCell st={p.stages?.IV} short="IV" /></td>
                  <td><StageCell st={p.stages?.BI} short="BI" /></td>
                  <td><StageCell st={p.stages?.PAID} short="RE" /></td>
                  <td><small style={closeStyle(p.closeStatus || "")}>{p.closeStatus || "-"}</small></td>
                  <td><small>{displayDate(p.closedDate) || "-"}</small></td>
                  <td><small>{p.primaryOwner || "-"}</small></td>
                  <td className="max-w-[180px] truncate" title={noteText}>{noteText}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="sd-footer mt-2.5 flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
        <span>{t("list.footer", { count: visible.length })}</span>
        {!showClosed && hiddenClosed > 0 ? <span>{t("list.hidden", { n: hiddenClosed })}</span> : null}
        {hiddenClosed > 0 || showClosed ? (
          <button type="button" className="rounded border border-border bg-card px-2 py-0.5 text-[12px] hover:bg-muted" onClick={() => setShowClosed((v) => !v)}>
            {showClosed ? t("list.hide_closed") : t("list.show_closed", { n: hiddenClosed })}
          </button>
        ) : null}
      </div>
    </div>
  );
}
