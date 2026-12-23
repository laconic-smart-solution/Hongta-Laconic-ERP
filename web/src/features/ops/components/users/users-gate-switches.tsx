import { toast } from "sonner";

import type { UsersActor } from "@/features/ops/lib/use-users-actor";
import { useGates, useSetGate, type GateId } from "@/shared/queries/staff-user.query";

interface UsersGateSwitchesProps {
  actor: UsersActor;
}

interface GateState {
  label: string;
  button: string;
}

interface GateConfig {
  id: GateId;
  title: string;
  hint: string;
  /** Locks turn the box and button red when closed; features turn them green when on. */
  tone: { background: string; border: string; text: string; buttonOn: string; buttonOff: string };
  on: GateState & { confirm: string; done: string };
  off: GateState & { confirm: string; done: string };
}

const GREEN = "#16a34a";
const RED = "#dc2626";
const OPEN_GREEN = { background: "#f0fdf4", border: "#86efac", text: "#166534", buttonOn: RED, buttonOff: GREEN };
const TEAL = { background: "#f0fdfa", border: "#5eead4", text: "#0d9488", buttonOn: RED, buttonOff: GREEN };
const LOCK_RED = { background: "#fef2f2", border: "#fca5a5", text: "#b91c1c", buttonOn: GREEN, buttonOff: RED };

// `confirm` and `done` describe the switch towards that state.
const GATES: GateConfig[] = [
  {
    id: "openGate",
    title: "🚦 开单管控 · ล็อกเปิดงาน (SO/SN)",
    hint: "开启后:没PO、没(签回报价单+押金)的销售单(SO/SN)要走特殊通道等你审批",
    tone: OPEN_GREEN,
    on: { label: "✅ 已开启·เปิดอยู่", button: "关闭·ปิด", confirm: "确定【开启】开单管控吗?\n开启后:没PO、也没(签回报价单+押金)的 SO/SN 都要走特殊通道等你审批。", done: "✅ 开单管控已开启" },
    off: { label: "⚪ 已关闭·ปิดอยู่", button: "开启·เปิด", confirm: "确定【关闭】开单管控吗?恢复自由开单。", done: "开单管控已关闭" },
  },
  {
    id: "ownerLock",
    title: "🔒 负责人改动锁 · ล็อกเปลี่ยนผู้รับผิดชอบ",
    hint: "锁上后:业务员只能改「没负责人 / 负责人已离职」的单,有在职负责人的只有你能改",
    tone: LOCK_RED,
    on: { label: "🔒 已锁·ล็อกอยู่", button: "打开·เปิด", confirm: "确定【锁上】负责人改动吗?\n锁上后:业务员只能改「没负责人」或「负责人已离职」的单,有在职负责人的只有你能改。", done: "🔒 负责人改动已锁上" },
    off: { label: "🔓 已打开·เปิดให้แก้อยู่", button: "锁上·ล็อก", confirm: "确定【打开】负责人改动吗?\n打开后:有权限的业务员可以自由改任何单的负责人。", done: "🔓 负责人改动已打开(自由改)" },
  },
  {
    id: "variationLock",
    title: "🧩 增减项目超期锁 · ล็อกงานเพิ่ม/ลดเกินกำหนด",
    hint: "开启后:业务员安装完成后3个工作日内没补齐增减项目价格 → 不能开新SO(补齐自动解锁)",
    tone: TEAL,
    on: { label: "🔒 已开启·เปิดอยู่", button: "关闭·ปิด", confirm: "确定【开启】增减项目超期锁?\n业务员安装后3工作日没补价 → 不能开新SO", done: "🔒 已开启增减项目锁" },
    off: { label: "⚪ 已关闭·ปิดอยู่", button: "开启·เปิด", confirm: "确定【关闭】增减项目超期锁?", done: "🔓 已关闭增减项目锁" },
  },
  {
    id: "designGate",
    title: "📐 没设计图不让开SO · ไม่มีแบบห้ามเปิด SO",
    hint: "开启后:SO/SN 没在文件中心上传「设计图」→ 不能开SO(要生产的单)",
    tone: LOCK_RED,
    on: { label: "🔒 已锁·ล็อกอยู่", button: "关闭·ปิด", confirm: "确定【开启】没上传设计图不让开SO?\n(要安装/生产的SO必须先在文件中心传设计图)", done: "🔒 已开启: 没设计图不让开SO" },
    off: { label: "⚪ 已关闭·ปิดอยู่", button: "锁上·ล็อก", confirm: "确定【关闭】设计图锁?\n关闭后没设计图也能开SO", done: "🔓 已关闭设计图锁" },
  },
  {
    id: "prodPayLock",
    title: "💸 采购付款锁(生产完成号) · ล็อกจ่ายค่าช่าง",
    hint: "开启后:缺生产完成号(且非跳过生产) 或 业务没点「交采购付款」→ 采购不能交会计。现在关着=只显示不挡,方便你先测",
    tone: TEAL,
    on: { label: "🔒 已锁·ล็อกอยู่", button: "关闭·ปิด", confirm: "确定【开启】采购付款硬锁?\n缺生产完成号 / 业务没确认交采购 → 挡住不让付", done: "🔒 已开启采购付款锁" },
    off: { label: "🧪 测试中·ยังไม่ล็อก", button: "开启·เปิด", confirm: "确定【关闭】采购付款锁?\n(测试用, 缺号也能照付)", done: "🔓 已关闭(测试模式)" },
  },
  {
    id: "rushGate",
    title: "⚡ 加急没批准不能送生产 · ด่วนต้องอนุมัติก่อนส่งผลิต",
    hint: "开启后:加急单(业务勾+系统自动检测工期紧)没经 แน็ค 批准 → 不能送生产;批了才放行",
    tone: LOCK_RED,
    on: { label: "🔒 已锁·ล็อกอยู่", button: "关闭·ปิด", confirm: "确定【开启】加急管控?\n加急单(手动+自动检测)没经 แน็ค 批准 → 不能送生产", done: "🔒 已开启: 加急没批准不能送生产" },
    off: { label: "⚪ 已关闭·ปิดอยู่", button: "锁上·ล็อก", confirm: "确定【关闭】加急管控?\n关闭后加急没批准也能送生产", done: "🔓 已关闭加急管控" },
  },
];

export function UsersGateSwitches({ actor }: UsersGateSwitchesProps) {
  const gatesQ = useGates();
  const setGate = useSetGate();
  const values = gatesQ.data;
  if (!values) return null;

  async function onToggle(gate: GateConfig, enabled: boolean) {
    if (!actor.canToggleGates) return void toast.error("仅老板可开关");
    const target = enabled ? gate.on : gate.off;
    if (!window.confirm(target.confirm)) return;
    try {
      await setGate.mutateAsync({ id: gate.id, enabled, by: actor.name });
      toast.success(target.done);
    } catch (error) {
      toast.error(`失败: ${(error as Error).message}`);
    }
  }

  return (
    <>
      {GATES.map((gate) => {
        const on = values[gate.id];
        const state = on ? gate.on : gate.off;
        return (
          <div key={gate.id} className="um-gate" style={{ background: on ? gate.tone.background : "#f8fafc", borderColor: on ? gate.tone.border : "#e2e8f0" }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: "#0f172a" }}>{gate.title}</span>
            <span style={{ fontSize: 12, fontWeight: 800, color: on ? gate.tone.text : "#94a3b8" }}>{state.label}</span>
            <button
              type="button"
              style={{ fontSize: 12, fontWeight: 800, padding: "5px 16px", borderRadius: 8, border: "none", background: on ? gate.tone.buttonOn : gate.tone.buttonOff, color: "#fff" }}
              disabled={setGate.isPending}
              onClick={() => void onToggle(gate, !on)}
            >
              {state.button}
            </button>
            <span style={{ fontSize: 11, color: "#64748b" }}>{gate.hint}</span>
          </div>
        );
      })}
    </>
  );
}
