import { useTranslation } from "react-i18next";

import { KpiGrid } from "@/components/common/kpi-grid";
import { PageHead } from "@/components/common/page-head";
import { UrgentBlock } from "@/features/docflow/components/urgent-block";
import { useDocflow } from "@/shared/queries/docflow.query";

export function QtrrivUrgentPage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useDocflow();

  const jobs = data?.jobs ?? [];
  const waitQt = jobs.filter((job) => job.status === "wait-qt" && job.daysO > 20).sort((a, b) => b.daysO - a.daysO);
  const waitIv = jobs.filter((job) => job.status === "wait-iv" && job.daysP > 20).sort((a, b) => b.daysP - a.daysP);
  const noPo = jobs.filter((job) => !job.po && job.status !== "done");
  const credit = jobs.filter((job) => Boolean(job.sr));

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  return (
    <div>
      <PageHead root={t("flow_root")} crumb={t("urgent.crumb")} title={t("urgent.title")} subtitle={t("urgent.sub")} />
      <KpiGrid
        items={[
          { key: "total", label: t("urgent.kpi_total"), value: String(waitQt.length + waitIv.length), hint: t("urgent.kpi_total_sub") },
          { key: "wait-qt", label: t("urgent.kpi_wait_qt"), value: String(waitQt.length), hint: t("urgent.kpi_wait_qt_sub") },
          { key: "wait-iv", label: t("urgent.kpi_wait_iv"), value: String(waitIv.length), hint: t("urgent.kpi_wait_iv_sub") },
          { key: "nopo", label: t("urgent.kpi_nopo"), value: String(noPo.length), hint: t("urgent.kpi_nopo_sub") },
        ]}
      />
      <UrgentBlock title={t("urgent.wait_qt")} sub={t("urgent.wait_qt_sub")} empty={t("urgent.empty_wait_qt")} jobs={waitQt} />
      <UrgentBlock title={t("urgent.wait_iv")} sub={t("urgent.wait_iv_sub")} empty={t("urgent.empty_wait_iv")} jobs={waitIv} />
      <UrgentBlock title={t("urgent.nopo")} sub={t("urgent.nopo_sub")} empty={t("urgent.empty_nopo")} jobs={noPo} extra={() => t("urgent.need_po")} />
      <UrgentBlock title={t("urgent.credit")} sub={t("urgent.credit_sub")} empty={t("urgent.empty_credit")} jobs={credit} extra={(job) => `SR: ${job.sr}`} />
    </div>
  );
}
