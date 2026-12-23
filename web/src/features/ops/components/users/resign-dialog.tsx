import { useMemo, useState } from "react";
import { toast } from "sonner";

import { UsersModal } from "@/features/ops/components/users/users-modal";
import { findByOwnerName, ownerName, staffName, type StaffUser } from "@/features/ops/lib/staff-users";
import type { UsersActor } from "@/features/ops/lib/use-users-actor";
import { useSaveStaffUser } from "@/shared/queries/staff-user.query";
import { useStoreDocs } from "@/shared/queries/store.query";
import { mergeIntoCollection } from "@/shared/services/staff-user.service";

interface ResignDialogProps {
  user: StaffUser;
  users: StaffUser[];
  actor: UsersActor;
  onClose: () => void;
}

export function ResignDialog({ user, users, actor, onClose }: ResignDialogProps) {
  const projectsQ = useStoreDocs("projects");
  const save = useSaveStaffUser();
  const [toUid, setToUid] = useState("");
  const [busy, setBusy] = useState(false);
  const name = staffName(user);
  const isTheirs = (owner: unknown) => findByOwnerName(users, owner)?.uid === user.uid;
  const mine = (projectsQ.data ?? []).filter((p) => isTheirs(p.primaryOwner) || isTheirs(p.debtOwner));
  const candidates = useMemo(
    () =>
      users
        .filter((x) => x.uid !== user.uid && !x.resigned && (x.email || "").trim())
        .sort((a, b) => ownerName(a).localeCompare(ownerName(b))),
    [users, user.uid],
  );

  async function confirm() {
    const target = users.find((x) => x.uid === toUid);
    const targetName = target ? ownerName(target) : "";
    setBusy(true);
    try {
      if (target) {
        const updates = mine.map((p) => ({
          id: String(p.id),
          patch: {
            ...(isTheirs(p.primaryOwner) ? { primaryOwner: targetName } : {}),
            ...(isTheirs(p.debtOwner) ? { debtOwner: targetName } : {}),
          },
        }));
        await mergeIntoCollection("projects", projectsQ.data ?? [], updates);
      }
      await save.mutateAsync({
        id: user.uid,
        patch: { resigned: true, resignedAt: new Date().toISOString(), resignedBy: actor.name },
      });
      actor.log("update", "user", user.email, target ? `设为离职; ${mine.length}单转交给 ${targetName}` : "设为离职(未转交)");
      toast.success(
        target
          ? `🚫「${name}」已离职, ${mine.length}张单转给「${target.nickname || targetName}」✅`
          : `🚫「${name}」已离职(单未转交, 会标⚠)`,
      );
      onClose();
    } catch (error) {
      toast.error(`ไม่สำเร็จ·失败: ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <UsersModal onClose={onClose} className="is-centered">
      <div className="um-card" style={{ maxWidth: 460, padding: 22 }}>
        <div style={{ fontSize: 17, fontWeight: 800, color: "#b91c1c", marginBottom: 6 }}>🚫 ให้ลาออก·设「{name}」为离职</div>
        <div style={{ fontSize: 13, color: "#334155", marginBottom: 14, lineHeight: 1.6 }}>
          离职后此账号无法登录。
          <br />
          TA 名下有 <b style={{ color: "#b91c1c", fontSize: 15 }}>{projectsQ.isLoading ? "…" : mine.length}</b> 张单 —— 要转交给谁?
        </div>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 4 }}>👤 โอนงานให้·转交给(在职):</div>
        <select value={toUid} style={{ width: "100%", marginBottom: 14 }} onChange={(event) => setToUid(event.target.value)}>
          <option value="">— ไม่โอน·先不转交(那些单会标⚠待指派) —</option>
          {candidates.map((x) => (
            <option key={x.uid} value={x.uid}>
              {ownerName(x)}
            </option>
          ))}
        </select>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button type="button" className="um-chip" style={{ fontSize: 14, padding: "8px 16px" }} onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            style={{ padding: "8px 18px", border: "1px solid #b91c1c", background: "#b91c1c", color: "#fff", borderRadius: 8, fontWeight: 800 }}
            disabled={busy || !projectsQ.isSuccess}
            onClick={() => void confirm()}
          >
            🚫 确认离职
          </button>
        </div>
      </div>
    </UsersModal>
  );
}
