import { useMemo, useState } from "react";
import { toast } from "sonner";

import { UsersModal } from "@/features/ops/components/users/users-modal";
import { findByOwnerName, ownerAliases, ownerName, type StaffUser } from "@/features/ops/lib/staff-users";
import type { UsersActor } from "@/features/ops/lib/use-users-actor";
import { useSaveStaffUser } from "@/shared/queries/staff-user.query";
import { useStoreDocs } from "@/shared/queries/store.query";

interface OwnerAliasDialogProps {
  user: StaffUser;
  users: StaffUser[];
  actor: UsersActor;
  onClose: () => void;
}

export function OwnerAliasDialog({ user, users, actor, onClose }: OwnerAliasDialogProps) {
  const projectsQ = useStoreDocs("projects");
  const save = useSaveStaffUser();
  const [draft, setDraft] = useState("");
  const current = ownerAliases(user);
  const owners = useMemo(
    () => (projectsQ.data ?? []).map((p) => String(p.primaryOwner || "").trim()).filter(Boolean),
    [projectsQ.data],
  );
  const orphans = useMemo(() => {
    const count: Record<string, number> = {};
    owners.forEach((s) => {
      if (!findByOwnerName(users, s)) count[s] = (count[s] || 0) + 1;
    });
    return Object.entries(count).sort((a, b) => b[1] - a[1]);
  }, [owners, users]);
  const usedBy = (alias: string) => owners.filter((s) => s.toLowerCase() === alias.toLowerCase()).length;

  async function persist(next: string[]) {
    try {
      await save.mutateAsync({ id: user.uid, patch: { ownerAliases: next } });
      actor.log("update", "user", user.email || user.uid, `曾用名 ${next.length} 个`);
      toast.success("✅ บันทึกแล้ว · 已保存");
      setDraft("");
    } catch (error) {
      toast.error(`บันทึกไม่สำเร็จ · 保存失败: ${(error as Error).message}`);
    }
  }

  function add(raw: string) {
    const value = raw.trim();
    if (!value) return void toast.error("ยังไม่ได้พิมพ์ชื่อ · 还没输入名字");
    const owner = findByOwnerName(users, value);
    if (owner && owner.uid !== user.uid) {
      return void toast.error(`「${value}」เป็นชื่อของ ${ownerName(owner)} อยู่แล้ว · 已属于他人`);
    }
    if (current.some((x) => x.toLowerCase() === value.toLowerCase())) return void toast.error("มีชื่อนี้อยู่แล้ว · 已存在");
    void persist(current.concat(value).slice(0, 40));
  }

  return (
    <UsersModal onClose={onClose} className="is-centered">
      <div className="um-card" style={{ maxWidth: 540 }}>
        <div style={{ fontWeight: 800, fontSize: 15 }}>🏷 ชื่ออื่นที่เคยใช้ · 曾用名</div>
        <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 2 }}>{ownerName(user) || user.email}</div>
        <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 9, lineHeight: 1.65 }}>
          ใส่ชื่อที่เคยถูกบันทึกไว้ในใบงาน แต่สะกดไม่ตรงกับโปรไฟล์ (เช่น ชื่ออังกฤษ หรือชื่อจากไฟล์นำเข้าเก่า)
          <br />
          加上工单里出现过、但与个人资料写法不同的名字
        </div>
        <div style={{ marginTop: 11, display: "flex", flexDirection: "column", gap: 5 }}>
          {current.length ? (
            current.map((alias, i) => (
              <div key={alias} style={{ display: "flex", alignItems: "center", gap: 9, border: "1px solid #e5e7eb", borderRadius: 8, padding: "5px 10px" }}>
                <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{alias}</span>
                <span style={{ fontSize: 11, color: "#64748b", whiteSpace: "nowrap" }}>{usedBy(alias)} ใบ·单</span>
                <button type="button" className="um-chip is-red" disabled={save.isPending} onClick={() => void persist(current.filter((_, j) => j !== i))}>
                  ✕ เอาออก·移除
                </button>
              </div>
            ))
          ) : (
            <div style={{ fontSize: 12.5, color: "#94a3b8" }}>— ยังไม่มี · 暂无 —</div>
          )}
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 11 }}>
          <input value={draft} placeholder="พิมพ์ชื่อ · 输入名字" style={{ flex: 1, fontSize: 13 }} onChange={(event) => setDraft(event.target.value)} />
          <button type="button" className="um-chip is-green" style={{ fontSize: 12.5, padding: "6px 14px" }} disabled={save.isPending} onClick={() => add(draft)}>
            ➕ เพิ่ม·加
          </button>
        </div>
        {orphans.length ? (
          <div style={{ marginTop: 14, borderTop: "1px dashed #e5e7eb", paddingTop: 10 }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, color: "#b45309" }}>
              ชื่อในใบงานที่ยังไม่รู้ว่าเป็นใคร · 未识别 ({orphans.length}) — แตะเพื่อยกให้คนนี้
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 7 }}>
              {orphans.slice(0, 40).map(([name, n]) => (
                <button key={name} type="button" className="um-chip is-amber" disabled={save.isPending} onClick={() => add(name)}>
                  {name} <span style={{ opacity: 0.65 }}>{n}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div style={{ marginTop: 15, textAlign: "right" }}>
          <button type="button" className="um-chip" style={{ fontSize: 12.5, padding: "6px 16px" }} onClick={onClose}>
            ปิด · 关闭
          </button>
        </div>
      </div>
    </UsersModal>
  );
}
