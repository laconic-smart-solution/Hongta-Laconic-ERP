import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { PageHead } from "@/components/common/page-head";
import { displayDate } from "@/features/billing/legacy/workpath.legacy";
import {
  WP_DEPTS,
  WP_NODES,
  WP_STATUS_META,
  applyFilters,
  buildItems,
  daysOf,
  depOf,
  detailOf,
  docOf,
  docsOf,
  dueISO,
  isDone,
  jobDateISO,
  ownerGroups,
  ownerMatch,
  sortItems,
  stageEnteredISO,
  statusOf,
  type SortCol,
  type WpDeptKey,
  type WpKind,
  type WpNode,
} from "@/features/billing/util/workpath-calc";
import { useWorkpathLegacy } from "@/shared/queries/workpath-legacy.query";
import type { WpProject } from "@/shared/services/workpath-legacy.service";
import { useUiStore } from "@/shared/stores/ui-store";
import { formatBaht } from "@/util/money";
import { downloadXlsxSheets, type XlsxCell } from "@/util/xlsx";

const KIND_TAG: Record<Exclude<WpKind, "view">, { cls: string; key: string }> = {
  approve: { cls: "bg-[#dcfce7] text-[#166534]", key: "workpath.kind_approve" },
  recv: { cls: "bg-[#dbeafe] text-[#1e40af]", key: "workpath.kind_recv" },
  entry: { cls: "bg-[#f3e8ff] text-[#6b21a8]", key: "workpath.kind_entry" },
};

export function WorkpathPage() {
  const { t, i18n } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useWorkpathLegacy();
  const openJob = useUiStore((state) => state.openJob);

  const [deptFilter, setDeptFilter] = useState<"" | WpDeptKey>("");
  const [open, setOpen] = useState("");
  const [kw, setKw] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [owner, setOwner] = useState("");
  const [status, setStatus] = useState("");
  const [sortCol, setSortCol] = useState<SortCol>("days");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(20);

  const filters = useMemo(() => ({ kw, from, to, owner, status }), [kw, from, to, owner, status]);
  const itemsMap = useMemo(() => (data ? buildItems(data) : {}), [data]);
  const owners = useMemo(() => (data ? ownerGroups(data) : []), [data]);

  const nodeItems = useMemo(() => {
    const out: Record<string, WpProject[]> = {};
    WP_NODES.forEach((n) => {
      out[n.key] = applyFilters(itemsMap[n.key] ?? [], filters);
    });
    return out;
  }, [itemsMap, filters]);

  // Testing `_wpVisibleNodes`: the "rest" node hides itself when empty.
  const visibleNodes = useMemo(
    () => WP_NODES.filter((n) => (!deptFilter || n.dep === deptFilter) && (!n.src || (nodeItems[n.key] ?? []).length > 0)),
    [deptFilter, nodeItems],
  );

  // Testing `_wpEnsureSelection`.
  useEffect(() => {
    if (!visibleNodes.some((n) => n.key === open)) {
      const withItems = visibleNodes.find((n) => (nodeItems[n.key] ?? []).length > 0);
      setOpen((withItems ?? visibleNodes[0])?.key ?? "");
    }
  }, [visibleNodes, nodeItems, open]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  // Testing paints short `_WP_NODES[].t` / `.z` on flow + summary cards — never the long dash.tile titles.
  const nodeTitle = (n: WpNode) => {
    if (i18n.language.startsWith("zh")) return n.z;
    if (i18n.language === "th" || i18n.language === "en") return n.t;
    return `${n.t} · ${n.z}`;
  };
  const deptLabel = (k: string) => t(`workpath.dept_${k}`);
  const node = WP_NODES.find((n) => n.key === open);
  const dep = node ? depOf(node.dep) : undefined;
  const all = node ? sortItems(nodeItems[node.key] ?? [], sortCol, sortDir) : [];
  const total = all.length;
  const pages = Math.max(1, Math.ceil(total / per));
  const curPage = Math.min(Math.max(page, 1), pages);
  const start = (curPage - 1) * per;
  const rows = all.slice(start, start + per);
  const hi = Boolean(kw.trim());
  const maxN = Math.max(1, ...visibleNodes.map((n) => (nodeItems[n.key] ?? []).length));

  const reset = () => {
    setKw("");
    setFrom("");
    setTo("");
    setOwner("");
    setStatus("");
    setPage(1);
  };
  const sort = (col: SortCol) => {
    if (sortCol === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortCol(col);
      setSortDir("desc");
    }
  };
  const arrow = (c: SortCol) => (sortCol === c ? (sortDir === "asc" ? " ▲" : " ▼") : "");
  const th = (c: SortCol, label: string) => (
    <th className="wp-th" onClick={() => sort(c)}>
      {label}
      {arrow(c)}
    </th>
  );

  const head: XlsxCell[] = [
    t("workpath.col_doc"),
    t("workpath.col_docs"),
    t("workpath.col_customer"),
    t("workpath.col_detail"),
    t("workpath.col_value"),
    t("workpath.col_entered"),
    t("workpath.col_days"),
    t("workpath.col_due"),
    t("workpath.col_owner"),
    t("workpath.col_status"),
    t("workpath.col_note"),
  ];
  const rowOf = (p: WpProject): XlsxCell[] => [
    docOf(p),
    docsOf(p),
    String(p.customer || ""),
    detailOf(p),
    Number(p.value) || 0,
    stageEnteredISO(p),
    daysOf(p),
    dueISO(p),
    String(p.primaryOwner || ""),
    t(`workpath.status_${statusOf(p)}`),
    String(p.note || ""),
  ];
  const exportThis = () => {
    if (!node) return;
    downloadXlsxSheets(`workpath_${node.key}_${new Date().toISOString().slice(0, 10)}.xlsx`, [
      { name: node.key.slice(0, 31), rows: [head, ...all.map(rowOf)] },
    ]);
  };
  const exportAll = () => {
    const seen = new Map<string, XlsxCell[]>();
    WP_NODES.filter((n) => !deptFilter || n.dep === deptFilter).forEach((n) => {
      sortItems(nodeItems[n.key] ?? [], sortCol, sortDir).forEach((p) => {
        const hit = seen.get(p.id);
        if (hit) hit[0] = `${hit[0]}, ${nodeTitle(n)}`;
        else seen.set(p.id, [nodeTitle(n), ...rowOf(p)]);
      });
    });
    downloadXlsxSheets(`workpath_all_${new Date().toISOString().slice(0, 10)}.xlsx`, [
      { name: "all", rows: [[t("workpath.col_step"), ...head], ...seen.values()] },
    ]);
  };

  // Summary — Testing `_wpDrawSummary`.
  const summaryNodes = WP_NODES.filter((n) => !deptFilter || n.dep === deptFilter);
  let stepSum = 0;
  let bestKey = "";
  let bestN = -1;
  const uniq = new Map<string, WpProject>();
  const deptUniq: Record<string, Set<string>> = {};
  summaryNodes.forEach((n) => {
    const items = nodeItems[n.key] ?? [];
    stepSum += items.length;
    if (items.length > bestN) {
      bestN = items.length;
      bestKey = n.key;
    }
    items.forEach((p) => {
      uniq.set(p.id, p);
      (deptUniq[n.dep] ??= new Set()).add(p.id);
    });
  });
  const uv = [...uniq.values()];
  const near = uv.filter((p) => statusOf(p) === "near").length;
  const over = uv.filter((p) => statusOf(p) === "over").length;
  const doneCount = data.projects.filter((p) => {
    if (!isDone(p)) return false;
    if (!ownerMatch(p.primaryOwner, owner)) return false;
    if (from || to) {
      const jd = jobDateISO(p);
      if (from && (!jd || jd < from)) return false;
      if (to && (!jd || jd > to)) return false;
    }
    return true;
  }).length;
  const bestNode = WP_NODES.find((n) => n.key === bestKey);
  const dmax = Math.max(1, ...WP_DEPTS.map((d) => deptUniq[d.k]?.size ?? 0));

  const kindTag = (kind: WpKind) =>
    kind === "view" ? null : (
      <span className={`rounded-[5px] px-[5px] py-px text-[9px] font-bold ${KIND_TAG[kind].cls}`}>{t(KIND_TAG[kind].key)}</span>
    );

  return (
    <div id="tab-workpath">
      <PageHead
        crumb={t("workpath.crumb")}
        title={t("workpath.title")}
        subtitle={t("workpath.sub")}
        action={
          <button type="button" className="wp-export-all" onClick={exportAll}>
            ⬇ {t("workpath.export")}
          </button>
        }
      />
      <div className="wp-toolbar">
        <div className="wp-fld" style={{ flex: 1, minWidth: 230 }}>
          <label>{t("workpath.search")}</label>
          <input className="wp-search" type="text" value={kw} placeholder={t("workpath.search_ph")} onChange={(e) => { setKw(e.target.value); setPage(1); }} />
        </div>
        <div className="wp-fld">
          <label>{t("workpath.date_from")}</label>
          <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        </div>
        <div className="wp-fld">
          <label>{t("workpath.date_to")}</label>
          <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
        </div>
        <div className="wp-fld">
          <label>{t("workpath.owner")}</label>
          <select value={owner} onChange={(e) => { setOwner(e.target.value); setPage(1); }}>
            <option value="">{t("workpath.owner_all")}</option>
            {owners
              .filter((g) => g.known)
              .map((g) => (
                <option key={g.key} value={g.raws[0]}>
                  {g.label}
                  {g.raws.length > 1 ? ` (${g.raws.length})` : ""}
                </option>
              ))}
            {owners.some((g) => !g.known) ? (
              <optgroup label={t("workpath.owner_unknown", { count: owners.filter((g) => !g.known).length })}>
                {owners
                  .filter((g) => !g.known)
                  .map((g) => (
                    <option key={g.key} value={g.raws[0]}>
                      {g.label}
                      {g.raws.length > 1 ? ` (${g.raws.length})` : ""}
                    </option>
                  ))}
              </optgroup>
            ) : null}
          </select>
        </div>
        <div className="wp-fld">
          <label>{t("workpath.status")}</label>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">{t("workpath.owner_all")}</option>
            <option value="normal">{t("workpath.status_normal")}</option>
            <option value="near">{t("workpath.status_near")}</option>
            <option value="over">{t("workpath.status_over")}</option>
          </select>
        </div>
        <div className="wp-fld">
          <label>&nbsp;</label>
          <button type="button" className="wp-reset" onClick={reset}>
            {t("workpath.reset")}
          </button>
        </div>
      </div>

      <div className="wp-tabs">
        {[{ k: "" as const, c: "#0f766e" }, ...WP_DEPTS].map((ch) => {
          const on = deptFilter === ch.k;
          return (
            <button
              key={ch.k || "all"}
              type="button"
              onClick={() => {
                setDeptFilter(ch.k);
                setOpen("");
                setPage(1);
              }}
              style={{ borderColor: on ? ch.c : "#e2e8f0", background: on ? ch.c : "#fff", color: on ? "#fff" : "#475569" }}
              className="cursor-pointer rounded-[22px] border-[1.5px] px-4 py-[7px] text-[12.5px] font-bold"
            >
              {ch.k ? deptLabel(ch.k) : t("workpath.dept_all")}
            </button>
          );
        })}
      </div>

      <div className="wp-flowwrap">
        <div className="wp-flow">
          {visibleNodes.length === 0 ? <div className="p-3.5 text-[13px] text-[#94a3b8]">{t("workpath.no_steps")}</div> : null}
          {visibleNodes.map((n, pos) => {
            const d = depOf(n.dep);
            const items = nodeItems[n.key] ?? [];
            const nc = items.length;
            const overN = items.filter((p) => statusOf(p) === "over").length;
            const active = open === n.key;
            const prev = pos > 0 ? visibleNodes[pos - 1] : undefined;
            return (
              <div key={n.key} className="contents">
                {prev && prev.dep !== n.dep ? (
                  <div className="wp-sep" />
                ) : pos > 0 ? (
                  <div className="wp-arrow">→</div>
                ) : null}
                <div
                  className="wp-step"
                  onClick={() => { setOpen(n.key); setPage(1); }}
                  style={{
                    borderColor: active ? d.c : d.soft,
                    background: active ? d.tint : "#fff",
                    boxShadow: active ? `0 0 0 3px ${d.c}22` : "0 1px 2px rgba(15,23,42,.05)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-[19px] min-w-[19px] items-center justify-center rounded-[20px] px-[5px] text-[10.5px] font-extrabold text-white" style={{ background: d.c }}>
                      {pos + 1}
                    </span>
                    <span className="text-[18px]">{n.ic}</span>
                  </div>
                  <div className="mt-[7px] text-[12px] leading-[1.25] font-bold text-[#1e293b]">{nodeTitle(n)}</div>
                  <div className="mt-[3px]">{kindTag(n.kind)}</div>
                  <div className="mt-1.5 flex items-baseline gap-[5px]">
                    <b className="text-[21px]" style={{ color: nc ? "#0f172a" : "#cbd5e1" }}>{nc}</b>
                    <span className="text-[10px] text-[#94a3b8]">{t("workpath.pending_unit")}</span>
                  </div>
                  {overN ? <div className="mt-[5px] inline-block rounded-md bg-[#fef2f2] px-[7px] py-0.5 text-[10px] font-bold text-[#dc2626]">⚠ {t("workpath.over_n", { count: overN })}</div> : null}
                  <div className="mt-[7px] h-[5px] rounded-[3px] bg-[#eef2f7]">
                    <div className="h-full rounded-[3px]" style={{ width: `${Math.round((nc / maxN) * 100)}%`, background: d.c }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {node && dep ? (
        <div>
          <div className="mt-2.5 mb-2.5 flex flex-wrap items-center gap-[11px]">
            <div className="flex size-11 flex-none items-center justify-center rounded-[12px] text-[22px] text-white" style={{ background: dep.c }}>
              {node.ic}
            </div>
            <div>
              <div className="text-[16px] font-extrabold text-[#0f172a]">{nodeTitle(node)}</div>
              <div className="text-[11.5px] font-semibold" style={{ color: dep.c }}>
                {deptLabel(dep.k)} — <b>{total}</b> {t("workpath.todo_unit")} {kindTag(node.kind)}
              </div>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <select className="rounded-lg border border-[#e2e8f0] px-2 py-1.5 text-[12px]" value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }}>
                {[10, 20, 50, 100].map((v) => (
                  <option key={v} value={v}>
                    {v} / {t("workpath.page_unit")}
                  </option>
                ))}
              </select>
              <button type="button" onClick={exportThis} className="cursor-pointer rounded-lg border-0 px-[13px] py-[7px] text-[12px] font-bold whitespace-nowrap text-white" style={{ background: dep.c }}>
                ⬇ {t("workpath.export_this")}
              </button>
            </div>
          </div>
          {!total ? (
            <div className="rounded-[12px] border border-dashed border-[#e2e8f0] bg-white p-7 text-center text-[13px] text-[#94a3b8]">{t("workpath.empty")}</div>
          ) : (
            <div className="overflow-x-auto rounded-[12px] border border-[#eef2f7]">
              <table className="wp-table">
                <thead>
                  <tr>
                    <th>#</th>
                    {th("doc", t("workpath.col_doc"))}
                    <th>{t("workpath.col_docs")}</th>
                    {th("customer", t("workpath.col_customer"))}
                    <th>{t("workpath.col_detail")}</th>
                    {th("value", t("workpath.col_value"))}
                    {th("entered", t("workpath.col_entered"))}
                    {th("days", t("workpath.col_days"))}
                    <th>{t("workpath.col_due")}</th>
                    <th>{t("workpath.col_owner")}</th>
                    {th("status", t("workpath.col_status"))}
                    <th>{t("workpath.col_note")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p, i) => {
                    const stt = statusOf(p);
                    const sm = WP_STATUS_META[stt];
                    const ent = stageEnteredISO(p);
                    const due = dueISO(p);
                    return (
                      <tr
                        key={p.id}
                        style={{
                          background: hi ? "#fce7f3" : stt === "over" ? "#fef4f4" : stt === "near" ? "#fffdf6" : "#fff",
                          boxShadow: hi ? "inset 4px 0 0 #ec4899" : undefined,
                        }}
                      >
                        <td>{start + i + 1}</td>
                        <td className="font-mono font-extrabold whitespace-nowrap text-[#0f172a]">{docOf(p)}</td>
                        <td className="font-mono text-[11px] text-[#64748b]">{docsOf(p)}</td>
                        <td className="font-semibold">{String(p.customer || "").slice(0, 40) || "—"}</td>
                        <td className="text-[#64748b]">{detailOf(p).slice(0, 40) || "—"}</td>
                        <td className="font-bold whitespace-nowrap" style={{ color: "#16a34a" }}>
                          {formatBaht(Number(p.value) || 0)}
                        </td>
                        <td className="whitespace-nowrap">{ent ? displayDate(ent) : "—"}</td>
                        <td className="font-bold" style={{ color: sm.c }}>
                          {daysOf(p)} {t("workpath.day_unit")}
                        </td>
                        <td className="whitespace-nowrap">{due ? displayDate(due) : "—"}</td>
                        <td>{p.primaryOwner || "—"}</td>
                        <td>
                          <span className="rounded-[20px] px-[9px] py-0.5 text-[11px] font-bold whitespace-nowrap" style={{ color: sm.c, background: sm.bg }}>
                            {t(`workpath.status_${stt}`)}
                          </span>
                        </td>
                        <td className="text-[11px] text-[#94a3b8]">{String(p.note || "").slice(0, 26)}</td>
                        <td>
                          <button type="button" className="cursor-pointer rounded-[7px] border-0 bg-[#0f172a] px-[11px] py-[5px] text-[11.5px] whitespace-nowrap text-white" onClick={() => openJob(p.id)}>
                            {t("workpath.view")}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {pages > 1 ? (
            <div className="mt-[11px] flex flex-wrap items-center justify-center gap-2">
              <button type="button" disabled={curPage <= 1} className="wp-pg" onClick={() => setPage(curPage - 1)}>
                ‹ {t("workpath.prev")}
              </button>
              <span className="text-[12.5px] text-[#475569]">
                {t("workpath.page_label")} <b>{curPage}</b> / {pages} <span className="text-[#94a3b8]">({total})</span>
              </span>
              <button type="button" disabled={curPage >= pages} className="wp-pg" onClick={() => setPage(curPage + 1)}>
                {t("workpath.next")} ›
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="wp-summary">
        <div className="wp-sum"><b>{uv.length}</b><span>{t("workpath.sum_unique")}</span></div>
        <div className="wp-sum"><b style={{ color: "#2563eb" }}>{stepSum}</b><span>{t("workpath.sum_steps")}</span></div>
        <div className="wp-sum"><b style={{ color: "#16a34a" }}>{doneCount}</b><span>{t("workpath.sum_done")}</span></div>
        <div className="wp-sum"><b style={{ color: "#b45309" }}>{near}</b><span>{t("workpath.sum_near")}</span></div>
        <div className="wp-sum"><b style={{ color: "#dc2626" }}>{over}</b><span>{t("workpath.sum_over")}</span></div>
        <div className="wp-sum" style={{ flex: 2, minWidth: 180 }}>
          <span>{t("workpath.sum_best")}</span>
          <b className="mt-[3px] text-[15px]" style={{ color: "#dc2626" }}>{bestNode ? nodeTitle(bestNode) : "—"}</b>
          <span className="text-[#94a3b8]">{bestN > 0 ? `${bestN} งาน·单` : "—"}</span>
        </div>
        <div className="wp-sum" style={{ flex: 1, minWidth: 250 }}>
          <span>{t("workpath.sum_dept")}</span>
          <div className="mt-1">
            {WP_DEPTS.filter((d) => !deptFilter || d.k === deptFilter).map((d) => {
              const c = deptUniq[d.k]?.size ?? 0;
              return (
                <div key={d.k} className="mt-[5px] flex items-center gap-[7px]">
                  <span className="w-[104px] flex-none text-[10px] font-semibold" style={{ color: d.c }}>{deptLabel(d.k)}</span>
                  <div className="h-[9px] flex-1 rounded-[5px] bg-[#eef2f7]">
                    <div className="h-full rounded-[5px]" style={{ width: `${Math.round((c / dmax) * 100)}%`, background: d.c }} />
                  </div>
                  <span className="w-[26px] text-right text-[11px] text-[#475569]">{c}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
