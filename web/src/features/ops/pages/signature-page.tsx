import { useRef, useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/util/cn";

export function SignaturePage() {
  const { t } = useTranslation("ops");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<"draw" | "file">("draw");
  const [url, setUrl] = useState("");
  const [dirty, setDirty] = useState(false);

  function draw(event: MouseEvent<HTMLCanvasElement>) {
    if (event.buttons !== 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const box = canvas.getBoundingClientRect();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(event.clientX - box.left, event.clientY - box.top, 1.6, 0, Math.PI * 2);
    ctx.fill();
    setDirty(true);
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setDirty(false);
  }

  function save() {
    if (mode === "draw") {
      if (!dirty) {
        toast.error(t("sig.need_draw"));
        return;
      }
    } else if (!url.trim()) {
      toast.error(t("sig.need_url"));
      return;
    }
    toast.success(t("sig.saved"));
  }

  return (
    <div>
      <PageHead crumb={t("sig.crumb")} title={t("sig.title")} subtitle={t("sig.sub")} />
      <p className="mb-3 text-[11.5px] text-muted-foreground">{t("sig.hint")}</p>
      <div className="mb-3 flex gap-2">
        <button
          type="button"
          onClick={() => setMode("draw")}
          className={cn(
            "flex-1 rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold",
            mode === "draw" ? "border-info bg-info/10 text-info" : "border-border bg-card text-muted-foreground",
          )}
        >
          ✍ {t("sig.mode_draw")}
        </button>
        <button
          type="button"
          onClick={() => setMode("file")}
          className={cn(
            "flex-1 rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold",
            mode === "file" ? "border-info bg-info/10 text-info" : "border-border bg-card text-muted-foreground",
          )}
        >
          📤 {t("sig.mode_file")}
        </button>
      </div>
      {mode === "draw" ? (
        <>
          <canvas
            ref={canvasRef}
            width={640}
            height={180}
            onMouseMove={draw}
            className="mb-1.5 max-w-full cursor-crosshair rounded-[10px] border border-dashed border-muted-foreground bg-card"
          />
          <div className="mb-3 flex items-center justify-between gap-2">
            <small className="text-muted-foreground">{t("sig.draw_hint")}</small>
            <Button type="button" variant="outline" size="sm" className="border-destructive/40 text-destructive" onClick={clearCanvas}>
              🧹 {t("sig.clear")}
            </Button>
          </div>
        </>
      ) : (
        <div className="mb-3">
          <Input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder={t("sig.url_ph")} className="h-9" />
          {url ? <img src={url} alt="" className="mt-2 max-h-[70px] rounded-md border border-border bg-card p-1 object-contain" /> : null}
        </div>
      )}
      <div className="flex gap-2">
        <Button type="button" onClick={save}>
          💾 {t("sig.save")}
        </Button>
      </div>
    </div>
  );
}
