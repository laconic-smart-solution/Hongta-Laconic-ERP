import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { openBillDoc, uploadBillDoc } from "@/features/ops/lib/bill-doc";
import type { CustomerRow, GroupRow } from "@/features/ops/lib/ops-collections";
import { cn } from "@/util/cn";

export interface CustomerSaveInput {
  id?: string;
  code: string;
  name: string;
  branch: string;
  group: string;
  address: string;
  brands: string[];
  email: string;
  notes: string;
  billingMethod: string;
  billDay: string;
  billDayNote: string;
  creditDays: string;
  billDocUrl: string;
  hasCredit: boolean;
  creditLimit: string;
  requireDeposit: boolean;
  depositNote: string;
  requiresPO: boolean;
  deliverySignCount: string;
  orderNote: string;
}

interface CustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: CustomerRow | null;
  groups: GroupRow[];
  saving?: boolean;
  readOnly?: boolean;
  selectedGroupOverride?: string;
  onAddGroup?: () => void;
  onOpenContactBook?: (customerName: string) => void;
  onSave: (input: CustomerSaveInput) => void;
  onDelete?: (id: string) => void;
}

const TEXTAREA_CLASS =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-y";

function extractCreditDays(row: CustomerRow | null): string {
  if (!row) return "";
  if (row.creditDays) return row.creditDays;
  const m = /\d+/.exec(row.creditTerm || "");
  return m ? m[0] : "";
}

export function CustomerDialog({
  open,
  onOpenChange,
  row,
  groups,
  saving,
  readOnly = false,
  selectedGroupOverride,
  onAddGroup,
  onOpenContactBook,
  onSave,
  onDelete,
}: CustomerDialogProps) {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const billDocInputRef = useRef<HTMLInputElement>(null);
  // Changes whenever the form is reset, so a slow upload cannot land on another customer.
  const formVersionRef = useRef(0);
  const [isUploadingBillDoc, setIsUploadingBillDoc] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [uploadConfirmOpen, setUploadConfirmOpen] = useState(false);
  const [uploadConfirmed, setUploadConfirmed] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [branch, setBranch] = useState("");
  const [group, setGroup] = useState("");
  const [address, setAddress] = useState("");
  const [brandsText, setBrandsText] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [billingMethod, setBillingMethod] = useState("");
  const [billDay, setBillDay] = useState("");
  const [billDayNote, setBillDayNote] = useState("");
  const [creditDays, setCreditDays] = useState("");
  const [billDocUrl, setBillDocUrl] = useState("");
  const [hasCredit, setHasCredit] = useState(false);
  const [creditLimit, setCreditLimit] = useState("");
  const [requireDeposit, setRequireDeposit] = useState(false);
  const [depositNote, setDepositNote] = useState("");
  const [requiresPO, setRequiresPO] = useState(false);
  const [deliverySignCount, setDeliverySignCount] = useState("");
  const [orderNote, setOrderNote] = useState("");

  useEffect(() => {
    formVersionRef.current += 1;
    setIsUploadingBillDoc(false);
    if (!open) return;
    setFullscreen(false);
    setCode(row?.code ?? "");
    setName(row?.name ?? "");
    setBranch(row?.branch ?? "");
    setGroup(row?.group ?? "");
    setAddress(row?.address ?? "");
    setBrandsText((row?.brands ?? []).join("\n"));
    setEmail(row?.email ?? "");
    setNotes(row?.notes ?? "");
    setBillingMethod(
      row?.billingMethod ||
        (row?.requiresGR
          ? "ระบบGR+VRM"
          : row?.requiresCapex
            ? "วางบิลระบบCapex"
            : row?.requiresMail
              ? "ต้องมีเอกสารตอบรับทางเมล"
              : ""),
    );
    setBillDay(row?.billDay ?? "");
    setBillDayNote(row?.billDayNote ?? "");
    setCreditDays(extractCreditDays(row));
    setBillDocUrl(row?.billDocUrl ?? "");
    setHasCredit(Boolean(row?.hasCredit));
    setCreditLimit(row?.creditLimit && Number(row.creditLimit) > 0 ? row.creditLimit : "");
    setRequireDeposit(Boolean(row?.requireDeposit));
    setDepositNote(row?.depositNote ?? "");
    setRequiresPO(Boolean(row?.requiresPO));
    setDeliverySignCount(row?.deliverySignCount ?? "");
    setOrderNote(row?.orderNote ?? "");
  }, [open, row]);

  useEffect(() => {
    if (selectedGroupOverride) setGroup(selectedGroupOverride);
  }, [selectedGroupOverride]);

  const handleBillDocUpload = async (file: File) => {
    const formVersion = formVersionRef.current;
    setIsUploadingBillDoc(true);
    try {
      const saved = await uploadBillDoc(file);
      if (formVersion === formVersionRef.current) setBillDocUrl(saved);
    } catch {
      toast.error(t("cust.bill_doc_upload_failed"));
    } finally {
      if (formVersion === formVersionRef.current) setIsUploadingBillDoc(false);
    }
  };

  const handleBillDocOpen = () => {
    if (!billDocUrl) return;
    openBillDoc(billDocUrl).catch(() => toast.error(t("cust.bill_doc_open_failed")));
  };

  const contacts = row?.contacts ?? [];
  const legacyCreditHint = !row?.creditDays && extractCreditDays(row) && row?.creditTerm ? `(${row.creditTerm})` : "";

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "ops-dialog cust-dialog max-h-[90vh] overflow-y-auto",
          fullscreen && "!max-w-[96vw] !w-[96vw] !h-[94vh] !max-h-[94vh]",
        )}
      >
        <div className="flex items-center justify-between gap-2 pr-7">
          <DialogTitle className="text-base font-bold">
            {row ? t("cust.modal_edit") : t("cust.modal_add")}
          </DialogTitle>
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted"
          >
            ⛶ {fullscreen ? "Exit full screen" : "Full screen"}
          </button>
        </div>
        <DialogDescription className="sr-only">{t("cust.sub")}</DialogDescription>

        {readOnly ? (
          <div className="rounded-[9px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            🔒 หน้านี้ดูอย่างเดียว — <b>ผู้ติดต่อ</b> แก้ได้ที่ปุ่ม「👥 สมุดผู้ติดต่อ」ข้างล่าง · 本页只读，联系人请到「联系簿」改
          </div>
        ) : null}

        <form
          className="mt-1 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (readOnly || isUploadingBillDoc) return;
            onSave({
              id: row?.id,
              code: code.trim(),
              name: name.trim(),
              branch: branch.trim(),
              group: group.trim(),
              address: address.trim(),
              brands: brandsText
                .split(/[\n,;]+/)
                .map((s) => s.trim())
                .filter(Boolean),
              email: email.trim(),
              notes: notes.trim(),
              billingMethod,
              billDay: billDay.trim(),
              billDayNote: billDayNote.trim(),
              creditDays: creditDays.trim(),
              billDocUrl: billDocUrl.trim(),
              hasCredit,
              creditLimit: creditLimit.trim(),
              requireDeposit,
              depositNote: depositNote.trim(),
              requiresPO,
              deliverySignCount,
              orderNote: orderNote.trim(),
            });
          }}
        >
          <div className="section-title">CUSTOMER INFORMATION</div>
          <div className="form-row two-cols">
            <div>
              <label>
                {t("cust.col_code")} <span className="text-destructive">*</span>
              </label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. 01-ค-001"
                disabled={Boolean(row)}
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="!mb-0">
                  {t("cust.ph_group")} <span className="font-bold text-destructive">* Required</span>
                </label>
                {!readOnly ? (
                  <button
                    type="button"
                    onClick={() => onAddGroup?.()}
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    + Add a new group
                  </button>
                ) : null}
              </div>
              <select
                className={`${FILTER_SELECT_CLASS} mt-1 w-full`}
                value={group}
                onChange={(e) => setGroup(e.target.value)}
              >
                <option value="">- Select group -</option>
                {groups.map((item) => (
                  <option key={item.id} value={item.code}>
                    {item.name || item.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <label>
              {t("cust.col_name")} <span className="text-destructive">*</span>
            </label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("cust.ph_name")} />
          </div>

          <div className="form-row">
            <label>📍 {t("cust.col_address")}</label>
            <textarea
              rows={2}
              className={TEXTAREA_CLASS}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t("cust.ph_address")}
            />
          </div>

          <div className="form-row">
            <label>{t("cust.col_branch")}</label>
            <Input
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="e.g. Head Office / Silom Branch"
            />
          </div>

          <div className="form-row">
            <label>🏷 Brand of this name</label>
            <textarea
              rows={2}
              className={TEXTAREA_CLASS}
              value={brandsText}
              onChange={(e) => setBrandsText(e.target.value)}
              placeholder={"One brand per line, e.g.\nPT\nMaxmart"}
            />
            <small className="mt-1 block text-[11px] text-slate-500">
              If a single customer name has multiple brands, add all brands here. You will be prompted to select a brand before creating a delivery note.
            </small>
          </div>

          <div className="section-title">👥 CONTACT PERSON</div>
          {contacts.length > 0 ? (
            <div className="space-y-1 rounded-lg border border-border bg-slate-50 p-2.5 text-xs text-slate-700">
              {contacts.map((c, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-x-2">
                  <b>{c.name || "—"}</b>
                  {c.position ? <span className="text-slate-500">({c.position})</span> : null}
                  {c.phone ? <span className="text-primary">{c.phone}</span> : null}
                  {c.line ? <span className="text-emerald-700">LINE: {c.line}</span> : null}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              ⚠ No contacts yet — Click the button below to add one
            </div>
          )}
          <div>
            <button
              type="button"
              className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              onClick={() => {
                onOpenChange(false);
                onOpenContactBook?.(name || row?.name || "");
              }}
            >
              👥 {t("cust.book")}
            </button>
          </div>

          <div className="form-row">
            <label>📧 Email for billing (group)</label>
            <textarea
              rows={3}
              className={TEXTAREA_CLASS}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={"You can enter multiple emails — 1 per line\nchitlada.su@pt.co.th\npabhapat.pi@pt.co.th"}
            />
            <small className="mt-1 block text-[11px] text-slate-400">
              👉 Everyone listed here will receive the billing email simultaneously (group send). Anyone who replies will be seen by all. New customers need to be added manually.
            </small>
          </div>

          <div className="section-title">🧾 BILLING &amp; BILLING CYCLES</div>
          <div className="form-row">
            <label>
              {t("cust.bill_route")} <span className="text-[10.5px] font-normal text-muted-foreground">(one per customer)</span>
            </label>
            <select
              className={`${FILTER_SELECT_CLASS} w-full`}
              value={billingMethod}
              onChange={(e) => setBillingMethod(e.target.value)}
            >
              <option value="">— Select —</option>
              <option value="จ่ายตรงไม่ต้องวางบิล">💵 {t("cust.bill_direct")}</option>
              <option value="ทั่วไปรูป+ใบส่งมอบ+พีโอ">📋 General (Photo + Delivery + PO)</option>
              <option value="ระบบGR+VRM">📦 {t("cust.bill_gr")}</option>
              <option value="วางบิลระบบCapex">💰 {t("cust.bill_capex")}</option>
              <option value="ต้องมีเอกสารตอบรับทางเมล">✉️ {t("cust.bill_mail")}</option>
            </select>
          </div>

          <div className="form-row two-cols">
            <div>
              <label>
                📅 Billing date <span className="text-[10.5px] font-normal text-muted-foreground">(day of month)</span>
              </label>
              <Input
                type="number"
                min={1}
                max={31}
                value={billDay}
                onChange={(e) => setBillDay(e.target.value)}
                placeholder="e.g. 25"
              />
            </div>
            <div>
              <label>💳 Credit (days)</label>
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min={0}
                  max={365}
                  value={creditDays}
                  onChange={(e) => setCreditDays(e.target.value)}
                  placeholder="e.g. 30"
                />
                <span className="shrink-0 text-xs text-muted-foreground">Days</span>
              </div>
              {legacyCreditHint ? <span className="text-[11px] text-indigo-600">{legacyCreditHint}</span> : null}
            </div>
          </div>

          <div className="form-row">
            <label>📝 Note on billing date</label>
            <Input
              value={billDayNote}
              onChange={(e) => setBillDayNote(e.target.value)}
              placeholder="e.g. receive invoice number 1-10"
            />
            <small className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">
              ⏰ Remind sales department 10 days in advance / accounting 5 days; due date calculated from billing date (BI).
            </small>
          </div>

          <div className="form-row">
            <label>📄 Billing Procedure/Schedule File (PDF)</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={billDocInputRef}
                type="file"
                accept=".pdf,application/pdf,image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void handleBillDocUpload(file);
                }}
              />
              {!readOnly ? (
                <button
                  type="button"
                  disabled={isUploadingBillDoc}
                  onClick={() => {
                    setUploadConfirmed(false);
                    setUploadConfirmOpen(true);
                  }}
                  className="rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-100 disabled:opacity-50"
                >
                  📤 {isUploadingBillDoc ? t("cust.bill_doc_uploading") : "Upload"}
                </button>
              ) : null}
              <button
                type="button"
                onClick={handleBillDocOpen}
                className="rounded-md border border-violet-300 bg-violet-50 px-2.5 py-1.5 text-xs font-medium text-violet-700 hover:bg-violet-100"
              >
                👁 View
              </button>
              {billDocUrl ? (
                <button
                  type="button"
                  onClick={handleBillDocOpen}
                  className="text-xs font-bold text-sky-700 hover:underline"
                >
                  📄 Open file
                </button>
              ) : (
                <span className="text-[11.5px] text-emerald-600">— No file available</span>
              )}
              {!readOnly ? (
                <button
                  type="button"
                  onClick={() => setBillDocUrl("")}
                  className="rounded border border-red-300 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
                >
                  Delete
                </button>
              ) : null}
            </div>
          </div>

          <div className="section-title">💳 CREDIT &amp; TERMS OF PURCHASE</div>
          <div className="space-y-2.5 rounded-[10px] border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] text-muted-foreground">
              Set it up here → A reminder will automatically appear when opening an order for this customer.
            </div>
            <div className="form-row two-cols !mb-0">
              <label className="chk self-center">
                <input type="checkbox" checked={hasCredit} onChange={(e) => setHasCredit(e.target.checked)} />
                <span>✅ Have credit</span>
              </label>
              <div>
                <label>💳 Credit limit (฿) <span className="text-[10px] font-normal text-muted-foreground">(0/empty = unlimited)</span></label>
                <Input
                  type="number"
                  min={0}
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  placeholder="e.g. 500000"
                />
              </div>
            </div>
            <div className="form-row two-cols !mb-0">
              <label className="chk self-center">
                <input type="checkbox" checked={requireDeposit} onChange={(e) => setRequireDeposit(e.target.checked)} />
                <span>💰 Deposit required</span>
              </label>
              <div>
                <label>📝 Deposit Notes</label>
                <Input
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  placeholder="e.g. 50% deposit before production"
                />
              </div>
            </div>
            <div className="form-row two-cols !mb-0">
              <label className="chk self-center">
                <input type="checkbox" checked={requiresPO} onChange={(e) => setRequiresPO(e.target.checked)} />
                <span>📄 A Purchase Order (PO) is required when opening a Sales Order (SO).</span>
              </label>
              <div>
                <label>✍ Delivery slip, Signatory</label>
                <select
                  className={`${FILTER_SELECT_CLASS} w-full`}
                  value={deliverySignCount}
                  onChange={(e) => setDeliverySignCount(e.target.value)}
                >
                  <option value="">- Not specified -</option>
                  <option value="2">2 people</option>
                  <option value="3">3 people</option>
                </select>
              </div>
            </div>
            <div className="form-row !mb-0">
              <label>📌 Order Notes (Shown in the reminder bar)</label>
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="For example, cash must be collected in advance / Delivery requires advance notice."
              />
            </div>
            <div className="text-[10.5px] leading-relaxed text-muted-foreground">
              ✓ Check the options that the customer needs — some require one, some require both.
            </div>
          </div>

          <div className="section-title">📝 NOTE</div>
          <div className="form-row">
            <label>{t("cust.ph_notes")}</label>
            <textarea
              rows={2}
              className={TEXTAREA_CLASS}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. credit terms / regular customer"
            />
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            {row && onDelete && !readOnly ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  if (window.confirm(t("cust.confirm_delete"))) onDelete(row.id);
                }}
              >
                Delete customer
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {tCommon("cancel")}
              </Button>
              {!readOnly ? (
                <Button type="submit" disabled={saving || isUploadingBillDoc}>
                  {tCommon("save")}
                </Button>
              ) : null}
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={uploadConfirmOpen} onOpenChange={setUploadConfirmOpen}>
      <DialogContent className="ops-dialog !max-w-[420px]">
        <DialogTitle className="text-base font-bold text-amber-700">
          ⚠ Confirm before uploading
        </DialogTitle>
        <DialogDescription className="text-xs leading-relaxed text-slate-600">
          This is not where the quotation / PO is uploaded — please only upload the customer&apos;s billing procedure/schedule file here.
        </DialogDescription>
        <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-slate-800">
          <input
            type="checkbox"
            checked={uploadConfirmed}
            onChange={(e) => setUploadConfirmed(e.target.checked)}
          />
          <span>✅ Confirm · I want to confirm.</span>
        </label>
        <div className="mt-3 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setUploadConfirmOpen(false)}>
            {tCommon("cancel")}
          </Button>
          <Button
            type="button"
            disabled={!uploadConfirmed}
            className="bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
            onClick={() => {
              setUploadConfirmOpen(false);
              billDocInputRef.current?.click();
            }}
          >
            📤 Continue uploading
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
