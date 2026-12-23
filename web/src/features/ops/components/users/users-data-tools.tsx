import { useRef, useState } from "react";
import { toast } from "sonner";
import * as XLSX from "xlsx";

import type { UsersActor } from "@/features/ops/lib/use-users-actor";
import { str, type Doc } from "@/features/ops/lib/ops-collections";
import { mergeIntoCollection } from "@/shared/services/staff-user.service";
import { storeBatch, storeList } from "@/shared/services/store.service";

interface UsersDataToolsProps {
  actor: UsersActor;
}

const DOC_PREFIX: Record<string, string> = { SO: "SO", SN: "SN", SX: "SX", SF: "SF", SS: "SS", SD: "SD", Stock: "STOCK" };

const BILL_ROUTES = [
  { re: /ptg/i, billingMethod: "ระบบGR+VRM", requiresGR: true, requiresCapex: false, requiresMail: false },
  { re: /minor/i, billingMethod: "วางบิลระบบCapex", requiresGR: false, requiresCapex: true, requiresMail: false },
  { re: /\bmk\b|central|crg|crc|cpn/i, billingMethod: "ต้องมีเอกสารตอบรับทางเมล", requiresGR: false, requiresCapex: false, requiresMail: true },
];
const BILL_ROUTE_DEFAULT = { billingMethod: "ทั่วไปรูป+ใบส่งมอบ+พีโอ", requiresGR: false, requiresCapex: false, requiresMail: false };

function billRoute(name: string) {
  const match = BILL_ROUTES.find((r) => r.re.test(name));
  if (!match) return { ...BILL_ROUTE_DEFAULT };
  const { billingMethod, requiresGR, requiresCapex, requiresMail } = match;
  return { billingMethod, requiresGR, requiresCapex, requiresMail };
}

/** Branch names that wrongly start with an SO number, with the cleaned value. */
function branchCleanList(projects: Doc[]) {
  return projects.flatMap((p) => {
    const cur = str(p.branch);
    const cleaned = cur.replace(/^SO\s*\d+\s*/i, "").trim();
    return cur && cleaned !== cur ? [{ id: String(p.id), doc: str(p.docNumber), cust: str(p.customer), cur, cleaned }] : [];
  });
}

const today = () => new Date().toISOString().slice(0, 10);

export function UsersDataTools({ actor }: UsersDataToolsProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [log, setLog] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      const message = (error as Error).message;
      setLog(`❌ ไม่สำเร็จ · 失败: ${message}`);
      toast.error(`ไม่สำเร็จ · 失败: ${message}`);
    } finally {
      setBusy(false);
    }
  }

  const adminOnly = () => {
    if (!actor.isAdmin) toast.error("เฉพาะผู้ดูแล · 仅管理员");
    return actor.isAdmin;
  };

const BIZ_STATUS_RE = /ติดตาม\s*PO|รอเตรียมเอกสาร|รอ\s*Capex|รอ\s*GR|รอ\s*Oracl|รอส่งขอ\s*GR/i;

function defaultDeptForStage(stageKey: string) {
  if (stageKey === "QT" || stageKey === "SO") return "ฝ่ายขาย";
  if (stageKey === "AI") return "ฝ่ายบัญชี";
  if (stageKey === "CAPEX") return "ฝ่ายจัดซื้อ";
  if (stageKey === "IV" || stageKey === "BI" || stageKey === "PAID") return "ฝ่ายบัญชี";
  return "";
}

function mapMasterRow(r: unknown[], actorName: string) {
  const g = (i: number) => String(r[i] == null ? "" : r[i]).trim();
  const num = (s: unknown) => {
    const n = Number(String(s == null ? "" : s).replace(/,/g, "").trim());
    return Number.isNaN(n) ? 0 : n;
  };
  const clean = (s: unknown) => String(s == null ? "" : s).split("//")[0].trim();

  const qt = g(3);
  const so = g(4);
  const iv = g(5);
  const bi = g(6);
  const re = g(7);
  const status = g(12);
  const rRaw = g(17);
  const phoneMatch = (rRaw.match(/[0-9][0-9\-\s().]{5,}/g) || []).join(" ").trim();
  const nameLeft = rRaw.replace(/[0-9][0-9\-\s().]{5,}/g, "").replace(/[/]+/g, " ").trim();
  const cmName = [g(16), nameLeft].filter(Boolean).join(" ").trim();
  const poNumber = g(14);

  let currentStage = "SO";
  let soReleased = false;
  let billingAccepted = false;
  let unknown = false;
  if (/รอแก้ไขงาน|รอติดตั้ง/.test(status)) {
    currentStage = "SO";
    soReleased = true;
  } else if (BIZ_STATUS_RE.test(status)) {
    currentStage = "SO";
  } else if (re) {
    currentStage = "PAID";
  } else if (bi) {
    currentStage = "BI";
    billingAccepted = true;
  } else if (iv) {
    currentStage = "IV";
    billingAccepted = true;
  } else {
    currentStage = "SO";
    unknown = true;
  }

  const order = ["QT", "SO", "IV", "BI", "PAID"] as const;
  const docBy: Record<string, string> = { QT: qt, SO: so, IV: iv, BI: bi, PAID: re };
  const curIdx = order.indexOf(currentStage as (typeof order)[number]);
  const stages: Record<string, unknown> = {};
  order.forEach((k, i) => {
    stages[k] = {
      docNumber: docBy[k] || "",
      owner: g(2),
      dept: defaultDeptForStage(k),
      status: i < curIdx ? "done" : i === curIdx ? "current" : "pending",
    };
  });
  const now = new Date().toISOString();
  return {
    unknown,
    statusRaw: status,
    data: {
      title: "",
      docNumber: so,
      year: g(0),
      month: g(1),
      customer: clean(r[8]),
      customerCode: g(24),
      group: g(9),
      branch: g(11),
      value: num(r[10]),
      primaryOwner: g(2),
      phone: "",
      cmPersonName: cmName,
      cmPersonPhone: phoneMatch,
      poNumber,
      poNeeded: Boolean(poNumber),
      hasPhoto: /มี/.test(g(20)),
      billingMethod: g(21),
      notes: [g(22), g(23)].filter(Boolean).join(" / "),
      currentStage,
      status: currentStage === "PAID" ? "paid" : "active",
      statusText: status,
      soReleased,
      billingAccepted,
      stages,
      billingNeeded: true,
      createdAt: now,
      createdBy: actorName || "import",
      updatedAt: now,
      updatedBy: actorName || "import",
      importedAt: now,
    },
  };
}

  async function runMasterImport(file: File) {
    if (!actor.isSuper) return void toast.error("เฉพาะเจ้าของระบบ (thanaporn) · 仅 thanaporn 本人可操作");
    setLog("อ่านไฟล์… · 读取文件…");
    const data = await file.arrayBuffer();
    const wb = XLSX.read(data, { type: "array", cellDates: true });
    const ws = wb.Sheets["รวม"] || wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: "" });
    const rows = aoa.slice(1).filter((r) => String(r[4] || "").trim() || String(r[8] || "").trim());
    const mapped = rows.map((r) => mapMasterRow(r, actor.name));
    const unknowns = mapped.filter((m) => m.unknown);
    const projects = await storeList("projects");

    if (
      !window.confirm(
        `⚠️ การกระทำเสี่ยงสูง! · 高危操作！\n\n将【清空删除】现有全部 ${projects.length} 条工单，再导入 ${mapped.length} 条。\nลบทั้งหมดแล้วกู้คืนไม่ได้ · 不可恢复！\n\n确定继续吗?`,
      )
    ) {
      setLog("ยกเลิก · 已取消");
      return;
    }

    const typed = window.prompt(
      `🔒 ยืนยันอีกครั้ง · 再次确认\n\n操作不可恢复。请输入大写 DELETE 确认清空全部 ${projects.length} 条工单：\n(输入其它内容 = 取消)`,
    );
    if ((typed || "").trim().toUpperCase() !== "DELETE") {
      setLog("ยกเลิก · 已取消(确认词不符)");
      toast("已取消 — 未输入 DELETE");
      return;
    }

    if (unknowns.length && !window.confirm(`有 ${unknowns.length} 条「สถานะ」无法归类，将默认放 SO(业务)。继续吗?`)) {
      setLog("ยกเลิก · 已取消");
      return;
    }

    const ids = projects.map((p) => String(p.id));
    for (let i = 0; i < ids.length; i += 400) {
      await storeBatch(
        "projects",
        ids.slice(i, i + 400).map((id) => ({ id, delete: true })),
      );
      setLog(`กำลังล้าง·清空中 ${Math.min(i + 400, ids.length)}/${ids.length}…`);
    }

    for (let i = 0; i < mapped.length; i += 400) {
      await storeBatch(
        "projects",
        mapped.slice(i, i + 400).map((m) => ({
          id: crypto.randomUUID(),
          data: m.data,
        })),
      );
      setLog(`กำลังนำเข้า·导入中 ${Math.min(i + 400, mapped.length)}/${mapped.length}…`);
    }

    const customers = await storeList("customers");
    const bmMap: Record<string, string> = {};
    mapped.forEach((m) => {
      const code = String(m.data.customerCode || "").trim();
      const bm = String(m.data.billingMethod || "").trim();
      if (code && bm) bmMap[code] = bm;
    });
    const custUpd = customers.filter((c) => bmMap[str(c.customerCode)] && str(c.billingMethod) !== bmMap[str(c.customerCode)]);
    await mergeIntoCollection(
      "customers",
      customers,
      custUpd.map((c) => ({ id: String(c.id), patch: { billingMethod: bmMap[str(c.customerCode)] } })),
      (done) => setLog(`อัปเดตวิธีวางบิลลูกค้า·更新客户放单方式 ${done}/${custUpd.length}…`),
    );

    actor.log("import", "project", `master x${mapped.length}`, `清空并导入 ${mapped.length} 条 + 更新客户放单方式 ${custUpd.length}`);
    setLog(`✅ เสร็จ · 完成！导入 ${mapped.length} 条，更新客户放单方式 ${custUpd.length} 个。`);
    toast.success(`นำเข้าเสร็จ·导入完成 ${mapped.length} 条`);
  }

  async function exportMaster() {
    if (!actor.isPaul) return void toast.error("เฉพาะ thanaporn / Paul · 仅 thanaporn 和 Paul 可备份导出");
    const projects = await storeList("projects");
    const header = [
      "ปี", "เดือน", "ผู้ดูแล", "เลขที่ใบเสนอราคา", "SO/SN Number", "เลขที่เอกสาร IV (1A2)", "เลขที่เอกสารBI",
      "เลขที่เอกสารRE", "ชื่อบริษัท", "Compamy Group", "AMT Pending", "ชื่อสาขา", "สถานะ", "PO", "PO Number",
      "วันที่ได้รับพีโอ", "ชื่อCM", "ช่องทางติดต่อCM", "Cm", "วันที่ได้รับลายเซ็นCM", "รูปถ่าย", "ระบบการวางบิล",
      "หมายเหตุ", "หมายเหตุเจซซี่", "รหัสลูกค้า", "แหล่งข้อมูล", "ยอดคงค้างล่าสุด(ระบบ)", "สถานะรายงานใหม่", "🏷 แบรนด์ Brand",
    ];
    type StageMap = Record<string, { docNumber?: unknown; amount?: unknown; repairType?: unknown; pending?: unknown; settleAtPay?: unknown } | undefined>;
    const computeRemaining = (p: Doc) => {
      const stages = (p.stages as StageMap | undefined) ?? {};
      const so = Number(p.value) || 0;
      const srPending = Boolean(stages.SR?.pending || stages.SR?.settleAtPay);
      const drPending = Boolean(stages.DR?.pending || stages.DR?.settleAtPay);
      const sr = p.srNeeded && !srPending ? Number(stages.SR?.amount) || 0 : 0;
      const dr = p.drNeeded && !drPending ? Number(stages.DR?.amount) || 0 : 0;
      const sx = p.sxNeeded && stages.SX?.repairType === "paid" ? Number(stages.SX?.amount) || 0 : 0;
      return so - sr + dr + sx;
    };
    const rows = projects.map((p) => {
      const stages = (p.stages as StageMap | undefined) ?? {};
      return [
        p.year ?? "",
        p.month ?? "",
        p.primaryOwner ?? "",
        stages.QT?.docNumber ?? "",
        p.docNumber || stages.SO?.docNumber || "",
        stages.IV?.docNumber ?? "",
        stages.BI?.docNumber ?? "",
        stages.PAID?.docNumber ?? "",
        p.customer ?? "",
        p.group ?? "",
        Number(p.value) || 0,
        p.branch ?? "",
        p.statusText ?? "",
        p.poNumber ? "มี" : "",
        p.poNumber ?? "",
        "",
        p.cmPersonName ?? "",
        p.cmPersonPhone ?? "",
        "",
        "",
        p.hasPhoto ? "มี" : "",
        p.billingMethod ?? "",
        p.notes ?? "",
        "",
        p.customerCode ?? "",
        "",
        computeRemaining(p),
        p.closeStatus ?? "",
        p.brandTag ?? "",
      ];
    });
    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "รวม");
    XLSX.writeFile(wb, `HONGTA_export_${today()}.xlsx`);
    toast.success("ส่งออกแล้ว · 已导出");
  }

  async function batchBillRoute() {
    if (!adminOnly()) return;
    const [customers, groups] = await Promise.all([storeList("customers"), storeList("groups")]);
    const targets = customers.filter((c) => str(c.group));
    if (!targets.length) return void toast.error("ไม่มีลูกค้าที่มีกลุ่ม · 没有有组别的客户");
    const groupName = (c: Doc) => {
      const value = str(c.group);
      const g = groups.find((x) => x.groupCode === value || x.id === value || x.groupName === value);
      return str(g?.groupName) || value;
    };
    const tally: Record<string, number> = {};
    targets.forEach((c) => {
      const method = billRoute(groupName(c)).billingMethod;
      tally[method] = (tally[method] || 0) + 1;
    });
    const lines = Object.entries(tally).map(([k, v]) => `  • ${k} : ${v} 个`).join("\n");
    if (!window.confirm(`จะอัปเดตวิธีวางบิลตามกลุ่ม ${targets.length} ราย · 将按组别更新 ${targets.length} 个客户的放单方式:\n${lines}\n\n(并同步设置对应组别) 确定吗?`)) {
      return setLog("ยกเลิกแล้ว · 已取消");
    }
    await mergeIntoCollection(
      "customers",
      customers,
      targets.map((c) => ({ id: String(c.id), patch: billRoute(groupName(c)) })),
      (done) => setLog(`กำลังอัปเดตลูกค้า·更新客户 ${done}/${targets.length}…`),
    );
    const matched = groups.filter((g) => BILL_ROUTES.some((r) => r.re.test(str(g.groupName || g.groupCode))));
    await mergeIntoCollection(
      "groups",
      groups,
      matched.map((g) => ({ id: String(g.id), patch: billRoute(str(g.groupName || g.groupCode)) })),
    );
    setLog(`✅ เสร็จ · 完成！更新 ${targets.length} 个客户 + ${matched.length} 个组别的放单方式。`);
    toast.success(`✓ ตั้งค่าเสร็จ ${targets.length} ราย · 批量设置完成 ${targets.length} 个客户`);
    actor.log("update", "customer", `bill-route x${targets.length}`, "批量设置放单方式(按组)");
  }

  async function fixPrefix() {
    if (!adminOnly()) return;
    const projects = await storeList("projects");
    const hasPrefix = (s: string) => /^(QT|STOCK|SO|SN|SX|SF|SS)\s*\d/i.test(s);
    const updates = projects.flatMap((p) => {
      const patch: Record<string, unknown> = {};
      const so = str(p.docNumber);
      if (so && !hasPrefix(so)) patch.docNumber = (DOC_PREFIX[str(p.orderType)] || "SO") + so;
      const qt = str((p.stages as { QT?: { docNumber?: unknown } } | undefined)?.QT?.docNumber);
      if (qt && !hasPrefix(qt)) patch.stages = { QT: { docNumber: `QT${qt}` } };
      return Object.keys(patch).length ? [{ id: String(p.id), patch }] : [];
    });
    if (!updates.length) return void toast.success("✅ 没有需要补前缀的单 · ไม่มีที่ต้องแก้");
    const sample = updates
      .slice(0, 5)
      .map((u) => String(u.patch.docNumber || (u.patch.stages as { QT: { docNumber: string } } | undefined)?.QT.docNumber || ""))
      .join("、");
    if (!window.confirm(`จะเติม prefix เลขเอกสาร (QT/SO ฯลฯ) ${updates.length} ใบ · 将给 ${updates.length} 张单的单号补上前缀(QT/SO 等)。\n例如: ${sample}…\n\n确定吗?`)) return;
    await mergeIntoCollection("projects", projects, updates);
    toast.success(`✅ เติม prefix แล้ว ${updates.length} ใบ · 已补 ${updates.length} 张单的单号前缀`);
    actor.log("update", "project", `prefix x${updates.length}`, "补全单号前缀");
  }

  async function branchPreview() {
    if (!adminOnly()) return;
    const list = branchCleanList(await storeList("projects"));
    if (!list.length) return void toast.success("✅ 没有分店带 SO 号的单 · ไม่มีที่ต้องแก้");
    const ws = XLSX.utils.aoa_to_sheet([
      ["SO号", "客户", "当前分店(现)", "清理后分店(将改成)"],
      ...list.map((x) => [x.doc, x.cust, x.cur, x.cleaned]),
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "分店去SO预览");
    XLSX.writeFile(wb, `分店去SO号_预览_${list.length}单_${today()}.xlsx`);
    toast.success(`📤 ส่งออกพรีวิวแล้ว ${list.length} ใบ เช็คแล้วค่อยกด【ล้างจริง】 · 已导出预览: ${list.length} 张单。检查无误后点【执行清理】`);
  }

  async function branchRun() {
    if (!adminOnly()) return;
    const projects = await storeList("projects");
    const list = branchCleanList(projects);
    if (!list.length) return void toast.success("✅ 没有需要清理的 · ไม่มีที่ต้องแก้");
    if (!window.confirm(`จะล้างชื่อสาขา ${list.length} ใบ (ตัดเลข SO ข้างหน้าออก) · 将清理 ${list.length} 张单的分店(去掉前面 SO 号)。\n例如: "${list[0].cur}" → "${list[0].cleaned}"\n\n建议先点【预览导出】检查过。\n确定执行吗?`)) return;
    await mergeIntoCollection("projects", projects, list.map((x) => ({ id: x.id, patch: { branch: x.cleaned } })));
    toast.success(`✅ ล้างสาขาแล้ว ${list.length} ใบ · 已清理 ${list.length} 张单的分店`);
    actor.log("update", "project", `branch x${list.length}`, "分店去SO号");
  }

  const tool = (label: string, onClick: () => void, color?: string, borderColor?: string) => (
    <button type="button" className="btn-secondary" style={{ fontSize: 13, color, borderColor }} disabled={busy} onClick={onClick}>
      {label}
    </button>
  );

  return (
    <>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>🗂️ เครื่องมือข้อมูล (ผู้ดูแล) · 数据工具(管理员)</div>
      <div className="um-tool-row">
        <input ref={fileRef} type="file" accept=".xlsx,.xls" style={{ fontSize: 12 }} />
        {actor.isSuper ? (
          <button
            type="button"
            className="btn-danger"
            style={{ fontSize: 13 }}
            disabled={busy}
            onClick={() => {
              const file = fileRef.current?.files?.[0];
              if (!file) return void toast.error("เลือกไฟล์ก่อน · 请先选文件");
              void run(() => runMasterImport(file));
            }}
          >
            📥 ล้างทั้งหมด+นำเข้า · 清空并导入(我的格式)
          </button>
        ) : null}
        {actor.isPaul ? tool("📤 ส่งออก · 一键导出(我的格式)", () => void run(exportMaster)) : null}
        {tool("🧾 ตั้งวิธีวางบิลเป็นชุด(ตามกลุ่ม) · 批量设置放单方式(按组)", () => void run(batchBillRoute), "#0369a1", "#7dd3fc")}
        {tool("🔤 เติมคำนำหน้าเลขเอกสาร(QT/SO…) · 补全单号前缀(QT/SO…)", () => void run(fixPrefix), "#7c3aed", "#c4b5fd")}
        {tool("🧹 ลบเลข SO ของสาขา·พรีวิวส่งออก · 分店去SO号·预览导出", () => void run(branchPreview), "#0369a1", "#7dd3fc")}
        {tool("🧹 ลบเลข SO ของสาขา·ล้างจริง · 分店去SO号·执行清理", () => void run(branchRun), "#b45309", "#fcd34d")}
      </div>
      <div style={{ fontSize: 11, color: "#9a3412", marginTop: 6 }}>⚠️ "清空并导入" 会先删除现有全部工单再导入，不可恢复 · จะลบงานทั้งหมดก่อนนำเข้า</div>
      <div style={{ fontSize: 12, color: "#334155", marginTop: 8, fontWeight: 600 }}>{log}</div>
    </>
  );
}
