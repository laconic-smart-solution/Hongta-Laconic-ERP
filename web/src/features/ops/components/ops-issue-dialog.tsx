import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { OPS_ISSUE_CATS } from "@/constants/ops-issue-cats";
import { compressImageToLimit } from "@/features/ops/lib/image-compress";
import { useHeaderModals } from "@/features/ops/lib/header-modals";
import { useSession } from "@/shared/queries/auth.query";
import { useProfileUser, useStoreCreate } from "@/shared/queries/store.query";

export function OpsIssueDialog() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const location = useLocation();
  const open = useHeaderModals((s) => s.opsOpen);
  const setOpen = useHeaderModals((s) => s.setOpsOpen);
  const { data: session } = useSession();
  const { data: profile } = useProfileUser();
  const create = useStoreCreate("supportTickets");
  const fileRef = useRef<HTMLInputElement>(null);
  const [cat, setCat] = useState("");
  const [message, setMessage] = useState("");
  const [image, setImage] = useState("");

  function reset() {
    setCat("");
    setMessage("");
    setImage("");
  }

  async function onAttach(file: File | undefined) {
    if (!file) return;
    if (!/^image\//.test(file.type || "")) {
      toast.error(t("report.bad_image"));
      return;
    }
    try {
      const data = await compressImageToLimit(file);
      setImage(data);
      toast.success(t("report.attached"));
    } catch {
      toast.error(tCommon("error"));
    }
  }

  async function onSubmit() {
    if (!cat.trim()) {
      toast.error(t("ops_modal.need_cat"));
      return;
    }
    const msg = message.trim();
    if (!msg) {
      toast.error(t("ops_modal.need_msg"));
      return;
    }
    const p = (profile?.profile ?? {}) as Record<string, unknown>;
    const name =
      [p.firstName, p.lastName].filter(Boolean).join(" ").trim() ||
      String(p.nickname || session?.displayName || session?.email || "");
    try {
      await create.mutateAsync({
        kind: "ops",
        opsCat: cat,
        createdAt: new Date().toISOString(),
        createdBy: session?.id || "",
        reporterEmail: session?.email || "",
        reporterName: name,
        reporterDept: session?.department || String(p.department || ""),
        reporterRole: session?.roleCode || String(p.role || "member"),
        category: "ops",
        message: msg,
        title: msg,
        imageData: image,
        ctx: { version: "web", page: location.pathname, ua: (navigator.userAgent || "").slice(0, 180) },
        status: "open",
      });
      toast.success(image ? t("ops_modal.sent_img") : t("ops_modal.sent"));
      reset();
      setOpen(false);
    } catch {
      toast.error(tCommon("error"));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="ops-issue-dialog max-w-[640px] gap-0 p-0 sm:max-w-[640px]">
        <div className="flex items-center justify-between border-b border-border px-5 py-3 pr-12">
          <DialogTitle className="text-[16px] font-bold">🗣 {t("ops_modal.title")}</DialogTitle>
          <DialogDescription className="sr-only">{t("ops_modal.intro")}</DialogDescription>
        </div>
        <div className="px-5 py-[18px]">
          <p className="mb-3 text-[13px] text-muted-foreground">{t("ops_modal.intro")}</p>
          <label className="mb-1.5 block text-[13px] font-semibold">{t("ops_modal.cat_label")}</label>
          <select className={`${FILTER_SELECT_CLASS} mb-3 w-full`} value={cat} onChange={(event) => setCat(event.target.value)}>
            <option value="">{t("ops_modal.cat_placeholder")}</option>
            {OPS_ISSUE_CATS.map((item) => (
              <option key={item.key} value={item.key}>
                {item.emoji} {t(`oi.cat_${item.key}`)}
              </option>
            ))}
          </select>
          <label className="mb-1.5 block text-[13px] font-semibold">{t("ops_modal.msg_label")}</label>
          <textarea
            rows={4}
            className="search-input w-full resize-y"
            placeholder={t("ops_modal.msg_ph")}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <div className="mt-2.5">
            <button type="button" className="attach-img-btn" onClick={() => fileRef.current?.click()}>
              📷 {t("ops_modal.attach")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                void onAttach(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            {image ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-semibold text-green-700">📎</span>
                <img src={image} alt="" className="max-h-20 max-w-[180px] rounded border border-border object-contain" />
                <button type="button" className="text-[12px] text-destructive" onClick={() => setImage("")}>
                  {tCommon("delete")}
                </button>
              </div>
            ) : null}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">ℹ {t("ops_modal.info")}</p>
        </div>
        <div className="flex justify-end gap-2.5 border-t border-border px-5 py-3.5">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            {t("ops_modal.close")}
          </Button>
          <button type="button" className="btn-danger font-bold" disabled={create.isPending} onClick={() => void onSubmit()}>
            {t("ops_modal.send")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
