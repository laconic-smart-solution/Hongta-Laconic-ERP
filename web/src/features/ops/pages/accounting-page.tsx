import { useState } from "react";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { applySdDeduction, createDamageOrder, saveAccountingInvoice, saveAccountingSettlement } from "@/shared/services/phase2.service";

function formatAccountingError(err: unknown): string {
  const msg = err instanceof Error ? err.message : "Failed";
  if (msg.includes("editAmount")) {
    return `${msg} — กรุณาเปิดสิทธิ์ "แก้ราคา/ยอดเงิน SO (editAmount)" ในหน้าจัดการผู้ใช้ (/users)`;
  }
  return msg;
}

export function AccountingPage() {
  const [invoiceNo, setInvoiceNo] = useState("");
  const [settlementNo, setSettlementNo] = useState("");
  const [sdId, setSdId] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [assignmentId, setAssignmentId] = useState("");
  const [approvedCents, setApprovedCents] = useState("0");

  return (
    <div>
      <PageHead crumb="Ops" title="Accounting / damage SD" subtitle="Invoice, settlement, and SD wage deduction" />

      <section className="mb-4 rounded-[12px] border p-3">
        <div className="mb-2 font-extrabold">Invoice</div>
        <div className="flex gap-2">
          <Input className="h-8" value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="invoice no" />
          <Button
            type="button"
            size="sm"
            onClick={() =>
              void saveAccountingInvoice({ docNo: invoiceNo, status: "draft" })
                .then(() => toast.success("Invoice saved"))
                .catch((err) => toast.error(formatAccountingError(err)))
            }
          >
            Save invoice
          </Button>
        </div>
      </section>

      <section className="mb-4 rounded-[12px] border p-3">
        <div className="mb-2 font-extrabold">Settlement</div>
        <div className="flex gap-2">
          <Input className="h-8" value={settlementNo} onChange={(e) => setSettlementNo(e.target.value)} placeholder="settlement no" />
          <Button
            type="button"
            size="sm"
            onClick={() =>
              void saveAccountingSettlement({ docNo: settlementNo, status: "draft" })
                .then(() => toast.success("Settlement saved"))
                .catch((err) => toast.error(formatAccountingError(err)))
            }
          >
            Save settlement
          </Button>
        </div>
      </section>

      <section className="mb-4 rounded-[12px] border p-3">
        <div className="mb-2 font-extrabold">Damage order + SD deduction</div>
        <div className="mb-2 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              void createDamageOrder({ type: "B", items: [{ category: "ป้ายอะคริลิค", quantity: 1 }], cause: "transport", kinds: ["material"] })
                .then((row) => toast.success(`Damage ${(row as { number?: string }).number || "created"}`))
                .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"))
            }
          >
            Create damage B draft
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Input className="h-8 w-28" value={sdId} onChange={(e) => setSdId(e.target.value)} placeholder="SD project id" />
          <Input className="h-8 w-28" value={sourceId} onChange={(e) => setSourceId(e.target.value)} placeholder="source project id" />
          <Input className="h-8 w-36" value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)} placeholder="assignment id" />
          <Input className="h-8 w-28" value={approvedCents} onChange={(e) => setApprovedCents(e.target.value)} placeholder="approved cents" />
          <Button
            type="button"
            size="sm"
            onClick={() =>
              void applySdDeduction(sdId, {
                sourceProjectId: Number(sourceId),
                assignmentId,
                approvedCents: Number(approvedCents) || 0,
              })
                .then(() => toast.success("Deduction applied"))
                .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"))
            }
          >
            Apply SD deduction
          </Button>
        </div>
      </section>
    </div>
  );
}
