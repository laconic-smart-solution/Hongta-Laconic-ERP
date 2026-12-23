import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useDeptView } from "@/features/billing/lib/dept-view";
import { computeReconcile, recIvNo, recMoney, recSoNo } from "@/features/billing/legacy/recon.legacy";
import { canSeeAmount } from "@/features/billing/legacy/views.legacy";
import { useViewData } from "@/shared/queries/view-data.query";
import { useUiStore } from "@/shared/stores/ui-store";
import { cn } from "@/util/cn";

const OPEN_KEY = "hongta_recon_open";
const TAB_KEY = "hongta_recon_tab";
type ReconTab = "match" | "data" | "exp";

function readFlag(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeFlag(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore quota / private mode */
  }
}

function money(n: number) {
  if (!canSeeAmount()) return "🔒";
  return `฿${(Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function countLabel(n: number, t: (k: string, o?: Record<string, string | number>) => string) {
  return n ? t("recon.n_docs", { n: n.toLocaleString() }) : t("recon.none");
}

type ListRow = Record<string, string | number>;

export function ReconcileBar() {
  const { t, i18n } = useTranslation("billing");
  const { data, dataUpdatedAt, isLoading } = useViewData();
  const openJob = useUiStore((state) => state.openJob);
  const { canSeeAmount: viewSeesAmount } = useDeptView();
  const [open, setOpen] = useState(() => readFlag(OPEN_KEY, "0") === "1");
  const [tab, setTab] = useState<ReconTab>(() => {
    const v = readFlag(TAB_KEY, "match");
    return v === "data" || v === "exp" ? v : "match";
  });
  const [listTitle, setListTitle] = useState("");
  const [listRows, setListRows] = useState<ListRow[]>([]);

  const rec = useMemo(() => computeReconcile(data?.projects ?? []), [data]);
  const stamp = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString(i18n.language)
    : new Date().toLocaleTimeString(i18n.language);

  function toggle() {
    const next = !open;
    setOpen(next);
    writeFlag(OPEN_KEY, next ? "1" : "0");
  }
  function setReconTab(next: ReconTab) {
    setTab(next);
    writeFlag(TAB_KEY, next);
  }
  function showList(title: string, rows: ListRow[]) {
    setListTitle(title);
    setListRows(rows);
  }
  function rowsFromProjects(list: any[], extra?: (p: any) => ListRow) {
    return (list || []).map((p) => ({
      id: p.id,
      so: recSoNo(p),
      iv: recIvNo(p),
      customer: p.customer || "",
      amount: recMoney(p).inclVat,
      ...(extra ? extra(p) : {}),
    }));
  }

  // Testing hides this bar (`.js-amt`) from departments that may not see amounts.
  if (!viewSeesAmount || (isLoading && !data)) return null;

  return (
    <>
      <div id="reconcile-bar" className="reconcile-bar js-amt">
        <div className="reconcile-bar-row">
          <span className="rec-title">🧮 {t("recon.title")}</span>
          {open ? (
            <>
              <span className="rec-hint">{t("recon.hint")}</span>
              <span className="rec-chip">{t("recon.chip")}</span>
            </>
          ) : null}
          <span className="rec-summary">
            {!rec.expOn ? (
              <span className="rec-bit rec-bit-teal">📥 {t("recon.no_express")}</span>
            ) : rec.mismatch ? (
              <span className="rec-bit rec-bit-bad">{t("recon.mismatch", { n: rec.mismatch.toLocaleString() })}</span>
            ) : (
              <span className="rec-bit rec-bit-ok">✓ {t("recon.express_ok")}</span>
            )}
            <span className="rec-sep">|</span>
            {rec.dataFound ? (
              <button
                type="button"
                className="rec-bit rec-bit-data rec-link"
                onClick={() => {
                  setReconTab("data");
                  if (!open) toggle();
                }}
              >
                🔎 {t("recon.data_found", { items: rec.dataFound, docs: rec.dataDocs.toLocaleString() })}
              </button>
            ) : (
              <span className="rec-bit rec-bit-ok">✓ {t("recon.data_ok")}</span>
            )}
          </span>
          <button type="button" id="rec-toggle" className="rec-toggle" onClick={toggle}>
            {open ? t("recon.collapse") : t("recon.expand")}
          </button>
          <span id="rec-stamp" className="rec-stamp">
            {t("recon.stamp", { time: stamp })}
          </span>
        </div>

        {open ? (
          <div id="reconcile-body" className="reconcile-body">
            {rec.lastCheck.none ? (
              <div className="rec-last rec-last-none">🕒 {t("recon.never_express")}</div>
            ) : (
              <div className={cn("rec-last", rec.lastCheck.stale ? "rec-last-stale" : rec.lastCheck.days != null && rec.lastCheck.days <= 1 ? "rec-last-fresh" : "rec-last-mid")}>
                <b>🕒 {t("recon.last_express")}: {rec.lastCheck.at.slice(0, 16).replace("T", " ")}</b>
                {rec.lastCheck.days != null ? (
                  <span> · {rec.lastCheck.days <= 0 ? t("recon.today") : t("recon.days_ago", { days: rec.lastCheck.days })}</span>
                ) : null}
                <span className="rec-last-file"> ({t("recon.last_file")}: {rec.lastCheck.newestKind})</span>
                {rec.lastCheck.stale ? <b> ⚠ {t("recon.stale")}</b> : null}
                {rec.lastCheck.missing.length ? (
                  <div className="rec-last-missing">{t("recon.not_uploaded")}: {rec.lastCheck.missing.join(" · ")}</div>
                ) : null}
              </div>
            )}

            <div className="rec-tabs">
              {([
                ["match", t("recon.tab_match"), "#0f766e"],
                ["data", t("recon.tab_data"), "#b45309"],
                ["exp", t("recon.tab_exp"), "#2563eb"],
              ] as const).map(([key, label, color]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setReconTab(key)}
                  className="rec-tab"
                  style={
                    tab === key
                      ? { borderColor: color, background: color, color: "#fff" }
                      : { borderColor: "#e2e8f0", background: "#fff", color: "#64748b" }
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "match" ? (
              <div className="rec-grid">
                <MatchCard color="#2563eb" title={t("recon.card_c1")} note={t("recon.note_c1")} report="139-XLS" sum={rec.sums.c1} onOpen={() => showList(t("recon.card_c1"), rowsFromProjects(rec.c1))} t={t as never} countLabel={countLabel} />
                <MatchCard color="#0f766e" title={t("recon.card_ar")} note={t("recon.note_ar")} report="1A2-XLS" sum={rec.sums.ar} onOpen={() => showList(t("recon.card_ar"), rowsFromProjects(rec.ar))} t={t as never} countLabel={countLabel} />
                <MatchCard color="#16a34a" title={t("recon.card_ar_bi")} note={t("recon.note_ar_bi")} report={t("recon.sub_of_ar")} sum={rec.sums.arBI} onOpen={() => showList(t("recon.card_ar_bi"), rowsFromProjects(rec.arBI))} t={t as never} countLabel={countLabel} />
                <MatchCard color="#dc2626" title={t("recon.card_ar_no")} note={t("recon.note_ar_no")} report={t("recon.sub_of_ar")} sum={rec.sums.arNo} onOpen={() => showList(t("recon.card_ar_no"), rowsFromProjects(rec.arNo))} t={t as never} countLabel={countLabel} />
                <MatchCard color="#9333ea" title={t("recon.card_sr")} note={t("recon.note_sr")} report="161-SO" sum={rec.sums.sr} sr onOpen={() => showList(t("recon.card_sr"), rowsFromProjects(rec.sr))} t={t as never} countLabel={countLabel} />
              </div>
            ) : null}

            {tab === "data" ? (
              <div className="rec-grid">
                <DataCard color="#b45309" title={t("recon.data_no_amt")} count={rec.noAmt.length} amount={rec.noAmt.reduce((s: number, p: any) => s + (Number(p.qtAmount) || 0), 0)} hint={t("recon.data_no_amt_hint")} onOpen={() => showList(t("recon.data_no_amt"), rowsFromProjects(rec.noAmt))} t={t as never} />
                <DataCard color="#b45309" title={t("recon.data_qt_mis")} count={rec.qtMis.length} hint={t("recon.data_qt_mis_hint")} onOpen={() => showList(t("recon.data_qt_mis"), rowsFromProjects(rec.qtMis))} t={t as never} />
                <DataCard color="#b45309" title={t("recon.data_no_qt69")} count={rec.noQt69.length} hint={t("recon.data_no_qt69_hint")} onOpen={() => showList(t("recon.data_no_qt69"), rowsFromProjects(rec.noQt69))} t={t as never} />
                <DataCard color="#dc2626" title={t("recon.data_so_bad")} count={rec.soBad.length} hint={t("recon.data_so_bad_hint")} onOpen={() => showList(t("recon.data_so_bad"), rowsFromProjects(rec.soBad))} t={t as never} />
                <DataCard color="#7c3aed" title={t("recon.data_bi_no_iv")} count={rec.biNoIv.length} hint={t("recon.data_bi_no_iv_hint")} onOpen={() => showList(t("recon.data_bi_no_iv"), rowsFromProjects(rec.biNoIv))} t={t as never} />
                <DataCard color="#c2410c" title={t("recon.data_iv_wrong")} count={rec.ivWrong.length} hint={t("recon.data_iv_wrong_hint")} onOpen={() => showList(t("recon.data_iv_wrong"), rec.ivWrong.map((x: any) => ({ id: x.p?.id, so: recSoNo(x.p), iv: recIvNo(x.p), customer: x.p?.customer || "", amount: recMoney(x.p).inclVat, note: String(x.why || x.note || "") })))} t={t as never} />
              </div>
            ) : null}

            {tab === "exp" ? (
              <div className="rec-exp-readonly">
                <p className="rec-exp-note">{t("recon.exp_readonly")}</p>
                {!rec.expOn ? (
                  <p className="rec-bit rec-bit-teal">📥 {t("recon.no_express")}</p>
                ) : (
                  <div className="rec-grid">
                    <DataCard color="#dc2626" title={t("recon.exp_mismatch")} count={rec.mismatch} hint={t("recon.exp_mismatch_hint")} onOpen={() => {
                      const onlySys = [...(rec.mSO?.onlySys || []), ...(rec.mAR?.onlySys || [])].map((x: any) => ({
                        id: x.p?.id, so: recSoNo(x.p), iv: recIvNo(x.p), customer: x.p?.customer || "", amount: recMoney(x.p).inclVat, note: String(x.why || ""),
                      }));
                      const onlyExp = [...(rec.mSO?.onlyExp || []), ...(rec.mAR?.onlyExp || [])].map((r: any) => ({
                        id: "", so: r.key || r.so || "", iv: r.iv || r.key || "", customer: r.cust || "", amount: Number(r.amt) || 0, note: "Express",
                      }));
                      showList(t("recon.exp_mismatch"), [...onlySys, ...onlyExp]);
                    }} t={t as never} />
                  </div>
                )}
              </div>
            ) : null}

            {rec.skipClosed.length ? (
              <div className="rec-skip">
                <span>🚪 {t("recon.skip_closed", { n: rec.skipClosed.length, amt: money(rec.skipClosed.reduce((s: number, p: any) => s + recMoney(p).inclVat, 0)) })}</span>
                <button type="button" className="rec-mini-btn" onClick={() => showList(t("recon.skip_closed_title"), rowsFromProjects(rec.skipClosed, (p) => ({ note: p.closeStatus || "" })))}>
                  👁 {t("recon.view_list")}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <Dialog open={listRows.length > 0 || Boolean(listTitle && listRows)} onOpenChange={(v) => { if (!v) { setListRows([]); setListTitle(""); } }}>
        <DialogContent className="flex max-h-[85vh] max-w-[920px] flex-col overflow-hidden p-0">
          <div className="border-b border-border px-4 py-3">
            <DialogTitle className="text-[15px]">{listTitle} · {listRows.length.toLocaleString()}</DialogTitle>
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-3">
            {listRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("recon.none")}</p>
            ) : (
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-border text-[11px] text-muted-foreground">
                    <th className="py-1 pr-2">#</th>
                    <th className="py-1 pr-2">SO/SN</th>
                    <th className="py-1 pr-2">IV</th>
                    <th className="py-1 pr-2">{t("recon.col_customer")}</th>
                    <th className="py-1 pr-2 text-right">{t("recon.col_amount")}</th>
                    <th className="py-1">{t("recon.col_note")}</th>
                  </tr>
                </thead>
                <tbody>
                  {listRows.map((row, i) => (
                    <tr
                      key={`${row.id || "x"}-${i}`}
                      className={cn("border-b border-border/60", row.id && "cursor-pointer hover:bg-[#eff6ff]")}
                      onClick={() => { if (row.id) { openJob(String(row.id)); setListRows([]); setListTitle(""); } }}
                    >
                      <td className="py-1 pr-2 text-muted-foreground">{i + 1}</td>
                      <td className="py-1 pr-2 font-semibold">{row.so || "—"}</td>
                      <td className="py-1 pr-2">{row.iv || "—"}</td>
                      <td className="py-1 pr-2">{row.customer || "—"}</td>
                      <td className="py-1 pr-2 text-right font-semibold">{money(Number(row.amount) || 0)}</td>
                      <td className="py-1 text-muted-foreground">{row.note || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function MatchCard({ color, title, note, report, sum, sr, onOpen, t, countLabel }: {
  color: string; title: string; note: string; report: string;
  sum: { n: number; pre: number; incl: number }; sr?: boolean;
  onOpen: () => void; t: (k: string, o?: Record<string, string | number>) => string;
  countLabel: (n: number, t: (k: string, o?: Record<string, string | number>) => string) => string;
}) {
  return (
    <button type="button" className="rec-card" style={{ borderLeftColor: color }} onClick={onOpen}>
      <div className="rec-card-title">{title}</div>
      <div className="rec-rep">📄 Express: {report}</div>
      <div className="rec-note">{note}</div>
      <div className="rec-kv">
        <span className="rec-k">{t("recon.sys_live")}</span><span className="rec-v">{countLabel(sum.n, t)}</span>
        {sr ? (
          <>
            <span className="rec-k">{t("recon.amount")}</span><span className="rec-v rec-v-strong">{money(sum.incl)}</span>
          </>
        ) : (
          <>
            <span className="rec-k">{t("recon.pre_vat")}</span><span className="rec-v rec-v-amber">{money(sum.pre)}</span>
            <span className="rec-k">{t("recon.incl_vat")}</span><span className="rec-v">{money(sum.incl)}</span>
          </>
        )}
      </div>
      <div className="rec-click">👆 {t("recon.click_list")}</div>
    </button>
  );
}

function DataCard({ color, title, count, amount, hint, onOpen, t }: {
  color: string; title: string; count: number; amount?: number; hint: string; onOpen: () => void;
  t: (key: string, options?: Record<string, string | number>) => string;
}) {
  return (
    <button type="button" className="rec-card" style={{ borderLeftColor: color }} onClick={count ? onOpen : undefined}>
      <div className="rec-card-title" style={{ color }}>{title}</div>
      <div className="rec-tag">{t("recon.data_tag")}</div>
      <div className="rec-kv">
        <span className="rec-k">{t("recon.count")}</span>
        <span className="rec-v" style={{ color: count ? color : "#16a34a" }}>{count ? t("recon.n_docs", { n: count.toLocaleString() }) : t("recon.none")}</span>
        {count && amount != null ? (
          <>
            <span className="rec-k">{t("recon.amount")}</span>
            <span className="rec-v rec-v-amber">{money(amount)}</span>
          </>
        ) : null}
      </div>
      <div className="rec-hint-sm">{hint}</div>
      {count ? <div className="rec-click">👆 {t("recon.click_list")}</div> : null}
    </button>
  );
}
