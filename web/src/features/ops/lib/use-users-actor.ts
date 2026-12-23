import { isPaulApprover } from "@/constants/approvers";
import { useDeptView } from "@/features/billing/lib/dept-view";
import { isSuperAdmin } from "@/features/ops/lib/qt-approver";
import { fullName, type StaffUser } from "@/features/ops/lib/staff-users";
import { useSession } from "@/shared/queries/auth.query";
import { writeActivity } from "@/shared/services/staff-user.service";

/** The signed-in person and what the Users screen lets them do. */
export function useUsersActor(users: StaffUser[]) {
  const { data: session } = useSession();
  const { impersonating } = useDeptView();
  const email = (session?.email || "").toLowerCase();
  const me = users.find((u) => u.email.toLowerCase() === email);
  const isSuper = isSuperAdmin(email);
  const isAdmin = !impersonating && (isSuper || me?.role === "admin" || session?.roleCode === "admin");
  const isPaul = !impersonating && isPaulApprover(email);
  const hasManageCap = Boolean(me?.perms?.caps?.managePerms || session?.caps.includes("managePerms"));
  const name = (me && (fullName(me) || me.nickname)) || session?.displayName || email;

  function log(action: string, targetType: string, targetName: string, details: string) {
    void writeActivity({
      timestamp: new Date().toISOString(),
      userId: session?.id ?? "",
      userEmail: session?.email ?? "",
      userName: name,
      nickname: me?.nickname || "",
      department: me?.department || session?.department || "",
      position: me?.position || "",
      device: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ? "mobile" : "desktop",
      action,
      targetType,
      targetName,
      details,
    });
  }

  return {
    name,
    isSuper,
    isAdmin,
    isPaul,
    canManage: isAdmin || isPaul || (!impersonating && hasManageCap),
    canToggleGates: isAdmin || isSuper,
    log,
  };
}

export type UsersActor = ReturnType<typeof useUsersActor>;
