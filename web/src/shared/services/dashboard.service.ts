import { httpClient, type PageResult } from "@/app/api/http-client";
import type { LegacyTile } from "@/features/billing/legacy/home-todos.legacy";

export type DeptTone = "mine" | "sales" | "purchasing" | "production" | "accounting" | "management";
export type TileTone = "info" | "success" | "warning" | "destructive" | "primary" | "accent";
export type TileKind = NonNullable<LegacyTile["kind"]>;

export interface DashboardTile {
  key: string;
  emoji: string;
  title: string;
  count: number;
  amount: number;
  unit?: string;
  note?: string;
  tone: TileTone;
  isTotal?: boolean;
  /** Kept empty on the summary API; card detail loads projects by key. */
  jobIds: string[];
  color?: string;
  dim?: boolean;
  kind?: TileKind;
  sub?: number | null;
  late?: number;
  reqN?: number;
  rowBreak?: boolean;
  docFlowLink?: boolean;
}

export interface DashboardRow {
  id: string;
  tone: DeptTone;
  icon: string;
  title: string;
  subtitle: string;
  tiles: DashboardTile[];
}

export interface DashboardOverview {
  openCount: number;
  openAmount: number;
  closedCount: number;
  canSeeAmount: boolean;
  rows: DashboardRow[];
  years: string[];
  owners: string[];
}

export interface DashboardFilter {
  year?: string;
  month?: string;
  owner?: string;
}

/** One row from `/api/v1/dashboard/cards/{key}/projects`. */
export interface DashboardCardProject {
  id: string;
  year: string;
  month: string;
  docNo: string;
  soNo: string;
  qtNo: string;
  ivNo: string;
  biNo: string;
  customer: string;
  owner: string;
  group: string;
  branch: string;
  amount: number;
  status: string;
  notes: string;
  where: string;
  stuckDays: number;
  overDays: number;
  installDate: string;
  installDone: boolean;
  installLate: boolean;
}

export interface DashboardSearchHit extends DashboardCardProject {
  cards: string[];
}

type StoreDoc = Record<string, unknown> & { id: string };

interface StorePage {
  items?: Record<string, unknown>[];
}

interface MeRaw {
  userId: number;
  email: string;
  displayName?: string;
  department?: string;
  roleCode?: string;
  paul?: boolean;
  pages?: string[];
  caps?: string[];
}

interface ApiTile {
  key: string;
  emoji?: string;
  title?: string;
  color?: string;
  all?: boolean;
  dim?: boolean;
  kind?: TileKind;
  count?: number;
  amount?: number;
  sub?: number | null;
  late?: number;
  reqN?: number;
  tileNote?: string;
  rowBreak?: boolean;
  docFlowLink?: boolean;
}

interface ApiRow {
  dep: string;
  hidden?: boolean;
  tiles?: ApiTile[];
}

interface ApiSummary {
  openCount?: number;
  openAmount?: number;
  closedCount?: number;
  canSeeAmount?: boolean;
  rows?: ApiRow[];
  years?: string[];
  owners?: string[];
}

const ROW_META: Record<string, { id: string; tone: DeptTone; icon: string }> = {
  sales: { id: "sales", tone: "sales", icon: "①" },
  purchasing: { id: "purchasing", tone: "purchasing", icon: "②" },
  production: { id: "production", tone: "production", icon: "③" },
  accounting: { id: "accounting", tone: "accounting", icon: "④" },
  management: { id: "management", tone: "management", icon: "👑" },
};

function filterParams(filter: DashboardFilter = {}, viewDept = "") {
  return {
    year: filter.year || undefined,
    month: filter.month || undefined,
    owner: filter.owner || undefined,
    viewDept: viewDept || undefined,
  };
}

function toTile(tile: ApiTile): DashboardTile {
  return {
    key: tile.key,
    emoji: tile.emoji ?? "",
    title: tile.title || tile.key,
    count: tile.count ?? 0,
    amount: tile.amount ?? 0,
    tone: "info",
    isTotal: tile.all,
    jobIds: [],
    color: tile.color,
    dim: tile.dim,
    kind: tile.kind,
    sub: tile.sub,
    late: tile.late,
    reqN: tile.reqN,
    rowBreak: tile.rowBreak,
    docFlowLink: tile.docFlowLink,
    note: tile.tileNote,
  };
}

/** Same read as Testing's firestore-compat `load(name)`: one page of up to 5000 rows, id stringified. */
export async function loadCollection(name: string): Promise<StoreDoc[]> {
  const { data } = await httpClient.get<StorePage>(`/api/v1/store/${encodeURIComponent(name)}`, {
    params: { page: 1, size: 5000 },
  });
  return (data?.items ?? []).map((row) => ({ ...row, id: String(row.id) }));
}

export async function loadCollectionSafe(name: string): Promise<StoreDoc[]> {
  try {
    return await loadCollection(name);
  } catch {
    return [];
  }
}

function flagMap(keys: string[] | undefined) {
  return Object.fromEntries((keys ?? []).map((key) => [key, true]));
}

/** Mirrors Testing's `currentUser` = { uid, email, name, profile: viewUser(account, userProfiles doc) }. */
export async function loadCurrentUser() {
  const { data: me } = await httpClient.get<MeRaw>("/api/v1/auth/me");
  const uid = String(me.userId);
  let stored: Record<string, unknown> | undefined;
  try {
    const { data } = await httpClient.get<Record<string, unknown>>(`/api/v1/store/userProfiles/${encodeURIComponent(uid)}`);
    if (data && data.id != null && data.id !== "") stored = data;
  } catch {
    stored = undefined;
  }
  const profile: Record<string, unknown> = {
    id: uid,
    uid,
    email: me.email,
    role: me.roleCode,
    department: me.department || "",
    displayName: me.displayName,
    name: me.displayName,
    paul: Boolean(me.paul),
    perms: { pages: flagMap(me.pages), caps: flagMap(me.caps) },
  };
  if (stored) {
    const extra = { ...stored };
    delete extra.id;
    Object.assign(profile, extra, { id: uid, uid, email: me.email, _profile: true });
  }
  return { uid, email: me.email, name: me.displayName || me.email, profile };
}

/**
 * Home dashboard counts from Testing's card engine (`GET /api/v1/dashboard/summary`).
 * No project documents are downloaded for the card grid.
 */
export async function getDashboard(filter: DashboardFilter = {}, viewDept = ""): Promise<DashboardOverview> {
  const { data } = await httpClient.get<ApiSummary>("/api/v1/dashboard/summary", {
    params: filterParams(filter, viewDept),
    timeout: 120_000,
  });

  const mine: DashboardTile[] = [];
  const rows: DashboardRow[] = [];
  (data?.rows ?? []).forEach((row) => {
    if (row.hidden) return;
    const tiles = (row.tiles ?? []).map(toTile);
    if (row.dep === "meeting" || row.dep === "approval") {
      mine.push(...tiles);
      return;
    }
    const meta = ROW_META[row.dep];
    if (!meta) return;
    rows.push({ ...meta, title: meta.id, subtitle: "", tiles });
  });

  return {
    openCount: data?.openCount ?? 0,
    openAmount: data?.openAmount ?? 0,
    closedCount: data?.closedCount ?? 0,
    canSeeAmount: Boolean(data?.canSeeAmount),
    rows: [{ id: "mine", tone: "mine", icon: "🗓️", title: "mine", subtitle: "", tiles: mine }, ...rows],
    years: (data?.years ?? []).map(String),
    owners: (data?.owners ?? []).map(String),
  };
}

export async function getDashboardCardPage(
  key: string,
  filter: DashboardFilter = {},
  viewDept = "",
  page = 1,
  size = 50,
  q = "",
): Promise<PageResult<DashboardCardProject>> {
  const { data } = await httpClient.get<PageResult<DashboardCardProject>>(
    `/api/v1/dashboard/cards/${encodeURIComponent(key)}/projects`,
    {
      params: { ...filterParams(filter, viewDept), page, size, q: q || undefined },
      timeout: 120_000,
    },
  );
  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? page,
    size: data?.size ?? size,
  };
}

export async function searchDashboard(
  filter: DashboardFilter = {},
  viewDept = "",
  q: string,
  opts: { row?: string; card?: string; limit?: number } = {},
): Promise<DashboardSearchHit[]> {
  if (!q.trim()) return [];
  const { data } = await httpClient.get<DashboardSearchHit[]>("/api/v1/dashboard/search", {
    params: {
      ...filterParams(filter, viewDept),
      q,
      row: opts.row || undefined,
      card: opts.card || undefined,
      limit: opts.limit ?? 25,
    },
    timeout: 120_000,
  });
  return data ?? [];
}
