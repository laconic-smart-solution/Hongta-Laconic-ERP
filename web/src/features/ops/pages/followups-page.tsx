import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { FollowupDialog } from "@/features/ops/components/followup-dialog";
import { FU_DONE, FU_STATUS, mapFollowup } from "@/features/ops/lib/ops-collections";
import { useSession } from "@/shared/queries/auth.query";
import { useOps } from "@/shared/queries/ops.query";
import { useStoreCreate, useStoreDocs, useStoreRemove, useStoreSave } from "@/shared/queries/store.query";

export function FollowupsPage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const store = useStoreDocs("followups");
  const rest = useOps();
  const create = useStoreCreate("followups");
  const save = useStoreSave("followups");
  const remove = useStoreRemove("followups");
  const { data: session } = useSession();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("all");
  const [ownerFilter, setOwnerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const all = useMemo(() => {
    if (store.data && store.data.length) return store.data.map(mapFollowup);
    return (rest.data?.followups ?? []).map((row) => ({
      source: "store" as const,
      id: row.id,
      no: 0,
      customer: row.customer,
      dept: row.dept,
      owner: row.owner,
      matter: row.matter,
      followDate: row.followDate,
      dueDate: row.dueDate,
      status: row.status,
      note: row.note,
      forwardTo: "",
      dateForward: "",
    }));
  }, [rest.data, store.data]);

  const ownerOptions = useMemo(() => [...new Set(all.map((row) => row.owner).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [all]);
  const statusOptions = useMemo(() => {
    const fromData = [...new Set(all.map((row) => row.status).filter(Boolean))];
    return [...new Set([...FU_STATUS, ...fromData])];
  }, [all]);

  const rows = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const me = (session?.displayName ?? "").toLowerCase();
    const isDone = (status: string) => status === FU_DONE || status.toUpperCase() === "DONE";
    let list = all;
    if (scope === "mine") list = list.filter((row) => Boolean(me) && row.owner.toLowerCase() === me);
    if (scope === "today") list = list.filter((row) => row.followDate === today);
    if (scope === "overdue") list = list.filter((row) => Boolean(row.dueDate) && row.dueDate < today && !isDone(row.status));
    if (scope === "open") list = list.filter((row) => !isDone(row.status));
    if (ownerFilter) list = list.filter((row) => row.owner === ownerFilter);
    if (statusFilter) list = list.filter((row) => row.status === statusFilter);
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((row) => `${row.customer} ${row.matter} ${row.owner} ${row.dept}`.toLowerCase().includes(q));
  }, [all, ownerFilter, query, scope, session, statusFilter]);

  const editing = editingId ? all.find((row) => row.id === editingId) ?? null : null;
  const loading = store.isLoading && rest.isLoading;
  if (loading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;

  return (
    <div>
      <PageHead crumb={t("fu.crumb")} title={t("fu.title")} subtitle={t("fu.sub")} />
      <div className="sd-filter-bar">
        <button type="button" className="btn-primary" onClick={() => { setEditingId(null); setOpen(true); }}>
          + {t("fu.add")}
        </button>
        <select className={FILTER_SELECT_CLASS} value={scope} onChange={(event) => setScope(event.target.value)}>
          <option value="all">{t("fu.all")}</option>
          <option value="mine">{t("fu.mine")}</option>
          <option value="today">{t("fu.today")}</option>
          <option value="overdue">{t("fu.overdue")}</option>
          <option value="open">{t("fu.open")}</option>
        </select>
        <select className={FILTER_SELECT_CLASS} value={ownerFilter} onChange={(event) => setOwnerFilter(event.target.value)}>
          <option value="">{t("fu.all_owner")}</option>
          {ownerOptions.map((value) => (
            <option key={value} value={value}>{value}</option>
          ))}
        </select>
        <select className={FILTER_SELECT_CLASS} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">{t("fu.all_status")}</option>
          {statusOptions.map((value) => (
            <option key={value} value={value}>{value}</option>
          ))}
        </select>
        <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("fu.search")} />
      </div>
      <div className="sd-table-wrap">
        <table className="sd-table">
          <thead>
            <tr>
              <th className="num">#</th>
              <th>{t("fu.col_customer")}</th>
              <th>{t("fu.col_dept")}</th>
              <th>{t("fu.col_owner")}</th>
              <th>{t("fu.col_matter")}</th>
              <th>{t("fu.col_follow")}</th>
              <th>{t("fu.col_due")}</th>
              <th>{t("fu.col_status")}</th>
              <th>{t("fu.col_note")}</th>
              <th>{t("fu.col_action")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id}>
                <td>{index + 1}</td>
                <td>{row.customer || "—"}</td>
                <td>{row.dept || "—"}</td>
                <td>{row.owner || "—"}</td>
                <td>{row.matter || "—"}</td>
                <td>{row.followDate || "—"}</td>
                <td>{row.dueDate || "—"}</td>
                <td>{row.status || "—"}</td>
                <td>{row.note || "—"}</td>
                <td>
                  <button type="button" className="btn-secondary" style={{ fontSize: 12, padding: "4px 8px" }} onClick={() => { setEditingId(row.id); setOpen(true); }}>
                    ✏ {t("fu.edit")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? <div className="sd-empty">{t("fu.empty")}</div> : null}
      </div>
      <FollowupDialog
        open={open}
        onOpenChange={setOpen}
        row={editing}
        saving={create.isPending || save.isPending}
        onSave={(input) => {
          if (!input.matter) {
            toast.error(t("fu.need_matter"));
            return;
          }
          const body = {
            customer: input.customer,
            dept: input.dept,
            owner: input.owner,
            matter: input.matter,
            dateFollow: input.followDate,
            dateDue: input.dueDate,
            status: input.status,
            note: input.note,
            updatedAt: new Date().toISOString(),
            updatedBy: session?.displayName || session?.email || "",
          };
          const done = () => {
            toast.success(t("fu.saved"));
            setOpen(false);
          };
          const fail = () => toast.error(tCommon("error"));
          if (input.id) {
            void save.mutateAsync({ id: input.id, body }).then(done).catch(fail);
          } else {
            void create.mutateAsync({ ...body, createdAt: new Date().toISOString(), createdBy: session?.displayName || session?.email || "" }).then(done).catch(fail);
          }
        }}
        onDelete={(id) => {
          void remove.mutateAsync(id).then(() => {
            toast.success(t("fu.deleted"));
            setOpen(false);
          }).catch(() => toast.error(tCommon("error")));
        }}
      />
    </div>
  );
}
