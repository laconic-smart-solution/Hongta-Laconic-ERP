import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { useDocflow } from "@/shared/queries/docflow.query";
import { useUiStore } from "@/shared/stores/ui-store";
import type { DocflowStatus } from "@/shared/services/docflow.service";
import { downloadCsv } from "@/util/csv";
import { formatBaht } from "@/util/money";

const QR_OVERDUE_DAYS = 20;

function dayLevel(days: number) {
  if (days > QR_OVERDUE_DAYS) return "danger";
  if (days > 7) return "warn";
  return undefined;
}

export function QtrrivListPage() {
  const { t, i18n } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useDocflow();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<DocflowStatus | "">("");
  const [brand, setBrand] = useState("");
  const [month, setMonth] = useState("");
  const openJob = useUiStore((state) => state.openJob);

  const brandOptions = useMemo(
    () => [...new Set((data?.jobs ?? []).map((job) => job.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [data],
  );
  const monthLabels = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(i18n.language, { month: "long" })),
    [i18n.language],
  );

  const rows = useMemo(() => {
    let list = data?.jobs ?? [];
    if (status) list = list.filter((job) => job.status === status);
    if (brand) list = list.filter((job) => job.brand === brand);
    if (month) list = list.filter((job) => Number((job.installDate ?? "").slice(5, 7)) === Number(month));
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((job) => `${job.so} ${job.qt} ${job.rr} ${job.brand}`.toLowerCase().includes(q));
    return list;
  }, [brand, data, month, query, status]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  return (
    <div>
      <PageHead root={t("flow_root")} crumb={t("qrlist.crumb")} title={t("qrlist.title")} subtitle={t("qrlist.sub")} />
      <div className="filter-bar">
        <Button type="button">+ {t("qrlist.add")}</Button>
        <Button type="button" variant="outline">📥 {t("qrlist.import")}</Button>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            downloadCsv(
              "hongta-qtrriv.csv",
              rows.map((row) => ({
                yearWeek: row.yearWeek,
                so: row.so,
                qt: row.qt,
                rr: row.rr,
                brand: row.brand,
                installDate: row.installDate,
                qtSign: row.qtSign,
                iv: row.iv,
                amount: row.amount,
                discount: row.discount,
                net: row.net,
                o: row.daysO,
                p: row.daysP,
                q: row.daysQ,
                po: row.po,
                sr: row.sr,
                status: row.status,
              })),
            )
          }
        >
          📤 {t("export")}
        </Button>
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("qrlist.search")} className="h-8 max-w-xs" />
        <select className={FILTER_SELECT_CLASS} value={status} onChange={(event) => setStatus(event.target.value as DocflowStatus | "")}>
          <option value="">{t("qrlist.all_status")}</option>
          {data.statuses.map((item) => (
            <option key={item.key} value={item.key}>
              {t(`qrd.status_${item.key.replace(/-/g, "_")}`)}
            </option>
          ))}
        </select>
        <select className={FILTER_SELECT_CLASS} value={brand} onChange={(event) => setBrand(event.target.value)}>
          <option value="">{t("qrlist.all_brand")}</option>
          {brandOptions.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <select className={FILTER_SELECT_CLASS} value={month} onChange={(event) => setMonth(event.target.value)}>
          <option value="">{t("qrlist.all_month")}</option>
          {monthLabels.map((label, i) => (
            <option key={label} value={String(i + 1)}>
              {label}
            </option>
          ))}
        </select>
        <Button type="button" variant="outline" size="sm" onClick={() => { setQuery(""); setStatus(""); setBrand(""); setMonth(""); }}>
          {t("qrlist.reset")}
        </Button>
      </div>
      <div className="table-wrap">
        <table className="app-table">
          <thead>
            <tr>
              <th className="num">#</th>
              <th>{t("qrlist.col_year_week")}</th>
              <th>SO - QT</th>
              <th>RR</th>
              <th>Brand</th>
              <th>{t("qrlist.col_install")}</th>
              <th>QT Sign</th>
              <th>IV / Sign</th>
              <th className="num">AMT</th>
              <th className="num">Discount</th>
              <th className="num">Net</th>
              <th className="num">O</th>
              <th className="num">P</th>
              <th className="num">Q</th>
              <th>PO</th>
              <th>SR</th>
              <th>{t("qrlist.col_status")}</th>
              <th>{t("qrlist.col_action")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const overdue = row.status !== "done" && row.daysQ > QR_OVERDUE_DAYS;
              return (
                <tr key={row.id} className="cursor-pointer" onClick={() => openJob(row.jobId)}>
                  <td className="num text-[11px] text-muted-foreground">{index + 1}</td>
                  <td className="text-[11px]">{row.yearWeek}</td>
                  <td>
                    <code className="text-[11px]">
                      {row.so || "-"} / {row.qt || "-"}
                    </code>
                  </td>
                  <td>
                    <code className="text-[11px]">{row.rr || "-"}</code>
                  </td>
                  <td>{row.brand || "-"}</td>
                  <td className="text-[11px]">{row.installDate || "-"}</td>
                  <td className="text-[11px]">{row.qtSign || "-"}</td>
                  <td>
                    <code className="text-[11px]">{row.iv || "-"}</code>
                  </td>
                  <td className="num">{formatBaht(row.amount)}</td>
                  <td className="num">{formatBaht(row.discount)}</td>
                  <td className="num font-bold">{formatBaht(row.net)}</td>
                  <td className="num">
                    <span className="qr-pill" data-level={dayLevel(row.daysO)}>{row.daysO}</span>
                  </td>
                  <td className="num">
                    <span className="qr-pill" data-level={dayLevel(row.daysP)}>{row.daysP}</span>
                  </td>
                  <td className="num">
                    <span className="qr-pill">{row.daysQ}</span>
                  </td>
                  <td className="text-[11px]">{row.po || "-"}</td>
                  <td>{row.sr ? <code className="qr-credit">{row.sr}</code> : <span className="text-muted-foreground">-</span>}</td>
                  <td>
                    <span className="qr-status" data-status={overdue ? "overdue" : row.status}>
                      {overdue ? t("qrlist.overdue_tag", { days: row.daysQ }) : t(`qrd.status_${row.status.replace(/-/g, "_")}`)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="act-btn"
                      title={t("qrlist.edit")}
                      onClick={(event) => {
                        event.stopPropagation();
                        openJob(row.jobId);
                      }}
                    >
                      ✎
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 ? <div className="px-5 py-10 text-center text-[13px] text-muted-foreground">{t("qrlist.empty")}</div> : null}
      </div>
      <p className="mt-2 text-[12px] text-muted-foreground">{t("qrlist.footer", { count: rows.length })}</p>
    </div>
  );
}
