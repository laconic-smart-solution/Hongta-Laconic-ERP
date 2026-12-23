import { toast } from "sonner";

import { str } from "@/features/ops/lib/ops-collections";
import type { UsersActor } from "@/features/ops/lib/use-users-actor";
import { useStoreDoc, useStoreSave } from "@/shared/queries/store.query";

interface UsersOfficeNetworkProps {
  actor: UsersActor;
}

export function UsersOfficeNetwork({ actor }: UsersOfficeNetworkProps) {
  const networkQ = useStoreDoc("settings", "network");
  const save = useStoreSave("settings");
  const raw = networkQ.data?.officeIPs;
  const ips = Array.isArray(raw) ? raw.map((item) => str(item)).filter(Boolean) : [];

  function write(officeIPs: string[]) {
    return save.mutateAsync({ id: "network", body: { ...networkQ.data, officeIPs, updatedAt: new Date().toISOString() } });
  }

  async function setOffice() {
    if (!actor.isAdmin && !actor.isPaul) return void toast.error("เฉพาะผู้ดูแล/Paul · 仅管理员或Paul");
    try {
      const response = await fetch("https://api.ipify.org?format=json");
      const ip = str((await response.json()).ip);
      if (!ip) throw new Error("IP");
      await write(ips.includes(ip) ? ips : [...ips, ip]);
      toast.success(`✓ บันทึกเน็ตปัจจุบันเป็นเน็ตบริษัทแล้ว · 已记录当前网络为公司网络: ${ip}`);
    } catch (error) {
      toast.error(`ไม่สำเร็จ · 失败: ${(error as Error).message}`);
    }
  }

  async function clearOffice() {
    if (!actor.isAdmin) return void toast.error("เฉพาะผู้ดูแล · 仅管理员");
    if (!window.confirm("ล้าง IP บริษัท? (ล้างแล้วล็อกไม่ทำงาน ใครก็ใช้ได้) · 清空公司网络IP? (清空后限制失效, 谁都能用)")) return;
    try {
      await write([]);
      toast.success("ล้างแล้ว · 已清空");
    } catch (error) {
      toast.error(`ไม่สำเร็จ · 失败: ${(error as Error).message}`);
    }
  }

  const busy = save.isPending || !networkQ.isSuccess;

  return (
    <div className="um-tool-section">
      <div className="um-tool-title">🔒 ล็อกเครือข่ายบริษัท · 公司网络限制</div>
      <div className="um-tool-hint">
        ให้ผู้ที่ตั้ง「เฉพาะออฟฟิศ」เข้าได้เฉพาะเน็ตบริษัท · 给设了「仅公司网络」的人只能在公司网用。<b>请在公司里点下面按钮记录公司IP</b>（在外面点会记错）。
      </div>
      <div className="um-tool-row">
        <button type="button" className="btn-secondary" style={{ fontSize: 13, color: "#166534", borderColor: "#86efac" }} disabled={busy} onClick={() => void setOffice()}>
          📍 ตั้งเป็นเครือข่ายบริษัท · 把当前网络设为公司网络
        </button>
        <button type="button" className="btn-secondary" style={{ fontSize: 12, color: "#b91c1c", borderColor: "#fca5a5" }} disabled={busy} onClick={() => void clearOffice()}>
          🗑 ล้าง · 清空
        </button>
        <span style={{ fontSize: 12, color: "#334155", fontWeight: 600 }}>
          {networkQ.isSuccess ? `IP บริษัท·公司IP: ${ips.length ? ips.join(", ") : "(ยังไม่ตั้ง·未设置)"}` : ""}
        </span>
      </div>
    </div>
  );
}
