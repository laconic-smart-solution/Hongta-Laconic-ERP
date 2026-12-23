import { getAllPages, httpClient } from "@/app/api/http-client";
import type { StaffUser } from "@/features/ops/lib/staff-users";
import { storeBatch, storeCreate, storeList, storeSave } from "@/shared/services/store.service";

interface AccountDto {
  userId: number;
  email: string;
  displayName?: string;
  department?: string;
  extraDepts?: string;
  roleCode?: string;
  positionKey?: string;
  paul?: boolean;
  needsProfile?: boolean;
  pendingApproval?: boolean;
  pages?: string[];
  caps?: string[];
}

type Patch = Record<string, unknown>;

/** Initial password the old client issues to staff who have not chosen their own. */
const INITIAL_PASSWORD = "123456789";

/** Deep merge used by the old client for `setDoc(..., { merge: true })`. */
export function mergeDoc(base: Patch | undefined, patch: Patch): Patch {
  const out: Patch = { ...(base ?? {}) };
  Object.entries(patch).forEach(([key, value]) => {
    if (value && typeof value === "object" && !Array.isArray(value)) out[key] = mergeDoc(out[key] as Patch, value as Patch);
    else out[key] = value;
  });
  return out;
}

const flags = (keys: string[] = []) => Object.fromEntries(keys.map((key) => [key, true]));

function listAccounts() {
  return getAllPages<AccountDto>("/api/v1/users");
}

async function getAccount(id: string) {
  const { data } = await httpClient.get<AccountDto>(`/api/v1/users/${encodeURIComponent(id)}`);
  return data;
}

function accountActiveFlag(doc: Patch, account: AccountDto) {
  if (doc.resigned) return "N";
  if (doc.pendingApproval === false) return "Y";
  if (doc.pendingApproval === true || account.pendingApproval) return "P";
  return "Y";
}

function putAccount(id: string, account: AccountDto, changes: Patch) {
  return httpClient.put(`/api/v1/users/${encodeURIComponent(id)}`, {
    email: account.email,
    displayName: account.displayName,
    department: account.department || "",
    extraDepts: account.extraDepts || "",
    roleCode: account.roleCode || "member",
    positionKey: account.positionKey || "",
    activeFlag: "Y",
    paulFlag: account.paul ? "Y" : "N",
    ...changes,
  });
}

export async function listStaffUsers(): Promise<StaffUser[]> {
  const [accounts, profiles] = await Promise.all([
    listAccounts(),
    storeList("userProfiles").catch(() => [] as Patch[]),
  ]);
  const byId = new Map(profiles.map((row) => [String(row.id), row]));
  return accounts
    .map((account) => {
      const id = String(account.userId);
      const profile = (byId.get(id) as Partial<StaffUser> | undefined) ?? {};
      return {
        role: account.roleCode,
        department: account.department || "",
        perms: { pages: flags(account.pages), caps: flags(account.caps) },
        ...profile,
        id,
        uid: id,
        email: account.email,
        displayName: account.displayName || profile.nickname || "",
        // Oracle ACTIVE_FLAG is source of truth; store only fills gaps before first sync.
        pendingApproval:
          account.pendingApproval != null
            ? Boolean(account.pendingApproval)
            : Boolean(profile.pendingApproval),
      } as StaffUser;
    })
    .sort((a, b) => (a.email || "").localeCompare(b.email || ""));
}

/** Copies the profile fields the server also keeps onto the account. */
async function syncAccount(id: string, doc: Patch) {
  const current = await getAccount(id);
  const perms = (doc.perms ?? {}) as { pages?: Record<string, boolean>; caps?: Record<string, boolean> };
  const enabled = (map?: Record<string, boolean>) =>
    Object.entries(map ?? {}).filter(([, on]) => on).map(([key]) => key);
  const pages = enabled(perms.pages);
  const caps = enabled(perms.caps);
  if (
    doc.role ||
    doc.department ||
    doc.nickname ||
    doc.firstName ||
    doc.resigned != null ||
    doc.pendingApproval != null
  ) {
    await putAccount(id, current, {
      displayName: doc.nickname || doc.firstName || current.displayName,
      department: doc.department || current.department || "",
      extraDepts: Array.isArray(doc.extraDepts) ? doc.extraDepts.join(",") : current.extraDepts || "",
      roleCode: doc.role || current.roleCode || "member",
      activeFlag: accountActiveFlag(doc, current),
    });
  }
  if (doc.role === "admin" || pages.length || caps.length) {
    try {
      await httpClient.put(`/api/v1/users/${encodeURIComponent(id)}/access`, { pages, caps });
    } catch {
      /* screen permissions stay on the profile document */
    }
  }
}

export async function saveStaffUser(id: string, patch: Patch) {
  // A failed read must stop the save, otherwise the profile would be overwritten with the patch alone.
  const profiles = await storeList("userProfiles");
  const next = mergeDoc(profiles.find((row) => String(row.id) === id), patch);
  await storeSave("userProfiles", id, next);
  try {
    await syncAccount(id, next);
  } catch (error) {
    // Pending / resign / perms must hit Oracle — do not toast success on a silent store-only save.
    if (patch.perms || patch.role || patch.pendingApproval != null || patch.resigned != null) throw error;
  }
}

/** Approve a pending registration (ACTIVE_FLAG P/R → Y). */
export async function approveStaffUser(id: string, meta: { approvedBy: string; approvedAt: string }) {
  await httpClient.post(`/api/v1/users/${encodeURIComponent(id)}/approve`);
  const profiles = await storeList("userProfiles");
  const next = mergeDoc(profiles.find((row) => String(row.id) === id), {
    pendingApproval: false,
    approvedBy: meta.approvedBy,
    approvedAt: meta.approvedAt,
  });
  await storeSave("userProfiles", id, next);
}

export async function resetStaffPassword(id: string) {
  await putAccount(id, await getAccount(id), { password: INITIAL_PASSWORD });
  await saveStaffUser(id, { mustChangePassword: true, passwordChangedAt: null });
}

export async function seedStaffPasswords() {
  const users = await listStaffUsers();
  const result = { total: users.length, seeded: 0, skipped: 0, failed: 0, failedEmails: [] as string[] };
  for (const user of users) {
    try {
      if (user.passwordChangedAt) {
        result.skipped += 1;
        continue;
      }
      await resetStaffPassword(user.uid);
      result.seeded += 1;
    } catch (error) {
      result.failed += 1;
      result.failedEmails.push(`${user.email}: ${(error as Error).message}`);
    }
  }
  return result;
}

/** Writes partial documents over their current contents, 400 at a time. */
export async function mergeIntoCollection(
  collection: string,
  rows: Patch[],
  updates: Array<{ id: string; patch: Patch }>,
  onProgress?: (done: number) => void,
) {
  const byId = new Map(rows.map((row) => [String(row.id), row]));
  for (let i = 0; i < updates.length; i += 400) {
    await storeBatch(
      collection,
      updates.slice(i, i + 400).map(({ id, patch }) => ({
        id,
        data: mergeDoc(byId.get(id), { ...patch, updatedAt: new Date().toISOString() }),
      })),
    );
    onProgress?.(Math.min(i + 400, updates.length));
  }
}

export async function writeActivity(entry: Patch) {
  try {
    await storeCreate("activityLog", entry);
  } catch {
    /* the activity log never blocks the action itself */
  }
}
