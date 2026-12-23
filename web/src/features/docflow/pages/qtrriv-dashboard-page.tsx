import { useTranslation } from "react-i18next";

import { PageHead } from "@/components/common/page-head";
import { cn } from "@/util/cn";
import { useDocflow } from "@/shared/queries/docflow.query";

const KPI_CLASS: Record<string, string> = {
  all: "k-total",
  "wait-qt": "k-wait",
  "wait-iv": "k-amount",
  done: "k-done",
  overdue: "k-issue",
  net: "k-over",
};

const STATUS_COLOR: Record<string, string> = {
  "wait-install": "#94a3b8",
  "wait-qt": "#f59e0b",
  "wait-iv": "#2563eb",
  done: "#16a34a",
  credit: "#ec4899",
};

function CardHeading({ text }: { text: string }) {
  const sep = text.indexOf(" · ");
  if (sep < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, sep)} <span className="zh">{text.slice(sep + 3)}</span>
    </>
  );
}

export function QtrrivDashboardPage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useDocflow();

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  const total = data.statuses.reduce((sum, row) => sum + row.count, 0) || data.jobs.length;

  return (
    <div className="qrd-compact">
      <div className="qrd-head-compact">
        <PageHead crumb={t("qrd.crumb")} title={t("qrd.title")} subtitle={t("qrd.sub")} />
      </div>
      <div className="sd-kpi-grid qrd-kpi-compact" id="qrd-kpis">
        {data.kpis.map((kpi) => (
          <div key={kpi.key} className={cn("sd-kpi", KPI_CLASS[kpi.key] || "k-total")}>
            <div className="sd-kpi-lbl">{t(`qrd.kpi_${kpi.key.replace(/-/g, "_")}`)}</div>
            <div className="sd-kpi-val">{kpi.value}</div>
            <div className="sd-kpi-sub">{t(`qrd.kpi_${kpi.key.replace(/-/g, "_")}_sub`)}</div>
          </div>
        ))}
      </div>

      <section className="dash-card qrd-card-compact">
        <div className="dash-card-header qrd-header-compact">
          <h3><CardHeading text={t("qrd.avg")} /></h3>
        </div>
        <div className="qr-calc-box">
          {data.avgDays.map((item) => (
            <div key={item.key} className="qr-calc-cell">
              <div className="qr-calc-label">{t(`qrd.avg_${item.key}`)}</div>
              <div className="qr-calc-value">
                {item.days} <small style={{ fontSize: 11, color: "var(--text-muted)" }}>{t("days_unit")}</small>
              </div>
              <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 4 }}>{t("qrd.avg_max", { n: item.max })}</div>
            </div>
          ))}
          <div className="qr-calc-cell" style={{ background: "#fef3c7" }}>
            <div className="qr-calc-label">{t("qrd.avg_target")}</div>
            <div className="qr-calc-value status-text" style={{ color: "#92400e", fontSize: 14 }}>
              {t("qrd.avg_target_val")}
            </div>
          </div>
        </div>
      </section>

      <div className="dash-grid-3 qrd-grid-compact">
        <section className="dash-card qrd-card-compact">
          <div className="dash-card-header qrd-header-compact">
            <h3><CardHeading text={t("qrd.status")} /></h3>
          </div>
          <div className="dist-bars qrd-bars-compact">
            {data.statuses.map((item) => {
              const pct = total > 0 ? ((item.count / total) * 100).toFixed(1) : "0";
              return (
                <div key={item.key}>
                  <div className="dist-meta">
                    <span>{t(`qrd.status_${item.key.replace(/-/g, "_")}`)}</span>
                    <span>
                      <b>{item.count}</b> ({pct}%)
                    </span>
                  </div>
                  <div className="dist-bar">
                    <div className="dist-fill" style={{ width: `${pct}%`, background: STATUS_COLOR[item.key] }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        <section className="dash-card qrd-card-compact">
          <div className="dash-card-header qrd-header-compact">
            <h3><CardHeading text={t("qrd.brand")} /></h3>
            <span className="dash-card-sub">{t("qrd.top5")}</span>
          </div>
          <div className="qrd-list-compact">
            {data.brands.length === 0 ? (
              <div style={{ color: "var(--text-muted)", textAlign: "center", padding: 20 }}>{t("qrd.empty_brand")}</div>
            ) : (
              data.brands.slice(0, 5).map((item, i) => (
                <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 10, padding: 8, background: "var(--bg)", borderRadius: 6, marginBottom: 6 }}>
                  <div style={{ fontWeight: 700, color: "var(--primary)", minWidth: 24 }}>{i + 1}</div>
                  <div style={{ flex: 1 }}><b>{item.label}</b></div>
                  <div style={{ fontSize: 13 }}>
                    <b>{item.value}</b> {t("qrd.items")}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
        <section className="dash-card qrd-card-compact">
          <div className="dash-card-header qrd-header-compact">
            <h3><CardHeading text={t("qrd.stuck")} /></h3>
            <span className="dash-card-sub">{t("qrd.top5")}</span>
          </div>
          <div className="qrd-list-compact">
            {data.stuck.length === 0 ? (
              <div style={{ color: "var(--text-muted)", textAlign: "center", padding: 20 }}>{t("qrd.empty_stuck")}</div>
            ) : (
              data.stuck.slice(0, 5).map((item) => (
                <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 10, padding: 10, background: "#fef3f2", border: "1px solid #fecaca", borderRadius: 8, marginBottom: 6 }}>
                  <div style={{ flex: 1, minWidth: 0 }}><b>{item.label}</b></div>
                  <div className="qr-days-pill">{t("qrd.days", { count: Number(item.value) || 0 })}</div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <section className="dash-card qrd-card-compact">
        <div className="dash-card-header qrd-header-compact">
          <h3><CardHeading text={t("qrd.monthly")} /></h3>
          <span className="dash-card-sub">{t("qrd.monthly_sub")}</span>
        </div>
        <div className="qr-monthly-grid qrd-monthly-compact">
          {data.monthly.map((item) => (
            <div key={item.key} className={cn("qr-monthly-cell", item.tone)}>
              <div className="qr-monthly-label">{t(`qrd.m_${item.key}`)}</div>
              <div className="qr-monthly-value">{item.count}</div>
              <div className="qr-monthly-sub">{t("qrd.items")}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
