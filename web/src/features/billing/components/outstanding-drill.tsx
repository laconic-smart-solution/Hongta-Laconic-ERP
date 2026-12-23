import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { OutDrillTarget } from "@/features/billing/components/outstanding-table";
import {
  OUT_DRILL_CATS,
  STAGES,
  _outCatOf,
  _outDocNo,
  displayYear,
} from "@/features/billing/legacy/outstanding.legacy";
import { UNSPEC_CUSTOMER, UNSPEC_YEAR, customerKeyOf, yearKeyOf } from "@/features/billing/util/outstanding-calc";
import type { OutstandingProject } from "@/shared/services/outstanding-projects.service";
import { useUiStore } from "@/shared/stores/ui-store";
import { cn } from "@/util/cn";
import { formatBaht } from "@/util/money";
import { downloadXlsx, type XlsxCell } from "@/util/xlsx";

/** Testing's OUT_DRILL_DOC_STAGES, with language-neutral document codes for the column headers. */
const DOC_COLS = [
  { key: "QT", code: "QT" },
  { key: "PO", code: "PO" },
  { key: "SO", code: "SO/SN" },
  { key: "AI", code: "AI" },
  { key: "CM", code: "CM" },
  { key: "CAPEX", code: "Capex/GR" },
  { key: "IV", code: "IV" },
  { key: "BI", code: "BI" },
  { key: "SR", code: "SR" },
  { key: "DR", code: "DR" },
];

const CAT_COLOR: Record<string, string> = {
  total: "#b91c1c",
  so: "#b45309",
  iv: "#1d4ed8",
  bi: "#6d28d9",
  other: "#64748b",
};

interface OutstandingDrillProps {
  target: OutDrillTarget | undefined;
  pool: OutstandingProject[];
  onClose: () => void;
  onCat: (cat: OutDrillTarget["cat"]) => void;
}

export function OutstandingDrill({ target, pool, onClose, onCat }: OutstandingDrillProps) {
  const { t } = useTranslation("billing");
  const openJob = useUiStore((state) => state.openJob);
  const [kw, setKw] = useState("");
  const [full, setFull] = useState(false);

  const scoped = useMemo(() => {
    if (!target) return [];
    if (target.mode === "year") return pool.filter((p) => yearKeyOf(p) === target.key);
    if (target.mode === "cust") return pool.filter((p) => customerKeyOf(p) === target.key);
    return pool.slice();
  }, [pool, target]);

  const bucket = (cat: string) => (cat === "total" ? scoped : scoped.filter((p) => _outCatOf(p) === cat));

  const { rows, cols, sum } = useMemo(() => {
    if (!target) return { rows: [] as OutstandingProject[], cols: [] as typeof DOC_COLS, sum: 0 };
    let list = bucket(target.cat);
    const docCols = DOC_COLS.filter((c) => list.some((p) => _outDocNo(p, c.key)));
    const q = kw.trim().toLowerCase();
    if (q) {
      list = list.filter((p) =>
        [
          p.customer,
          p.group,
          p.customerCode,
          p.branch,
          p.title,
          p.primaryOwner,
          p.currentStage,
          String(Number(p.value) || 0),
          ...DOC_COLS.map((c) => _outDocNo(p, c.key)),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }
    list = list.slice().sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0));
    return { rows: list, cols: docCols, sum: list.reduce((s, p) => s + (Number(p.value) || 0), 0) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, target, kw]);

  if (!target) return null;

  const catLabel = (cat: string) => t(`outstanding.cat_${cat}`);
  const scopeTitle =
    target.mode === "year"
      ? `📅 ${t("outstanding.drill_year", { year: target.key === UNSPEC_YEAR ? t("outstanding.unspec_year") : target.key })}`
      : target.mode === "cust"
        ? `👥 ${target.key === UNSPEC_CUSTOMER ? t("outstanding.unspec_customer") : target.key}`
        : `💰 ${t("outstanding.drill_all")}`;

  const stageChip = (p: OutstandingProject) => {
    const st = STAGES.find((s: { key: string }) => s.key === p.currentStage);
    return (
      <span
        className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-1.5 py-px text-[10.5px] font-bold whitespace-nowrap"
        style={{ color: CAT_COLOR[_outCatOf(p)] }}
      >
        {st?.short || p.currentStage || "-"}
      </span>
    );
  };

  const exportXlsx = () => {
    const head: XlsxCell[] = [
      "#",
      t("outstanding.col_customer"),
      t("outstanding.drill_branch"),
      t("outstanding.col_group"),
      t("outstanding.col_stage"),
      ...cols.map((c) => c.code),
      t("outstanding.col_year"),
      t("outstanding.drill_month"),
      t("outstanding.col_amount"),
    ];
    const aoa: XlsxCell[][] = [[`${scopeTitle} — ${catLabel(target.cat)}`], [], head];
    rows.forEach((p, i) => {
      aoa.push([
        i + 1,
        p.customer || "",
        p.branch || "",
        p.group || "",
        p.currentStage || "",
        ...cols.map((c) => _outDocNo(p, c.key)),
        displayYear(p.year) || "",
        p.month || "",
        Number(p.value) || 0,
      ]);
    });
    aoa.push(["", `${t("outstanding.total")} (${rows.length})`, ...Array(head.length - 3).fill(""), sum]);
    downloadXlsx(`outstanding-drill_${new Date().toISOString().slice(0, 10)}.xlsx`, "drill", aoa);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "flex max-h-[calc(100dvh-60px)] flex-col gap-0 overflow-hidden rounded-[10px] p-0",
          full ? "top-0 h-dvh max-h-none w-screen max-w-none rounded-none" : "top-[30px] w-[min(1180px,97%)] max-w-none translate-y-0",
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <DialogTitle className="text-[15px] font-bold">
            {scopeTitle} — {catLabel(target.cat)}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("outstanding.hint")}</DialogDescription>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" className="text-[12px]" onClick={() => setFull((v) => !v)}>
              {full ? `🗗 ${t("outstanding.drill_restore")}` : `⛶ ${t("outstanding.drill_full")}`}
            </Button>
            <button type="button" className="modal-close-x" onClick={onClose} aria-label={t("outstanding.close")}>
              ×
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div className="out-drill-kpi">
            {OUT_DRILL_CATS.map((c: { cat: string }) => {
              const arr = bucket(c.cat);
              const amt = arr.reduce((s, p) => s + (Number(p.value) || 0), 0);
              return (
                <button
                  key={c.cat}
                  type="button"
                  className={cn("odk", c.cat === target.cat && "on")}
                  onClick={() => onCat(c.cat as OutDrillTarget["cat"])}
                >
                  <b style={{ color: CAT_COLOR[c.cat] }}>{formatBaht(amt)}</b>
                  <small>
                    {catLabel(c.cat)} · {t("outstanding.drill_docs", { count: arr.length })}
                  </small>
                </button>
              );
            })}
          </div>
          <input
            value={kw}
            onChange={(event) => setKw(event.target.value)}
            placeholder={t("outstanding.drill_search")}
            className="mb-2.5 w-full rounded-lg border border-border px-3 py-2 text-[13px]"
          />
          {rows.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">{t("outstanding.drill_empty")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="app-table out-drill-table">
                <thead>
                  <tr>
                    <th className="num">#</th>
                    <th>{t("outstanding.col_customer")}</th>
                    <th>{t("outstanding.col_group")}</th>
                    <th>{t("outstanding.col_stage")}</th>
                    {cols.map((c) => (
                      <th key={c.key}>{c.code}</th>
                    ))}
                    <th className="num">{t("outstanding.drill_ym")}</th>
                    <th className="num">{t("outstanding.col_amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p, i) => (
                    <tr key={p.id} className="cursor-pointer" title={t("outstanding.drill_open_job")} onClick={() => openJob(p.id)}>
                      <td className="num text-[11px] text-muted-foreground">{i + 1}</td>
                      <td>
                        <b>{p.customer || t("outstanding.drill_unspec")}</b>
                        {p.branch ? <div className="text-[10.5px] text-muted-foreground">{p.branch}</div> : null}
                      </td>
                      <td className="text-[11px] text-muted-foreground">{p.group || "-"}</td>
                      <td>{stageChip(p)}</td>
                      {cols.map((c) => {
                        const no = _outDocNo(p, c.key);
                        return (
                          <td key={c.key} className="whitespace-nowrap">
                            {no ? <b className="text-[#1d4ed8]">{no}</b> : <span className="text-[#cbd5e1]">-</span>}
                          </td>
                        );
                      })}
                      <td className="num text-[11px] text-muted-foreground">
                        {String(displayYear(p.year) || "-")}
                        {p.month ? ` / ${p.month}` : ""}
                      </td>
                      <td className="num out-total">{formatBaht(Number(p.value) || 0)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="out-foot">
                    <td colSpan={4 + cols.length}>{t("outstanding.drill_total", { count: rows.length })}</td>
                    <td className="num" />
                    <td className="num out-total-foot">{formatBaht(sum)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-border px-4 py-3">
          <Button type="button" variant="outline" className="border-[#86efac] text-[#166534]" onClick={exportXlsx}>
            📊 {t("outstanding.drill_download")}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("outstanding.close")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
