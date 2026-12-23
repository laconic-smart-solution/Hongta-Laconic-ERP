import { useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { toast } from "sonner";

import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { paidWithWht, type TrackerPayment, type TrackerStatus } from "@/util/tracker-job";

interface PaymentRow extends TrackerPayment {
  id: string;
}

interface JobStagesSectionProps {
  tracker?: TrackerStatus;
}

function newRowId() {
  return `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function emptyPaymentRow(): PaymentRow {
  return {
    id: newRowId(),
    date: "",
    received: 0,
    wht3: false,
    wht: 0,
    fee: 0,
    reNo: "",
    whtNo: "",
  };
}

/** Testing `📑 รายละเอียดแต่ละขั้นตอน 各阶段详情`: Accounting accept, AI deposit, IV, BI, and RE payment table. */
export function JobStagesSection({ tracker }: JobStagesSectionProps) {
  const { register, setValue, watch } = useFormContext<JobFormValues>();

  const amount = Number(watch("amount")) || 0;
  const optAi = watch("optAi");
  const optSr = watch("optSr");
  const optDr = watch("optDr");
  const aiAmount = Number(watch("aiAmount")) || 0;
  const ivNo = watch("ivNo");
  const biNo = watch("biNo");
  const reNo = watch("reNo");
  const ivAmount = Number(watch("ivAmount")) || 0;
  const biAmount = Number(watch("biAmount")) || 0;
  const reAmount = Number(watch("reAmount")) || 0;
  const rePaid = Number(watch("rePaid")) || 0;
  const reDate = watch("reDate");

  const [acctAccepted, setAcctAccepted] = useState(tracker?.accepted ?? false);
  const [biDueDate, setBiDueDate] = useState(tracker?.biDueDate ?? "");
  const [payments, setPayments] = useState<PaymentRow[]>(() =>
    tracker?.payments.length ? tracker.payments.map((row) => ({ ...row, id: newRowId() })) : [emptyPaymentRow()],
  );

  useEffect(() => {
    if (rePaid > 0 && payments.length === 1 && !payments[0].received && !payments[0].reNo) {
      setPayments([{ ...payments[0], date: reDate || "", received: rePaid, reNo: reNo || "" }]);
    }
  }, [rePaid, reDate, reNo, payments]);

  const reTarget = reAmount || Math.max(0, amount - aiAmount);
  const totalReceived = payments.reduce((sum, r) => sum + (Number(r.received) || 0), 0);
  const totalWht = payments.reduce((sum, r) => sum + (Number(r.wht) || 0), 0);
  const totalPaid = Math.round(paidWithWht(totalReceived, totalWht, reTarget) * 100) / 100;
  const remaining = Math.max(0, Math.round((reTarget - totalPaid) * 100) / 100);

  const preVat = (incl: number) => Math.round((incl / 1.07) * 100) / 100;
  const vatOf = (incl: number) => Math.round((incl - preVat(incl)) * 100) / 100;

  function updatePayment(id: string, patch: Partial<PaymentRow>) {
    setPayments((prev) => {
      const next = prev.map((row) => {
        if (row.id !== id) return row;
        const merged = { ...row, ...patch };
        if (patch.wht3 !== undefined && patch.wht3) {
          merged.wht = Math.round(preVat(merged.received || amount) * 0.03 * 100) / 100;
        }
        return merged;
      });
      const sum = next.reduce((s, r) => s + (Number(r.received) || 0), 0);
      setValue("rePaid", sum);
      return next;
    });
  }

  return (
    <section className="jd-card flex flex-col gap-3">
      <div className="jd-card-h">
        <span className="jd-ic">📑</span> รายละเอียดแต่ละขั้นตอน <span className="zh-inline">各阶段详情</span>
      </div>

      {/* 📥 บัญชีรับเรื่องวางบิล */}
      <div className="rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] p-3">
        <div className="mb-1.5 text-[12.5px] font-bold text-[#1e3a8a]">
          📥 บัญชีรับเรื่องวางบิล · 会计接受放单{" "}
          <span className="font-normal text-[#64748b]">(รับก่อนถึงเปิด IV · 接受后才开 IV)</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAcctAccepted((v) => !v)}
            className="cursor-pointer rounded-md bg-[#2563eb] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#1d4ed8]"
          >
            📥 รับเรื่อง (เอกสารครบ) · 接受放单
          </button>
          <span className="text-[12px] font-semibold text-[#64748b]">
            {acctAccepted ? "✅ รับเรื่องแล้ว · 已接受" : "ยังไม่รับเรื่อง · 未接受"}
          </span>
        </div>
        <div className="mt-1.5 text-[11px] text-muted-foreground">
          เอกสารไม่ครบ → กดปุ่ม &quot;↩ ส่งคืน&quot; ด้านบน ส่งกลับฝ่ายขาย · 文件不全→用上方&quot;退回&quot;退给业务
        </div>
      </div>

      {/* 💰 มัดจำ · AI */}
      <div id="sec-ai" className="rounded-[10px] border border-[#a7f3d0] bg-[#ecfdf5] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[13px] font-bold text-[#065f46]">💰 มัดจำ · AI</div>
            <div className="text-[11.5px] text-[#047857]">ลูกค้าจ่ายมัดจำก่อน? · 客户先付订金?</div>
          </div>
          <button
            type="button"
            onClick={() => setValue("optAi", !optAi)}
            className="cursor-pointer rounded-md border border-[#10b981] bg-white px-3 py-1.5 text-[12px] font-bold text-[#065f46] hover:bg-[#d1fae5]"
          >
            {optAi ? "✕ ซ่อนขั้นมัดจำ (AI) · 隐藏订金阶段" : "➕ เพิ่มขั้นเก็บเงินมัดจำ (AI) · 加订金阶段"}
          </button>
        </div>
        {optAi ? (
          <div className="mt-2.5 grid gap-2 border-t border-dashed border-[#6ee7b7] pt-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label>เลขเอกสาร · 文件编号</label>
              <input type="text" placeholder="AI..." {...register("aiNo")} />
            </div>
            <div>
              <label>📅 วันที่ AI · 日期</label>
              <input type="date" {...register("aiDate")} />
            </div>
            <div>
              <label>ยอดมัดจำ · 订金金额</label>
              <input type="number" {...register("aiAmount", { valueAsNumber: true })} />
            </div>
            <div>
              <label>รับแล้ว · 已收</label>
              <input type="number" {...register("aiPaid", { valueAsNumber: true })} />
            </div>
          </div>
        ) : null}
      </div>

      {/* IV ใบแจ้งหนี้/ใบกำกับภาษี */}
      <div id="sec-iv" className="rounded-[10px] border border-border bg-white p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
          <div>
            <span className="mr-2 rounded bg-[#eff6ff] px-2 py-0.5 text-[12px] font-black text-[#1e40af]">IV</span>
            <b className="text-[13px]">ใบแจ้งหนี้/ใบกำกับภาษี · 发票</b>
          </div>
          <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-semibold text-[#64748b]">
            {ivNo ? "✅ มีเลขเอกสาร · 已填" : "○ รอเริ่ม · 待开始"}
          </span>
        </div>
        <div className="mb-2 grid gap-2 sm:grid-cols-4">
          <div>
            <label>เลขเอกสาร · 文件编号</label>
            <input type="text" placeholder="-" {...register("ivNo")} />
          </div>
          <div>
            <label>ฝ่าย · 部门</label>
            <input type="text" readOnly value="ฝ่ายบัญชี" />
          </div>
          <div>
            <label>ผู้ดูแล · 负责人</label>
            <input type="text" readOnly value="แนน" />
          </div>
          <div>
            <label>📅 วันที่ IV · 日期</label>
            <input type="date" {...register("ivDate")} />
          </div>
        </div>
        <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-[#334155]">
              💰 ยอดเงินขั้นนี้ · 本阶段金额{" "}
              <span className="font-normal text-muted-foreground">(บางทีไม่ตรง SO 100% · 有时与 SO 不完全一致)</span>
            </span>
            {!optAi ? (
              <button
                type="button"
                onClick={() => setValue("optAi", true)}
                className="cursor-pointer rounded border border-[#10b981] bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-bold text-[#065f46]"
              >
                ➕ เปิดขั้นมัดจำ (AI)
              </button>
            ) : null}
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div>
              <label>ยอดก่อน VAT · 税前金额 (ฐานคิดหัก 3% · 预扣3%的基数)</label>
              <input type="number" readOnly value={preVat(ivAmount)} />
            </div>
            <div>
              <label>VAT 7% · 税7% (อัตโนมัติ-แก้ได้ · 自动填-可改)</label>
              <input type="number" readOnly value={vatOf(ivAmount)} />
            </div>
            <div>
              <label>ยอดเงิน (รวม VAT) · 含税金额 (อัตโนมัติ-แก้ได้ · 自动填-可改)</label>
              <input type="number" {...register("ivAmount", { valueAsNumber: true })} />
            </div>
          </div>
        </div>
      </div>

      {/* BI ใบวางบิล */}
      <div id="sec-bi" className="rounded-[10px] border border-border bg-white p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
          <div>
            <span className="mr-2 rounded bg-[#f5f3ff] px-2 py-0.5 text-[12px] font-black text-[#6d28d9]">BI</span>
            <b className="text-[13px]">ใบวางบิล · 账单</b>
          </div>
          <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-semibold text-[#64748b]">
            {biNo ? "✅ มีเลขเอกสาร · 已填" : "○ รอเริ่ม · 待开始"}
          </span>
        </div>
        <div className="mb-2 grid gap-2 sm:grid-cols-4">
          <div>
            <label>เลขเอกสาร · 文件编号</label>
            <input type="text" placeholder="-" {...register("biNo")} />
          </div>
          <div>
            <label>ฝ่าย · 部门</label>
            <input type="text" readOnly value="ฝ่ายบัญชี" />
          </div>
          <div>
            <label>ผู้ดูแล · 负责人</label>
            <input type="text" readOnly value="แนน" />
          </div>
          <div>
            <label>📅 วันที่ BI · 日期</label>
            <input type="date" {...register("biDate")} />
          </div>
        </div>
        <div className="mb-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
          <div className="mb-1.5 text-[12px] font-bold text-[#334155]">
            💰 ยอดเงินขั้นนี้ · 本阶段金额{" "}
            <span className="font-normal text-muted-foreground">(บางทีไม่ตรง SO 100% · 有时与 SO 不完全一致)</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <div>
              <label>ยอดก่อน VAT · 税前金额 (ฐานคิดหัก 3% · 预扣3%的基数)</label>
              <input type="number" readOnly value={preVat(biAmount)} />
            </div>
            <div>
              <label>VAT 7% · 税7% (อัตโนมัติ-แก้ได้ · 自动填-可改)</label>
              <input type="number" readOnly value={vatOf(biAmount)} />
            </div>
            <div>
              <label>ยอดเงิน (รวม VAT) · 含税金额 (อัตโนมัติ-แก้ได้ · 自动填-可改)</label>
              <input type="number" {...register("biAmount", { valueAsNumber: true })} />
            </div>
          </div>
        </div>
        <div className="grid gap-1 sm:max-w-xs">
          <label>📅 วันครบกำหนดชำระ · 应收款日期 (ใช้จัดกลุ่มติดตามหนี้รายเดือน · 按此月份归入追款)</label>
          <input type="date" value={biDueDate} onChange={(e) => setBiDueDate(e.target.value)} />
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          ℹ ลูกค้ารายนี้ยังไม่ได้ตั้งเครดิต → ตั้งที่หน้าลูกค้า แล้วระบบคิดวันครบกำหนดให้เอง · 此客户未设账期,在客户资料设定后自动算
        </div>
      </div>

      {/* RE ใบเสร็จรับเงิน/รับชำระเงิน */}
      <div id="sec-re" className="rounded-[10px] border border-border bg-white p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
          <div>
            <span className="mr-2 rounded bg-[#f0fdf4] px-2 py-0.5 text-[12px] font-black text-[#166534]">RE</span>
            <b className="text-[13px]">ใบเสร็จรับเงิน/รับชำระเงิน · 收据</b>
          </div>
          <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-semibold text-[#64748b]">
            {reNo ? "✅ มีเลขเอกสาร · 已填" : "○ รอเริ่ม · 待开始"}
          </span>
        </div>
        <div className="mb-2 grid gap-2 sm:grid-cols-4">
          <div>
            <label>เลขเอกสาร · 文件编号</label>
            <input type="text" placeholder="-" {...register("reNo")} />
          </div>
          <div>
            <label>ฝ่าย · 部门</label>
            <input type="text" readOnly value="ฝ่ายบัญชี" />
          </div>
          <div>
            <label>ผู้ดูแล · 负责人</label>
            <input type="text" readOnly value="แนน" />
          </div>
          <div>
            <label>📅 วันที่ RE · 日期</label>
            <input type="date" {...register("reDate")} />
          </div>
        </div>

        <div className="rounded-lg border border-[#bbf7d0] bg-[#f7fef9] p-2.5">
          <div className="mb-2 text-[12px] font-bold text-[#166534]">
            💵 การรับเงิน · 收款{" "}
            <span className="font-normal text-muted-foreground">
              (กรอกยอดที่รับจริงในตารางด้านล่าง · 填实际收到的金额)
            </span>
          </div>
          <div className="mb-2 grid gap-2 sm:grid-cols-2">
            <div className="rounded-md border border-[#e2e8f0] bg-white px-3 py-2">
              <div className="text-[11px] text-muted-foreground">📌 ราคารวมทั้งใบ · 订单总价 (ต้องเก็บ·应收)</div>
              <div className="text-[16px] font-black text-[#0f172a]">฿{amount.toLocaleString()}</div>
            </div>
            <div>
              <label>🧾 ยอดใบเสร็จ RE นี้ (รวม VAT) · 这张收据含税总额 (อัตโนมัติ = ต้องเก็บ − มัดจำ AI · แก้ได้)</label>
              <input type="number" {...register("reAmount", { valueAsNumber: true })} />
            </div>
          </div>

          <div className="mb-1.5 text-[11.5px] font-bold text-[#334155]">
            💵 รับเงิน · 收款 (แบ่งจ่าย {payments.length} งวด · 分{payments.length}期) — ทุกช่องแก้เองได้ · 都可手改
          </div>
          <div className="overflow-x-auto rounded-md border border-border bg-white">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="bg-[#f8fafc] text-left text-muted-foreground">
                  <th className="p-1.5">งวด·期</th>
                  <th className="p-1.5">📅 วันที่รับ·收款日</th>
                  <th className="p-1.5">💵 ได้รับ(โอนมา)·实收</th>
                  <th className="p-1.5">✂3%</th>
                  <th className="p-1.5">หัก ณ ที่จ่าย·预扣</th>
                  <th className="p-1.5">💸 ค่าธรรมเนียม·手续费</th>
                  <th className="p-1.5">เข้าจริง·净</th>
                  <th className="p-1.5">📄 เลขใบเสร็จ·单号</th>
                  <th className="p-1.5">🧾 เลขใบหัก·凭证号</th>
                  <th className="p-1.5" />
                </tr>
              </thead>
              <tbody>
                {payments.map((row, idx) => {
                  const net = Math.round(Math.max(0, (Number(row.received) || 0) - (Number(row.wht) || 0) - (Number(row.fee) || 0)) * 100) / 100;
                  return (
                    <tr key={row.id} className="border-t border-border">
                      <td className="p-1.5 font-bold">{idx + 1}</td>
                      <td className="p-1">
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) => updatePayment(row.id, { date: e.target.value })}
                          className="min-w-[120px]"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.received}
                          onChange={(e) => updatePayment(row.id, { received: Number(e.target.value) || 0 })}
                          className="min-w-[80px]"
                        />
                      </td>
                      <td className="p-1 text-center">
                        <input
                          type="checkbox"
                          checked={row.wht3}
                          onChange={(e) => updatePayment(row.id, { wht3: e.target.checked })}
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.wht}
                          onChange={(e) => updatePayment(row.id, { wht: Number(e.target.value) || 0 })}
                          className="min-w-[72px]"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.fee}
                          onChange={(e) => updatePayment(row.id, { fee: Number(e.target.value) || 0 })}
                          className="min-w-[72px]"
                        />
                      </td>
                      <td className="p-1.5 font-bold whitespace-nowrap">฿{net.toLocaleString()}</td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.reNo}
                          onChange={(e) => updatePayment(row.id, { reNo: e.target.value })}
                          placeholder="เลข RE"
                          className="min-w-[86px]"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.whtNo}
                          onChange={(e) => updatePayment(row.id, { whtNo: e.target.value })}
                          placeholder="เลขใบหัก·凭证号"
                          className="min-w-[96px]"
                        />
                      </td>
                      <td className="p-1">
                        {payments.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => setPayments((prev) => prev.filter((r) => r.id !== row.id))}
                            className="cursor-pointer border-0 bg-transparent text-[#b91c1c]"
                          >
                            ✕
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPayments((prev) => [...prev, emptyPaymentRow()])}
              className="cursor-pointer rounded-md border border-[#16a34a] bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#166534] hover:bg-[#dcfce7]"
            >
              ➕ เพิ่มการรับเงิน · 加一笔收款
            </button>
            <div className="flex gap-3 text-[12px] font-bold">
              <span className="text-[#166534]">รับแล้ว·已收 ฿{totalPaid.toLocaleString()}</span>
              <span className="text-[#b91c1c]">คงเหลือ·余额 ฿{remaining.toLocaleString()}</span>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#bbf7d0] pt-2 text-[11.5px]">
            <span className="font-semibold text-[#334155]">
              🧮 SO ({amount.toLocaleString()}) − SR (0) + DR (0) = ต้องเก็บ · 应收 {amount.toLocaleString()} บาท · 泰铢
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">ลูกค้าจ่ายไม่ครบ? · 客户未付清?</span>
              <button
                type="button"
                onClick={() => {
                  setValue("optSr", !optSr);
                  toast.info(optSr ? "ปิดขั้นลดหนี้ (SR)" : "เปิดขั้นลดหนี้ (SR) · 已启用减债单");
                }}
                className="cursor-pointer rounded border border-[#fca5a5] bg-[#fef2f2] px-2 py-0.5 text-[11px] font-bold text-[#b91c1c]"
              >
                ➖ ใส่ลดหนี้ (SR) · 加减债单
              </button>
              <button
                type="button"
                onClick={() => {
                  setValue("optDr", !optDr);
                  toast.info(optDr ? "ปิดขั้นเพิ่มหนี้ (DR)" : "เปิดขั้นเพิ่มหนี้ (DR) · 已启用增债单");
                }}
                className="cursor-pointer rounded border border-[#93c5fd] bg-[#eff6ff] px-2 py-0.5 text-[11px] font-bold text-[#1d4ed8]"
              >
                ➕ ใส่เพิ่มหนี้ (DR) · 加增债单
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
