import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { useIdleWarehouseItems, useWarehouse, useWarehouseMutations } from "@/shared/queries/warehouse.query";
import { cn } from "@/util/cn";
import { downloadCsv, parseCsv } from "@/util/csv";

const TEMPLATE_CSV = "sku,name,qty,unit,location\n";

export function WarehousePage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { data, isLoading, isError } = useWarehouse();
  const idle = useIdleWarehouseItems();
  const mutations = useWarehouseMutations();
  const importRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"balance" | "flow" | "trace" | "report">("balance");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState<"add" | "in" | "out" | null>(null);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [location, setLocation] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [reason, setReason] = useState("");
  const [soRef, setSoRef] = useState("");

  const items = useMemo(() => {
    const list = data?.items ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => `${item.sku} ${item.name}`.toLowerCase().includes(q));
  }, [data, query]);

  const moves = useMemo(() => {
    const list = data?.moves ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => `${item.sku} ${item.name} ${item.so} ${item.reason}`.toLowerCase().includes(q));
  }, [data, query]);

  if (isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;
  if (isError || !data) return <p className="text-sm text-destructive">{tCommon("error")}</p>;

  const unavailable = () => toast.info(t("write_unavailable"));

  function openModal(kind: "add" | "in" | "out") {
    setSku("");
    setName("");
    setUnit("");
    setLocation("");
    setItemId((data?.items ?? [])[0]?.id ?? "");
    setQty("1");
    setReason("");
    setSoRef("");
    setModal(kind);
  }

  async function submitModal(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (modal === "add") {
        if (!sku.trim() || !name.trim()) {
          toast.error("กรุณากรอกรหัสและชื่อสินค้า · 请填写编码和名称");
          return;
        }
        await mutations.create.mutateAsync({
          sku: sku.trim(),
          name: name.trim(),
          unit: unit.trim() || "ชิ้น",
          location: location.trim(),
        });
        toast.success("✅ เพิ่มสินค้าแล้ว · 已添加商品");
      } else if (modal === "in" || modal === "out") {
        const n = Number(qty) || 0;
        if (!itemId || n <= 0) {
          toast.error("กรุณาเลือกสินค้าและระบุจำนวน > 0 · 请选择商品并输入数量");
          return;
        }
        if (modal === "in") {
          await mutations.receive.mutateAsync({ itemId, qty: n, reason: reason.trim(), so: soRef.trim() });
          toast.success("✅ บันทึกรับเข้าแล้ว · 已入库");
        } else {
          await mutations.issue.mutateAsync({ itemId, qty: n, reason: reason.trim(), so: soRef.trim() });
          toast.success("✅ บันทึกเบิกออกแล้ว · 已出库");
        }
      }
      setModal(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tCommon("error"));
    }
  }

  async function handleImportCsv(file: File) {
    try {
      const rows = parseCsv(await file.text());
      let count = 0;
      for (const r of rows) {
        if (!r.sku && !r.name) continue;
        await mutations.create.mutateAsync({
          sku: r.sku || r.name,
          name: r.name || r.sku,
          unit: r.unit || "ชิ้น",
          location: r.location || "",
        });
        count += 1;
      }
      toast.success(`✅ นำเข้าสำเร็จ ${count} รายการ · 已导入 ${count} 项`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tCommon("error"));
    }
  }

  function downloadTemplate() {
    const blob = new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hongta-warehouse-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHead crumb={t("wh.crumb")} title={t("wh.title")} subtitle={t("wh.sub")} />
      <div className="sd-filter-bar">
        <button type="button" className="btn-primary" onClick={() => openModal("in")}>📥 {t("wh.in")}</button>
        <button type="button" className="btn-secondary" onClick={() => openModal("out")}>📤 {t("wh.out")}</button>
        <button type="button" className="btn-secondary" onClick={() => openModal("add")}>➕ {t("wh.add")}</button>
        <button type="button" className="btn-secondary" onClick={() => setTab("balance")}>📋 {t("wh.count")}</button>
        <button type="button" className="btn-secondary" onClick={unavailable}>📷 {t("wh.scan")}</button>
        <button type="button" className="btn-secondary btn-wh-mts" onClick={() => setTab("report")}>🏭 {t("wh.mts")}</button>
        <button type="button" className="btn-secondary btn-wh-tmpl" onClick={downloadTemplate}><span className="wh-tmpl-icon">⬇️</span> {t("wh.template")}</button>
        <button type="button" className="btn-secondary btn-wh-import" onClick={() => importRef.current?.click()}>⬆️ {t("wh.import")}</button>
        <input
          ref={importRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void handleImportCsv(f);
          }}
        />
        <button
          type="button"
          className="btn-secondary"
          onClick={() =>
            tab === "flow"
              ? downloadCsv(
                  "hongta-warehouse-flow.csv",
                  moves.map((move) => ({ date: move.date, type: move.type, sku: move.sku, name: move.name, qty: move.qty, reason: move.reason, so: move.so })),
                )
              : downloadCsv(
                  "hongta-warehouse-balance.csv",
                  items.map((item) => ({ sku: item.sku, name: item.name, qty: item.qty, unit: item.unit, location: item.location })),
                )
          }
        >
          📊 {t("wh.export_excel")}
        </button>
        <button type="button" className="btn-secondary" onClick={unavailable}>🔄 {t("wh.migrate")}</button>
        <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("wh.search")} />
      </div>
      <div className="wh-subtabs">
        {([
          ["balance", `💰 ${t("wh.balance")}`],
          ["flow", `📊 ${t("wh.flow")}`],
          ["trace", `🔍 ${t("wh.trace")}`],
          ["report", `📈 ${t("wh.report")}`],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" className={cn("wh-subtab-btn", tab === key && "active")} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "balance" ? (
        items.length === 0 ? (
          <div className="wh-empty">{t("wh.empty")}</div>
        ) : (
          <div className="sd-table-wrap">
            <table className="sd-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>{t("wh.col_item")}</th>
                  <th className="num">{t("wh.col_qty")}</th>
                  <th>{t("wh.col_unit")}</th>
                  <th>{t("wh.col_loc")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="font-semibold">{item.sku}</td>
                    <td>{item.name}</td>
                    <td className="num font-black">{item.qty}</td>
                    <td>{item.unit}</td>
                    <td>{item.location}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : tab === "flow" ? (
        moves.length === 0 ? (
          <div className="wh-empty">{t("wh.empty_flow")}</div>
        ) : (
          <div className="sd-table-wrap">
            <table className="sd-table">
              <thead>
                <tr>
                  <th>{t("wh.col_date")}</th>
                  <th>{t("wh.col_type")}</th>
                  <th>SKU</th>
                  <th>{t("wh.col_item")}</th>
                  <th className="num">{t("wh.ph_qty")}</th>
                  <th>{t("wh.col_reason")}</th>
                  <th>SO</th>
                </tr>
              </thead>
              <tbody>
                {moves.map((item) => (
                  <tr key={item.id}>
                    <td>{item.date}</td>
                    <td>{item.type === "in" ? t("wh.move_in") : t("wh.move_out")}</td>
                    <td>{item.sku}</td>
                    <td>{item.name}</td>
                    <td className="num">{item.qty}</td>
                    <td>{item.reason}</td>
                    <td>{item.so || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : tab === "trace" ? (
        <div className="wh-empty">{query.trim() ? t("wh.empty_trace") : t("wh.trace_hint")}</div>
      ) : (idle.data ?? []).length === 0 ? (
        <div className="wh-empty">{t("wh.empty_report")}</div>
      ) : (
        <div className="sd-table-wrap">
          <table className="sd-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>{t("wh.col_item")}</th>
                <th className="num">{t("wh.col_qty")}</th>
                <th>{t("wh.col_loc")}</th>
              </tr>
            </thead>
            <tbody>
              {(idle.data ?? []).map((item) => (
                <tr key={item.id}>
                  <td className="font-semibold">{item.sku}</td>
                  <td>{item.name}</td>
                  <td className="num">{item.qty}</td>
                  <td>{item.location}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={modal !== null} onOpenChange={(open) => !open && setModal(null)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>
              {modal === "add" ? `➕ ${t("wh.add")}` : modal === "in" ? `📥 ${t("wh.in")}` : `📤 ${t("wh.out")}`}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void submitModal(e)} className="grid gap-3 pt-2">
            {modal === "add" ? (
              <>
                <Input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="รหัสสินค้า / SKU *" required />
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่อสินค้า *" required />
                <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="หน่วย (เช่น ชิ้น / แผ่น)" />
                <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="ตำแหน่งเก็บ / คลัง" />
              </>
            ) : (
              <>
                <select className={FILTER_SELECT_CLASS} value={itemId} onChange={(e) => setItemId(e.target.value)} required>
                  <option value="">— เลือกสินค้า · 选择商品 —</option>
                  {(data?.items ?? []).map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.sku ? `${it.sku} · ` : ""}{it.name} ({it.qty} {it.unit})
                    </option>
                  ))}
                </select>
                <Input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="จำนวน · 数量" required />
                <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เหตุผล / หมายเหตุ · 原因/备注" />
                <Input value={soRef} onChange={(e) => setSoRef(e.target.value)} placeholder="อ้างอิง SO (ถ้ามี) · 关联SO号" />
              </>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setModal(null)}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={mutations.create.isPending || mutations.receive.isPending || mutations.issue.isPending}>
                {tCommon("save")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
