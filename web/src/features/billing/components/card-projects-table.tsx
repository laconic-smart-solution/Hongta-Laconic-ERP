import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { JobDocLink } from "@/features/jobs/components/job-doc-link";
import type { DashboardCardProject, DashboardTile } from "@/shared/services/dashboard.service";
import { formatBaht } from "@/util/money";

interface CardProjectsTableProps {
  tile: DashboardTile;
  rows: DashboardCardProject[];
  total: number;
  showAmount: boolean;
  isLoading: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  onLoadMore: () => void;
  onBack: () => void;
  query: string;
  onQueryChange: (value: string) => void;
}

export function CardProjectsTable({
  tile,
  rows,
  total,
  showAmount,
  isLoading,
  isFetchingNextPage,
  hasNextPage,
  onLoadMore,
  onBack,
  query,
  onQueryChange,
}: CardProjectsTableProps) {
  const { t } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const sentinel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, onLoadMore, rows.length]);

  return (
    <section className="mb-[110px] rounded-[10px] border border-border bg-card p-3 shadow-sm">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <b className="text-[14px] font-extrabold" style={{ color: tile.color || undefined }}>
          {tile.emoji} {tile.title || t(`dash.tile.${tile.key}`)} · {total.toLocaleString()} 单
        </b>
        <button
          type="button"
          onClick={onBack}
          className="ml-auto rounded-md border-[1.5px] border-[#c7d2fe] bg-[#eef2ff] px-[11px] py-1 text-[12px] font-bold text-[#3730a3]"
        >
          {t("dashboard.back_cards")}
        </button>
      </div>

      <input
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder={t("dashboard.card_find_ph")}
        className="mb-2 w-full max-w-[440px] rounded-lg border border-border bg-background px-2.5 py-[5px] text-[12px] outline-none"
      />

      {isLoading ? (
        <p className="px-2 py-6 text-[13px] text-muted-foreground">{tCommon("loading")}</p>
      ) : rows.length === 0 ? (
        <p className="px-2 py-6 text-[13px] text-muted-foreground">{t("dashboard.empty")}</p>
      ) : (
        <div className="overflow-x-auto rounded-[8px] border border-border">
          <table className="app-table w-max min-w-full">
            <thead>
              <tr className="text-left text-[11px] text-muted-foreground">
                <th>#</th>
                <th>{t("cols.year")}</th>
                <th>SO/SN</th>
                <th>QT</th>
                <th>{t("cols.customer")}</th>
                <th>{t("cols.owner")}</th>
                <th>{t("cols.group")}</th>
                <th>{t("cols.branch")}</th>
                {showAmount ? <th className="num">{t("cols.amount")}</th> : null}
                <th>{t("cols.detail")}</th>
                <th>{t("dashboard.stuck")}</th>
                <th>{t("cols.notes")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.id} className="border-t border-border text-[13px] text-foreground">
                  <td className="text-muted-foreground">{index + 1}</td>
                  <td>
                    {row.year}
                    {row.month ? `/${row.month}` : ""}
                  </td>
                  <td className="font-semibold text-primary">
                    {row.soNo ? <JobDocLink jobId={row.id}>{row.soNo}</JobDocLink> : "—"}
                  </td>
                  <td className="font-medium text-info">
                    {row.qtNo ? <JobDocLink jobId={row.id}>{row.qtNo}</JobDocLink> : "—"}
                  </td>
                  <td>{row.customer || "—"}</td>
                  <td>{row.owner || "—"}</td>
                  <td>{row.group || "—"}</td>
                  <td>{row.branch || "—"}</td>
                  {showAmount ? <td className="num">{formatBaht(row.amount)}</td> : null}
                  <td className="max-w-[220px] truncate">{row.where || row.status || "—"}</td>
                  <td className={row.stuckDays > 0 ? "font-bold text-destructive" : ""}>
                    {row.stuckDays > 0 ? `${row.stuckDays} วัน` : "—"}
                  </td>
                  <td className="max-w-[220px] truncate">{row.notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div ref={sentinel} className="h-8" />
      {isFetchingNextPage ? (
        <p className="py-2 text-center text-[12px] text-muted-foreground">{tCommon("loading")}</p>
      ) : null}
      {!hasNextPage && rows.length > 0 ? (
        <p className="py-2 text-center text-[11px] text-muted-foreground">
          {rows.length.toLocaleString()} / {total.toLocaleString()}
        </p>
      ) : null}
    </section>
  );
}
