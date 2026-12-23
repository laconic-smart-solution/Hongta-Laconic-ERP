import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { KpiGrid } from "@/components/common/kpi-grid";
import { PageHead } from "@/components/common/page-head";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { useDeptView } from "@/features/billing/lib/dept-view";
import { ContactBookDialog } from "@/features/ops/components/contact-book-dialog";
import { CustomerDialog } from "@/features/ops/components/customer-dialog";
import { GroupDialog } from "@/features/ops/components/group-dialog";
import {
  CUST_TEMPLATE_HEADERS,
  downloadTextFile,
  findCol,
  mapCustomer,
  mapGroup,
  parseCsvText,
  safeDocId,
} from "@/features/ops/lib/ops-collections";
import { useSession } from "@/shared/queries/auth.query";
import { useStoreBatch, useStoreDocs, useStoreRemove, useStoreSave } from "@/shared/queries/store.query";

export function CustomersPage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const customersQ = useStoreDocs("customers");
  const groupsQ = useStoreDocs("groups");
  const save = useStoreSave("customers");
  const saveGroup = useStoreSave("groups");
  const remove = useStoreRemove("customers");
  const batchCust = useStoreBatch("customers");
  const batchGroup = useStoreBatch("groups");
  const { data: session } = useSession();
  const { canManageCustomerFull, canEditCustContacts } = useDeptView();
  const fileRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bookOpen, setBookOpen] = useState(false);
  const [bookSearch, setBookSearch] = useState("");
  const [groupOpen, setGroupOpen] = useState(false);
  const [newGroupCode, setNewGroupCode] = useState("");

  const groups = useMemo(() => (groupsQ.data ?? []).map(mapGroup), [groupsQ.data]);
  const groupByKey = useMemo(() => new Map(groups.flatMap((g) => [[g.code, g], [g.id, g]] as const)), [groups]);
  const customers = useMemo(
    () => (customersQ.data ?? []).map(mapCustomer).sort((a, b) => (a.code || "").localeCompare(b.code || "", "th")),
    [customersQ.data],
  );
  const rows = useMemo(() => {
    let list = customers;
    if (groupFilter) list = list.filter((row) => row.group === groupFilter);
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((row) => {
      const contactHay = row.contacts.map((c) => `${c.name} ${c.position} ${c.phone} ${c.line}`).join(" ");
      return `${row.code} ${row.name} ${row.branch} ${row.group} ${row.contact} ${row.phone} ${row.address} ${row.notes} ${contactHay}`
        .toLowerCase()
        .includes(q);
    });
  }, [customers, groupFilter, query]);

  const groupCount = useMemo(
    () =>
      !query.trim() && !groupFilter && (groupsQ.data?.length ?? 0) > 0
        ? groupsQ.data!.length
        : new Set(rows.map((row) => row.group).filter(Boolean)).size,
    [groupFilter, groupsQ.data, query, rows],
  );
  const withContact = rows.filter((row) => Boolean(row.contact || row.contacts.length)).length;
  const needsCapex = rows.filter((row) => row.requiresCapex).length;
  const editing = editingId ? customers.find((row) => row.id === editingId) ?? null : null;

  if (customersQ.isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;

  return (
    <div>
      <PageHead crumb={t("cust.crumb")} title={t("cust.title")} subtitle={t("cust.sub")} />
      <KpiGrid
        items={[
          { key: "all", label: t("cust.kpi_all"), value: rows.length.toLocaleString(), hint: t("cust.kpi_all_unit"), tone: "total" },
          { key: "g", label: t("cust.kpi_groups"), value: String(groupCount), hint: t("cust.kpi_groups_unit"), tone: "amount" },
          { key: "c", label: t("cust.kpi_contact"), value: String(withContact), hint: t("cust.kpi_contact_unit"), tone: "done" },
          { key: "x", label: t("cust.kpi_capex"), value: String(needsCapex), hint: t("cust.kpi_capex_unit"), tone: "wait" },
        ]}
      />
      <div className="sd-filter-bar">
        <button type="button" className="btn-primary btn-contact-book" onClick={() => { setBookSearch(""); setBookOpen(true); }}>👥 {t("cust.book")}</button>
        {canManageCustomerFull ? (
          <>
            <button type="button" className="btn-primary" onClick={() => { setEditingId(null); setOpen(true); }}>+ {t("cust.add")}</button>
            <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>📥 {t("cust.import")}</button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void importCsv(file); }} />
            <button
              type="button"
              className="btn-secondary"
              onClick={() => downloadTextFile("customer-template.csv", CUST_TEMPLATE_HEADERS.join(",") + "\n")}
            >
              📋 {t("cust.template")}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                const headers = ["รหัสลูกค้า","ชื่อลูกค้า","สาขา","กลุ่ม","ที่อยู่","โทรศัพท์","เลขประจำตัวผู้เสียภาษี","พนักงานขาย","เครดิต","ผู้ติดต่อ","ต้อง Capex","ต้อง GR","หมายเหตุ"];
                const body = rows.map((row) => [row.code, row.name, row.branch, row.group, row.address, row.phone, row.taxId, row.salesperson, row.creditDays || row.creditTerm, row.contact, row.requiresCapex ? "ใช่" : "", row.requiresGR ? "ใช่" : "", row.notes].map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","));
                downloadTextFile(`รายชื่อลูกค้า_${new Date().toISOString().slice(0, 10)}.csv`, [headers.join(","), ...body].join("\n"));
                toast.success(t("users.export_ok"));
              }}
            >
              📤 {t("cust.export")}
            </button>
          </>
        ) : null}
        <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("cust.search")} />
        <select className={FILTER_SELECT_CLASS} value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}>
          <option value="">{t("cust.all_group")}</option>
          {groups.map((g) => <option key={g.id} value={g.code}>{g.name || g.code}</option>)}
        </select>
        <button type="button" className="btn-secondary" onClick={() => { setQuery(""); setGroupFilter(""); }}>{t("cust.reset")}</button>
      </div>
      <div className="table-wrap">
        <table className="app-table">
          <thead>
            <tr>
              <th className="num">#</th>
              <th>{t("cust.col_code")}</th>
              <th>{t("cust.col_name")}</th>
              <th>{t("cust.col_branch")}</th>
              <th>{t("cust.col_group")}</th>
              <th>{t("cust.col_special")}</th>
              <th>{t("cust.col_contact")}</th>
              <th>{t("cust.col_phone")}</th>
              <th>{t("cust.col_address")}</th>
              <th>{t("cust.col_note")}</th>
              <th>{t("cust.col_actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 500).map((row, index) => {
              const grp = row.group ? groupByKey.get(row.group) : undefined;
              const grpColor = grp?.color || "#fef3c7";
              const grpName = grp?.name || row.group;
              const grpTextColor = isDarkHex(grpColor) ? "#fff" : "#444";
              const contactList = row.contacts.length ? row.contacts : row.contact ? [{ name: row.contact, phone: row.phone, position: "" }] : [];
              const phoneList = contactList.filter((c) => c.phone);

              return (
                <tr key={row.id} className="cursor-pointer" onClick={() => { setEditingId(row.id); setOpen(true); }}>
                  <td className="num"><small className="text-muted-foreground">{index + 1}</small></td>
                  <td>
                    <code className="rounded bg-background px-2 py-[3px] font-mono text-[11.5px] font-semibold">
                      {row.code || "-"}
                    </code>
                  </td>
                  <td><b>{row.name || "-"}</b></td>
                  <td>{renderTrunc(row.branch, 20)}</td>
                  <td>
                    {row.group ? (
                      <span
                        className="inline-block rounded px-2 py-0.5 text-[11px] font-semibold"
                        style={{ background: grpColor, color: grpTextColor }}
                      >
                        {grpName}
                      </span>
                    ) : <span className="text-muted-foreground">-</span>}
                  </td>
                  <td>
                    {row.requiresCapex || row.requiresGR ? (
                      <div className="flex flex-wrap gap-1">
                        {row.requiresCapex ? (
                          <span className="rounded bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400e]">💰 Capex</span>
                        ) : null}
                        {row.requiresGR ? (
                          <span className="rounded bg-[#e0f2fe] px-1.5 py-0.5 text-[10px] font-semibold text-[#0369a1]">📦 GR</span>
                        ) : null}
                      </div>
                    ) : <span className="text-muted-foreground">-</span>}
                  </td>
                  <td>
                    {contactList.length ? (
                      <>
                        {contactList.slice(0, 3).map((c, i) => (
                          <div key={i} className="text-xs leading-normal">
                            {c.name || "-"}
                            {c.position ? <span className="ml-1 text-[10.5px] text-slate-500">({c.position})</span> : null}
                          </div>
                        ))}
                        {contactList.length > 3 ? (
                          <div className="text-[10.5px] font-bold text-indigo-500">+{contactList.length - 3}</div>
                        ) : null}
                      </>
                    ) : <span className="text-muted-foreground">-</span>}
                  </td>
                  <td>
                    {phoneList.length ? (
                      phoneList.slice(0, 3).map((c, i) => (
                        <div key={i} className="leading-normal">
                          <a
                            href={`tel:${c.phone}`}
                            className="text-xs text-primary no-underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {c.phone}
                          </a>
                        </div>
                      ))
                    ) : row.phone ? (
                      <a
                        href={`tel:${row.phone}`}
                        className="text-xs text-primary no-underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {row.phone}
                      </a>
                    ) : <span className="text-muted-foreground">-</span>}
                  </td>
                  <td>{renderTrunc(row.address, 35)}</td>
                  <td>{renderTrunc(row.notes, 25)}</td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="act-btn"
                        title={t("cust.book")}
                        onClick={(e) => {
                          e.stopPropagation();
                          setBookSearch(row.name || "");
                          setBookOpen(true);
                        }}
                      >
                        👥
                      </button>
                      <button
                        type="button"
                        className="act-btn"
                        title={t("cust.modal_edit")}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(row.id);
                          setOpen(true);
                        }}
                      >
                        ✎
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 ? <div className="sd-empty">{t("cust.empty")}</div> : null}
      </div>
      <div className="sd-footer">{t("cust.footer", { shown: Math.min(500, rows.length).toLocaleString(), total: rows.length.toLocaleString() })}</div>
      <CustomerDialog
        open={open}
        onOpenChange={setOpen}
        row={editing}
        groups={groups}
        saving={save.isPending}
        readOnly={!canManageCustomerFull}
        selectedGroupOverride={newGroupCode}
        onAddGroup={() => setGroupOpen(true)}
        onOpenContactBook={(customerName) => {
          setBookSearch(customerName);
          setBookOpen(true);
        }}
        onSave={(input) => {
          if (!input.code || !input.name) { toast.error(t("cust.need_code_name")); return; }
          if (!input.group) { toast.error(t("cust.need_group")); return; }
          const id = input.id || safeDocId(input.code);
          const body: Record<string, unknown> = {
            customerCode: input.code,
            customerName: input.name,
            branch: input.branch,
            group: input.group,
            address: input.address,
            brands: input.brands,
            email: input.email,
            notes: input.notes,
            billingMethod: input.billingMethod,
            requiresCapex: input.billingMethod === "วางบิลระบบCapex",
            requiresGR: input.billingMethod === "ระบบGR+VRM",
            requiresMail: input.billingMethod === "ต้องมีเอกสารตอบรับทางเมล",
            noBilling: input.billingMethod === "จ่ายตรงไม่ต้องวางบิล",
            billDay: input.billDay,
            billDayNote: input.billDayNote,
            creditDays: input.creditDays,
            billDocUrl: input.billDocUrl,
            hasCredit: input.hasCredit,
            creditLimit: input.creditLimit,
            requireDeposit: input.requireDeposit,
            depositNote: input.depositNote,
            requiresPO: input.requiresPO,
            requirePO: input.requiresPO,
            deliverySignCount: input.deliverySignCount,
            orderNote: input.orderNote,
            updatedAt: new Date().toISOString(),
            updatedBy: session?.displayName || session?.email || "",
          };
          if (!input.id) {
            body.createdAt = new Date().toISOString();
            body.createdBy = session?.displayName || session?.email || "";
          }
          void save.mutateAsync({ id, body }).then(() => {
            toast.success(input.id ? t("cust.saved") : t("cust.added"));
            setOpen(false);
          }).catch(() => toast.error(tCommon("error")));
        }}
        onDelete={(id) => {
          void remove.mutateAsync(id).then(() => { toast.success(t("cust.deleted")); setOpen(false); }).catch(() => toast.error(tCommon("error")));
        }}
      />
      <ContactBookDialog
        open={bookOpen}
        onOpenChange={setBookOpen}
        customers={customers}
        initialSearch={bookSearch}
        saving={save.isPending}
        canEditContacts={canEditCustContacts}
        onSaveContacts={async (customerId, contacts) => {
          try {
            await save.mutateAsync({
              id: customerId,
              body: {
                contacts,
                contactName: contacts[0]?.name || "",
                phone: contacts[0]?.phone || "",
                updatedAt: new Date().toISOString(),
                updatedBy: session?.displayName || session?.email || "",
              },
            });
            toast.success(t("cust.saved"));
          } catch {
            toast.error(tCommon("error"));
          }
        }}
      />
      <GroupDialog
        open={groupOpen}
        onOpenChange={setGroupOpen}
        row={null}
        inUse={0}
        saving={saveGroup.isPending}
        onSave={(input) => {
          if (!input.code || !input.name) { toast.error(t("grp.need_code_name")); return; }
          const id = safeDocId(input.code);
          const who = session?.displayName || session?.email || "";
          const now = new Date().toISOString();
          void saveGroup.mutateAsync({
            id,
            body: {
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
              createdAt: now,
              createdBy: who,
              updatedAt: now,
              updatedBy: who,
            },
          }).then(() => {
            setNewGroupCode(input.code);
            setGroupOpen(false);
            toast.success(t("grp.added"));
          }).catch(() => toast.error(tCommon("error")));
        }}
      />
    </div>
  );

  async function importCsv(file: File) {
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      toast.error(t("cust.use_csv_template"));
      return;
    }
    const text = await file.text();
    const parsed = parseCsvText(text);
    if (!parsed.length) { toast.error(t("cust.import_empty")); return; }
    const first = parsed[0];
    const codeCol = findCol(first, /รหัส|code/i);
    const nameCol = findCol(first, /ชื่อ.*ลูกค้า|ชื่อลูกค้า|customer.?name|name/i);
    if (!codeCol || !nameCol) { toast.error(t("cust.import_cols")); return; }
    const branchCol = findCol(first, /สาขา|branch/);
    const groupCol = findCol(first, /กลุ่ม|group/);
    const addrCol = findCol(first, /ที่อยู่|address/);
    const phoneCol = findCol(first, /โทร|phone|tel/);
    const taxCol = findCol(first, /ภาษี|tax/);
    const salesCol = findCol(first, /พนักงาน|ขาย|sales/);
    const creditCol = findCol(first, /เครดิต|credit/);
    const ctNameCol = findCol(first, /ผู้ติดต่อ/) && !/ตำแหน่ง|มือถือ/.test(findCol(first, /ผู้ติดต่อ/) || "") ? findCol(first, /ผู้ติดต่อ/) : findCol(first, /ผู้ติดต่อ|contact/);
    const existing = new Set(customers.map((row) => row.id));
    const existingGroups = new Set(groups.map((g) => g.id));
    const groupItems: Array<{ id: string; data: Record<string, unknown> }> = [];
    const custItems: Array<{ id: string; data: Record<string, unknown> }> = [];
    let skipped = 0;
    const who = session?.displayName || session?.email || "import";
    const now = new Date().toISOString();
    for (const row of parsed) {
      const code = (row[codeCol] || "").trim();
      if (!code) { skipped += 1; continue; }
      const id = safeDocId(code);
      if (existing.has(id)) { skipped += 1; continue; }
      const groupName = groupCol ? (row[groupCol] || "").trim() : "";
      if (groupName) {
        const gid = safeDocId(groupName);
        if (!existingGroups.has(gid) && !groupItems.some((item) => item.id === gid)) {
          groupItems.push({ id: gid, data: { groupCode: groupName, groupName, description: "", notes: "", color: "#fef3c7", createdAt: now, createdBy: who, updatedAt: now, updatedBy: who } });
        }
      }
      const contactName = ctNameCol ? (row[ctNameCol] || "").trim() : "";
      const phone = phoneCol ? (row[phoneCol] || "").trim() : "";
      custItems.push({
        id,
        data: {
          customerCode: code,
          customerName: (row[nameCol] || "").trim(),
          branch: branchCol ? (row[branchCol] || "").trim() : "",
          group: groupName,
          address: addrCol ? (row[addrCol] || "").trim() : "",
          phone,
          taxId: taxCol ? (row[taxCol] || "").trim() : "",
          salesperson: salesCol ? (row[salesCol] || "").trim() : "",
          creditTerm: creditCol ? (row[creditCol] || "").trim() : "",
          contactName,
          contacts: contactName || phone ? [{ name: contactName, position: "", phone, line: "", note: "" }] : [],
          notes: "",
          requiresCapex: false,
          requiresGR: false,
          importedFrom: "csv",
          importedAt: now,
          createdAt: now,
          createdBy: who,
          updatedAt: now,
          updatedBy: who,
        },
      });
      existing.add(id);
    }
    try {
      if (groupItems.length) await batchGroup.mutateAsync(groupItems);
      const chunk = 200;
      for (let i = 0; i < custItems.length; i += chunk) {
        await batchCust.mutateAsync(custItems.slice(i, i + chunk));
      }
      toast.success(t("cust.import_ok", { added: custItems.length, skipped }));
    } catch {
      toast.error(tCommon("error"));
    }
  }
}

function isDarkHex(color: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return false;
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  return (r + g + b) / 3 < 180;
}

function renderTrunc(value: string, max: number) {
  if (!value) return <span className="text-muted-foreground">-</span>;
  if (value.length <= max) return value;
  return <span title={value}>{value.slice(0, max)}…</span>;
}
