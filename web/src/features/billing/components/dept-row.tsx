import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { DeptSearch } from "@/features/billing/components/dept-search";
import { TodoTile } from "@/features/billing/components/todo-tile";
import type { DashboardRow } from "@/shared/services/dashboard.service";

const SEARCH_ROWS = ["sales", "purchasing", "production", "accounting"];

interface DeptRowProps {
  row: DashboardRow;
  activeKey?: string;
  onSelectTile: (key: string) => void;
  showAmount?: boolean;
}

export function DeptRow({ row, activeKey, onSelectTile, showAmount = true }: DeptRowProps) {
  const { t, i18n } = useTranslation("billing");
  const navigate = useNavigate();
  const showSub = i18n.language === "th";
  return (
    <div
      data-tone={row.tone}
      className="dept-row flex flex-nowrap items-start gap-3.5 rounded-[14px] border-[1.5px] border-[var(--dept-border)] bg-[var(--dept-row)] px-3.5 py-3"
    >
      <div className="flex w-[140px] h-[85px] shrink-0 items-center gap-2 rounded-xl border-[1.5px] border-[var(--dept-border)] bg-[var(--dept-label)] p-2.5">
        <span className="text-[22px] leading-none">{row.icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] leading-tight font-extrabold text-[var(--dept-title)]">{t(`dash.row.${row.id}`)}</span>
          {showSub ? <span className="text-[13px] text-[var(--dept-sub)]">{t(`dash.row.${row.id}_sub`)}</span> : null}
        </span>
      </div>
      <div
        className={
          row.id === "mine"
            ? "grid min-w-0 flex-1 grid-cols-[repeat(auto-fill,172px)] items-stretch gap-3.5"
            : "grid min-w-0 flex-1 grid-cols-[repeat(9,minmax(0,1fr))] items-stretch gap-3.5"
        }
      >
        {SEARCH_ROWS.includes(row.id) ? <DeptSearch row={row} onSelectTile={onSelectTile} /> : null}
        {row.tiles.length === 0 && row.id !== "mine" ? (
          <span className="text-[13px] text-slate-300">{t("dash.row_empty")}</span>
        ) : null}
        {row.tiles.map((tile) => {
          if (tile.rowBreak) return <div key={tile.key} className="col-span-full m-0 h-0 p-0" />;
          if (tile.docFlowLink) {
            return (
              <button
                key={tile.key}
                type="button"
                title={t("dash.docflow_sub")}
                onClick={() => navigate("/billing/workpath")}
                className="flex flex-col items-center justify-center rounded-[11px] border-2 border-l-[5px] border-dashed border-[#2563eb77] border-l-solid border-l-[#2563eb] bg-[#eff6ff] px-3 py-[9px] text-center text-[12px] leading-[1.4] font-extrabold text-[#1e40af]"
              >
                {t("dash.docflow")}
                <span>→</span>
              </button>
            );
          }
          return (
            <TodoTile key={tile.key} tile={tile} isActive={activeKey === tile.key} showAmount={showAmount} onSelect={onSelectTile} />
          );
        })}
      </div>
    </div>
  );
}
