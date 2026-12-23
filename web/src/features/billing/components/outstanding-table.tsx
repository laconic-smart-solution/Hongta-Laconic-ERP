import { useTranslation } from "react-i18next";

import type { OutBucket, OutCustRow, OutDrillCat, OutYearRow } from "@/features/billing/util/outstanding-calc";
import { UNSPEC_CUSTOMER, UNSPEC_YEAR } from "@/features/billing/util/outstanding-calc";
import { formatBaht } from "@/util/money";

export interface OutDrillTarget {
  mode: "all" | "year" | "cust";
  key: string;
  cat: OutDrillCat;
}

interface OutstandingTableProps {
  variant: "year" | "customer";
  yearRows?: OutYearRow[];
  custRows?: OutCustRow[];
  sum: OutBucket;
  empty: string;
  onDrill: (target: OutDrillTarget) => void;
}

/** Testing's `.sd-table`: SO amber, IV blue, BI violet, other muted, total bold red; yellow total row. */
export function OutstandingTable({ variant, yearRows = [], custRows = [], sum, empty, onDrill }: OutstandingTableProps) {
  const { t } = useTranslation("billing");
  const isCustomer = variant === "customer";
  const rows = isCustomer ? custRows : yearRows;

  if (rows.length === 0) {
    return <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">{empty}</p>;
  }

  const drill = (mode: OutDrillTarget["mode"], key: string, cat: OutDrillCat) => () => onDrill({ mode, key, cat });
  const label = (key: string) => (key === UNSPEC_YEAR ? t("outstanding.unspec_year") : key === UNSPEC_CUSTOMER ? t("outstanding.unspec_customer") : key);

  return (
    <div className="overflow-x-auto">
      <table className="app-table out-table">
        <thead>
          <tr>
            {isCustomer ? <th className="num">#</th> : null}
            <th>{t(isCustomer ? "outstanding.col_customer" : "outstanding.col_year")}</th>
            {isCustomer ? <th>{t("outstanding.col_group")}</th> : null}
            <th className="num">{t(isCustomer ? "outstanding.col_jobs_short" : "outstanding.col_jobs")}</th>
            <th className="num">{t("outstanding.col_so")}</th>
            <th className="num">{t("outstanding.col_iv")}</th>
            <th className="num">{t("outstanding.col_bi")}</th>
            <th className="num">{t("outstanding.col_other")}</th>
            <th className="num">{t("outstanding.col_total")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const mode = isCustomer ? "cust" : "year";
            const key = isCustomer ? (row as OutCustRow).customer : (row as OutYearRow).year;
            return (
              <tr key={key} className="cursor-pointer">
                {isCustomer ? (
                  <td className="num text-[11px] text-muted-foreground" onClick={drill(mode, key, "total")}>
                    {index + 1}
                  </td>
                ) : null}
                <td className="font-bold" onClick={drill(mode, key, "total")}>
                  {label(key)}
                </td>
                {isCustomer ? (
                  <td className="text-[11px]" onClick={drill(mode, key, "total")}>
                    {(row as OutCustRow).group}
                  </td>
                ) : null}
                <td className="num" onClick={drill(mode, key, "total")}>{row.count.toLocaleString()}</td>
                <td className="num out-so" onClick={drill(mode, key, "so")}>{formatBaht(row.so)}</td>
                <td className="num out-iv" onClick={drill(mode, key, "iv")}>{formatBaht(row.iv)}</td>
                <td className="num out-bi" onClick={drill(mode, key, "bi")}>{formatBaht(row.bi)}</td>
                <td className="num out-other" onClick={drill(mode, key, "other")}>{formatBaht(row.other)}</td>
                <td className="num out-total" onClick={drill(mode, key, "total")}>{formatBaht(row.total)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="out-foot cursor-pointer">
            <td colSpan={isCustomer ? 3 : 1} onClick={drill("all", "", "total")}>
              {isCustomer ? t("outstanding.total_customers", { count: custRows.length }) : t("outstanding.total")}
            </td>
            <td className="num" onClick={drill("all", "", "total")}>{sum.count.toLocaleString()}</td>
            <td className="num" onClick={drill("all", "", "so")}>{formatBaht(sum.so)}</td>
            <td className="num" onClick={drill("all", "", "iv")}>{formatBaht(sum.iv)}</td>
            <td className="num" onClick={drill("all", "", "bi")}>{formatBaht(sum.bi)}</td>
            <td className="num" onClick={drill("all", "", "other")}>{formatBaht(sum.other)}</td>
            <td className="num out-total-foot" onClick={drill("all", "", "total")}>{formatBaht(sum.total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
