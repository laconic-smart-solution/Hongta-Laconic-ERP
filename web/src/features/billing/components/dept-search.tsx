import { useState } from "react";
import { useTranslation } from "react-i18next";

import { JobDocLink } from "@/features/jobs/components/job-doc-link";
import { useDashboardSearch } from "@/shared/queries/dashboard.query";
import type { DashboardRow } from "@/shared/services/dashboard.service";

interface DeptSearchProps {
  row: DashboardRow;
  onSelectTile: (key: string) => void;
}

/** Testing `_deptSearchBar`: search every card in one department row via the dashboard search API. */
export function DeptSearch({ row, onSelectTile }: DeptSearchProps) {
  const { t } = useTranslation("billing");
  const [query, setQuery] = useState("");
  const { data: hits, isFetching } = useDashboardSearch(row.id, query);
  const ready = query.trim().length >= 2;

  return (
    <div className="col-span-full mb-1">
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("dashboard.dept_find_ph")}
        className="dept-find w-full max-w-[440px] rounded-lg bg-card px-2.5 py-[5px] text-[12px] outline-none"
      />
      {ready ? (
        <div className="mt-1 max-h-[300px] max-w-[660px] overflow-auto rounded-lg border border-border bg-card shadow-md">
          {isFetching && !hits ? (
            <div className="px-2.5 py-2 text-[12px] text-muted-foreground">…</div>
          ) : !hits || hits.length === 0 ? (
            <div className="px-2.5 py-2 text-[12px] text-muted-foreground">{t("dashboard.dept_find_none")}</div>
          ) : (
            hits.map((hit) => (
              <div key={hit.id} className="flex flex-wrap items-center gap-2 border-t border-border px-2.5 py-1.5 text-[12px] first:border-t-0">
                <JobDocLink jobId={hit.id}>{hit.soNo || hit.qtNo || hit.docNo}</JobDocLink>
                <span className="text-muted-foreground">{(hit.customer || "").slice(0, 20)}</span>
                {(hit.cards ?? []).map((key) => {
                  const tile = row.tiles.find((item) => item.key === key);
                  return (
                    <button
                      key={key}
                      type="button"
                      className="rounded-md border border-border bg-background px-2 py-0.5 text-[10.5px] font-bold"
                      onClick={() => onSelectTile(key)}
                    >
                      {tile ? `${tile.emoji} ${t(`dash.tile.${key}`)}` : key}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
