import { httpClient } from "@/app/api/http-client";
import { collectProdBoardUnits } from "@/features/rr/legacy/prodboard.legacy";
import { storeList } from "@/shared/services/store.service";

export type ProdStatus = "todo" | "doing" | "done";

export interface ProdUnit {
  id: string;
  jobId: string;
  doc: string;
  customer: string;
  desc: string;
  step: string;
  dept: string;
  status: ProdStatus;
  who: string;
}

export interface Installer {
  id: string;
  name: string;
  phone: string;
  idCard: string;
  team: string;
  zone: string;
  time: string;
  line: string;
  note: string;
}

export interface Subcontractor {
  id: string;
  name: string;
  phone: string;
  type: string;
  note: string;
}

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  flow: string;
  price: number;
  unit: string;
  note: string;
}

export interface RrCatalog {
  units: ProdUnit[];
  installers: Installer[];
  subcontractors: Subcontractor[];
  products: CatalogProduct[];
}






function flowLabel(row: Record<string, unknown>) {
  const flow = row.flow;
  if (Array.isArray(flow)) {
    return flow
      .map((step) => {
        if (typeof step === "string") return step;
        const rec = step as { label?: string; key?: string };
        return rec.label || rec.key || "";
      })
      .filter(Boolean)
      .join(" → ");
  }
  return String(flow ?? "");
}

export async function getRrCatalog(): Promise<RrCatalog> {
  const [installers, subcontractors, products, projects] = await Promise.all([
    storeList("installers"),
    storeList("subcontractors"),
    storeList("products"),
    storeList("projects"),
  ]);
  const units = collectProdBoardUnits(projects, products) as Array<Record<string, unknown>>;
  return {
    units: units.map((unit) => ({
      id: `${unit.pid}-${unit.idx}-${unit.sid}`,
      jobId: String(unit.pid ?? ""),
      doc: String(unit.doc ?? ""),
      customer: String(unit.customer ?? ""),
      desc: String(unit.desc ?? ""),
      step: String(unit.stepZh ?? ""),
      dept: String(unit.deptFull ?? unit.dept ?? ""),
      status: unit.status === "done" || unit.status === "doing" ? (unit.status as ProdStatus) : "todo",
      who: String(unit.claimedBy || unit.doneBy || ""),
    })),
    installers: installers.map((row) => ({
      id: String(row.id ?? ""),
      name: String(row.name ?? row.installerName ?? ""),
      phone: String(row.phone ?? ""),
      idCard: String(row.idCard ?? ""),
      team: String(row.team ?? ""),
      zone: String(row.zone ?? row.zoneName ?? ""),
      time: String(row.time ?? ""),
      line: String(row.line ?? row.lineId ?? ""),
      note: String(row.note ?? row.notes ?? ""),
    })),
    subcontractors: subcontractors.map((row) => ({
      id: String(row.id ?? ""),
      name: String(row.name ?? row.subName ?? ""),
      phone: String(row.phone ?? ""),
      type: String(row.type ?? row.sourceText ?? row.zoneName ?? ""),
      note: String(row.note ?? row.notes ?? ""),
    })),
    products: products.map((row) => ({
      id: String(row.id ?? ""),
      sku: String(row.sku ?? row.code ?? row.productCode ?? ""),
      name: String(row.name ?? row.productName ?? ""),
      category: String(row.category ?? row.categoryName ?? ""),
      flow: flowLabel(row),
      price: Number(row.price) || 0,
      unit: String(row.unit ?? row.unitName ?? ""),
      note: String(row.note ?? row.notes ?? ""),
    })),
  };
}

export async function setProdUnitStatus(id: string, next: ProdStatus): Promise<ProdUnit> {
  if (next === "doing") await httpClient.post(`/api/v1/prodboard/${id}/start`);
  else if (next === "done") await httpClient.post(`/api/v1/prodboard/${id}/finish`);
  const catalog = await getRrCatalog();
  const unit = catalog.units.find((item) => item.id === id);
  if (!unit) throw new Error("unit not found");
  return unit;
}

export async function addProdShot(projectId: string, fileUrl: string) {
  await httpClient.post("/api/v1/prodboard/shots", { projectId: Number(projectId), fileUrl });
}

export async function releaseProd(projectId: string, productId: string) {
  await httpClient.post("/api/v1/prodboard/release", { projectId: Number(projectId), productId: Number(productId) });
}

export async function getInstaller(id: string) {
  const { data } = await httpClient.get(`/api/v1/installers/${id}`);
  return data;
}

export async function createInstaller(input: {
  installerName: string;
  phone?: string;
  lineId?: string;
  zoneName?: string;
  notes?: string;
}) {
  const { data } = await httpClient.post("/api/v1/installers", { ...input, activeFlag: "Y" });
  return data;
}

export async function updateInstaller(
  id: string,
  input: { installerName: string; phone?: string; lineId?: string; zoneName?: string; notes?: string },
) {
  const { data } = await httpClient.put(`/api/v1/installers/${id}`, { ...input, activeFlag: "Y" });
  return data;
}

export async function getSubcontractor(id: string) {
  const { data } = await httpClient.get(`/api/v1/subcontractors/${id}`);
  return data;
}

export async function createSubcontractor(input: {
  subName: string;
  phone?: string;
  zoneName?: string;
  notes?: string;
  sourceText?: string;
}) {
  const { data } = await httpClient.post("/api/v1/subcontractors", { ...input, activeFlag: "Y" });
  return data;
}

export async function updateSubcontractor(
  id: string,
  input: { subName: string; phone?: string; zoneName?: string; notes?: string; sourceText?: string },
) {
  const { data } = await httpClient.put(`/api/v1/subcontractors/${id}`, { ...input, activeFlag: "Y" });
  return data;
}

export async function getProduct(id: string) {
  const { data } = await httpClient.get(`/api/v1/products/${id}`);
  return data;
}

export async function createProduct(input: {
  productCode?: string;
  productName: string;
  categoryName?: string;
  unitName?: string;
  price?: number;
  notes?: string;
}) {
  const { data } = await httpClient.post("/api/v1/products", input);
  return data;
}

export async function updateProduct(
  id: string,
  input: {
    productCode?: string;
    productName: string;
    categoryName?: string;
    unitName?: string;
    price?: number;
    notes?: string;
  },
) {
  const { data } = await httpClient.put(`/api/v1/products/${id}`, input);
  return data;
}
