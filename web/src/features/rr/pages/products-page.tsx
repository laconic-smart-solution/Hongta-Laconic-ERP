import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateProduct, useRrCatalog } from "@/shared/queries/rr.query";
import { formatBaht } from "@/util/money";

export function ProductsPage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useRrCatalog();
  const create = useCreateProduct();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState("");
  const [price, setPrice] = useState("");
  const rows = useMemo(() => {
    const list = data?.products ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((row) => `${row.sku} ${row.name} ${row.category}`.toLowerCase().includes(q));
  }, [data, query]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  return (
    <div>
      <PageHead crumb={t("products.crumb")} title={t("products.title")} subtitle={t("products.sub")} />
      <div className="mb-3 flex flex-wrap gap-2">
        <Button type="button" onClick={() => setOpen((value) => !value)}>+ {t("products.add")}</Button>
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("products.search")} className="h-8 max-w-xs" />
      </div>
      {open ? (
        <form
          className="mb-3 grid gap-2 rounded-[10px] border border-border bg-card p-3 sm:grid-cols-3"
          onSubmit={(event) => {
            event.preventDefault();
            void create
              .mutateAsync({
                productCode: sku,
                productName: name,
                categoryName: category,
                unitName: unit,
                price: Number(price) || 0,
              })
              .then(() => {
                toast.success(tCommon("saved"));
                setSku("");
                setName("");
                setCategory("");
                setUnit("");
                setPrice("");
                setOpen(false);
              })
              .catch(() => toast.error(tCommon("error")));
          }}
        >
          <Input value={sku} onChange={(event) => setSku(event.target.value)} placeholder={t("rr.ph_sku")} />
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("rr.ph_product")} required />
          <Input value={category} onChange={(event) => setCategory(event.target.value)} placeholder={t("rr.ph_category")} />
          <Input value={unit} onChange={(event) => setUnit(event.target.value)} placeholder={t("rr.ph_unit")} />
          <Input type="number" value={price} onChange={(event) => setPrice(event.target.value)} placeholder={t("rr.ph_price")} />
          <Button type="submit" size="sm" disabled={create.isPending}>{tCommon("save")}</Button>
        </form>
      ) : null}
      <div className="overflow-x-auto rounded-[10px] border border-border bg-card">
        <table className="app-table">
          <thead>
            <tr className="text-left text-[11px] text-muted-foreground">
              <th>#</th>
              <th>{t("rr.col_sku")}</th>
              <th>{t("rr.col_product")}</th>
              <th>{t("rr.col_category")}</th>
              <th>{t("rr.col_flow")}</th>
              <th className="num">{t("rr.col_price")}</th>
              <th>{t("rr.col_unit")}</th>
              <th>{t("rr.col_note")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-2.5 py-6 text-center text-muted-foreground">
                  {t("rr.empty")}
                </td>
              </tr>
            ) : null}
            {rows.map((row, index) => (
              <tr key={row.id} className="border-t border-border">
                <td>{index + 1}</td>
                <td className="font-semibold">{row.sku}</td>
                <td>{row.name}</td>
                <td>{row.category}</td>
                <td>{row.flow}</td>
                <td className="num">{formatBaht(row.price)}</td>
                <td>{row.unit}</td>
                <td>{row.note || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
