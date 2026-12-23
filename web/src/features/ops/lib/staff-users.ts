// Pure helpers ported from the old client Users screen (client/app.js).
export interface StaffPerms {
  pages?: Record<string, boolean>;
  caps?: Record<string, boolean>;
  editDepts?: string[] | "all";
}

/** An account from /api/v1/users merged with its `userProfiles` document. */
export interface StaffUser {
  id: string;
  uid: string;
  email: string;
  role?: string;
  department?: string;
  extraDepts?: string[] | string;
  position?: string;
  firstName?: string;
  lastName?: string;
  nickname?: string;
  googleName?: string;
  perms?: StaffPerms | null;
  officeOnly?: boolean;
  signatureUrl?: string;
  teamLeader?: string;
  resigned?: boolean;
  pendingApproval?: boolean;
  ownerHide?: boolean;
  ownerAliases?: string[];
  mustChangePassword?: boolean;
  passwordChangedAt?: string | null;
  passwordSeededAt?: string;
  lastLoginAt?: unknown;
}

const EMAIL_ONLY_EMAILS = ["hongta.sales@gmail.com"];

export function isEmailOnlyEmail(email?: string) {
  return EMAIL_ONLY_EMAILS.includes((email || "").toLowerCase());
}

export function fullName(user: StaffUser) {
  return [user.firstName, user.lastName].filter(Boolean).join(" ");
}

/** Short label used in confirm dialogs and toasts. */
export function staffName(user: StaffUser) {
  return fullName(user) || user.nickname || user.email;
}

/** Same format as the owner dropdown: full name (nickname). */
export function ownerName(user: StaffUser) {
  const full = fullName(user).trim();
  const nick = (user.nickname || "").trim();
  return full ? full + (nick ? ` (${nick})` : "") : nick || user.email || "";
}

export function ownerAliases(user: StaffUser) {
  return (Array.isArray(user.ownerAliases) ? user.ownerAliases : []).map((s) => String(s || "").trim()).filter(Boolean);
}

export function findByOwnerName(users: StaffUser[], owner: unknown) {
  const key = String(owner || "").trim().toLowerCase();
  if (!key) return null;
  return (
    users.find((u) =>
      [ownerName(u), u.nickname, fullName(u), u.email]
        .concat(ownerAliases(u))
        .some((item) => String(item || "").trim().toLowerCase() === key),
    ) ?? null
  );
}

/** Another account that looks like the same person as a pending sign-up. */
export function findDuplicate(users: StaffUser[], user: StaffUser) {
  const norm = (value: unknown) => String(value || "").trim().toLowerCase();
  const mine = [norm(fullName(user)), norm(user.nickname), norm(user.firstName)].filter(Boolean);
  return users.find(
    (x) =>
      x.uid !== user.uid &&
      !x.pendingApproval &&
      (norm(x.email) === norm(user.email) ||
        (mine.length > 0 &&
          (mine.includes(norm(fullName(x))) || (Boolean(norm(x.nickname)) && mine.includes(norm(x.nickname)))))),
  );
}

export function stillDefaultPassword(user: StaffUser) {
  return !user.passwordChangedAt && Boolean(user.mustChangePassword || user.passwordSeededAt);
}

export function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (typeof value === "object" && "seconds" in (value as object)) {
    return new Date(Number((value as { seconds: number }).seconds) * 1000);
  }
  const date = new Date(value as string | number);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatLogin(value: unknown) {
  const date = toDate(value);
  if (!date) return "—";
  return date.toLocaleString("th-TH", { year: "2-digit", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Legacy Drive thumbnail rewrite only. Prefer FileMediaImg / useFileObjectUrl for file-service paths. */
export function driveImageUrl(url: string) {
  const value = (url || "").trim();
  const match = value.match(/\/file\/d\/([^/]+)/) || value.match(/[?&]id=([^&]+)/) || value.match(/\/d\/([^/?]+)/);
  if (match && /drive\.google\.com/.test(value)) return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1600`;
  return value;
}
