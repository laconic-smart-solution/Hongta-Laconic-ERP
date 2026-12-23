import { toast } from "sonner";

import { isSuperAdmin } from "@/features/ops/lib/qt-approver";
import {
  findDuplicate,
  formatLogin,
  fullName,
  isEmailOnlyEmail,
  ownerAliases,
  staffName,
  stillDefaultPassword,
  type StaffUser,
} from "@/features/ops/lib/staff-users";
import type { UsersActor } from "@/features/ops/lib/use-users-actor";
import { useApproveStaffUser, useResetStaffPassword, useSaveStaffUser } from "@/shared/queries/staff-user.query";

interface UsersTableRowProps {
  user: StaffUser;
  users: StaffUser[];
  index: number;
  actor: UsersActor;
  onPerms: () => void;
  onAliases: () => void;
  onResign: () => void;
}

function RoleBadge({ user }: { user: StaffUser }) {
  if (isEmailOnlyEmail(user.email)) return <span className="um-badge is-violet">📧 บัญชีกลางระบบ · 中央账户(只看/发邮件/存档)</span>;
  if (isSuperAdmin(user.email)) return <span className="um-badge is-gold">👑 ผู้ดูแลถาวร · 永久</span>;
  if (user.role === "admin") return <span className="um-badge is-blue">🛡️ ผู้ดูแล · 管理员</span>;
  if (user.perms) return <span className="um-badge is-green">กำหนดแล้ว · 已设置</span>;
  return <span className="um-badge is-grey">ยังไม่ตั้ง · 未设置</span>;
}

export function UsersTableRow({ user, users, index, actor, onPerms, onAliases, onResign }: UsersTableRowProps) {
  const save = useSaveStaffUser();
  const approveUser = useApproveStaffUser();
  const reset = useResetStaffPassword();
  const superTarget = isSuperAdmin(user.email);
  const locked = superTarget && !actor.isSuper;
  const resigned = Boolean(user.resigned);
  const pending = Boolean(user.pendingApproval);
  const duplicate = pending ? findDuplicate(users, user) : undefined;
  const duplicateName = duplicate ? staffName(duplicate) : "";
  const name = staffName(user);
  const shortName = user.nickname || fullName(user) || user.email;
  const aliasCount = ownerAliases(user).length;

  /** Saves a row action, reporting the result the way the old screen did. */
  async function apply(patch: Record<string, unknown>, done: string, logText: string) {
    try {
      await save.mutateAsync({ id: user.uid, patch });
      toast.success(done);
      actor.log("update", "user", user.email, logText);
    } catch (error) {
      toast.error(`ไม่สำเร็จ · 失败: ${(error as Error).message}`);
    }
  }

  function openPerms() {
    // Someone who is not an admin may not edit admin accounts.
    if (!actor.canManage) return void toast.error("ไม่มีสิทธิ์ · 无权限");
    if (!actor.isAdmin && (superTarget || user.role === "admin")) return void toast.error("บัญชีผู้ดูแล แก้ไม่ได้ · 管理员账户不可修改");
    onPerms();
  }

  function approve() {
    if (!window.confirm(`✅ อนุมัติให้ "${name}" (${user.email}) เข้าใช้ระบบ? · 批准「${name}」使用系统?\n\n💡 แนะนำ: กด "ตั้งสิทธิ์" เลือกตำแหน่งให้ด้วย จะได้เห็นเฉพาะที่ควรเห็น · 建议顺便设置职位权限`)) return;
    void (async () => {
      try {
        await approveUser.mutateAsync({
          id: user.uid,
          approvedBy: actor.name,
          approvedAt: new Date().toISOString(),
        });
        toast.success(`✅ อนุมัติ「${name}」แล้ว · 已批准`);
        actor.log("update", "user", user.email, "批准新账号使用系统");
      } catch (error) {
        toast.error(`ไม่สำเร็จ · 失败: ${(error as Error).message}`);
      }
    })();
  }

  function reinstate() {
    if (!window.confirm(`↩ ให้ "${name}" กลับเข้าทำงาน (ใช้ระบบได้อีกครั้ง)? · 让「${name}」复职(恢复登录)?`)) return;
    void apply({ resigned: false, resignedAt: "", resignedBy: "" }, `↩ 「${name}」กลับมาใช้งานแล้ว · 已复职`, "复职(恢复登录)");
  }

  function toggleOwnerHide() {
    const hide = !user.ownerHide;
    void apply(
      { ownerHide: hide },
      hide ? `🙅「${shortName}」已设为"不作为负责人"(下拉里不出现)` : `✅「${shortName}」可作为负责人了`,
      hide ? "设为不作为负责人" : "恢复作为负责人",
    );
  }

  async function resetPassword() {
    if (!window.confirm(`ดีดรหัสผ่านของ「${shortName}」(${user.email}) กลับเป็น 123456789?\nเขาจะถูกบังคับตั้งรหัสใหม่ทันทีที่เข้าระบบ\n\n把此人密码重置为 123456789?下次登录会强制改密码`)) return;
    try {
      await reset.mutateAsync(user.uid);
      toast.success(`🔑 รีเซ็ตรหัสของ「${shortName}」เป็น 123456789 แล้ว — บอกให้เขาเข้าระบบแล้วตั้งรหัสใหม่ · 已重置为初始密码`);
      actor.log("update", "user", user.email, "🔑 รีเซ็ตรหัสผ่านกลับเป็นรหัสตั้งต้น · 重置密码");
    } catch (error) {
      toast.error(`รีเซ็ตไม่สำเร็จ · 重置失败: ${(error as Error).message}`);
    }
  }

  const busy = save.isPending || reset.isPending || approveUser.isPending;

  return (
    <tr className={resigned ? "is-resigned" : pending ? "is-pending" : undefined}>
      <td className="num">{index + 1}</td>
      <td>{user.email}</td>
      <td>
        {fullName(user) || user.googleName || "—"}
        {user.nickname ? <span style={{ color: "var(--muted-foreground)", fontSize: 11 }}> ({user.nickname})</span> : null}
        {resigned ? <span className="um-tag is-red"> 🚫 ลาออก·已离职</span> : null}
        {pending ? <span className="um-tag is-amber"> ⏳ รออนุมัติ·待批准</span> : null}
        {stillDefaultPassword(user) ? (
          <span className="um-tag is-orange" title="ยังใช้รหัสกลาง 123456789 อยู่ ยังไม่เคยตั้งรหัสของตัวเอง · 还在用共用初始密码">
            {" "}
            🔓 ยังไม่ตั้งรหัส·未设密码
          </span>
        ) : null}
        {duplicate ? (
          <div className="um-dup">
            ⚠️ ซ้ำกับ「{duplicateName}」{duplicate.resigned ? "(ลาออกไปแล้ว)" : ""} ที่มีอยู่แล้ว — อาจเป็นคนเดิม! ถ้าใช่ ไปแท็บ「已离职」กด「复职」บัญชีเดิม อย่าอนุมัติอันใหม่
            <br />
            与已有账号「{duplicateName}」{duplicate.resigned ? "(已离职)" : ""}重名/同邮箱, 可能是同一人! 是的话去「已离职」标签复职旧账号, 别批准这个新的
          </div>
        ) : null}
      </td>
      <td>{user.department || "—"}</td>
      <td>{user.position || "—"}</td>
      <td>
        <RoleBadge user={user} />
      </td>
      <td style={{ fontSize: 11, whiteSpace: "nowrap" }}>{formatLogin(user.lastLoginAt)}</td>
      <td>
        {locked ? (
          <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>🔒 ผู้ดูแลถาวร · 永久管理员</span>
        ) : actor.canManage ? (
          <div className="um-actions">
            <button type="button" className="um-action" onClick={openPerms}>
              ⚙️ ตั้งสิทธิ์ · 设置
            </button>
            {actor.isAdmin ? (
              <button type="button" className="um-action" title="ชื่ออื่นที่เคยถูกบันทึกไว้ในใบงาน · 曾用名" onClick={onAliases}>
                🏷 ชื่ออื่น·曾用名{aliasCount ? ` (${aliasCount})` : ""}
              </button>
            ) : null}
            {pending && actor.isAdmin ? (
              <button type="button" className="um-action is-green" disabled={busy} onClick={approve}>
                ✅ อนุมัติเข้าใช้·批准使用
              </button>
            ) : null}
            {superTarget || !actor.isAdmin ? null : resigned ? (
              <button type="button" className="um-action is-green" disabled={busy} onClick={reinstate}>
                ↩ กลับเข้าทำงาน·复职
              </button>
            ) : (
              <button type="button" className="um-action is-red" disabled={busy} onClick={onResign}>
                🚫 ลาออก·离职停用
              </button>
            )}
            {actor.isSuper && !resigned ? (
              <button
                type="button"
                className="um-action is-amber"
                title="ดีดรหัสผ่านคนนี้กลับเป็น 123456789 — ใช้ตอนเขาลืมรหัสแล้วเข้าอีเมลตัวเองไม่ได้ · 把此人密码打回初始密码"
                disabled={busy}
                onClick={() => void resetPassword()}
              >
                🔑 รีเซ็ตรหัส·重置密码
              </button>
            ) : null}
            {actor.isAdmin && !resigned && !superTarget ? (
              <button
                type="button"
                className={`um-action ${user.ownerHide ? "is-green" : "is-violet"}`}
                title="是否出现在「选负责人」下拉里·ให้เลือกเป็นผู้รับผิดชอบได้ไหม"
                disabled={busy}
                onClick={toggleOwnerHide}
              >
                {user.ownerHide ? "↩ 作为负责人" : "🙅 不作为负责人"}
              </button>
            ) : null}
          </div>
        ) : null}
      </td>
    </tr>
  );
}
