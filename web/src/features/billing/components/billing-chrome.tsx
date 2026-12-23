import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JOB_OWNERS } from "@/constants/order-types";
import { DEPARTMENTS } from "@/constants/departments";
import { STAGE_DEPT, getAllSalespeople, workYear } from "@/features/billing/legacy/views.legacy";
import { useViewData } from "@/shared/queries/view-data.query";
import { BackupReminder } from "@/features/billing/components/backup-reminder";
import { ReconcileBar } from "@/features/billing/components/reconcile-bar";
import { JobDocLink } from "@/features/jobs/components/job-doc-link";
import { useDashboard, useDashboardSearch } from "@/shared/queries/dashboard.query";
import { useFilteredJobs, useSaveJob } from "@/shared/queries/job.query";
import { emptyJob } from "@/shared/services/job.service";
import { useDeptView } from "@/features/billing/lib/dept-view";
import { useUiStore } from "@/shared/stores/ui-store";
import { downloadCsv, JOB_CSV_TEMPLATE, jobsToCsvRows, parseCsv } from "@/util/csv";

const SELECT_CLASS =
  "filter-select h-auto min-w-[140px] rounded-sm border border-border bg-card px-3 py-2 text-[14px] text-foreground outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/10";

export function BillingChrome() {
  const { t, i18n } = useTranslation("billing");
  const { t: tNav } = useTranslation("nav");
  const location = useLocation();
  const isDashboard = location.pathname.includes("/billing/dashboard");
  const showToolbarFilters = location.pathname.includes("/billing/board") || location.pathname.includes("/billing/list");
  // Dashboard uses /api/v1/dashboard/*; skip the bulk /api/v1/projects download there.
  const { data: jobs, all } = useFilteredJobs({ enabled: !isDashboard });
  const { data: viewData } = useViewData({ enabled: !isDashboard });
  const openNewJob = useUiStore((state) => state.openNewJob);
  const filter = useUiStore((state) => state.billingFilter);
  const setBillingFilter = useUiStore((state) => state.setBillingFilter);
  const saveJob = useSaveJob();
  const fileRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [card, setCard] = useState("");
  const deptView = useDeptView();
  const { data: overview } = useDashboard();
  const { data: dashHits } = useDashboardSearch(undefined, query, isDashboard);
  const tiles = useMemo(() => (overview?.rows ?? []).flatMap((row) => row.tiles).filter((tile) => !tile.rowBreak && !tile.docFlowLink), [overview]);

  const yearOptions = useMemo(() => {
    const years = new Set<string>(overview?.years ?? []);
    (all ?? []).forEach((job) => {
      if (job.year) years.add(String(job.year));
    });
    (viewData?.projects ?? []).forEach((project: any) => {
      const year = workYear(project);
      if (year) years.add(String(year));
    });
    return [...years].sort((a, b) => Number(b) - Number(a));
  }, [all, overview?.years, viewData]);

  const CLOSE_OPTIONS = ["รับชำระเรียบร้อย", "ลดหนี้", "ยกเลิก", "หนี้เสีย"] as const;
  const CLOSE_KEYS: Record<(typeof CLOSE_OPTIONS)[number], string> = {
    "รับชำระเรียบร้อย": "close_paid",
    "ลดหนี้": "close_credit",
    "ยกเลิก": "close_cancel",
    "หนี้เสีย": "close_baddebt",
  };

  const deptOptions = useMemo(() => {
    const depts = new Set<string>(DEPARTMENTS);
    Object.values(STAGE_DEPT || {}).forEach((list) => {
      (list as string[]).forEach((d) => depts.add(d));
    });
    return [...depts];
  }, []);

  const ownerOptions = useMemo(() => {
    const names = new Set<string>([...JOB_OWNERS, ...(overview?.owners ?? [])]);
    try {
      (getAllSalespeople() as string[]).forEach((name) => names.add(name));
    } catch {
      /* view data may not be primed yet */
    }
    (viewData?.projects ?? []).forEach((project: any) => {
      if (project.primaryOwner) names.add(String(project.primaryOwner));
    });
    return [...names];
  }, [overview?.owners, viewData]);

  const monthLabels = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(i18n.language, { month: "short" })),
    [i18n.language],
  );

  const showActionRow = showToolbarFilters || deptView.canCreate || deptView.canImport || deptView.canSyncSo || deptView.canTemplate;

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    if (isDashboard) {
      return (dashHits ?? [])
        .filter((hit) => !card || (hit.cards ?? []).includes(card))
        .map((hit) => ({
          id: hit.id,
          qtNo: hit.qtNo || hit.docNo,
          customerName: hit.customer,
          owner: hit.owner,
        }));
    }
    if (!jobs) return [];
    return jobs
      .filter((job) =>
        [
          job.qtNo,
          job.soNo,
          job.poNo,
          job.ivNo,
          job.biNo,
          job.reNo,
          job.customerName,
          job.customerCode,
          job.branch,
          job.owner,
          job.currentStage,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q),
      )
      .map((job) => ({
        id: job.id,
        qtNo: job.soNo || job.qtNo,
        customerName: job.customerName,
        owner: job.owner,
      }));
  }, [card, dashHits, isDashboard, jobs, query]);

  async function exportJobs(openOnly: boolean) {
    const fallbackJobs = (viewData?.projects ?? []).map((p) => ({
      id: String(p.id ?? ""),
      year: Number(p.year) || new Date().getFullYear(),
      date: String(p.startDate || p.soDate || p.qtDate || "").slice(0, 10),
      code: String(p.stages?.SO?.docNumber || p.docNumber || p.stages?.QT?.docNumber || p.qtNumber || p.id || ""),
      qtNo: String(p.stages?.QT?.docNumber || p.qtNumber || ""),
      soNo: String(p.stages?.SO?.docNumber || p.docNumber || ""),
      poNo: String(p.poNumber || ""),
      ivNo: String(p.stages?.IV?.docNumber || ""),
      biNo: String(p.stages?.BI?.docNumber || ""),
      reNo: String(p.stages?.PAID?.docNumber || ""),
      customerName: String(p.customer || ""),
      branch: String(p.branch || ""),
      group: String(p.group || ""),
      description: String(p.title || p.detail || ""),
      currentStage: (p.currentStage || "QT") as "QT",
      amount: Number(p.value) || 0,
      owner: String(p.primaryOwner || ""),
      dept: String(p.dept || ""),
      issue: String(p.issue || ""),
      closeStatus: String(p.closeStatus || ""),
      closeDate: String(p.closedDate || "").slice(0, 10),
      ageDays: 0,
      commissionState: "ontrack" as const,
      orderType: (p.orderType || "SO") as "SO",
    }));
    let list = jobs && jobs.length > 0 ? jobs : fallbackJobs;
    if (list.length === 0) {
      try {
        const { listJobs } = await import("@/shared/services/job.service");
        const { filterJobs } = await import("@/util/filter-jobs");
        list = filterJobs(await listJobs(), filter);
      } catch {
        list = [];
      }
    }
    const source = openOnly ? list.filter((job) => !job.closeStatus) : list;
    downloadCsv(openOnly ? "hongta-open.csv" : "hongta-jobs.csv", jobsToCsvRows(source));
    toast.success(t("chrome.exported"));
  }

  async function onImportFile(file: File) {
    const text = await file.text();
    const rows = parseCsv(text);
    let count = 0;
    for (const row of rows) {
      if (!row.customerName && !row.qtNo) continue;
      await saveJob.mutateAsync({
        ...emptyJob((row.orderType as "SO") || "SO"),
        qtNo: row.qtNo || "",
        soNo: row.soNo || "",
        customerName: row.customerName || "—",
        owner: row.owner || "",
        amount: Number(row.amount) || 0,
        date: row.date || new Date().toISOString().slice(0, 10),
      });
      count += 1;
    }
    toast.success(`${t("chrome.imported")} (${count})`);
  }

  return (
    <div className="mb-3.5">
      {showActionRow ? <div className="mb-3 flex flex-wrap items-center gap-2">
        {deptView.canCreate ? <>
        <Button type="button" className="h-auto px-4 py-2 font-medium" onClick={() => openNewJob("SO")}>
          {tNav("actions.new_qt")} <span className="text-[0.78em] opacity-80">{tNav("actions.new_qt_zh")}</span>
        </Button>
        <Button type="button" variant="outline" className="h-auto border-doc-sx px-3 py-2 text-doc-sx hover:bg-doc-sx/10 hover:text-doc-sx" onClick={() => openNewJob("SX")}>
          {t("chrome.new_sx")}
        </Button>
        <Button type="button" variant="outline" className="h-auto border-doc-sd px-3 py-2 text-doc-sd hover:bg-doc-sd/10 hover:text-doc-sd" onClick={() => openNewJob("SD")}>
          {t("chrome.new_sd")}
        </Button>
        <Button type="button" variant="outline" className="h-auto border-doc-ss px-3 py-2 text-doc-ss hover:bg-doc-ss/10 hover:text-doc-ss" onClick={() => openNewJob("SS")}>
          {t("chrome.new_ss")}
        </Button>
        <Button type="button" variant="outline" className="h-auto border-doc-sf px-3 py-2 text-doc-sf hover:bg-doc-sf/10 hover:text-doc-sf" onClick={() => openNewJob("SF")}>
          {t("chrome.new_sf")}
        </Button>
        <Button type="button" variant="outline" className="h-auto border-doc-stock px-3 py-2 text-doc-stock hover:bg-doc-stock/10 hover:text-doc-stock" onClick={() => openNewJob("Stock")}>
          {t("chrome.new_stock")}
        </Button>
        </> : null}
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void onImportFile(file);
            event.target.value = "";
          }}
        />
        {deptView.canImport ? <Button type="button" variant="outline" className="h-auto px-3 py-2" onClick={() => fileRef.current?.click()}>
          📥 {t("chrome.import")}
        </Button> : null}
        {deptView.canSyncSo ? <Button type="button" variant="outline" className="h-auto px-3 py-2" onClick={() => toast.success(t("chrome.synced"))}>
          🔄 {t("chrome.sync_so")}
        </Button> : null}
        {deptView.canTemplate ? <Button
          type="button"
          variant="outline"
          className="h-auto px-3 py-2"
          onClick={() => {
            const blob = new Blob([JOB_CSV_TEMPLATE], { type: "text/csv;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "hongta-template.csv";
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          📋 {t("chrome.template")}
        </Button> : null}
        {showToolbarFilters ? (
          <>
            <select className={SELECT_CLASS} value={filter.year} aria-label={t("chrome.filter_year_all")} onChange={(event) => setBillingFilter({ year: event.target.value })}>
              <option value="">{t("chrome.filter_year_all")}</option>
              {yearOptions.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
            <select className={SELECT_CLASS} value={filter.month} aria-label={t("chrome.filter_month_all")} onChange={(event) => setBillingFilter({ month: event.target.value })}>
              <option value="">{t("chrome.filter_month_all")}</option>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={String(i + 1)}>{i + 1}. {monthLabels[i]}</option>
              ))}
            </select>
            <select className={SELECT_CLASS} value={filter.status || ""} aria-label={t("chrome.filter_status")} onChange={(event) => setBillingFilter({ status: event.target.value })}>
              <option value="">{t("chrome.filter_status")}</option>
              <option value="active">{t("chrome.status_active")}</option>
              <option value="issue">{t("chrome.status_issue")}</option>
            </select>
            <select className={SELECT_CLASS} value={filter.close || ""} aria-label={t("chrome.filter_close")} onChange={(event) => setBillingFilter({ close: event.target.value })}>
              <option value="">{t("chrome.filter_close")}</option>
              {CLOSE_OPTIONS.map((value) => (
                <option key={value} value={value}>{t(`board.${CLOSE_KEYS[value]}`)}</option>
              ))}
            </select>
            <select className={SELECT_CLASS} value={filter.dept || ""} aria-label={t("chrome.filter_dept")} onChange={(event) => setBillingFilter({ dept: event.target.value })}>
              <option value="">{t("chrome.filter_dept")}</option>
              {deptOptions.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
            <select className={SELECT_CLASS} value={filter.owner} aria-label={t("chrome.filter_owner")} onChange={(event) => setBillingFilter({ owner: event.target.value })}>
              <option value="">{t("chrome.filter_owner")}</option>
              {ownerOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </>
        ) : null}
      </div> : null}

      <BackupReminder />

      <ReconcileBar />

      <div className="filter-bar mb-2.5">
        <select className={SELECT_CLASS} value={filter.year} aria-label={t("chrome.year")} onChange={(event) => setBillingFilter({ year: event.target.value })}>
          <option value="">{t("chrome.year")}</option>
          {yearOptions.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
        <select className={SELECT_CLASS} value={filter.month} aria-label={t("chrome.month")} onChange={(event) => setBillingFilter({ month: event.target.value })}>
          <option value="">{t("chrome.month")}</option>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={String(i + 1)}>
              {i + 1}. {monthLabels[i]}
            </option>
          ))}
        </select>
        <select className={SELECT_CLASS} value={filter.owner} aria-label={t("chrome.owner")} onChange={(event) => setBillingFilter({ owner: event.target.value })}>
          <option value="">{t("chrome.owner")}</option>
          {ownerOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select className={SELECT_CLASS} value={filter.doctype} aria-label={t("chrome.doctype")} onChange={(event) => setBillingFilter({ doctype: event.target.value })}>
          <option value="">{t("chrome.doctype")}</option>
          <option value="SO">SO</option>
          <option value="IV">IV</option>
          <option value="BI">BI</option>
        </select>
        <select className={SELECT_CLASS} value={card} aria-label={t("chrome.card")} onChange={(event) => setCard(event.target.value)}>
          <option value="">{t("chrome.card")}</option>
          {tiles.map((tile) => (
            <option key={tile.key} value={tile.key}>
              {tile.emoji} {t(`dash.tile.${tile.key}`)}
            </option>
          ))}
        </select>
        {deptView.canExport ? <>
        <Button type="button" variant="outline" size="sm" className="whitespace-nowrap" onClick={() => exportJobs(false)}>
          📤 {t("chrome.export_all")}
        </Button>
        <Button type="button" variant="outline" size="sm" className="whitespace-nowrap border-warning text-warning" onClick={() => exportJobs(true)}>
          📤 {t("chrome.export_open")}
        </Button>
        </> : null}
      </div>

      <Input
        value={query}
        onChange={(event) => {
          const val = event.target.value;
          setQuery(val);
          setBillingFilter({ search: val });
        }}
        placeholder={t(`chrome.${deptView.findPlaceholderKey}`)}
        className="global-find h-auto rounded-[10px] px-[15px] py-3 text-sm"
      />
      {query.trim() ? (
        <div className="mt-1 rounded-[10px] border border-border bg-card">
          {hits.length === 0 ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">{t("dashboard.empty")}</p>
          ) : (
            hits.map((job) => (
              <div key={job.id} className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-1.5 text-xs first:border-t-0">
                <JobDocLink jobId={job.id}>{job.qtNo}</JobDocLink>
                <span>{job.customerName}</span>
                <span className="text-muted-foreground">{job.owner}</span>
              </div>
            ))
          )}
        </div>
      ) : null}
      {all && jobs && jobs.length !== all.length ? (
        <p className="mt-1 text-[11px] text-muted-foreground">{t("list.footer", { count: jobs.length })}</p>
      ) : null}
    </div>
  );
}
