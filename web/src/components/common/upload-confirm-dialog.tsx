import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

interface UploadConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

const COPY = {
  original: {
    title: "⚠ ยืนยันก่อนอัปโหลด · 上传前确认",
    body1: "ตรงนี้ไม่ใช่ที่อัปโหลด ใบเสนอราคา / PO —",
    body2: "此处不是「报价单 / PO」的位置。\n请确认您上传的图片和价格无关（不是报价单等价格文件）。",
    check: "✅ ยืนยัน · 我确认（不是报价单/价格图片）",
    cancel: "ยกเลิก · 取消",
    go: "📤 อัปโหลดต่อ · 继续上传",
  },
  th: {
    title: "⚠ ยืนยันก่อนอัปโหลด",
    body1: "ตรงนี้ไม่ใช่ที่อัปโหลด ใบเสนอราคา / PO —",
    body2: "กรุณายืนยันว่าไฟล์ที่อัปโหลดไม่เกี่ยวข้องกับราคา",
    check: "✅ ยืนยัน (ไม่ใช่ใบเสนอราคา/รูปราคา)",
    cancel: "ยกเลิก",
    go: "📤 อัปโหลดต่อ",
  },
  zh: {
    title: "⚠ 上传前确认",
    body1: "此处不是「报价单 / PO」的位置。",
    body2: "请确认您上传的图片和价格无关（不是报价单等价格文件）。",
    check: "✅ 我确认（不是报价单/价格图片）",
    cancel: "取消",
    go: "📤 继续上传",
  },
  en: {
    title: "⚠ Confirm before uploading",
    body1: "This is not where the quotation / PO is uploaded —",
    body2: "Please confirm the file you are uploading is not a quotation or price document.",
    check: "✅ Confirm · I want to confirm.",
    cancel: "Cancel",
    go: "📤 Continue uploading",
  },
} as const;

export function UploadConfirmDialog({ open, onOpenChange, onConfirm }: UploadConfirmDialogProps) {
  const { i18n } = useTranslation("common");
  const lang = (i18n.language in COPY ? i18n.language : "original") as keyof typeof COPY;
  const copy = COPY[lang];
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (open) setChecked(false);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="ops-dialog !max-w-[420px]">
        <DialogTitle className="text-base font-bold text-amber-700">{copy.title}</DialogTitle>
        <DialogDescription className="whitespace-pre-line text-xs leading-relaxed text-slate-600">
          {copy.body1}
          {"\n"}
          {copy.body2}
        </DialogDescription>
        <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-slate-800">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span>{copy.check}</span>
        </label>
        <div className="mt-3 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {copy.cancel}
          </Button>
          <Button
            type="button"
            disabled={!checked}
            className="bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            {copy.go}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
