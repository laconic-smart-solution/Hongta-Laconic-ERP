import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import type { GroupRow } from "@/features/ops/lib/ops-collections";

const GROUP_COLORS = [
  { value: "#fef3c7", original: "🟡 เหลือง · 黄", th: "🟡 เหลือง", zh: "🟡 黄", en: "🟡 Yellow" },
  { value: "#dbeafe", original: "🔵 ฟ้า · 蓝", th: "🔵 ฟ้า", zh: "🔵 蓝", en: "🔵 Blue" },
  { value: "#dcfce7", original: "🟢 เขียว · 绿", th: "🟢 เขียว", zh: "🟢 绿", en: "🟢 Green" },
  { value: "#fce7f3", original: "💗 ชมพู · 粉", th: "💗 ชมพู", zh: "💗 粉", en: "💗 Pink" },
  { value: "#ede9fe", original: "🟣 ม่วง · 紫", th: "🟣 ม่วง", zh: "🟣 紫", en: "🟣 Purple" },
  { value: "#fee4e2", original: "🔴 แดงอ่อน · 浅红", th: "🔴 แดงอ่อน", zh: "🔴 浅红", en: "🔴 Light Red" },
  { value: "#e0f2fe", original: "💧 ฟ้าใส · 浅蓝", th: "💧 ฟ้าใส", zh: "💧 浅蓝", en: "💧 Sky Blue" },
  { value: "#f3f4f6", original: "⚪ เทา · 灰", th: "⚪ เทา", zh: "⚪ 灰", en: "⚪ Gray" },
] as const;

const GROUP_COPY = {
  original: {
    addTitle: "เพิ่มกลุ่มใหม่",
    addTitleZh: "添加组别",
    editTitle: "แก้ไขกลุ่ม",
    editTitleZh: "编辑组别",
    code: "รหัสกลุ่ม · 组别编号",
    codePh: "เช่น central / ptg / general · 例如",
    color: "สี (สำหรับ tag) · 颜色(标签用)",
    name: "ชื่อกลุ่ม · 组别名称",
    namePh: "เช่น เซ็นทรัลกรุ๊ป · 例如",
    desc: "คำอธิบาย · 说明",
    descPh: "คำอธิบายสั้น ๆ · 简短说明",
    note: "หมายเหตุ · 备注",
    notePh: "หมายเหตุเพิ่มเติม · 补充备注",
    specials: "ขั้นตอนพิเศษของกลุ่ม 组别特殊流程",
    capexPre: "ลูกค้าในกลุ่มนี้ทุกคนต้องทำขั้น",
    capexBold: "Capex",
    capexPost: "(งบลงทุน) · 本组客户都需 Capex(投资预算)",
    grPre: "ลูกค้าในกลุ่มนี้ทุกคนต้องทำขั้น",
    grBold: "GR",
    grPost: "(ใบรับสินค้า) · 本组客户都需 GR(收货单)",
    mailPre: "ต้องทำขั้นพิเศษ",
    mailBold: "Mail",
    mailPost: "(ส่งเมลก่อนเปิด IV/วางบิล เช่น Central, CRG, MK) · 开账单前需走 Mail 流程",
    poPre: "ลูกค้าในกลุ่มนี้ต้องมี",
    poBold: "PO",
    poPost: "ตอนเปิด SO (เช่น PTG) · 本组客户开 SO 时需提供 PO(如 PTG)",
    ccLabel: "📧 CC อีเมลวางบิล (กลุ่มนี้) · 放单邮件抄送名单",
    ccHint: "(1 บรรทัด/1 อีเมล หรือคั่นด้วย , — ทุกฉบับ CC หัวหน้าให้อัตโนมัติอยู่แล้ว · 一行一个邮箱，老板邮箱已自动加)",
    banner: "✓ ติ๊กแล้วกดบันทึก → ระบบจะอัปเดตให้ลูกค้าทุกคนในกลุ่มอัตโนมัติ · 勾选后保存，系统会自动更新本组全部客户",
    deleteBtn: "ลบกลุ่ม · 删除",
    cancelBtn: "ยกเลิก · 取消",
    saveBtn: "บันทึก · 保存",
  },
  th: {
    addTitle: "เพิ่มกลุ่มใหม่",
    addTitleZh: "",
    editTitle: "แก้ไขกลุ่ม",
    editTitleZh: "",
    code: "รหัสกลุ่ม",
    codePh: "เช่น central / ptg / general",
    color: "สี (สำหรับ tag)",
    name: "ชื่อกลุ่ม",
    namePh: "เช่น เซ็นทรัลกรุ๊ป",
    desc: "คำอธิบาย",
    descPh: "คำอธิบายสั้น ๆ",
    note: "หมายเหตุ",
    notePh: "หมายเหตุเพิ่มเติม",
    specials: "ขั้นตอนพิเศษของกลุ่ม",
    capexPre: "ลูกค้าในกลุ่มนี้ทุกคนต้องทำขั้น",
    capexBold: "Capex",
    capexPost: "(งบลงทุน)",
    grPre: "ลูกค้าในกลุ่มนี้ทุกคนต้องทำขั้น",
    grBold: "GR",
    grPost: "(ใบรับสินค้า)",
    mailPre: "ต้องทำขั้นพิเศษ",
    mailBold: "Mail",
    mailPost: "(ส่งเมลก่อนเปิด IV/วางบิล เช่น Central, CRG, MK)",
    poPre: "ลูกค้าในกลุ่มนี้ต้องมี",
    poBold: "PO",
    poPost: "ตอนเปิด SO (เช่น PTG)",
    ccLabel: "📧 CC อีเมลวางบิล (กลุ่มนี้)",
    ccHint: "(1 บรรทัด/1 อีเมล หรือคั่นด้วย , — ทุกฉบับ CC หัวหน้าให้อัตโนมัติ)",
    banner: "✓ ติ๊กแล้วกดบันทึก → ระบบจะอัปเดตให้ลูกค้าทุกคนในกลุ่มอัตโนมัติ",
    deleteBtn: "ลบกลุ่ม",
    cancelBtn: "ยกเลิก",
    saveBtn: "บันทึก",
  },
  zh: {
    addTitle: "添加组别",
    addTitleZh: "",
    editTitle: "编辑组别",
    editTitleZh: "",
    code: "组别编号",
    codePh: "例如 central / ptg / general",
    color: "颜色(标签用)",
    name: "组别名称",
    namePh: "例如 Central Group",
    desc: "说明",
    descPh: "简短说明",
    note: "备注",
    notePh: "补充备注",
    specials: "组别特殊流程",
    capexPre: "本组客户都需",
    capexBold: "Capex",
    capexPost: "(投资预算)",
    grPre: "本组客户都需",
    grBold: "GR",
    grPost: "(收货单)",
    mailPre: "开账单前需走",
    mailBold: "Mail",
    mailPost: "流程 (如 Central, CRG, MK)",
    poPre: "本组客户开 SO 时需提供",
    poBold: "PO",
    poPost: "(如 PTG)",
    ccLabel: "📧 放单邮件抄送名单",
    ccHint: "(一行一个邮箱或逗号分隔 — 老板邮箱已自动抄送)",
    banner: "✓ 勾选后保存 → 系统会自动更新本组全部客户",
    deleteBtn: "删除组别",
    cancelBtn: "取消",
    saveBtn: "保存",
  },
  en: {
    addTitle: "Add a new group",
    addTitleZh: "",
    editTitle: "Edit group",
    editTitleZh: "",
    code: "Group code",
    codePh: "For example, central / ptg / general",
    color: "Color (for tags)",
    name: "Group Name",
    namePh: "For example, Central Group.",
    desc: "Description",
    descPh: "Brief description",
    note: "Note",
    notePh: "Additional notes",
    specials: "GROUP SPECIAL PROCEDURES",
    capexPre: "All customers in this group must complete the following steps:",
    capexBold: "Capex",
    capexPost: "(Investment budget)",
    grPre: "All customers in this group must complete the following steps:",
    grBold: "GR",
    grPost: "(Goods receipt)",
    mailPre: "Special steps are required:",
    mailBold: "Mail",
    mailPost: "(Send email before opening IV/billing, e.g. Central, CRG, MK)",
    poPre: "Customers in this group must have:",
    poBold: "PO",
    poPost: "(Opening SO, e.g. PTG)",
    ccLabel: "📧 CC billing emails (this group)",
    ccHint: "(1 line/1 email or separated by commas — CC the supervisor automatically for every email)",
    banner: "✓ Check the box and press save → The system will automatically update for all customers in the group.",
    deleteBtn: "Delete group",
    cancelBtn: "Cancel",
    saveBtn: "Save",
  },
} as const;

type Group = GroupRow;

interface GroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: Group | null;
  inUse: number;
  saving?: boolean;
  onSave: (input: {
    id?: string;
    code: string;
    name: string;
    description: string;
    notes: string;
    color: string;
    requiresCapex: boolean;
    requiresGR: boolean;
    requiresMail: boolean;
    requiresPO: boolean;
    billCcEmails: string[];
  }) => void;
  onDelete?: (id: string) => void;
}

export function GroupDialog({ open, onOpenChange, row, inUse, saving, onSave, onDelete }: GroupDialogProps) {
  const { t, i18n } = useTranslation("ops");
  const lang = (i18n.language in GROUP_COPY ? i18n.language : "original") as keyof typeof GROUP_COPY;
  const copy = GROUP_COPY[lang];

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [color, setColor] = useState("#fef3c7");
  const [requiresCapex, setRequiresCapex] = useState(false);
  const [requiresGR, setRequiresGR] = useState(false);
  const [requiresMail, setRequiresMail] = useState(false);
  const [requiresPO, setRequiresPO] = useState(false);
  const [billCc, setBillCc] = useState("");

  useEffect(() => {
    if (!open) return;
    setCode(row?.code ?? "");
    setName(row?.name ?? "");
    setDescription(row?.description ?? "");
    setNotes(row?.notes ?? "");
    setColor(row?.color || "#fef3c7");
    setRequiresCapex(Boolean(row?.requiresCapex));
    setRequiresGR(Boolean(row?.requiresGR));
    setRequiresMail(Boolean(row?.requiresMail));
    setRequiresPO(Boolean(row?.requiresPO));
    setBillCc((row?.billCcEmails ?? []).join("\n"));
  }, [open, row]);

  const hasCustomColor = Boolean(color && !GROUP_COLORS.some((c) => c.value.toLowerCase() === color.toLowerCase()));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="ops-dialog group-dialog max-h-[90vh] overflow-y-auto">
        <DialogTitle>
          {row ? copy.editTitle : copy.addTitle}{" "}
          {(row ? copy.editTitleZh : copy.addTitleZh) ? (
            <span className="text-[0.82em] font-medium text-muted-foreground">
              {row ? copy.editTitleZh : copy.addTitleZh}
            </span>
          ) : null}
        </DialogTitle>
        <DialogDescription className="sr-only">{t("grp.sub")}</DialogDescription>
        <form
          className="mt-2"
          onSubmit={(event) => {
            event.preventDefault();
            onSave({
              id: row?.id,
              code: code.trim(),
              name: name.trim(),
              description: description.trim(),
              notes: notes.trim(),
              color,
              requiresCapex,
              requiresGR,
              requiresMail,
              requiresPO,
              billCcEmails: billCc.split(/[\n,; ]+/).map((item) => item.trim()).filter(Boolean),
            });
          }}
        >
          <div className="form-row two-cols">
            <div>
              <label>{copy.code} <span className="text-destructive">*</span></label>
              <Input value={code} onChange={(event) => setCode(event.target.value)} placeholder={copy.codePh} disabled={Boolean(row)} />
            </div>
            <div>
              <label>{copy.color}</label>
              <select className={`${FILTER_SELECT_CLASS} w-full`} value={color} onChange={(event) => setColor(event.target.value)}>
                {hasCustomColor ? <option value={color} hidden /> : null}
                {GROUP_COLORS.map((c) => (
                  <option key={c.value} value={c.value}>{c[lang]}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-row">
            <label>{copy.name} <span className="text-destructive">*</span></label>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={copy.namePh} />
          </div>
          <div className="form-row">
            <label>{copy.desc}</label>
            <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={copy.descPh} />
          </div>
          <div className="form-row">
            <label>{copy.note}</label>
            <textarea
              rows={2}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-y"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={copy.notePh}
            />
          </div>
          <div className="section-title" style={{ color: "var(--primary)" }}>{copy.specials}</div>
          <div className="mb-3 flex flex-col gap-2">
            <label className="chk !items-start">
              <input type="checkbox" className="mt-1" checked={requiresCapex} onChange={(event) => setRequiresCapex(event.target.checked)} />
              <span>💰 {copy.capexPre} <b>{copy.capexBold}</b> {copy.capexPost}</span>
            </label>
            <label className="chk !items-start">
              <input type="checkbox" className="mt-1" checked={requiresGR} onChange={(event) => setRequiresGR(event.target.checked)} />
              <span>📦 {copy.grPre} <b>{copy.grBold}</b> {copy.grPost}</span>
            </label>
            <label className="chk !items-start">
              <input type="checkbox" className="mt-1" checked={requiresMail} onChange={(event) => setRequiresMail(event.target.checked)} />
              <span>✉️ {copy.mailPre} <b>{copy.mailBold}</b> {copy.mailPost}</span>
            </label>
            <label className="chk !items-start">
              <input type="checkbox" className="mt-1" checked={requiresPO} onChange={(event) => setRequiresPO(event.target.checked)} />
              <span>📄 {copy.poPre} <b>{copy.poBold}</b> {copy.poPost}</span>
            </label>
          </div>
          <div className="form-row">
            <label>
              {copy.ccLabel}{" "}
              <span className="text-[10.5px] font-normal text-muted-foreground">
                {copy.ccHint}
              </span>
            </label>
            <textarea
              rows={3}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-y"
              value={billCc}
              onChange={(event) => setBillCc(event.target.value)}
              placeholder={"chitlada.su@pt.co.th\npabhapat.pi@pt.co.th\n..."}
            />
          </div>
          <div className="group-special-note">
            {copy.banner}
          </div>
          <div className={`mt-4 flex flex-wrap items-center gap-2 ${row && onDelete ? "justify-between" : "justify-start"}`}>
            {row && onDelete ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  const message = inUse > 0 ? t("grp.confirm_delete_inuse", { count: inUse }) : t("grp.confirm_delete");
                  if (window.confirm(message)) onDelete(row.id);
                }}
              >
                {copy.deleteBtn}
              </Button>
            ) : null}
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {copy.cancelBtn}
              </Button>
              <Button type="submit" disabled={saving} className="btn-primary">
                {copy.saveBtn}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
