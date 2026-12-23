import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDeptView } from "@/features/billing/lib/dept-view";
import { useCreateSubcontractor, useRrCatalog, useUpdateSubcontractor } from "@/shared/queries/rr.query";

function SplitTitle({ text }: { text: string }) {
  const sep = text.indexOf(" · ");
  if (sep < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, sep)} <span className="zh">{text.slice(sep + 3)}</span>
    </>
  );
}

function StackedColHead({ text }: { text: string }) {
  const sep = text.indexOf(" · ");
  if (sep < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, sep)}
      <br />
      <small className="zh-inline">{text.slice(sep + 3)}</small>
    </>
  );
}

export function SubcontractorsPage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { canManageSubcontractors } = useDeptView();
  const { data, isLoading, isError } = useRrCatalog();
  const create = useCreateSubcontractor();
  const update = useUpdateSubcontractor();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState("");
  const [note, setNote] = useState("");

  const rows = useMemo(() => {
    const list = data?.subcontractors ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((row) => `${row.name} ${row.phone} ${row.type} ${row.note ?? ""}`.toLowerCase().includes(q));
  }, [data, query]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  function openNew() {
    setEditingId(null);
    setName("");
    setPhone("");
    setType("");
    setNote("");
    setOpen((value) => (editingId ? true : !value));
  }

  function openEdit(row: { id: string; name: string; phone: string; type: string; note?: string }) {
    setEditingId(row.id);
    setName(row.name || "");
    setPhone(row.phone || "");
    setType(row.type || "");
    setNote(row.note || "");
    setOpen(true);
  }

  const saving = create.isPending || update.isPending;

  return (
    <div>
      <PageHead crumb={t("subs.crumb")} title={<SplitTitle text={t("subs.title")} />} subtitle={t("subs.sub")} />
      <div className="sd-filter-bar">
        {canManageSubcontractors ? (
          <Button type="button" onClick={openNew}>
            + {t("subs.add")}
          </Button>
        ) : null}
        <input
          type="text"
          className="search-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("subs.search")}
        />
      </div>
      {canManageSubcontractors && open ? (
        <form
          className="mb-3 grid gap-2 rounded-[10px] border border-border bg-card p-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const req = editingId
              ? update.mutateAsync({ id: editingId, subName: name, phone, sourceText: type, notes: note })
              : create.mutateAsync({ subName: name, phone, sourceText: type, notes: note });
            void req
              .then(() => {
                toast.success(tCommon("saved"));
                setEditingId(null);
                setName("");
                setPhone("");
                setType("");
                setNote("");
                setOpen(false);
              })
              .catch(() => toast.error(tCommon("error")));
          }}
        >
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("rr.ph_name")} required />
          <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder={t("rr.ph_phone")} />
          <Input value={type} onChange={(event) => setType(event.target.value)} placeholder={t("rr.ph_type")} />
          <Input value={note} onChange={(event) => setNote(event.target.value)} placeholder={t("rr.ph_note")} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={saving}>
              {tCommon("save")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
              {tCommon("cancel")}
            </Button>
          </div>
        </form>
      ) : null}
      <div className="table-wrap">
        <table className="app-table">
          <thead>
            <tr>
              <th className="num">#</th>
              <th>
                <StackedColHead text={t("subs.col_name")} />
              </th>
              <th>
                <StackedColHead text={t("subs.col_phone")} />
              </th>
              <th>
                <StackedColHead text={t("subs.col_type")} />
              </th>
              <th>
                <StackedColHead text={t("subs.col_note")} />
              </th>
              <th>
                <StackedColHead text={t("subs.col_actions")} />
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id}>
                <td className="num">{index + 1}</td>
                <td className="font-semibold">{row.name}</td>
                <td className="whitespace-nowrap">{row.phone}</td>
                <td>{row.type}</td>
                <td>{row.note || ""}</td>
                <td className="whitespace-nowrap">
                  {canManageSubcontractors ? (
                    <Button type="button" size="sm" variant="outline" onClick={() => openEdit(row)}>
                      {t("subs.edit_btn")}
                    </Button>
                  ) : (
                    <span className="text-[11px] text-slate-300">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? (
          <div className="sd-empty" style={{ padding: 40 }}>
            {t("subs.empty")}
          </div>
        ) : null}
      </div>
    </div>
  );
}
