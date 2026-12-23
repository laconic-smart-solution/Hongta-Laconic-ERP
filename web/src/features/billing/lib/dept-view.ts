/**
 * Department "View as" impersonation — port of Testing `_impDept` / `_setViewDept` /
 * `applyPermissions` / `permCanSeePage`. While a chip is active an admin stops being an admin and is
 * treated as a member of that department, keeping the page and capability ticks of their own account
 * (an account without any ticks may do everything the department rules allow). GET / client-side only.
 */
import { useMemo } from "react";

import { PAUL_APPROVER_EMAILS, isPaulApprover } from "@/constants/approvers";
import { PERM_PAGES } from "@/constants/user-perms";
import { UTILITY_LINKS, WORKSPACES } from "@/constants/workspaces";
import { isEmailOnlyEmail, type StaffPerms } from "@/features/ops/lib/staff-users";
import { useSession } from "@/shared/queries/auth.query";
import { useStoreDoc } from "@/shared/queries/store.query";
import type { SessionUser } from "@/shared/services/auth.service";
import { useUiStore } from "@/shared/stores/ui-store";

export const DEPT_VIEW_KEYS = ["", "sales", "purchasing", "production", "design", "accounting", "it", "floor"] as const;
export type DeptViewKey = (typeof DEPT_VIEW_KEYS)[number];

export const DEPT_VIEW_MAP: Record<string, string> = {
  sales: "ฝ่ายขาย",
  purchasing: "ฝ่ายจัดซื้อ",
  production: "ฝ่ายผลิต/หน้างาน",
  accounting: "ฝ่ายบัญชี",
  design: "ฝ่ายออกแบบ",
  it: "ฝ่ายไอที",
};

/** Testing `_ROWS` — only these depts cut dashboard dept-card rows. Work-center is not a dept-card. */
const ROW_CUT: Record<string, string[]> = {
  "ฝ่ายผลิต/หน้างาน": ["production"],
  "ฝ่ายจัดซื้อ": ["purchasing"],
  "ฝ่ายขาย": ["sales", "production", "accounting"],
};

const NO_AMOUNT_DEPTS = ["ฝ่ายผลิต/หน้างาน", "ฝ่ายออกแบบ", "ฝ่ายจัดซื้อ", "ฝ่ายไอที"];

const PAGE_LIMIT_DEPTS: Record<string, string[]> = {
  "ฝ่ายผลิต/หน้างาน": ["dashboard", "issues", "products", "prodboard"],
  "ฝ่ายออกแบบ": ["dashboard", "issues", "products", "prodboard"],
  "ฝ่ายจัดซื้อ": ["dashboard", "issues", "products", "prodboard", "installers"],
};

export function viewDeptThai(viewKey: string): string {
  if (viewKey === "floor") return "ฝ่ายผลิต/หน้างาน";
  return DEPT_VIEW_MAP[viewKey] || "";
}

export function pageOfTab(tab: string): string {
  return tab === "qtrriv-list" || tab === "qtrriv-urgent" ? "qtrriv" : tab;
}

/** Map a Web path to a Testing perm page key. `null` = do not permission-guard (profile, password, header buttons). */
export function pageKeyFromPath(pathname: string): string | null {
  if (
    pathname.startsWith("/change-password") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/pending-approval") ||
    pathname.startsWith("/signature") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/support") ||
    pathname.startsWith("/ops-issues")
  ) {
    return null;
  }
  if (pathname === "/warehouse" || pathname.startsWith("/warehouse/")) return "warehouse";
  if (pathname === "/petty" || pathname.startsWith("/petty/")) return "petty";
  if (pathname === "/followups" || pathname.startsWith("/followups/")) return "followups";
  if (pathname === "/assistant" || pathname.startsWith("/assistant/")) return "assistant";
  if (pathname === "/activity" || pathname.startsWith("/activity/")) return "activity";
  if (pathname === "/customers" || pathname.startsWith("/customers/")) return "customers";
  if (pathname === "/groups" || pathname.startsWith("/groups/")) return "groups";
  if (pathname === "/users" || pathname.startsWith("/users/")) return "users";
  if (pathname === "/integrations" || pathname.startsWith("/integrations/")) return "integrations";
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "billing" && parts[1]) return parts[1];
  if (parts[0] === "rr" && parts[1]) return parts[1];
  if (parts[0] === "docflow" && parts[1]) return parts[1];
  if (parts[0] === "billing") return "dashboard";
  if (parts[0] === "rr") return "prodboard";
  if (parts[0] === "docflow") return "qtrriv";
  return parts[0] || null;
}

function inAnyDept(depts: string[], list: string[]): boolean {
  return depts.some((d) => list.includes(d));
}

/** Where each permission page lives in this app. */
const PAGE_PATHS: Record<string, string> = Object.fromEntries([
  ...UTILITY_LINKS.map((link) => [link.id, link.path]),
  ...WORKSPACES.flatMap((workspace) =>
    workspace.tabs.map((tab) => [tab.id === "index" ? workspace.id : tab.id, tab.path]),
  ),
]);

/**
 * Testing switches to the dashboard and, when that is not allowed, to the first page in
 * `PERM_PAGES` order that is.
 */
export function deptViewLandingPath(view: DeptViewState): string {
  if (view.canSeePage("dashboard")) return PAGE_PATHS.dashboard;
  const first = PERM_PAGES.find((page) => PAGE_PATHS[page.key] && view.canSeePage(page.key));
  return first ? PAGE_PATHS[first.key] : PAGE_PATHS.petty;
}

export interface DeptViewState {
  /** False until the signed-in person's own permissions have loaded. */
  ready: boolean;
  viewKey: string;
  impDept: string;
  impFloor: boolean;
  impersonating: boolean;
  canSwitch: boolean;
  canSeeAmount: boolean;
  canCreate: boolean;
  canExport: boolean;
  canImport: boolean;
  canSyncSo: boolean;
  canTemplate: boolean;
  hideStaffActions: boolean;
  hideBoardPicker: boolean;
  canSeeUsers: boolean;
  canManageCustomerFull: boolean;
  canEditCustContacts: boolean;
  canManageSubcontractors: boolean;
  findPlaceholderKey: "find_placeholder" | "find_placeholder_production" | "find_placeholder_purchasing";
  /** `null` = do not cut dept-card rows (Testing: accounting / design / IT / exec). Always include `mine` when cutting. */
  visibleDashRows: string[] | null;
  canSeePage: (key: string) => boolean;
}

const flags = (keys: string[]) => Object.fromEntries(keys.map((key) => [key, true]));

/** The profile document's permissions win over the account's, as in Testing; `null` means none were set. */
function ownPerms(session: SessionUser | null | undefined, profile?: Record<string, unknown>): StaffPerms | null {
  if (profile && "perms" in profile) return (profile.perms as StaffPerms | null) ?? null;
  return { pages: flags(session?.pages ?? []), caps: flags(session?.caps ?? []) };
}

export function canSwitchDeptView(session: SessionUser | null | undefined): boolean {
  if (!session) return false;
  return isPaulApprover(session.email) || /ADMIN/i.test(session.roleCode) || session.department === "ผู้บริหาร";
}

export function computeDeptView(
  session: SessionUser | null | undefined,
  viewKey: string,
  profile?: Record<string, unknown>,
  ready = true,
): DeptViewState {
  const canSwitch = canSwitchDeptView(session);
  const vk = canSwitch ? viewKey || "" : "";
  const impFloor = vk === "floor";
  const impDept = viewDeptThai(vk);
  const impersonating = Boolean(impDept);
  const sessionDept = String(session?.department || "");
  const isAdminSelf = canSwitch && !impersonating;
  const myDepts = impDept ? [impDept] : [];
  const effectiveDepts = impersonating ? myDepts : sessionDept ? [sessionDept] : [];
  const email = (session?.email ?? "").toLowerCase();
  const emailOnly = isEmailOnlyEmail(email);
  const perms = ownPerms(session, profile);
  const hasPerms = emailOnly || Boolean(perms);

  const permCan = (cap: string) => !emailOnly && (!hasPerms || perms?.caps?.[cap] === true);

  const pageLimit = (() => {
    if (!myDepts.length || !myDepts.every((d) => PAGE_LIMIT_DEPTS[d])) return null;
    return new Set(myDepts.flatMap((d) => PAGE_LIMIT_DEPTS[d]));
  })();

  const hideStaffActions =
    impersonating && myDepts.every((d) => d === "ฝ่ายผลิต/หน้างาน" || d === "ฝ่ายจัดซื้อ");

  const canSeePage = (rawKey: string): boolean => {
    if (!impersonating) return true;
    const key = pageOfTab(rawKey);
    if (hideStaffActions && (key === "activity" || key === "customers" || key === "groups")) return false;
    if (key === "users") return permCan("managePerms");
    // Not a Testing page, so no department view shows it.
    if (key === "integrations") return false;
    if (impFloor) return key === "dashboard";
    if (key === "petty") return !emailOnly;
    if (permCan("viewAllPages")) return true;
    if (key === "support") return permCan("techSupport");
    if (key === "products" || key === "prodboard" || key === "subcontractors") return true;
    if (key === "warehouse") {
      return inAnyDept(myDepts, ["ฝ่ายผลิต/หน้างาน", "ฝ่ายขาย", "ฝ่ายจัดซื้อ"]);
    }
    if (key === "workpath") {
      const paul = PAUL_APPROVER_EMAILS.some((item) => item.toLowerCase() === email);
      return paul || inAnyDept(myDepts, ["ฝ่ายขาย", "ฝ่ายบัญชี", "ฝ่ายการเงิน", "ผู้บริหาร"]);
    }
    if (pageLimit) return pageLimit.has(key);
    if (key === "installers") {
      return inAnyDept(myDepts, ["ฝ่ายจัดซื้อ", "ฝ่ายขาย", "ผู้บริหาร", "ฝ่ายบัญชี", "ฝ่ายการเงิน"]);
    }
    if (key === "customers" && inAnyDept(myDepts, ["ฝ่ายขาย"])) return true;
    if (key === "followups" || key === "assistant" || key === "productkb" || key === "pricelist") {
      return inAnyDept(myDepts, ["ฝ่ายขาย", "ผู้บริหาร"]);
    }
    if (key === "opsissues") return inAnyDept(myDepts, ["ผู้บริหาร"]) || permCan("editAllOrders");
    if (
      key === "qtrriv" &&
      inAnyDept(myDepts, ["ฝ่ายจัดซื้อ"]) &&
      !inAnyDept(myDepts, ["ฝ่ายขาย", "ฝ่ายบัญชี", "ฝ่ายการเงิน", "ผู้บริหาร"])
    ) {
      return false;
    }
    if (key === "commission") return inAnyDept(myDepts, ["ฝ่ายขาย", "ผู้บริหาร"]);
    return emailOnly || !hasPerms || perms?.pages?.[key] === true;
  };

  const canCreate = impersonating ? permCan("create") && !hideStaffActions : true;
  const canExport = impersonating ? permCan("export") && !hideStaffActions : true;
  const canImport = impersonating
    ? !emailOnly && inAnyDept(myDepts, ["ฝ่ายขาย", "ฝ่ายบัญชี", "ฝ่ายการเงิน"])
    : true;
  const canSyncSo = !impersonating;
  const canTemplate = impersonating ? (canImport || permCan("export")) && !hideStaffActions : true;
  const canManageCustomerFull = impersonating ? permCan("manageCustomers") : true;
  const canEditCustContacts = canManageCustomerFull || inAnyDept(myDepts, ["ฝ่ายขาย"]);
  // Testing `canManageSubcontractors`: admin, manageInstallers cap, purchasing, or design.
  const canManageSubcontractors =
    isAdminSelf || permCan("manageInstallers") || inAnyDept(effectiveDepts, ["ฝ่ายจัดซื้อ", "ฝ่ายออกแบบ"]);

  let visibleDashRows: string[] | null = null;
  if (impersonating && myDepts.length && myDepts.every((d) => ROW_CUT[d])) {
    visibleDashRows = ["mine", ...new Set(myDepts.flatMap((d) => ROW_CUT[d]))];
  }

  let findPlaceholderKey: DeptViewState["findPlaceholderKey"] = "find_placeholder";
  if (hideStaffActions) {
    if (myDepts.every((d) => d === "ฝ่ายผลิต/หน้างาน")) findPlaceholderKey = "find_placeholder_production";
    else if (myDepts.every((d) => d === "ฝ่ายจัดซื้อ")) findPlaceholderKey = "find_placeholder_purchasing";
  }

  const canSeeAmount = impersonating
    ? !NO_AMOUNT_DEPTS.includes(impDept)
    : isAdminSelf || !NO_AMOUNT_DEPTS.includes(sessionDept);

  return {
    ready,
    viewKey: vk,
    impDept,
    impFloor,
    impersonating,
    canSwitch,
    canSeeAmount,
    canCreate,
    canExport,
    canImport,
    canSyncSo,
    canTemplate,
    hideStaffActions,
    hideBoardPicker: hideStaffActions,
    canSeeUsers: !impersonating || permCan("managePerms"),
    canManageCustomerFull,
    canEditCustContacts,
    canManageSubcontractors,
    findPlaceholderKey,
    visibleDashRows,
    canSeePage,
  };
}

export function useDeptView(): DeptViewState {
  const { data: session } = useSession();
  const viewDept = useUiStore((state) => state.viewDept);
  // Only people who can switch views need their permission ticks here.
  const profileQ = useStoreDoc("userProfiles", session?.id ?? "", canSwitchDeptView(session));
  const profile = profileQ.data;
  const ready = profileQ.isSuccess;
  return useMemo(() => computeDeptView(session, viewDept, profile, ready), [session, viewDept, profile, ready]);
}

export function useCanSwitchDeptView(): boolean {
  const { data: session } = useSession();
  return canSwitchDeptView(session);
}
