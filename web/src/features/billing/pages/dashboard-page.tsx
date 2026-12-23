import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { CardProjectsTable } from "@/features/billing/components/card-projects-table";
import { DeptRow } from "@/features/billing/components/dept-row";
import { TotalBanner } from "@/features/billing/components/total-banner";
import { useDeptView } from "@/features/billing/lib/dept-view";
import { DebtFollowupBanner } from "@/features/billing/components/debt-followup-banner";
import { PrintReroutePendingBanner } from "@/features/jobs/components/print-reroute-pending-banner";
import { useDashboard, useDashboardCardProjects } from "@/shared/queries/dashboard.query";

export function DashboardPage() {
  const { t } = useTranslation("billing");
  const { t: tCommon } = useTranslation("common");
  const { data: overview, isLoading, isError } = useDashboard();
  const navigate = useNavigate();
  const [activeKey, setActiveKey] = useState<string>();
  const [cardQuery, setCardQuery] = useState("");
  const { visibleDashRows, hideBoardPicker } = useDeptView();

  const activeTile = useMemo(() => {
    if (!overview || !activeKey) return undefined;
    return overview.rows.flatMap((row) => row.tiles).find((tile) => tile.key === activeKey);
  }, [overview, activeKey]);

  const cardQueryResult = useDashboardCardProjects(activeKey, cardQuery);
  const cardRows = useMemo(
    () => cardQueryResult.data?.pages.flatMap((page) => page.items) ?? [],
    [cardQueryResult.data],
  );
  const cardTotal = cardQueryResult.data?.pages[0]?.total ?? activeTile?.count ?? 0;

  function openCard(key: string) {
    setCardQuery("");
    setActiveKey(key);
  }

  function closeCard() {
    setActiveKey(undefined);
    setCardQuery("");
  }

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  }

  if (isError || !overview) {
    return <p className="text-sm text-destructive">{tCommon("error")}</p>;
  }

  if (activeTile) {
    return (
      <CardProjectsTable
        tile={activeTile}
        rows={cardRows}
        total={cardTotal}
        showAmount={overview.canSeeAmount}
        isLoading={cardQueryResult.isLoading}
        isFetchingNextPage={cardQueryResult.isFetchingNextPage}
        hasNextPage={Boolean(cardQueryResult.hasNextPage)}
        onLoadMore={() => {
          if (cardQueryResult.hasNextPage && !cardQueryResult.isFetchingNextPage) {
            void cardQueryResult.fetchNextPage();
          }
        }}
        onBack={closeCard}
        query={cardQuery}
        onQueryChange={setCardQuery}
      />
    );
  }

  return (
    <div>
      {overview.canSeeAmount ? (
        <TotalBanner
          openCount={overview.openCount}
          openAmount={overview.openAmount}
          closedCount={overview.closedCount}
        />
      ) : null}

      <PrintReroutePendingBanner />
      <DebtFollowupBanner />

      <div className="mb-1.5 flex flex-col gap-[18px]">
        {overview.rows
          .filter((row) => {
            if (visibleDashRows && !visibleDashRows.includes(row.id)) return false;
            if (row.id === "mine" && row.tiles.length === 0) return false;
            return true;
          })
          .map((row) => (
            <DeptRow
              key={row.id}
              row={row}
              activeKey={activeKey}
              onSelectTile={openCard}
              showAmount={overview.canSeeAmount}
            />
          ))}
      </div>

      {hideBoardPicker ? null : (
        <div className="mt-4 mb-1.5 grid grid-cols-[repeat(auto-fit,minmax(290px,1fr))] gap-4">
          <button type="button" className="board-card rounded-[14px] px-5 py-[18px] text-left" onClick={() => navigate("/billing/board")}>
            <div className="board-title text-[17px] font-extrabold">{t("dashboard.board_title")}</div>
            <div className="board-sub mt-1 text-xs">{t("dashboard.board_sub")}</div>
          </button>
        </div>
      )}
    </div>
  );
}
