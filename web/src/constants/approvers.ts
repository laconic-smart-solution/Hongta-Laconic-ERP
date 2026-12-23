// Mirrors legacy Testing: SUPER_ADMINS (client/js/app-config.js) + PAUL_APPROVER_EMAILS (client/app.js isPaulApprover)
export const SUPER_ADMIN_EMAILS = ["thanapornxie@gmail.com"];
export const PAUL_APPROVER_EMAILS = ["paul.bkk.hd@gmail.com"];

export function isPaulApprover(email?: string | null) {
  const value = (email ?? "").toLowerCase();
  if (!value) return false;
  return [...SUPER_ADMIN_EMAILS, ...PAUL_APPROVER_EMAILS].some((item) => item.toLowerCase() === value);
}
