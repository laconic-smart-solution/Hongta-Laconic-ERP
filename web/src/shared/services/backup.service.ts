import { httpClient } from "@/app/api/http-client";
import { downloadXlsx, type XlsxCell } from "@/util/xlsx";

type StoreDoc = Record<string, unknown> & { id?: string };
type Stage = { docNumber?: unknown; amount?: unknown; pending?: unknown; repairType?: unknown };

interface StorePage {
  items?: StoreDoc[];
}

function asStages(project: StoreDoc) {
  return (project.stages ?? {}) as Record<string, Stage | undefined>;
}

function text(value: unknown) {
  return value == null ? "" : String(value);
}

function cell(value: unknown): XlsxCell {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "boolean") return value;
  return text(value);
}

function num(value: unknown) {
  return Number(value) || 0;
}

function stageNo(project: StoreDoc, key: string) {
  return text(asStages(project)[key]?.docNumber);
}

/** Testing `_srIsPending` / `_drIsPending` / `computeRERemaining` — used only for the backup amount column. */
function isSrPending(project: StoreDoc) {
  const stage = asStages(project).SR;
  return Boolean(stage?.pending) && (Number(stage?.amount) || 0) > 0;
}

function isDrPending(project: StoreDoc) {
  const stage = asStages(project).DR;
  return Boolean(stage?.pending) && (Number(stage?.amount) || 0) > 0;
}

function computeRERemaining(project: StoreDoc) {
  const so = Number(project.value) || 0;
  const sr = project.srNeeded && !isSrPending(project) ? Number(asStages(project).SR?.amount) || 0 : 0;
  const dr = project.drNeeded && !isDrPending(project) ? Number(asStages(project).DR?.amount) || 0 : 0;
  const sx =
    project.sxNeeded && asStages(project).SX?.repairType === "paid" ? Number(asStages(project).SX?.amount) || 0 : 0;
  return so - sr + dr + sx;
}

const HEADER: XlsxCell[] = [
  "ปี",
  "เดือน",
  "ผู้ดูแล",
  "เลขที่ใบเสนอราคา",
  "SO/SN Number",
  "เลขที่เอกสาร IV (1A2)",
  "เลขที่เอกสารBI",
  "เลขที่เอกสารRE",
  "ชื่อบริษัท",
  "Compamy Group",
  "AMT Pending",
  "ชื่อสาขา",
  "สถานะ",
  "PO",
  "PO Number",
  "วันที่ได้รับพีโอ",
  "ชื่อCM",
  "ช่องทางติดต่อCM",
  "Cm",
  "วันที่ได้รับลายเซ็นCM",
  "รูปถ่าย",
  "ระบบการวางบิล",
  "หมายเหตุ",
  "หมายเหตุเจซซี่",
  "รหัสลูกค้า",
  "แหล่งข้อมูล",
  "ยอดคงค้างล่าสุด(ระบบ)",
  "สถานะรายงานใหม่",
  "🏷 แบรนด์ Brand",
];

function toRow(project: StoreDoc): XlsxCell[] {
  return [
    cell(project.year),
    cell(project.month),
    cell(project.primaryOwner),
    stageNo(project, "QT"),
    text(project.docNumber) || stageNo(project, "SO"),
    stageNo(project, "IV"),
    stageNo(project, "BI"),
    stageNo(project, "PAID"),
    cell(project.customer),
    cell(project.group),
    num(project.value),
    cell(project.branch),
    cell(project.statusText),
    project.poNumber ? "มี" : "",
    cell(project.poNumber),
    "",
    cell(project.cmPersonName),
    cell(project.cmPersonPhone),
    "",
    "",
    project.hasPhoto ? "มี" : "",
    cell(project.billingMethod),
    cell(project.notes),
    "",
    cell(project.customerCode),
    "",
    computeRERemaining(project),
    cell(project.closeStatus),
    cell(project.brandTag),
  ];
}

/**
 * Read the shared last-backup timestamp Testing stores at settings/backup.
 * GET only — never write this document from Web (Testing's recordBackup does a setDoc).
 */
export async function loadLastBackup(): Promise<string | null> {
  try {
    const { data } = await httpClient.get<StoreDoc>("/api/v1/store/settings/backup");
    const value = data?.lastBackup;
    return value == null || value === "" ? null : String(value);
  } catch {
    return null;
  }
}

/**
 * Testing `exportMasterFormat`: client-side XLSX of every store project, same columns and
 * filename. Does not call recordBackup (that writes settings/backup).
 */
export async function exportMasterBackup() {
  const { data } = await httpClient.get<StorePage>("/api/v1/store/projects", {
    params: { page: 1, size: 5000 },
    timeout: 60_000,
  });
  const projects = (data?.items ?? []).map((row) => ({ ...row, id: String(row.id ?? "") }));
  const date = new Date().toISOString().slice(0, 10);
  downloadXlsx(`HONGTA_export_${date}.xlsx`, "รวม", [HEADER, ...projects.map(toRow)]);
}
