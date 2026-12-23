import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { FU_STATUS, type FollowupRow } from "@/features/ops/lib/ops-collections";

type Followup = FollowupRow;

interface FollowupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: Followup | null;
  saving?: boolean;
  onSave: (input: {
    id?: string;
    customer: string;
    dept: string;
    owner: string;
    matter: string;
    followDate: string;
    dueDate: string;
    status: string;
    note: string;
  }) => void;
  onDelete?: (id: string) => void;
}

export function FollowupDialog({ open, onOpenChange, row, saving, onSave, onDelete }: FollowupDialogProps) {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const [customer, setCustomer] = useState("");
  const [dept, setDept] = useState("");
  const [owner, setOwner] = useState("");
  const [matter, setMatter] = useState("");
  const [followDate, setFollowDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<string>(FU_STATUS[0]);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setCustomer(row?.customer ?? "");
    setDept(row?.dept ?? "");
    setOwner(row?.owner ?? "");
    setMatter(row?.matter ?? "");
    setFollowDate(row?.followDate ?? "");
    setDueDate(row?.dueDate ?? "");
    setStatus(row?.status || FU_STATUS[0]);
    setNote(row?.note ?? "");
  }, [open, row]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="ops-dialog">
        <DialogTitle>{row ? t("fu.modal_edit") : t("fu.modal_add")}</DialogTitle>
        <DialogDescription className="sr-only">{t("fu.sub")}</DialogDescription>
        <form
          className="mt-2"
          onSubmit={(event) => {
            event.preventDefault();
            onSave({
              id: row?.id,
              customer,
              dept,
              owner,
              matter: matter.trim(),
              followDate,
              dueDate,
              status,
              note,
            });
          }}
        >
          <div className="form-row">
            <label>{t("fu.col_customer")}</label>
            <Input value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder={t("fu.ph_customer")} />
          </div>
          <div className="form-row two-cols">
            <div>
              <label>{t("fu.col_dept")}</label>
              <Input value={dept} onChange={(event) => setDept(event.target.value)} placeholder={t("fu.ph_dept")} />
            </div>
            <div>
              <label>{t("fu.col_owner")}</label>
              <Input value={owner} onChange={(event) => setOwner(event.target.value)} placeholder={t("fu.ph_owner")} />
            </div>
          </div>
          <div className="form-row">
            <label>{t("fu.col_matter")}</label>
            <Input value={matter} onChange={(event) => setMatter(event.target.value)} placeholder={t("fu.ph_matter")} required />
          </div>
          <div className="form-row two-cols">
            <div>
              <label>{t("fu.col_follow")}</label>
              <Input type="date" value={followDate} onChange={(event) => setFollowDate(event.target.value)} />
            </div>
            <div>
              <label>{t("fu.col_due")}</label>
              <Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
            </div>
          </div>
          <div className="form-row">
            <label>{t("fu.col_status")}</label>
            <select className={FILTER_SELECT_CLASS} value={status} onChange={(event) => setStatus(event.target.value)}>
              {FU_STATUS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label>{t("fu.col_note")}</label>
            <Input value={note} onChange={(event) => setNote(event.target.value)} placeholder={t("fu.ph_note")} />
          </div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {row && onDelete ? (
              <Button
                type="button"
                variant="outline"
                className="mr-auto text-destructive"
                onClick={() => {
                  if (window.confirm(t("fu.confirm_delete"))) onDelete(row.id);
                }}
              >
                {t("fu.delete")}
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" disabled={saving} className="btn-primary">
              {t("fu.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
