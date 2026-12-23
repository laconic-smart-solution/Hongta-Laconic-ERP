// Port of the old client's `renderActivity` rules.
import { toDate } from "@/features/ops/lib/staff-users";
import { writeActivity } from "@/shared/services/staff-user.service";

export interface ActivityEntry {
  id?: string;
  timestamp?: unknown;
  userEmail?: string;
  userName?: string;
  nickname?: string;
  department?: string;
  position?: string;
  action?: string;
  targetName?: string;
  details?: string;
}

export const ACTION_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  login: { label: "เข้าสู่ระบบ · 登录", color: "#0ea5e9", bg: "#e0f2fe" },
  create: { label: "สร้างงานใหม่ · 新增工作", color: "#16a34a", bg: "#dcfce7" },
  update: { label: "แก้ไขงาน · 编辑工作", color: "#2563eb", bg: "#dbeafe" },
  delete: { label: "ลบงาน · 删除工作", color: "#dc2626", bg: "#fee4e2" },
  import: { label: "นำเข้า Excel · 导入 Excel", color: "#7c3aed", bg: "#ede9fe" },
  cleanup: { label: "ทำความสะอาดข้อมูล · 数据清理", color: "#92400e", bg: "#fef3c7" },
  comment: { label: "เพิ่มบันทึก · 添加记录", color: "#475569", bg: "#f1f5f9" },
};

/** Actions offered by the filter (the old list has no "comment"). */
export const ACTION_OPTIONS = ["login", "create", "update", "delete", "import", "cleanup"];

export const EMPTY_ACTIVITY_FILTER = { keyword: "", range: "today", department: "", user: "", action: "" };

export type ActivityFilter = typeof EMPTY_ACTIVITY_FILTER;

/**
 * The entry's time. The store keeps it as ISO text, which the old client cannot read (it shows "-"
 * and counts nothing for today); this app reads it.
 */
export function stamp(entry: ActivityEntry): Date | null {
  return toDate(entry.timestamp);
}

/** Newest 500 entries, as the old subscription asks for. */
export function latestActivity(rows: ActivityEntry[]) {
  const key = (entry: ActivityEntry) => String(entry.timestamp ?? "");
  return rows
    .filter((entry) => entry.timestamp !== undefined)
    .sort((a, b) => (key(a) === key(b) ? 0 : key(a) < key(b) ? 1 : -1))
    .slice(0, 500);
}

export function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

export function filterActivity(log: ActivityEntry[], filter: ActivityFilter) {
  const today = startOfToday();
  const day = 86_400_000;
  const cutoffs: Record<string, number> = {
    today,
    yesterday: today - day,
    week: today - 7 * day,
    month: today - 30 * day,
    all: 0,
  };
  const cutoff = cutoffs[filter.range] ?? today;
  const keyword = filter.keyword.trim().toLowerCase();
  return log.filter((a) => {
    const time = stamp(a)?.getTime() || 0;
    if (time < cutoff) return false;
    if (filter.range === "yesterday" && time >= today) return false;
    if (filter.department && a.department !== filter.department) return false;
    if (filter.user && a.userEmail !== filter.user) return false;
    if (filter.action && a.action !== filter.action) return false;
    if (!keyword) return true;
    return [a.userName, a.nickname, a.department, a.position, a.targetName, a.details]
      .join(" ")
      .toLowerCase()
      .includes(keyword);
  });
}

/** `[email, name (nickname)]` pairs for the user filter, ordered by name. */
export function userChoices(log: ActivityEntry[]): Array<[string, string]> {
  const users = new Map<string, string>();
  log.forEach((a) => {
    if (a.userEmail) users.set(a.userEmail, `${a.userName}${a.nickname ? ` (${a.nickname})` : ""}`);
  });
  return [...users.entries()].sort((a, b) => a[1].localeCompare(b[1]));
}

export async function recordActivity(
  action: "login" | "create" | "update" | "delete" | "import" | "cleanup" | "comment",
  targetName: string,
  details = "",
  actor?: { email?: string; displayName?: string; department?: string; position?: string },
) {
  try {
    const user = actor ?? (await (await import("@/shared/services/auth.service")).getSession().catch(() => null));
    await writeActivity({
      timestamp: new Date().toISOString(),
      userEmail: user?.email || "",
      userName: user?.displayName || user?.email || "",
      nickname: user?.displayName || "",
      department: user?.department || "",
      position: (user as { position?: string } | null)?.position || "",
      action,
      targetName,
      details,
    });
  } catch {
    /* never block main operation */
  }
}
