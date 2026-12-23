import { useState } from "react";
import { toast } from "sonner";

import type { UsersActor } from "@/features/ops/lib/use-users-actor";
import { useSeedStaffPasswords } from "@/shared/queries/staff-user.query";

interface UsersPasswordBarProps {
  actor: UsersActor;
}

export function UsersPasswordBar({ actor }: UsersPasswordBarProps) {
  const seed = useSeedStaffPasswords();
  const [result, setResult] = useState("");

  async function onSeed() {
    if (!window.confirm("ตั้งรหัสผ่านตั้งต้น 123456789 ให้พนักงานทุกคนที่ยังไม่เคยตั้งรหัสของตัวเอง?\n(คนที่ตั้งรหัสเองไปแล้วจะถูกข้าม ไม่โดนทับ)\n\n给所有还没设过密码的员工发初始密码 123456789?(已改过的会跳过)")) return;
    setResult("");
    try {
      const d = await seed.mutateAsync();
      setResult(
        `✅ เสร็จแล้ว · 完成\n` +
          `   • แจกรหัสตั้งต้นให้ ${d.seeded} คน · 发了初始密码\n` +
          `   • ข้าม (ตั้งรหัสเองแล้ว / ไม่มีอีเมล) ${d.skipped} คน · 跳过\n` +
          (d.failed ? `   • ❌ ล้มเหลว ${d.failed} คน · 失败: ${d.failedEmails.join(" / ")}\n` : "") +
          `   • ทั้งหมดในระบบ ${d.total} บัญชี · 系统总账号数`,
      );
      toast.success(`🔐 แจกรหัสตั้งต้นเรียบร้อย ${d.seeded} คน · 已发初始密码`);
      actor.log("update", "system", "passwords", `🔐 แจกรหัสผ่านตั้งต้นให้พนักงาน ${d.seeded} คน · 发初始密码`);
    } catch (error) {
      const message = (error as Error).message;
      setResult(`❌ ${message}`);
      toast.error(`แจกรหัสไม่สำเร็จ · 发密码失败: ${message}`);
    }
  }

  return (
    <div className="users-pw-bar">
      <div style={{ fontSize: 13, fontWeight: 800, color: "#92400e" }}>🔐 รหัสผ่านเข้าระบบ · 登录密码</div>
      <div style={{ fontSize: 12, color: "#78350f", margin: "5px 0 9px", lineHeight: 1.75 }}>
        กดปุ่มนี้ <b>ครั้งเดียว</b> เพื่อตั้งรหัสตั้งต้น <b>123456789</b> ให้พนักงานทุกคนที่ยังไม่เคยตั้งรหัสของตัวเอง — พอเขาเข้ามาด้วยรหัสนี้
        ระบบจะบังคับให้ตั้งรหัสของตัวเองทันที
        <br />
        <b>กดซ้ำได้ ไม่ทับรหัสของคนที่ตั้งไปแล้ว</b> (ระบบข้ามคนที่ตั้งรหัสเองแล้วให้อัตโนมัติ)
        <br />
        <span className="zh">点一次即可给所有还没设过密码的员工发初始密码 123456789;已经自己改过密码的人会自动跳过,不会被覆盖</span>
      </div>
      <button
        type="button"
        style={{ border: "none", background: "#b45309", color: "#fff", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 800 }}
        disabled={seed.isPending}
        onClick={() => void onSeed()}
      >
        {seed.isPending ? "⏳ กำลังแจก · 处理中…" : "🔐 แจกรหัสตั้งต้นให้ทุกคน · 给所有人发初始密码"}
      </button>
      {result ? <div style={{ marginTop: 10, fontSize: 12, color: "#334155", whiteSpace: "pre-wrap", lineHeight: 1.7 }}>{result}</div> : null}
    </div>
  );
}
