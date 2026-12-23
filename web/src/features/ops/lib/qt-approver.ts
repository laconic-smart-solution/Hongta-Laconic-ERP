import { isPaulApprover, SUPER_ADMIN_EMAILS } from "@/constants/approvers";

/** Mirrors Testing `_isQtApproverEmail` (home-todos / app.js). Do not edit approvers.ts. */
const QT_APPROVER_EMAILS = ["snaxsoso157@gmail.com"];

export function isQtApprover(email?: string | null) {
  const value = (email || "").trim().toLowerCase();
  if (!value) return false;
  return QT_APPROVER_EMAILS.some((item) => item.toLowerCase() === value);
}

export function isAdminUser(email?: string | null, roleCode?: string | null) {
  if (isPaulApprover(email)) return true;
  const value = (email || "").trim().toLowerCase();
  if (SUPER_ADMIN_EMAILS.some((item) => item.toLowerCase() === value)) return true;
  const role = (roleCode || "").toLowerCase();
  return role === "admin" || role === "super" || role.includes("admin");
}

export function isSuperAdmin(email?: string | null) {
  const value = (email || "").trim().toLowerCase();
  return SUPER_ADMIN_EMAILS.some((item) => item.toLowerCase() === value);
}
