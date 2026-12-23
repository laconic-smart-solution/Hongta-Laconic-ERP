import { httpClient } from "@/app/api/http-client";
import { WH_IDLE_DAYS, _whBalance, _whIdleDays, _whIsNotWanted, _whLastIn, moveDate } from "@/features/warehouse/legacy/warehouse.legacy";
import { storeList } from "@/shared/services/store.service";

export interface WarehouseItem {
  id: string;
  sku: string;
  name: string;
  qty: number;
  unit: string;
  location: string;
}

export interface WarehouseMove {
  id: string;
  date: string;
  type: "in" | "out";
  sku: string;
  name: string;
  qty: number;
  reason: string;
  so: string;
}

export interface WarehouseOverview {
  items: WarehouseItem[];
  moves: WarehouseMove[];
}



function itemNameOf(item: Record<string, unknown>) {
  return String(item.name ?? item.itemName ?? "");
}
function itemSkuOf(item: Record<string, unknown>) {
  return String(item.code ?? item.sku ?? item.partCode ?? "");
}

export async function getWarehouse(): Promise<WarehouseOverview> {
  const [items, movements] = await Promise.all([
    storeList("stockItems"),
    storeList("stockMovements"),
  ]);
  const byId = new Map(items.map((item) => [String(item.id ?? ""), item]));
  const mappedItems = items
    .slice()
    .sort((a, b) => itemNameOf(a).localeCompare(itemNameOf(b), "th"))
    .map((item) => {
      const id = String(item.id ?? "");
      return {
        id,
        sku: itemSkuOf(item),
        name: itemNameOf(item),
        qty: _whBalance(id, movements) as number,
        unit: String(item.unit ?? item.unitName ?? ""),
        location: String(item.location ?? item.warehouseCode ?? ""),
      };
    });
  const mappedMoves: WarehouseMove[] = movements
    .slice()
    .sort((a, b) => String(b.createdAt ?? b.createdIso ?? "").localeCompare(String(a.createdAt ?? a.createdIso ?? "")))
    .map((move) => {
      const item = byId.get(String(move.itemId ?? "")) || {};
      const direction = String(move.direction ?? move.moveType ?? "").toLowerCase();
      return {
        id: String(move.id ?? ""),
        date: String(moveDate(move) || ""),
        type: direction === "out" ? "out" as const : "in" as const,
        sku: itemSkuOf(item),
        name: itemNameOf(item),
        qty: Number(move.qty) || 0,
        reason: String(move.reason ?? ""),
        so: String(move.fromSO ?? move.refEoNo ?? move.so ?? ""),
      };
    });
  return { items: mappedItems, moves: mappedMoves };
}

export async function createWarehouseItem(input: { sku: string; name: string; unit: string; location: string }) {
  await httpClient.post("/api/v1/warehouse/items", {
    partCode: input.sku,
    itemName: input.name,
    unitName: input.unit,
    warehouseCode: input.location,
  });
}

export async function receiveWarehouse(itemId: string, qty: number, reason: string, so = "") {
  await httpClient.post("/api/v1/warehouse/receive", {
    itemId: Number(itemId),
    qty,
    reason,
    refEoNo: so || undefined,
  });
}

export async function issueWarehouse(itemId: string, qty: number, reason: string, so = "") {
  await httpClient.post("/api/v1/warehouse/issue", {
    itemId: Number(itemId),
    qty,
    reason,
    refEoNo: so || undefined,
  });
}

export async function approveWarehouseMove(moveId: string) {
  await httpClient.post(`/api/v1/warehouse/moves/${moveId}/approve`);
}

export async function approveWarehouseMove2(moveId: string) {
  await httpClient.post(`/api/v1/warehouse/moves/${moveId}/approve2`);
}

export async function listIdleWarehouseItems() {
  const [items, movements] = await Promise.all([
    storeList("stockItems"),
    storeList("stockMovements"),
  ]);
  return items
    .map((item) => {
      const id = String(item.id ?? "");
      const qty = _whBalance(id, movements) as number;
      const idle = _whIdleDays(id, movements) as number | null;
      const lastIn = _whLastIn(id, movements);
      return { item, id, qty, idle, notWant: !!(lastIn && _whIsNotWanted(lastIn)) };
    })
    .filter((row) => row.qty > 0 && (row.idle || 0) >= WH_IDLE_DAYS)
    .map((row) => ({
      id: row.id,
      sku: itemSkuOf(row.item),
      name: itemNameOf(row.item),
      qty: row.qty,
      unit: String(row.item.unit ?? row.item.unitName ?? ""),
      location: String(row.item.location ?? row.item.warehouseCode ?? ""),
    }));
}

export async function openWarehouseJob(itemId: string, qty: number, eoNo = "") {
  const { data } = await httpClient.post<number>("/api/v1/warehouse/jobs", null, {
    params: { itemId: Number(itemId), qty, eoNo: eoNo || undefined },
  });
  return String(data);
}
