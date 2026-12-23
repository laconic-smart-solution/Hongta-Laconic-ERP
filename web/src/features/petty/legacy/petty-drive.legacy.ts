// @ts-nocheck
/**
 * Upload picker used by petty cash (and any legacy field that called `_pickAndUpload`).
 * Google Drive OAuth was removed — files go through Hongta API → Laconic file service.
 */
import { folderFromDriveKind, uploadFile } from "@/shared/services/file.service";

import { $, toast } from "./petty-runtime.legacy";

async function _doUpload(file, fieldId, append, kind, onDone) {
  try {
    toast("กำลังอัปโหลด · 上传中…", "");
    const uploaded = await uploadFile(file, folderFromDriveKind(kind), file?.name || "upload.bin");
    const link = uploaded.relativePath;
    const el = $(fieldId);
    if (el) {
      el.value = append ? (el.value.trim() ? el.value.trim() + "\n" : "") + link : link;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    toast("✅ อัปโหลดแล้ว · 已上传", "success");
    if (typeof onDone === "function") {
      try {
        onDone(link, file?.name || "");
      } catch (e2) {
        /* ignore callback errors */
      }
    }
  } catch (e) {
    console.warn("file upload", e);
    toast("อัปโหลดไม่สำเร็จ · 上传失败: " + (e.message || e), "error");
  }
}

const _UPLOAD_NO_GATE = [
  "f-qt-doc-url",
  "f-po-file-url",
  "report-img-url",
  "debt-f-po",
  "wht-doc-upload",
  "ptd-file-slot",
  "wm-file-slot",
  "__fc_up__",
  "__sendacct_up__",
  "pc-photos",
  "__os_print__",
  "pb-ret-photos",
  "pc-f-item",
  "pc-f-quote",
  "pc-f-other",
  "pc-t-slip",
  "pc-c-bill",
  "pc-c-change",
  "pc-a-bill",
  "pc-l-slip",
  "pc-r-add",
  "pc-rf-slip",
];

function _confirmNonPriceUpload(onConfirm) {
  const ov = document.createElement("div");
  ov.style.cssText =
    "position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;";
  ov.innerHTML = `<div style="background:#fff;border-radius:14px;max-width:420px;width:100%;padding:20px 22px;box-shadow:0 10px 40px rgba(0,0,0,.3);">
    <div style="font-size:16px;font-weight:800;color:#b45309;margin-bottom:8px;">⚠ ยืนยันก่อนอัปโหลด · 上传前确认</div>
    <div style="font-size:13.5px;color:#334155;line-height:1.5;margin-bottom:12px;">
      ตรงนี้<b>ไม่ใช่</b>ที่อัปโหลด <b>ใบเสนอราคา / PO</b> —<br>
      此处<b>不是</b>「报价单 / PO」的位置。<br>
      请确认您上传的图片<b>和价格无关</b>（不是报价单等价格文件）。
    </div>
    <label class="chk" style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;cursor:pointer;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:9px 11px;margin-bottom:14px;">
      <input id="_npu-chk" type="checkbox" style="transform:scale(1.3);" /> ✅ ยืนยัน · 我确认（不是报价单/价格图片）
    </label>
    <div style="display:flex;gap:10px;justify-content:flex-end;">
      <button id="_npu-cancel" class="btn-secondary" style="font-size:13px;padding:7px 15px;">ยกเลิก · 取消</button>
      <button id="_npu-ok" class="btn-primary" style="font-size:13px;padding:7px 15px;background:#b45309;border-color:#b45309;opacity:.5;pointer-events:none;">📤 อัปโหลดต่อ · 继续上传</button>
    </div>
  </div>`;
  document.body.appendChild(ov);
  const chk = ov.querySelector("#_npu-chk");
  const okBtn = ov.querySelector("#_npu-ok");
  const close = () => ov.remove();
  chk.addEventListener("change", () => {
    const on = chk.checked;
    okBtn.style.opacity = on ? "1" : ".5";
    okBtn.style.pointerEvents = on ? "auto" : "none";
  });
  ov.querySelector("#_npu-cancel").addEventListener("click", close);
  ov.addEventListener("click", (e) => {
    if (e.target === ov) close();
  });
  okBtn.addEventListener("click", () => {
    if (!chk.checked) return;
    close();
    try {
      onConfirm();
    } catch (e) {
      /* ignore */
    }
  });
}

function _pickAndUpload(fieldId, multi, kind, onDone) {
  const pdfOnly = fieldId === "f-qt-doc-url";
  const doPick = () => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = pdfOnly ? "application/pdf" : "image/*,application/pdf";
    if (multi) inp.multiple = true;
    inp.onchange = async () => {
      const files = [...(inp.files || [])];
      for (const f of files) {
        if (pdfOnly) {
          try {
            const h = new Uint8Array(await f.slice(0, 5).arrayBuffer());
            if (!(h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44 && h[3] === 0x46)) {
              toast(
                "📄 ใบเสนอราคาต้องเป็นไฟล์ PDF เท่านั้น (ห้ามรูปถ่าย/สกรีนช็อต) · 报价单只能传PDF电子档(不能拍照/截图)",
                "error",
              );
              continue;
            }
          } catch (e) {
            toast("อ่านไฟล์ไม่ได้ · 读文件失败", "error");
            continue;
          }
        }
        await _doUpload(f, fieldId, multi, kind, onDone);
      }
    };
    inp.click();
  };
  if (_UPLOAD_NO_GATE.includes(fieldId)) {
    doPick();
    return;
  }
  _confirmNonPriceUpload(doPick);
}

/** No-op: Drive connect FAB removed; uploads no longer need Google OAuth. */
export function bindDriveButton() {
  return () => {};
}

/** No-op: Google Identity script is no longer loaded. */
export function loadGoogleIdentity() {}

export { _pickAndUpload };
