// The globals the old petty cash code expects from the old client's app.js.
import { PAUL_APPROVER_EMAILS, SUPER_ADMIN_EMAILS } from "@/constants/approvers";
import { DEPARTMENTS as DEPARTMENT_LIST } from "@/constants/departments";
import { isEmailOnlyEmail, type StaffUser } from "@/features/ops/lib/staff-users";
import { writeActivity } from "@/shared/services/staff-user.service";

export {
  _COMPANY,
  _driveImageUrl,
  _pcJs,
  _todayStr,
  _viewImg,
  displayDate,
  escapeAttr,
  escapeHTML,
} from "./petty-helpers.legacy";

export interface PettyUser {
  uid: string;
  email: string;
  name: string;
  profile: Partial<StaffUser>;
}

export interface PettyContext {
  user: PettyUser;
  users: StaffUser[];
  /** True while an admin previews the app as another department. */
  impersonating: boolean;
}

export const DEPARTMENTS: string[] = [...DEPARTMENT_LIST];
export const SUPER_ADMINS = SUPER_ADMIN_EMAILS;
export { PAUL_APPROVER_EMAILS };

export let currentUser: PettyUser | null = null;
export let allUsers: StaffUser[] = [];
export let currentTab = "";
let impersonating = false;

export function setPettyContext(context: PettyContext | null) {
  currentUser = context?.user ?? null;
  allUsers = context?.users ?? [];
  impersonating = context?.impersonating ?? false;
  currentTab = context ? "petty" : "";
}

export const $ = (id: string) => document.getElementById(id);

let toastTimer = 0;

/** The old client's toast: one message at a time, bottom right. */
export function toast(message: string, kind?: string) {
  document.getElementById("pc-toast")?.remove();
  const node = document.createElement("div");
  node.id = "pc-toast";
  node.className = kind || "";
  node.setAttribute("role", "status");
  node.textContent = message;
  document.body.appendChild(node);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node.remove(), 2800);
}

const includes = (list: string[], email?: string) => list.some((item) => item.toLowerCase() === (email || "").toLowerCase());

export function isEmailOnlyAccount() {
  return !includes(SUPER_ADMINS, currentUser?.email) && isEmailOnlyEmail(currentUser?.email);
}

export function permIsAdmin() {
  if (impersonating || isEmailOnlyAccount()) return false;
  return includes(SUPER_ADMINS, currentUser?.email) || currentUser?.profile.role === "admin";
}

export function isPaulApprover() {
  if (impersonating) return false;
  return includes(SUPER_ADMINS, currentUser?.email) || includes(PAUL_APPROVER_EMAILS, currentUser?.email);
}

/** The dashboard keeps its own cards; the petty code only calls this while the dashboard is open. */
export function renderHomeTodos() {}

export async function logActivity(action: string, targetType: string, targetName: string, details: string) {
  if (!currentUser?.uid) return;
  const profile = currentUser.profile;
  await writeActivity({
    timestamp: new Date().toISOString(),
    userId: currentUser.uid,
    userEmail: currentUser.email,
    userName: [profile.firstName, profile.lastName].filter(Boolean).join(" ") || currentUser.name,
    nickname: profile.nickname || "",
    department: profile.department || "",
    position: profile.position || "",
    device: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ? "mobile" : "desktop",
    action,
    targetType: targetType || "",
    targetName: targetName || "",
    details: details || "",
  });
}
