import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";

import type { DashboardTile } from "@/shared/services/dashboard.service";
import { cn } from "@/util/cn";

interface TodoTileProps {
  tile: DashboardTile;
  isActive?: boolean;
  showAmount?: boolean;
  onSelect: (key: string) => void;
}

/** Testing prints `฿${amt.toLocaleString()}` on every count tile. */
function baht(amount: number) {
  return `฿${amount.toLocaleString()}`;
}

export function TodoTile({ tile, isActive = false, showAmount = true, onSelect }: TodoTileProps) {
  const { t } = useTranslation("billing");
  const isEmpty = tile.dim ?? (tile.count === 0 && !tile.isTotal);
  const style = tile.color ? ({ "--tile": tile.color } as CSSProperties) : undefined;
  const note = t(`dash.note.${tile.key}`, { defaultValue: "" });

  let unit = t("dash.unit_default");
  let subLine: { text: string; danger?: boolean } | null = showAmount ? { text: baht(tile.amount) } : null;
  if (tile.kind === "meeting") {
    unit = t("dash.unit_meeting");
    subLine = { text: t("dash.unit_meeting_sub", { n: tile.sub ?? 0 }) };
  } else if (tile.kind === "approval") {
    unit = t("dash.unit_approval");
    subLine = { text: t("dash.unit_approval_sub") };
  } else if (tile.kind === "mail") {
    unit = t("dash.unit_mail");
    subLine = { text: t("dash.unit_mail_sub") };
  } else if (tile.kind === "rush") {
    unit = t("dash.unit_rush");
    subLine = tile.late
      ? { text: t("dash.unit_rush_late", { n: tile.late }), danger: true }
      : { text: t("dash.unit_rush_total", { n: tile.sub ?? 0 }) };
  } else if (tile.kind === "wht") {
    unit = t("dash.unit_wht");
    subLine = showAmount ? { text: `${t("dash.unit_wht_amt")} ${baht(tile.amount)}` } : null;
  }

  return (
    <button
      type="button"
      data-key={tile.key}
      data-tone={tile.tone}
      data-total={tile.isTotal ? "true" : undefined}
      data-dim={isEmpty ? "true" : undefined}
      style={style}
      onClick={() => onSelect(tile.key)}
      className={cn(
        "todo-tile relative flex min-h-[88px] flex-col rounded-[11px] px-3 py-[9px] text-left",
        isActive && "ring-2 ring-ring ring-offset-1",
      )}
    >
      {tile.reqN ? (
        <span className="absolute -top-2 -right-1.5 rounded-full bg-destructive px-2 py-0.5 text-[11px] font-extrabold text-white shadow">
          {t("dash.resched", { n: tile.reqN })}
        </span>
      ) : null}
      <div className="tile-title text-[11.5px] leading-[1.3] font-bold">
        {tile.emoji} {t(`dash.tile.${tile.key}`)}
      </div>
      <div className="mt-auto pt-1">
        <div className="tile-count text-[21px] leading-[1.15] font-extrabold">
          {tile.count.toLocaleString()}
          <span className="tile-unit text-[10px] font-semibold"> {unit}</span>
        </div>
        {subLine ? (
          <div className={cn("tile-amt text-[11px]", subLine.danger && "font-bold text-destructive")}>{subLine.text}</div>
        ) : null}
        {note ? (
          <div className="mt-[3px] border-t border-dashed border-red-300 pt-0.5 text-[9px] leading-[1.25] font-extrabold text-destructive">
            {note}
          </div>
        ) : null}
      </div>
    </button>
  );
}
