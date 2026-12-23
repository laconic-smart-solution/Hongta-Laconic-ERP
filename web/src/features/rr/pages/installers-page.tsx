import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateInstaller, useRrCatalog } from "@/shared/queries/rr.query";
import { downloadCsv } from "@/util/csv";

export function InstallersPage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useRrCatalog();
  const create = useCreateInstaller();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [lineId, setLineId] = useState("");
  const [zoneName, setZoneName] = useState("");
  const [notes, setNotes] = useState("");
  const rows = useMemo(() => {
    const list = data?.installers ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((row) => `${row.name} ${row.phone} ${row.line}`.toLowerCase().includes(q));
  }, [data, query]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  return (
    <div>
      <PageHead crumb={t("installers.crumb")} title={t("installers.title")} subtitle={t("installers.sub")} />
      <div className="mb-3 flex flex-wrap gap-2">
        <Button type="button" onClick={() => setOpen((value) => !value)}>+ {t("installers.add")}</Button>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            downloadCsv(
              "hongta-installers.csv",
              rows.map((row) => ({ name: row.name, phone: row.phone, idCard: row.idCard ?? "", team: row.team, zone: row.zone, time: row.time, line: row.line, note: row.note ?? "" })),
            )
          }
        >
          📤 {t("export")}
        </Button>
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("installers.search")} className="h-8 max-w-xs" />
      </div>
      {open ? (
        <form
          className="mb-3 grid gap-2 rounded-[10px] border border-border bg-card p-3 sm:grid-cols-3"
          onSubmit={(event) => {
            event.preventDefault();
            void create
              .mutateAsync({ installerName: name, phone, lineId, zoneName, notes })
              .then(() => {
                toast.success(tCommon("saved"));
                setName("");
                setPhone("");
                setLineId("");
                setZoneName("");
                setNotes("");
                setOpen(false);
              })
              .catch(() => toast.error(tCommon("error")));
          }}
        >
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("rr.ph_name")} required />
          <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder={t("rr.ph_phone")} />
          <Input value={lineId} onChange={(event) => setLineId(event.target.value)} placeholder={t("rr.ph_line")} />
          <Input value={zoneName} onChange={(event) => setZoneName(event.target.value)} placeholder={t("rr.ph_zone")} />
          <Input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={t("rr.ph_note")} className="sm:col-span-2" />
          <Button type="submit" size="sm" disabled={create.isPending}>{tCommon("save")}</Button>
        </form>
      ) : null}
      <div className="overflow-x-auto rounded-[10px] border border-border bg-card">
        <table className="app-table">
          <thead>
            <tr className="text-left text-[11px] text-muted-foreground">
              <th>#</th>
              <th>{t("rr.col_name")}</th>
              <th>{t("rr.col_phone")}</th>
              <th>{t("rr.col_idcard")}</th>
              <th>{t("rr.col_team")}</th>
              <th>{t("rr.col_zone")}</th>
              <th>{t("rr.col_time")}</th>
              <th>{t("rr.col_line")}</th>
              <th>{t("rr.col_note")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-2.5 py-6 text-center text-muted-foreground">
                  {t("rr.empty")}
                </td>
              </tr>
            ) : null}
            {rows.map((row, index) => (
              <tr key={row.id} className="border-t border-border">
                <td>{index + 1}</td>
                <td className="font-semibold">{row.name}</td>
                <td>{row.phone}</td>
                <td>{row.idCard || "—"}</td>
                <td>{row.team}</td>
                <td>{row.zone}</td>
                <td>{row.time}</td>
                <td>{row.line}</td>
                <td>{row.note || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
