import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { FileMediaImg } from "@/components/common/file-media-img";
import { UploadConfirmDialog } from "@/components/common/upload-confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useHeaderModals } from "@/features/ops/lib/header-modals";
import { cn } from "@/util/cn";
import { useSession } from "@/shared/queries/auth.query";
import { useProfileUser, useStoreSave } from "@/shared/queries/store.query";
import { uploadFile } from "@/shared/services/file.service";

function croppedBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  const w = canvas.width;
  const h = canvas.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let found = false;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (data[(y * w + x) * 4 + 3] > 12) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (!found) return Promise.resolve(null);
  const pad = 10;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w, maxX + pad);
  maxY = Math.min(h, maxY + pad);
  const out = document.createElement("canvas");
  out.width = Math.max(1, maxX - minX);
  out.height = Math.max(1, maxY - minY);
  out.getContext("2d")?.drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return new Promise((resolve) => out.toBlob((blob) => resolve(blob), "image/png"));
}

export function SignatureDialog() {
  const { t, i18n } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const open = useHeaderModals((s) => s.signatureOpen);
  const setOpen = useHeaderModals((s) => s.setSignatureOpen);
  const { data: session } = useSession();
  const { data: profile, refetch } = useProfileUser();
  const saveProfile = useStoreSave("userProfiles");
  const saveUser = useStoreSave("users");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [mode, setMode] = useState<"draw" | "file">("draw");
  const [hasInk, setHasInk] = useState(false);
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadConfirmOpen, setUploadConfirmOpen] = useState(false);

  function initCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1e293b";
    setHasInk(false);
  }

  useEffect(() => {
    if (!open) return;
    const cur = String((profile?.profile as Record<string, unknown> | undefined)?.signatureUrl ?? "").trim();
    setUrl(cur && !cur.startsWith("data:") ? cur : "");
    setMode("draw");
    const timer = window.setTimeout(initCanvas, 40);
    return () => window.clearTimeout(timer);
  }, [open, profile]);

  function pos(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    event.preventDefault();
    drawing.current = true;
    last.current = pos(event);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    event.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !last.current) return;
    const next = pos(event);
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    last.current = next;
    setHasInk(true);
  }

  function onPointerUp() {
    drawing.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
  }

  async function onSave() {
    const uid = session?.id;
    if (!uid) {
      toast.error(tCommon("error"));
      return;
    }
    setSaving(true);
    try {
      let signatureUrl = "";
      if (mode === "draw") {
        const canvas = canvasRef.current;
        if (!canvas || !hasInk) {
          toast.error(t("sig.need_draw"));
          return;
        }
        const blob = await croppedBlob(canvas);
        if (!blob) {
          toast.error(t("sig.need_draw"));
          return;
        }
        const uploaded = await uploadFile(blob, "signatures", `signature-${uid}.png`);
        signatureUrl = uploaded.relativePath;
      } else {
        const pasted = url.trim();
        if (!pasted) {
          toast.error(t("sig.need_url"));
          return;
        }
        // Already a file-service path or legacy absolute URL — keep as-is.
        if (!pasted.startsWith("data:") && !pasted.startsWith("blob:")) {
          signatureUrl = pasted;
        } else {
          const res = await fetch(pasted);
          const blob = await res.blob();
          const uploaded = await uploadFile(blob, "signatures", `signature-${uid}.png`);
          signatureUrl = uploaded.relativePath;
        }
      }
      await saveProfile.mutateAsync({ id: uid, body: { signatureUrl } });
      try {
        await saveUser.mutateAsync({ id: uid, body: { signatureUrl } });
      } catch {
        /* users doc may be keyed differently; profile is what loadCurrentUser reads */
      }
      await refetch();
      toast.success(t("sig.saved"));
      setOpen(false);
    } catch (error) {
      toast.error((error as Error).message || tCommon("error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="signature-dialog max-w-[460px] gap-0 p-0 sm:max-w-[460px]">
          <div className="flex items-center justify-between border-b border-border px-4 py-3 pr-12">
            <DialogTitle className="text-[15px] font-bold">✍ {t("sig.title")}</DialogTitle>
            <DialogDescription className="sr-only">{t("sig.hint")}</DialogDescription>
          </div>
          <div className="px-4 py-3.5">
            <p className="mb-2.5 text-[11.5px] text-muted-foreground">{t("sig.hint")}</p>
            <div className="mb-2.5 flex gap-2">
              <button
                type="button"
                className={cn("sig-mode-btn", mode === "draw" && "is-active")}
                onClick={() => {
                  setMode("draw");
                  window.setTimeout(initCanvas, 30);
                }}
              >
                ✍ {t("sig.mode_draw")}
              </button>
              <button type="button" className={cn("sig-mode-btn", mode === "file" && "is-active")} onClick={() => setMode("file")}>
                📤 {t("sig.mode_file")}
              </button>
            </div>
            {mode === "draw" ? (
              <div>
                <canvas
                  ref={canvasRef}
                  className="sig-canvas"
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerLeave={onPointerUp}
                  onPointerCancel={onPointerUp}
                />
                <div className="mt-1.5 flex items-center justify-between">
                  <small className="text-[#94a3b8]">{t("sig.draw_hint")}</small>
                  <button type="button" className="sig-clear-btn" onClick={clearCanvas}>
                    🧹 {t("sig.clear")}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    className="search-input min-w-0 flex-1"
                    placeholder={t("sig.url_ph")}
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file) return;
                      try {
                        const uploaded = await uploadFile(file, "signatures");
                        setUrl(uploaded.relativePath);
                      } catch (error) {
                        toast.error((error as Error).message || tCommon("error"));
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setUploadConfirmOpen(true)}
                    className="attach-img-btn shrink-0 whitespace-nowrap"
                  >
                    📤 {i18n.language === "original" ? "อัปโหลด · 上传" : i18n.language === "th" ? "อัปโหลด" : i18n.language === "zh" ? "上传" : "Upload"}
                  </button>
                </div>
                {url.trim() ? (
                  <FileMediaImg
                    value={url.trim()}
                    className="mt-2 max-h-[70px] max-w-full rounded border border-border bg-white object-contain p-0.5"
                  />
                ) : null}
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 px-4 py-3">
            <button type="button" className="sig-cancel-btn" onClick={() => setOpen(false)}>
              {tCommon("cancel")}
            </button>
            <button
              type="submit"
              className="sig-save-btn"
              disabled={saving || saveProfile.isPending}
              onClick={() => void onSave()}
            >
              💾 {t("sig.save")}
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <UploadConfirmDialog
        open={uploadConfirmOpen}
        onOpenChange={setUploadConfirmOpen}
        onConfirm={() => fileInputRef.current?.click()}
      />
    </>
  );
}
