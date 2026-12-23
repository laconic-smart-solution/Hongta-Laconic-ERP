import { useState } from "react";
import { toast } from "sonner";

import { FileMediaImg } from "@/components/common/file-media-img";
import { DEPARTMENTS } from "@/constants/departments";
import { DEPT_TO_PRESET, NO_AMOUNT_DEPTS, PERM_CAP_GROUPS, PERM_CAPS, PERM_PAGES, PERM_POSITIONS } from "@/constants/user-perms";
import { UsersModal } from "@/features/ops/components/users/users-modal";
import { ownerName, type StaffUser } from "@/features/ops/lib/staff-users";
import type { UsersActor } from "@/features/ops/lib/use-users-actor";
import { useSaveStaffUser } from "@/shared/queries/staff-user.query";
import { uploadFile } from "@/shared/services/file.service";

interface UserPermDialogProps {
  user: StaffUser;
  users: StaffUser[];
  actor: UsersActor;
  onClose: () => void;
}

const ALL_DEPTS: string[] = [...DEPARTMENTS];

function initialForm(user: StaffUser) {
  const perms = user.perms ?? null;
  const pageMap = perms ? perms.pages ?? {} : null;
  const capMap = perms ? perms.caps ?? {} : null;
  const editDepts = perms?.editDepts || (user.department ? [user.department] : []);
  return {
    name: user.nickname || [user.firstName, user.lastName].filter(Boolean).join(" ") || "",
    department: user.department || "",
    extraDepts: Array.isArray(user.extraDepts) ? user.extraDepts : [],
    teamLeader: user.teamLeader || "",
    position: user.position || "",
    isAdmin: user.role === "admin",
    officeOnly: Boolean(user.officeOnly),
    signatureUrl: user.signatureUrl || "",
    pages: PERM_PAGES.filter((p) => (pageMap ? pageMap[p.key] === true : true)).map((p) => p.key),
    caps: PERM_CAPS.filter((c) => {
      // Accounts saved before `seeAmount` existed follow their department's default.
      if (c.key === "seeAmount" && capMap && !("seeAmount" in capMap)) return !NO_AMOUNT_DEPTS.includes(user.department || "");
      return capMap ? capMap[c.key] === true : true;
    }).map((c) => c.key),
    editDepts: editDepts === "all" ? ALL_DEPTS : ALL_DEPTS.filter((d) => editDepts.includes(d)),
  };
}

type PermForm = ReturnType<typeof initialForm>;

function presetPatch(key: string): Partial<PermForm> {
  const preset = PERM_POSITIONS.find((p) => p.key === key);
  if (!preset) return { position: key };
  return {
    position: key,
    isAdmin: preset.role === "admin",
    pages: PERM_PAGES.filter((p) => preset.pages.includes(p.key)).map((p) => p.key),
    caps: PERM_CAPS.filter((c) => preset.caps[c.key]).map((c) => c.key),
    editDepts: ALL_DEPTS.filter((d) => preset.editDepts.includes(d)),
    ...(preset.dept ? { department: preset.dept } : {}),
  };
}

const toggle = (list: string[], key: string, on: boolean) => (on ? [...list, key] : list.filter((x) => x !== key));

export function UserPermDialog({ user, users, actor, onClose }: UserPermDialogProps) {
  const save = useSaveStaffUser();
  const [form, setForm] = useState(() => initialForm(user));
  const [fullscreen, setFullscreen] = useState(false);
  const [viewing, setViewing] = useState(false);
  const set = (patch: Partial<PermForm>) => setForm((current) => ({ ...current, ...patch }));
  const amountLocked = NO_AMOUNT_DEPTS.includes(user.department || "");
  const adminSelected = actor.isAdmin && form.isAdmin;

  async function onSave() {
    // Only an admin may grant or keep the admin role.
    const isAdminRole = actor.isAdmin && form.isAdmin;
    const pages = Object.fromEntries(PERM_PAGES.map((p) => [p.key, form.pages.includes(p.key)]));
    const caps = Object.fromEntries(
      PERM_CAPS.map((c) => [c.key, form.caps.includes(c.key) && !(c.key === "seeAmount" && amountLocked)]),
    );
    const allDepts = [form.department, ...form.extraDepts].filter(Boolean);
    if (allDepts.length && allDepts.every((d) => NO_AMOUNT_DEPTS.includes(d))) caps.seeAmount = false;
    const editDepts = form.editDepts.length === ALL_DEPTS.length ? "all" : form.editDepts;
    const patch: Record<string, unknown> = {
      ...(isAdminRole ? { role: "admin", perms: null } : { role: "member", perms: { pages, caps, editDepts } }),
      officeOnly: form.officeOnly,
      signatureUrl: form.signatureUrl.trim(),
      extraDepts: form.extraDepts.filter((d) => d && d !== form.department),
      position: form.position,
      teamLeader: form.teamLeader,
      pendingApproval: false,
    };
    const name = form.name.trim();
    if (name) {
      const parts = name.split(/\s+/);
      Object.assign(patch, { nickname: name, firstName: parts[0] || name, lastName: parts.slice(1).join(" ") });
    }
    if (form.department) patch.department = form.department;
    try {
      await save.mutateAsync({ id: user.uid, patch });
      toast.success("บันทึกสิทธิ์แล้ว · 已保存权限");
      onClose();
    } catch (error) {
      toast.error(`บันทึกไม่สำเร็จ · 保存失败: ${(error as Error).message}`);
    }
  }

  function pickSignature() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      void uploadFile(file, "signatures")
        .then((uploaded) => set({ signatureUrl: uploaded.relativePath }))
        .catch((error) => toast.error(`อัปโหลดไม่สำเร็จ · 上传失败: ${(error as Error).message}`));
    };
    input.click();
  }

  const leaders = users
    .filter((x) => x.email && x.email !== user.email && ((!x.resigned && !x.pendingApproval) || user.teamLeader === x.email))
    .sort((a, b) => ownerName(a).localeCompare(ownerName(b), "th"));

  return (
    <UsersModal onClose={onClose} className={fullscreen ? "fullscreen" : ""}>
      <div className="um-content">
        <div className="um-header">
          <h2>
            ตั้งสิทธิ์ผู้ใช้ <span className="zh">设置权限</span>
          </h2>
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" className="btn-primary" style={{ fontSize: 13, padding: "6px 14px", fontWeight: 700 }} disabled={save.isPending} onClick={() => void onSave()}>
              💾 บันทึก · 保存
            </button>
            <button type="button" className="btn-secondary" style={{ fontSize: 13, padding: "6px 12px" }} onClick={onClose}>
              ยกเลิก · 取消
            </button>
            <button type="button" className="modal-expand" onClick={() => setFullscreen((v) => !v)}>
              {fullscreen ? "⤡ ย่อ · 缩小" : "⛶ เต็มจอ · 全屏"}
            </button>
            <button type="button" className="um-close" aria-label="ปิด · 关闭" onClick={onClose}>
              ×
            </button>
          </div>
        </div>

        <div className="um-body">
          <div className="um-box" style={{ background: "#f8fafc", borderColor: "transparent", fontSize: 13 }}>
            <b>{user.email}</b>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 8 }}>
              <div>
                <label className="um-label">✏ ชื่อ · 姓名/昵称</label>
                <input type="text" value={form.name} placeholder="ชื่อพนักงาน · 员工姓名" onChange={(e) => set({ name: e.target.value })} />
              </div>
              <div>
                <label className="um-label">
                  🏢 ฝ่าย · 部门 <span style={{ color: "#6366f1" }}>(选后自动套权限)</span>
                </label>
                <select
                  value={form.department}
                  onChange={(e) => {
                    // Choosing a department applies that department's default preset.
                    const department = e.target.value;
                    const preset = DEPT_TO_PRESET[department];
                    set({ ...(preset ? presetPatch(preset) : {}), department });
                  }}
                >
                  <option value="">— เลือกฝ่าย · 选部门 —</option>
                  {ALL_DEPTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ marginTop: 8, padding: "7px 9px", background: "#fdf4ff", border: "1px dashed #d8b4fe", borderRadius: 7 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#7e22ce", marginBottom: 4 }}>
                🏢➕ แผนกเสริม · 附加部门{" "}
                <span style={{ fontWeight: 500, color: "#a855f7" }}>
                  — คนที่ทำงานหลายแผนก: ติ๊กแผนกที่ทำเพิ่ม จะได้สิทธิ์/เห็นการ์ดเท่าพนักงานแผนกนั้น · 兼多个部门: 勾上即享该部门权限
                </span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px" }}>
                {ALL_DEPTS.map((d) => (
                  <label key={d} style={{ fontSize: 12, display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
                    <input type="checkbox" checked={form.extraDepts.includes(d)} onChange={(e) => set({ extraDepts: toggle(form.extraDepts, d, e.target.checked) })} /> {d}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="um-box" style={{ background: "#f0fdf4", borderColor: "#bbf7d0" }}>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: "#166534", display: "block", marginBottom: 4 }}>
              👥 หัวหน้าทีม (ค่าคอมเข้าหัวหน้าทีม) · 组长（佣金归组长）
              <small style={{ fontWeight: 400, color: "#15803d" }}> — เลือกให้ผู้ช่วย/ลูกทีมฝ่ายขาย · 销售助理选组长</small>
            </label>
            <select value={form.teamLeader} style={{ borderColor: "#86efac" }} onChange={(e) => set({ teamLeader: e.target.value })}>
              <option value="">— ไม่มี / เป็นหัวหน้าเอง · 无（本人是组长）—</option>
              {leaders.map((x) => (
                <option key={x.uid} value={x.email}>
                  {ownerName(x)}
                  {x.department ? ` · ${x.department}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="um-box" style={{ background: "#eef2ff", borderColor: "#c7d2fe" }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: "#3730a3", marginBottom: 6 }}>
              🎚️ ตำแหน่ง(ตั้งสิทธิ์ให้อัตโนมัติ) · 职位预设（一键套用权限）
            </div>
            <select value={form.position} style={{ borderColor: "#c7d2fe" }} onChange={(e) => set(presetPatch(e.target.value))}>
              <option value="">— เลือกตำแหน่งเพื่อตั้งค่า · 选职位自动填权限 —</option>
              {PERM_POSITIONS.map((p) => (
                <option key={p.key} value={p.key}>{p.label}</option>
              ))}
            </select>
            <div style={{ fontSize: 11, color: "#6366f1", marginTop: 5 }}>
              เลือกแล้วระบบติ๊กสิทธิ์ให้ ปรับเองได้ก่อนกดบันทึก · 选后自动勾选，可再微调后保存（ตำแหน่งที่เลือกจะถูกบันทึกไว้ · 选的职位会保存住）
            </div>
          </div>

          {actor.isAdmin ? (
            <label className="um-check" style={{ fontWeight: 600, marginBottom: 10 }}>
              <input type="checkbox" checked={form.isAdmin} onChange={(e) => set({ isAdmin: e.target.checked })} /> 🛡️ เป็นผู้ดูแล (เข้าถึงทุกอย่าง + ตั้งสิทธิ์คนอื่น) · 设为管理员
            </label>
          ) : null}
          <label className="um-check" style={{ fontWeight: 600, marginBottom: 10, background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: "8px 10px" }}>
            <input type="checkbox" checked={form.officeOnly} onChange={(e) => set({ officeOnly: e.target.checked })} /> 🔒 ใช้ได้เฉพาะเครือข่ายบริษัท · 仅限公司网络（在外网无法使用）
          </label>

          <div style={{ marginBottom: 10 }}>
            <label style={{ fontWeight: 600, fontSize: 12.5, display: "block", marginBottom: 4 }}>
              ✍ ลายเซ็น(รูป) · 签名图{" "}
              <small style={{ fontWeight: 400, color: "var(--muted-foreground)" }}>
                (เจ้าของ/ผู้บริหาร/หัวหน้าขาย — ยืนยัน/อนุมัติออเดอร์ จะแสตมป์ให้อัตโนมัติ · 老板/经理 确认订单时自动盖章)
              </small>
            </label>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input type="url" value={form.signatureUrl} placeholder="วาง URL หรือกดอัปโหลด · 粘贴链接或点上传" style={{ flex: 1, minWidth: 200, borderColor: "#c7d2fe" }} onChange={(e) => set({ signatureUrl: e.target.value })} />
              <button type="button" className="um-chip" style={{ fontSize: 12, padding: "7px 11px", borderColor: "#7dd3fc", background: "#f0f9ff", color: "#0369a1" }} onClick={pickSignature}>
                📤 อัปโหลดลายเซ็น · 上传签名
              </button>
              <button
                type="button"
                className="um-chip"
                style={{ fontSize: 12, padding: "7px 11px", borderColor: "#c4b5fd", background: "#f5f3ff", color: "#7c3aed" }}
                onClick={() => {
                  if (!form.signatureUrl.trim()) return void toast.error("ยังไม่มีรูป/ไฟล์ · 还没有图片/文件");
                  setViewing(true);
                }}
              >
                👁 ดู · 查看
              </button>
            </div>
            {form.signatureUrl ? (
              <FileMediaImg
                key={form.signatureUrl}
                value={form.signatureUrl}
                style={{ maxHeight: 48, marginTop: 6, border: "1px solid #e2e8f0", borderRadius: 6, padding: 3, background: "#fff" }}
              />
            ) : null}
          </div>

          {adminSelected ? null : (
            <div>
              <div className="um-section">
                <div className="um-section-head">📄 หน้าที่เข้าได้ · 可访问页面</div>
                <div className="um-grid">
                  {PERM_PAGES.map((p) => (
                    <label key={p.key} className="um-perm">
                      <input type="checkbox" checked={form.pages.includes(p.key)} onChange={(e) => set({ pages: toggle(form.pages, p.key, e.target.checked) })} /> {p.label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="um-section">
                <div className="um-section-head">🔧 ความสามารถ · 操作权限</div>
                {PERM_CAP_GROUPS.map((group) => (
                  <div key={group.id}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", margin: "10px 0 5px" }}>{group.label}</div>
                    <div className="um-grid">
                      {PERM_CAPS.filter((c) => c.group === group.id).map((c) =>
                        c.key === "seeAmount" && amountLocked ? (
                          <label key={c.key} className="um-perm is-locked" title={`${user.department} ถูกกำหนดว่าห้ามเห็นยอดเงินทั้งแผนก · 该部门整体不可看金额`}>
                            <input type="checkbox" disabled /> 🔒 {c.label}{" "}
                            <span style={{ fontSize: 10.5, color: "#b91c1c", fontWeight: 700 }}>ล็อกทั้งแผนก·部门锁</span>
                          </label>
                        ) : (
                          <label key={c.key} className="um-perm">
                            <input type="checkbox" checked={form.caps.includes(c.key)} onChange={(e) => set({ caps: toggle(form.caps, c.key, e.target.checked) })} /> {c.label}
                          </label>
                        ),
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="um-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            ยกเลิก · 取消
          </button>
          <button type="button" className="btn-primary" disabled={save.isPending} onClick={() => void onSave()}>
            บันทึก · 保存
          </button>
        </div>
      </div>

      {viewing ? (
        <div className="um-viewer" onClick={() => setViewing(false)}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#fff", marginBottom: 10 }}>
            <span style={{ fontWeight: 800, fontSize: 15 }}>👁 ลายเซ็น · 签名</span>
            <button type="button" style={{ marginLeft: "auto", background: "#e11d48", color: "#fff", borderRadius: 8, padding: "7px 16px", fontWeight: 800 }}>
              ✕ ปิด · 关闭
            </button>
          </div>
          <FileMediaImg value={form.signatureUrl} />
        </div>
      ) : null}
    </UsersModal>
  );
}
