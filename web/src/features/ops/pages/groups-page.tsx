import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import * as XLSX from "xlsx";

import { KpiGrid } from "@/components/common/kpi-grid";
import { PageHead } from "@/components/common/page-head";
import { GroupDialog } from "@/features/ops/components/group-dialog";
import { mapCustomer, mapGroup, safeDocId } from "@/features/ops/lib/ops-collections";
import { useSession } from "@/shared/queries/auth.query";
import { useStoreBatch, useStoreDocs, useStoreRemove, useStoreSave } from "@/shared/queries/store.query";

export function GroupsPage() {
  const { t, i18n } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const groupsQ = useStoreDocs("groups");
  const customersQ = useStoreDocs("customers");
  const projectsQ = useStoreDocs("projects");
  const save = useStoreSave("groups");
  const remove = useStoreRemove("groups");
  const batchCust = useStoreBatch("customers");
  const { data: session } = useSession();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const groups = useMemo(
    () => (groupsQ.data ?? []).map(mapGroup).sort((a, b) => (a.code || "").localeCompare(b.code || "", "th")),
    [groupsQ.data],
  );
  const customers = useMemo(() => (customersQ.data ?? []).map(mapCustomer), [customersQ.data]);
  const jobCount = projectsQ.data?.length ?? 0;
  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const row of customers) {
      if (!row.group) continue;
      map[row.group] = (map[row.group] || 0) + 1;
    }
    return map;
  }, [customers]);
  const jobCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const doc of projectsQ.data ?? []) {
      const g = String(doc.group ?? doc.groupName ?? "").trim();
      if (!g) continue;
      map[g] = (map[g] || 0) + 1;
    }
    return map;
  }, [projectsQ.data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((row) => `${row.code} ${row.name} ${row.description}`.toLowerCase().includes(q));
  }, [groups, query]);
  const editing = editingId ? groups.find((row) => row.id === editingId) ?? null : null;
  const inUse = editing ? customers.filter((c) => c.group === editing.code).length : 0;

  if (groupsQ.isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;

  return (
    <div>
      <PageHead crumb={t("grp.crumb")} title={t("grp.title")} subtitle={t("grp.sub")} />
      <KpiGrid
        items={[
          { key: "g", label: t("grp.kpi_all"), value: String(groups.length), hint: t("grp.kpi_all_unit"), tone: "total" },
          { key: "c", label: t("grp.kpi_cust"), value: customers.length.toLocaleString(), hint: t("grp.kpi_cust_unit"), tone: "amount" },
          { key: "j", label: t("grp.kpi_jobs"), value: jobCount.toLocaleString(), hint: t("grp.kpi_jobs_unit"), tone: "wait" },
        ]}
      />
      <div className="sd-filter-bar">
        <button type="button" className="btn-primary" onClick={() => { setEditingId(null); setOpen(true); }}>+ {t("grp.add")}</button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            const exportRows = rows.map((row, idx) => ({
              "ลำดับ · 序号": idx + 1,
              "รหัสกลุ่ม · 组编号": row.code || row.id || "",
              "ชื่อกลุ่ม · 组名称": row.name || "",
              "คำอธิบาย · 说明": row.description || "",
              "ต้อง Capex · 需Capex": row.requiresCapex ? "ใช่" : "",
              "ต้อง GR · 需GR": row.requiresGR ? "ใช่" : "",
              "สี · 颜色": row.color || "",
              "หมายเหตุ · 备注": row.notes || "",
            }));
            const ws = XLSX.utils.json_to_sheet(exportRows);
            ws["!cols"] = [6, 14, 25, 30, 10, 8, 10, 25].map((wch) => ({ wch }));
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "กลุ่ม");
            const today = new Date().toISOString().slice(0, 10);
            XLSX.writeFile(wb, `กลุ่มลูกค้า_${today}.xlsx`);
            toast.success(`ส่งออก · 已导出 ${exportRows.length} กลุ่ม · 组`);
          }}
        >
          📤 {t("grp.export")}
        </button>
        <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("grp.search")} />
      </div>
      <div className="table-wrap">
        <table className="app-table">
          <thead>
            <tr>
              <th className="num">#</th>
              <th>{t("grp.col_color")}</th>
              <th>{t("grp.col_code")}</th>
              <th>{t("grp.col_name")}</th>
              <th>{t("grp.col_desc")}</th>
              <th>{t("grp.col_customers")}</th>
              <th>{t("grp.col_jobs")}</th>
              <th>{t("grp.ph_notes")}</th>
              <th>{t("grp.col_actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id} className="cursor-pointer" onClick={() => { setEditingId(row.id); setOpen(true); }}>
                <td className="num"><small className="text-muted-foreground">{index + 1}</small></td>
                <td><span className="group-color-sq" style={{ background: row.color }} /></td>
                <td>
                  <code className="rounded bg-background px-2 py-[3px] font-mono text-[11.5px] font-semibold">
                    {row.code}
                  </code>
                </td>
                <td>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <b>{row.name}</b>
                    {row.requiresCapex ? (
                      <span className="rounded bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400e]">💰 Capex</span>
                    ) : null}
                    {row.requiresGR ? (
                      <span className="rounded bg-[#e0f2fe] px-1.5 py-0.5 text-[10px] font-semibold text-[#0369a1]">📦 GR</span>
                    ) : null}
                    {row.requiresMail ? (
                      <span className="rounded bg-[#ede9fe] px-1.5 py-0.5 text-[10px] font-semibold text-[#6d28d9]">✉️ Mail</span>
                    ) : null}
                    {row.requiresPO ? (
                      <span className="rounded bg-[#fce7f3] px-1.5 py-0.5 text-[10px] font-semibold text-[#9d174d]">📄 PO</span>
                    ) : null}
                  </div>
                </td>
                <td>{row.description || <span className="text-muted-foreground">-</span>}</td>
                <td className="font-semibold">{counts[row.code] || 0}</td>
                <td className="font-semibold">{jobCounts[row.code] || 0}</td>
                <td>{row.notes || <span className="text-muted-foreground">-</span>}</td>
                <td>
                  <button
                    type="button"
                    className="act-btn"
                    title={tCommon("edit")}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingId(row.id);
                      setOpen(true);
                    }}
                  >
                    ✎
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? <div className="sd-empty">{t("grp.empty")}</div> : null}
      </div>
      <div className="sd-footer">
        {i18n.language === "original"
          ? `📊 ทั้งหมด ${rows.length} กลุ่ม · 共 ${rows.length} 组`
          : i18n.language === "th"
            ? `📊 ทั้งหมด ${rows.length} กลุ่ม`
            : i18n.language === "zh"
              ? `📊 共 ${rows.length} 组`
              : `📊 Total ${rows.length} groups`}
      </div>
      <GroupDialog
        open={open}
        onOpenChange={setOpen}
        row={editing}
        inUse={inUse}
        saving={save.isPending || batchCust.isPending}
        onSave={(input) => {
          if (!input.code || !input.name) { toast.error(t("grp.need_code_name")); return; }
          const id = input.id || safeDocId(input.code);
          const body: Record<string, unknown> = {
            groupCode: input.code,
            groupName: input.name,
            description: input.description,
            notes: input.notes,
            color: input.color,
            requiresCapex: input.requiresCapex,
            requiresGR: input.requiresGR,
            requiresMail: input.requiresMail,
            requiresPO: input.requiresPO,
            billCcEmails: input.billCcEmails,
            updatedAt: new Date().toISOString(),
            updatedBy: session?.displayName || session?.email || "",
          };
          const who = session?.displayName || session?.email || "";
          if (!input.id) {
            body.createdAt = new Date().toISOString();
            body.createdBy = who;
          }
          void save.mutateAsync({ id, body }).then(async () => {
            let updated = 0;
            if (input.requiresCapex || input.requiresGR || input.requiresPO) {
              const targets = customers.filter((c) => c.group === input.code && !c.billingMethod && ((input.requiresCapex && !c.requiresCapex) || (input.requiresGR && !c.requiresGR) || (input.requiresPO && !c.requiresPO)));
              if (targets.length) {
                const items = targets.map((c) => ({
                  id: c.id,
                  data: {
                    ...(input.requiresCapex ? { requiresCapex: true } : {}),
                    ...(input.requiresGR ? { requiresGR: true } : {}),
                    ...(input.requiresPO ? { requiresPO: true, requirePO: true } : {}),
                    updatedAt: new Date().toISOString(),
                    updatedBy: who,
                  },
                }));
                await batchCust.mutateAsync(items);
                updated = items.length;
              }
            }
            toast.success(updated ? t("grp.saved_cascade", { count: updated }) : t("grp.saved"));
            setOpen(false);
          }).catch(() => toast.error(tCommon("error")));
        }}
        onDelete={(id) => {
          void remove.mutateAsync(id).then(() => { toast.success(t("grp.deleted")); setOpen(false); }).catch(() => toast.error(tCommon("error")));
        }}
      />
    </div>
  );
}
