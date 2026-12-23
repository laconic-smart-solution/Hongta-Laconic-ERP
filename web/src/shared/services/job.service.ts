import { getAllPages, httpClient } from "@/app/api/http-client";
import { recordActivity } from "@/features/ops/lib/activity-log";
import type { InstallMode, OrderType } from "@/constants/order-types";
import type { StageKey } from "@/constants/stages";
import { STAGES } from "@/constants/stages";
import { storeGet, storeSave } from "@/shared/services/store.service";
import { readTrackerStatus, trackerStageDate, type TrackerStatus } from "@/util/tracker-job";

const JOB_EXTRAS = "job-extras";

export type CommissionState = "warn" | "overdue" | "ontrack" | "ok" | "late";
export type WorkflowKind = "gr" | "capex" | "mail";
export type WorkflowStatus = "active" | "done";

export interface QtItemOutsource {
  active?: boolean;
  route?: string;
  subId?: string;
  subName?: string;
  sentToSub?: boolean;
  amount?: number;
  paid?: boolean;
  paidAmount?: number;
  paidAt?: string;
  lastPS?: unknown;
  payments?: unknown[];
  [key: string]: unknown;
}

export interface QtItem {
  id: string;
  desc: string;
  size: string;
  qty: number;
  unit: string;
  price: number;
  feeItem?: boolean;
  pickStock?: boolean;
  oldStock?: { use?: boolean; status?: string; mode?: string; no?: string };
  gfx?: { print?: boolean; diecut?: boolean };
  prodSteps?: Record<string, Record<string, unknown>>;
  outsource?: QtItemOutsource;
  printReroute?: {
    active?: boolean;
    reason?: string;
    by?: string;
    at?: string;
    previousOutsource?: QtItemOutsource;
  };
  variationId?: string;
  [key: string]: unknown;
}

export interface Job {
  id: string;
  year: number;
  date: string;
  code: string;
  qtNo: string;
  soNo: string;
  poNo: string;
  ivNo: string;
  biNo: string;
  reNo: string;
  customerName: string;
  branch: string;
  group: string;
  description: string;
  currentStage: StageKey;
  amount: number;
  owner: string;
  dept: string;
  issue: string;
  closeStatus: string;
  closeDate: string;
  ageDays: number;
  commissionState: CommissionState;
  workflowKind?: WorkflowKind;
  workflowStatus?: WorkflowStatus;
  orderType?: OrderType;
  qtDate?: string;
  soDate?: string;
  customerCode?: string;
  brand?: string;
  noVat?: boolean;
  qtGross?: number;
  qtDiscount?: number;
  qtVat?: number;
  siteVisit?: boolean;
  siteVisitDate?: string;
  wiring?: boolean;
  installMode?: InstallMode;
  installDate?: string;
  installTod?: string;
  installTimeNote?: string;
  mapsUrl?: string;
  designUrl?: string;
  cmName?: string;
  cmPhone?: string;
  aiNo?: string;
  sfReason?: string;
  repairType?: string;
  repairBlame?: string;
  dmgSo?: string;
  dmgProduct?: string;
  dmgParty?: string;
  dmgPerson?: string;
  dmgInstaller?: string;
  dmgDeduct?: number;
  dmgReason?: string;
  qtItems?: QtItem[];
  creditNote?: string;
  creditAmt?: number;
  isSupplement?: boolean;
  parentSo?: string;
  billOnly?: boolean;
  noProd?: boolean;
  priceGross?: number;
  priceDiscount?: number;
  priceVat?: number;
  priceFinal?: number;
  qcPassed?: boolean;
  prodNote?: string;
  prodImages?: string;
  startDate?: string;
  hasPhoto?: boolean;
  photoUrl?: string;
  deliveryDone?: boolean;
  deliveryUrl?: string;
  invoiceDone?: boolean;
  invoiceUrl?: string;
  otherDocUrl?: string;
  optPo?: boolean;
  optEditso?: boolean;
  optStep?: boolean;
  optFix?: boolean;
  optCm?: boolean;
  optCapex?: boolean;
  optIvwait?: boolean;
  optAi?: boolean;
  optBilling?: boolean;
  optSr?: boolean;
  optDr?: boolean;
  aiDate?: string;
  aiAmount?: number;
  aiPaid?: number;
  ivDate?: string;
  ivAmount?: number;
  biDate?: string;
  biAmount?: number;
  reDate?: string;
  reAmount?: number;
  rePaid?: number;
  notes?: string;
  statusText?: string;
  issueStage?: string;
  issueCause?: string;
  issueOwner?: string;
  issueStart?: string;
  issueDue?: string;
  issueResult?: string;
  variations?: Array<{ id: string; desc: string; amount: number }>;
  rush?: boolean;
  rushDate?: string;
  rushNote?: string;
  installerName?: string;
  installerPhone?: string;
  qtApproved?: boolean;
  qtApprovedAt?: string;
  customerId?: number;
  ownerEmail?: string;
  orderId?: number;
  /** Set only when the job was loaded from the old tracker's record. */
  tracker?: TrackerStatus;
}

interface ProjectDto {
  projectId: number;
  orderId?: number;
  eoNo?: string;
  orderType?: string;
  customerId?: number;
  customerCode?: string;
  customerName?: string;
  quotationRefNo?: string;
  invoiceNo?: string;
  billingNo?: string;
  paymentCode?: string;
  srNo?: string;
  aiNo?: string;
  capexNo?: string;
  grNo?: string;
  poNo?: string;
  closeStatus?: string;
  closeDate?: string;
  amount?: number;
  vatAmount?: number;
  netAmount?: number;
  currentStage?: string;
  issueFlag?: string;
  issueNote?: string;
  ownerEmail?: string;
  ownerName?: string;
  soDate?: string;
  ivDate?: string;
  installStatus?: string;
  installDate?: string;
  needSiteVisit?: string;
  poNeeded?: string;
  aiNeeded?: string;
  stepNeeded?: string;
  cmNeeded?: string;
  capexNeeded?: string;
  grNeeded?: string;
  billingNeeded?: string;
  srNeeded?: string;
  drNeeded?: string;
  remark?: string;
  createdAt?: string;
}

const STAGE_KEYS = new Set<string>(STAGES.map((stage) => stage.key));

function num(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function yn(value?: string) {
  return value === "Y" || value === "y" || value === "1";
}

function flag(value?: boolean) {
  return value ? "Y" : "N";
}

function yearOf(date?: string) {
  if (!date) return new Date().getFullYear();
  const year = Number(date.slice(0, 4));
  return Number.isFinite(year) ? year : new Date().getFullYear();
}

function asStage(value?: string): StageKey {
  if (value === "RE") return "PAID";
  if (value && STAGE_KEYS.has(value)) return value as StageKey;
  return "QT";
}

function asOrderType(value?: string): OrderType {
  if (value === "STOCK") return "Stock";
  if (value === "SO" || value === "SN" || value === "SX" || value === "SF" || value === "SS" || value === "SD" || value === "Stock") {
    return value;
  }
  return "SO";
}

function toApiOrderType(value?: OrderType) {
  return value === "Stock" ? "STOCK" : value;
}

export function projectToJob(row: ProjectDto): Job {
  const amount = num(row.netAmount ?? row.amount);
  const date = (row.soDate || row.createdAt || "").slice(0, 10);
  const closed = Boolean(row.closeStatus);
  return {
    id: String(row.projectId),
    year: yearOf(date || row.createdAt),
    date,
    code: row.eoNo || row.quotationRefNo || `HT-${row.projectId}`,
    qtNo: row.quotationRefNo || "",
    soNo: row.eoNo || "",
    poNo: row.poNo || "",
    ivNo: row.invoiceNo || "",
    biNo: row.billingNo || "",
    reNo: row.paymentCode || "",
    customerName: row.customerName || "",
    branch: "",
    group: "",
    description: row.remark || "",
    currentStage: asStage(row.currentStage),
    amount,
    owner: row.ownerName || row.ownerEmail || "",
    dept: "",
    issue: row.issueNote || "",
    closeStatus: row.closeStatus || "",
    closeDate: row.closeDate || "",
    ageDays: 0,
    commissionState: closed ? "ok" : row.ivDate ? "ontrack" : "warn",
    workflowKind: yn(row.capexNeeded) ? "capex" : yn(row.grNeeded) ? "gr" : undefined,
    workflowStatus: yn(row.capexNeeded) || yn(row.grNeeded) ? (closed ? "done" : "active") : undefined,
    orderType: asOrderType(row.orderType),
    qtDate: (row.createdAt || date).slice(0, 10),
    soDate: row.soDate || "",
    customerCode: row.customerCode || "",
    noVat: false,
    qtGross: num(row.amount),
    qtVat: num(row.vatAmount),
    siteVisit: yn(row.needSiteVisit),
    installMode: row.installStatus === "delivery" ? "delivery" : row.installDate ? "install" : "",
    installDate: row.installDate || "",
    aiNo: row.aiNo || "",
    creditNote: row.srNo || "",
    optPo: yn(row.poNeeded),
    optStep: yn(row.stepNeeded),
    optCm: yn(row.cmNeeded),
    optCapex: yn(row.capexNeeded),
    optAi: yn(row.aiNeeded),
    optBilling: yn(row.billingNeeded),
    optSr: yn(row.srNeeded),
    optDr: yn(row.drNeeded),
    ivDate: row.ivDate || "",
    ivAmount: row.invoiceNo ? amount : 0,
    notes: row.remark || "",
    customerId: row.customerId,
    ownerEmail: row.ownerEmail || "",
    orderId: row.orderId,
  };
}

function jobToRequest(job: Job) {
  return {
    orderType: toApiOrderType(job.orderType),
    customerId: job.customerId,
    customerCode: job.customerCode,
    customerName: job.customerName,
    quotationRefNo: job.qtNo,
    invoiceNo: job.ivNo,
    billingNo: job.biNo,
    paymentCode: job.reNo,
    srNo: job.creditNote,
    aiNo: job.aiNo,
    poNo: job.poNo,
    closeStatus: job.closeStatus || undefined,
    closeDate: job.closeDate || undefined,
    amount: job.qtGross || job.amount,
    vatAmount: job.qtVat,
    netAmount: job.amount,
    currentStage: job.currentStage === "PAID" ? "PAID" : job.currentStage,
    issueFlag: flag(Boolean(job.issue)),
    issueNote: job.issue,
    ownerName: job.owner,
    ownerEmail: job.ownerEmail,
    soDate: job.soDate || job.date || undefined,
    ivDate: job.ivDate || undefined,
    installDate: job.installDate || undefined,
    needSiteVisit: flag(job.siteVisit),
    poNeeded: flag(job.optPo),
    aiNeeded: flag(job.optAi),
    stepNeeded: flag(job.optStep),
    cmNeeded: flag(job.optCm),
    capexNeeded: flag(job.optCapex),
    billingNeeded: flag(job.optBilling),
    srNeeded: flag(job.optSr),
    drNeeded: flag(job.optDr),
    remark: job.description || job.notes,
    eoNo: job.soNo,
  };
}

function extraPayload(job: Job): Record<string, unknown> {
  return {
    qtItems: job.qtItems ?? [],
    rush: job.rush ?? false,
    rushDate: job.rushDate ?? "",
    rushNote: job.rushNote ?? "",
    installerName: job.installerName ?? "",
    installerPhone: job.installerPhone ?? "",
    qtApproved: job.qtApproved ?? false,
    qtApprovedAt: job.qtApprovedAt ?? "",
    mapsUrl: job.mapsUrl ?? "",
    designUrl: job.designUrl ?? "",
    photoUrl: job.photoUrl ?? "",
    deliveryUrl: job.deliveryUrl ?? "",
    invoiceUrl: job.invoiceUrl ?? "",
    otherDocUrl: job.otherDocUrl ?? "",
    noVat: job.noVat ?? false,
    qtGross: job.qtGross ?? 0,
    qtDiscount: job.qtDiscount ?? 0,
    qtVat: job.qtVat ?? 0,
    variations: job.variations ?? [],
    soVariations: (job as Job & { soVariations?: unknown[] }).soVariations ?? [],
    installRounds: (job as Job & { installRounds?: unknown[] }).installRounds ?? [],
    installAssignments: (job as Job & { installAssignments?: unknown[] }).installAssignments ?? [],
    debtNextDate: (job as Job & { debtNextDate?: string }).debtNextDate ?? "",
    debtNextAt: (job as Job & { debtNextAt?: string }).debtNextAt ?? "",
    debtFollowUps: (job as Job & { debtFollowUps?: unknown[] }).debtFollowUps ?? [],
    wiring: job.wiring ?? false,
    installMode: job.installMode ?? "",
    installTod: job.installTod ?? "",
    installTimeNote: job.installTimeNote ?? "",
    cmName: job.cmName ?? "",
    cmPhone: job.cmPhone ?? "",
    brand: job.brand ?? "",
    branch: job.branch ?? "",
    group: job.group ?? "",
    prodNote: job.prodNote ?? "",
    qcPassed: job.qcPassed ?? false,
    priceGross: job.priceGross ?? 0,
    priceDiscount: job.priceDiscount ?? 0,
    priceVat: job.priceVat ?? 0,
    priceFinal: job.priceFinal ?? 0,
    aiDate: job.aiDate ?? "",
    aiAmount: job.aiAmount ?? 0,
    aiPaid: job.aiPaid ?? 0,
    ivDate: job.ivDate ?? "",
    ivAmount: job.ivAmount ?? 0,
    biDate: job.biDate ?? "",
    biAmount: job.biAmount ?? 0,
    reDate: job.reDate ?? "",
    reAmount: job.reAmount ?? 0,
    rePaid: job.rePaid ?? 0,
    dmgSo: job.dmgSo ?? "",
    dmgProduct: job.dmgProduct ?? "",
    dmgParty: job.dmgParty ?? "",
    dmgPerson: job.dmgPerson ?? "",
    dmgInstaller: job.dmgInstaller ?? "",
    dmgDeduct: job.dmgDeduct ?? 0,
    dmgReason: job.dmgReason ?? "",
  };
}

async function mergeExtras(job: Job): Promise<Job> {
  try {
    const extra = (await storeGet(JOB_EXTRAS, job.id)) as Partial<Job>;
    return { ...job, ...extra, id: job.id };
  } catch {
    return job;
  }
}

async function persistExtras(job: Job) {
  try {
    await storeSave(JOB_EXTRAS, job.id, { id: job.id, ...extraPayload(job) });
  } catch {
    /* extras collection may be empty on first save; retry via put is enough when store exists */
  }
}

async function linkDocs(job: Job) {
  const links = [
    job.qtNo ? { docType: "QT", docNo: job.qtNo } : null,
    job.soNo ? { docType: "SO", docNo: job.soNo } : null,
    job.ivNo ? { docType: "IV", docNo: job.ivNo } : null,
    job.biNo ? { docType: "BI", docNo: job.biNo } : null,
    job.reNo ? { docType: "RE", docNo: job.reNo } : null,
  ].filter((item): item is { docType: string; docNo: string } => Boolean(item));
  await Promise.all(
    links.map((item) =>
      httpClient.post("/api/v1/documents/link", { projectId: Number(job.id), ...item }).catch(() => undefined),
    ),
  );
}

export async function listJobs(): Promise<Job[]> {
  const rows = await getAllPages<ProjectDto>("/api/v1/projects");
  return rows.map(projectToJob);
}

export async function listUrgentJobs(): Promise<Job[]> {
  try {
    const { data } = await httpClient.get<ProjectDto[]>("/api/v1/projects/urgent");
    return (data ?? []).map(projectToJob);
  } catch {
    return [];
  }
}

export function storeProjectToJob(raw: Record<string, unknown>, id: string): Job {
  const str = (v: unknown) => (v == null ? "" : String(v).trim());
  const num = (v: unknown) => Number(v) || 0;
  const stages = (raw.stages && typeof raw.stages === "object" ? raw.stages : {}) as Record<
    string,
    Record<string, unknown> | undefined
  >;
  const stageDoc = (k: string) => str(stages[k]?.docNumber);
  const stageDate = (k: string) => trackerStageDate(stages[k]);
  const stageAmt = (k: string) => num(stages[k]?.amount);
  const qtNo = stageDoc("QT") || str(raw.qtNumber);
  const soNo = stageDoc("SO") || str(raw.docNumber);
  const poNo = str(raw.poNumber) || stageDoc("PO");
  const curRaw = str(raw.currentStage).toUpperCase();
  const currentStage = (
    ["QT", "PO", "SO", "AI", "STEP", "CM", "CAPEX", "IV", "BI", "PAID"].includes(curRaw) ? curRaw : "QT"
  ) as StageKey;
  const orderTypeRaw = str(raw.orderType);
  const orderType = (
    ["SO", "SN", "SX", "SF", "SS", "SD", "Stock"].includes(orderTypeRaw) ? orderTypeRaw : "SO"
  ) as OrderType;
  const dateStr = str(raw.startDate || raw.soDate || raw.qtDate).slice(0, 10);
  const year = num(raw.year) || (dateStr ? Number(dateStr.slice(0, 4)) : new Date().getFullYear());
  const value = num(raw.value);
  const noVat = Boolean(raw.noVat) || ["SN", "SF", "SS", "Stock"].includes(orderType);
  const priceGross = num(raw.priceGross);
  const priceDiscount = num(raw.priceDiscount);
  const priceVat = num(raw.priceVat);
  const priceFinal = num(raw.priceFinal);
  const rawQtGross = num(raw.qtGross);
  const rawQtAmount = num(raw.qtAmount);
  const rawQtVat = num(raw.qtVat);
  // Tracker's qtAmount often stores the VAT-inclusive total (equal to value/priceFinal); prefer pre-VAT priceGross or back-calculate from value.
  const qtGross =
    rawQtGross > 0
      ? rawQtGross
      : priceGross > 0
        ? priceGross
        : noVat
          ? rawQtAmount || value
          : rawQtAmount > 0 && Math.abs(rawQtAmount - value) > 0.01
            ? rawQtAmount
            : value > 0
              ? Math.round((value / 1.07) * 100) / 100
              : 0;
  const qtDiscount = num(raw.qtDiscount) || priceDiscount;
  const qtVat =
    rawQtVat > 0
      ? rawQtVat
      : priceVat > 0
        ? priceVat
        : noVat
          ? 0
          : Math.round(Math.max(0, qtGross - qtDiscount) * 0.07 * 100) / 100;

  return {
    id,
    year,
    date: dateStr,
    code: soNo || qtNo || id,
    qtNo,
    soNo,
    poNo,
    ivNo: stageDoc("IV"),
    biNo: stageDoc("BI"),
    reNo: stageDoc("PAID"),
    aiNo: stageDoc("AI"),
    customerName: str(raw.customer),
    customerCode: str(raw.customerCode),
    branch: str(raw.branch),
    group: str(raw.group),
    brand: str(raw.brand),
    description: str(raw.title || raw.detail || raw.description),
    currentStage,
    amount: value,
    owner: str(raw.primaryOwner || raw.owner),
    dept: str(raw.dept || stages[curRaw]?.dept || "ฝ่ายขาย"),
    issue: str(raw.issue || raw.eventNote),
    closeStatus: str(raw.closeStatus),
    closeDate: str(raw.closedDate).slice(0, 10),
    ageDays: 0,
    commissionState: "ontrack",
    workflowKind: raw.capexNeeded ? "capex" : raw.grNeeded ? "gr" : undefined,
    orderType,
    qtDate: str(raw.qtDate || stageDate("QT")).slice(0, 10),
    soDate: str(raw.soDate || stageDate("SO")).slice(0, 10),
    startDate: str(raw.startDate).slice(0, 10),
    siteVisit: Boolean(raw.needSiteVisit || raw.siteVisit),
    wiring: Boolean(raw.wiring),
    noVat,
    qtGross,
    qtDiscount,
    qtVat,
    ...(priceGross > 0 ? { priceGross } : {}),
    ...(priceDiscount > 0 ? { priceDiscount } : {}),
    ...(priceVat > 0 ? { priceVat } : {}),
    ...(priceFinal > 0 ? { priceFinal } : {}),
    cmName: str(raw.cmName),
    cmPhone: str(raw.cmPhone),
    mapsUrl: str(raw.installMap || raw.mapsUrl),
    designUrl: str(raw.designDraftUrl || raw.designUrl),
    installMode: (str(raw.installMode) as Job["installMode"]) || "install",
    installDate: str(raw.installDate).slice(0, 10),
    prodNote: str(raw.prodNote),
    qcPassed: Boolean(raw.qcPassed),
    hasPhoto: Boolean(raw.hasPhoto || raw.cmHasPhoto || raw.photoUrl),
    photoUrl: str(raw.photoUrl),
    deliveryDone: Boolean(raw.deliveryDone),
    deliveryUrl: str(raw.deliveryUrl),
    invoiceDone: Boolean(raw.invoiceDone),
    invoiceUrl: str(raw.invoiceUrl),
    otherDocUrl: str(raw.otherDocUrl || raw.qtDocUrl),
    optPo: Boolean(raw.poNeeded),
    optStep: Boolean(raw.stepNeeded),
    optCm: Boolean(raw.cmNeeded),
    optCapex: Boolean(raw.capexNeeded),
    optAi: Boolean(raw.aiNeeded),
    optBilling: Boolean(raw.billingNeeded),
    optSr: Boolean(raw.srNeeded),
    optDr: Boolean(raw.drNeeded),
    aiDate: stageDate("AI"),
    aiAmount: stageAmt("AI"),
    aiPaid: num(stages.AI?.paidAmount),
    ivDate: stageDate("IV"),
    ivAmount: stageAmt("IV"),
    biDate: stageDate("BI"),
    biAmount: stageAmt("BI"),
    reDate: stageDate("PAID"),
    reAmount: stageAmt("PAID"),
    rePaid: num(stages.PAID?.paidAmount),
    notes: str(raw.notes),
    statusText: str(raw.statusText) || "ยังไม่ระบุสถานะ · 未指定状态",
    qtApproved: Boolean(raw.qtApproved),
    tracker: readTrackerStatus(raw),
  };
}

export async function getJob(id: string): Promise<Job | null> {
  if (/^\d+$/.test(id)) {
    try {
      const { data } = await httpClient.get<ProjectDto>(`/api/v1/projects/${id}`);
      if (data) return mergeExtras(projectToJob(data));
    } catch {
      // fall through to store/projects
    }
  }
  try {
    const { data } = await httpClient.get<Record<string, unknown>>(
      `/api/v1/store/projects/${encodeURIComponent(id)}`,
    );
    if (!data || data.id == null) return null;
    return mergeExtras(storeProjectToJob(data, String(data.id)));
  } catch {
    return null;
  }
}

export function emptyJob(orderType: OrderType = "SO"): Job {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: "",
    year: new Date().getFullYear(),
    date: today,
    code: "",
    qtNo: "",
    soNo: "",
    poNo: "",
    ivNo: "",
    biNo: "",
    reNo: "",
    customerName: "",
    branch: "",
    group: "",
    description: "",
    currentStage: "QT",
    amount: 0,
    owner: "",
    dept: "ฝ่ายขาย",
    issue: "",
    closeStatus: "",
    closeDate: "",
    ageDays: 0,
    commissionState: "ontrack",
    orderType,
    qtDate: today,
    noVat: orderType === "SN" || orderType === "SF" || orderType === "SS" || orderType === "Stock",
    qtGross: 0,
    qtDiscount: 0,
    qtVat: 0,
  };
}

export async function saveJob(job: Job): Promise<Job> {
  const saved = job.id
    ? projectToJob((await httpClient.put<ProjectDto>(`/api/v1/projects/${job.id}`, jobToRequest(job))).data)
    : projectToJob((await httpClient.post<ProjectDto>("/api/v1/projects", jobToRequest(job))).data);
  const merged = { ...job, ...saved, id: saved.id };
  if (merged.closeStatus === "รับชำระเรียบร้อย" || merged.closeStatus === "ลดหนี้" || merged.closeStatus === "หนี้เสีย") {
    await closeJobApi(merged.id, merged.closeStatus).catch(() => undefined);
  }
  await persistExtras(merged);
  await linkDocs(merged);
  void recordActivity(
    job.id ? "update" : "create",
    merged.soNo || merged.qtNo || merged.code || merged.id,
    `${merged.customerName || ""} (${merged.orderType || "SO"})`.trim(),
  );
  return mergeExtras(saved);
}

export async function deleteJob(id: string): Promise<boolean> {
  await httpClient.delete(`/api/v1/projects/${id}`);
  void recordActivity("delete", id, "ลบงาน · 删除工单");
  return true;
}

export async function setJobStage(id: string, stageCode: StageKey): Promise<Job> {
  const { data } = await httpClient.post<ProjectDto>(`/api/v1/projects/${id}/stage`, { stageCode });
  return projectToJob(data);
}

export async function closeJobApi(id: string, closeStatus = "รับชำระเรียบร้อย"): Promise<Job> {
  const { data } = await httpClient.post<ProjectDto>(`/api/v1/projects/${id}/close`, {
    closeStatus,
    closeDate: new Date().toISOString().slice(0, 10),
  });
  return projectToJob(data);
}

export async function cancelJob(id: string): Promise<Job> {
  const { data } = await httpClient.post<ProjectDto>(`/api/v1/projects/${id}/cancel`, { cancelStatus: "ยกเลิก" });
  void recordActivity("update", id, "ยกเลิกงาน · 取消工单");
  return projectToJob(data);
}

export async function pinJob(id: string, pinFlag: "Y" | "N", pinNote = ""): Promise<Job> {
  const { data } = await httpClient.post<ProjectDto>(`/api/v1/projects/${id}/pin`, { pinFlag, pinNote });
  return projectToJob(data);
}
