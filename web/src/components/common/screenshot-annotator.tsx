import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { cn } from "@/util/cn";

type Tool = "rect" | "arrow" | "pen" | "text";

type Point = { x: number; y: number };

type Shape =
  | { type: "rect"; x: number; y: number; w: number; h: number; color: string; width: number }
  | { type: "arrow"; x1: number; y1: number; x2: number; y2: number; color: string; width: number }
  | { type: "pen"; pts: Point[]; color: string; width: number }
  | { type: "text"; x: number; y: number; text: string; color: string; size: number };

const COLORS = ["#e11d48", "#f59e0b", "#2563eb", "#16a34a", "#0f172a"] as const;

function drawShape(ctx: CanvasRenderingContext2D, s: Shape, lineW: number) {
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = ("width" in s ? s.width : lineW) || lineW;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (s.type === "rect") {
    ctx.strokeRect(s.x, s.y, s.w, s.h);
  } else if (s.type === "arrow") {
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
    const h = (s.width || lineW) * 4;
    ctx.beginPath();
    ctx.moveTo(s.x2, s.y2);
    ctx.lineTo(s.x2 - h * Math.cos(a - Math.PI / 6), s.y2 - h * Math.sin(a - Math.PI / 6));
    ctx.moveTo(s.x2, s.y2);
    ctx.lineTo(s.x2 - h * Math.cos(a + Math.PI / 6), s.y2 - h * Math.sin(a + Math.PI / 6));
    ctx.stroke();
  } else if (s.type === "pen") {
    ctx.beginPath();
    s.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  } else if (s.type === "text") {
    ctx.font = `bold ${s.size}px sans-serif`;
    ctx.textBaseline = "top";
    const w = ctx.measureText(s.text).width;
    ctx.fillStyle = "rgba(255,255,255,.78)";
    ctx.fillRect(s.x - 3, s.y - 2, w + 6, s.size + 6);
    ctx.fillStyle = s.color;
    ctx.fillText(s.text, s.x, s.y);
  }
}

/** Capture the current tab (hides FAB dock briefly, like Testing). */
export async function captureScreenForAnnotate(): Promise<HTMLImageElement | null> {
  if (!navigator.mediaDevices?.getDisplayMedia) return null;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: "browser" } as MediaTrackConstraints,
      audio: false,
      // Chrome-only hint to prefer current tab
      preferCurrentTab: true,
    } as DisplayMediaStreamOptions);
  } catch {
    return null; // user cancelled
  }

  try {
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    await video.play();

    const dock = document.getElementById("fab-dock");
    if (dock) dock.style.visibility = "hidden";
    await new Promise((r) => setTimeout(r, 280));

    const cap = document.createElement("canvas");
    cap.width = video.videoWidth || 1280;
    cap.height = video.videoHeight || 720;
    cap.getContext("2d")!.drawImage(video, 0, 0, cap.width, cap.height);
    if (dock) dock.style.visibility = "visible";
    stream.getTracks().forEach((t) => t.stop());

    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image load failed"));
      img.src = cap.toDataURL("image/png");
    });
  } catch (error) {
    stream.getTracks().forEach((t) => t.stop());
    const dock = document.getElementById("fab-dock");
    if (dock) dock.style.visibility = "visible";
    throw error;
  }
}

interface ScreenshotAnnotatorProps {
  image: HTMLImageElement | null;
  onClose: () => void;
}

export function ScreenshotAnnotator({ image, onClose }: ScreenshotAnnotatorProps) {
  const { t } = useTranslation("billing");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool>("rect");
  const [color, setColor] = useState<string>(COLORS[0]);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const shapesRef = useRef<Shape[]>([]);
  const drawingRef = useRef(false);
  const startRef = useRef<Point | null>(null);
  const penPtsRef = useRef<Point[] | null>(null);
  const previewRef = useRef<Shape | null>(null);
  const lineWRef = useRef(5);
  const textSizeRef = useRef(26);
  const toolRef = useRef(tool);
  const colorRef = useRef(color);
  const imageRef = useRef(image);

  toolRef.current = tool;
  colorRef.current = color;
  imageRef.current = image;
  shapesRef.current = shapes;

  function redraw(preview?: Shape | null) {
    const cv = canvasRef.current;
    const img = imageRef.current;
    if (!cv || !img) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    const list = preview ? shapesRef.current.concat([preview]) : shapesRef.current;
    list.forEach((s) => drawShape(ctx, s, lineWRef.current));
  }

  useEffect(() => {
    if (!image) return;
    const cv = canvasRef.current;
    if (!cv) return;
    cv.width = image.naturalWidth;
    cv.height = image.naturalHeight;
    lineWRef.current = Math.max(3, Math.round(cv.width / 430));
    textSizeRef.current = Math.max(16, Math.round(cv.width / 52));
    setShapes([]);
    shapesRef.current = [];
    setTool("rect");
    setColor(COLORS[0]);
    redraw();
  }, [image]);

  useEffect(() => {
    redraw();
  }, [shapes]);

  function xy(e: React.PointerEvent<HTMLCanvasElement>): Point {
    const cv = canvasRef.current!;
    const r = cv.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (cv.width / r.width),
      y: (e.clientY - r.top) * (cv.height / r.height),
    };
  }

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!imageRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = xy(e);
    if (toolRef.current === "text") {
      const text = window.prompt(t("chrome.ss_text_prompt"));
      if (text?.trim()) {
        const next: Shape = {
          type: "text",
          x: p.x,
          y: p.y,
          text: text.trim(),
          color: colorRef.current,
          size: textSizeRef.current,
        };
        setShapes((prev) => [...prev, next]);
      }
      return;
    }
    drawingRef.current = true;
    startRef.current = p;
    if (toolRef.current === "pen") penPtsRef.current = [p];
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !startRef.current) return;
    const p = xy(e);
    const start = startRef.current;
    const c = colorRef.current;
    const w = lineWRef.current;
    let preview: Shape | null = null;
    if (toolRef.current === "rect") {
      preview = {
        type: "rect",
        x: Math.min(start.x, p.x),
        y: Math.min(start.y, p.y),
        w: Math.abs(p.x - start.x),
        h: Math.abs(p.y - start.y),
        color: c,
        width: w,
      };
    } else if (toolRef.current === "arrow") {
      preview = { type: "arrow", x1: start.x, y1: start.y, x2: p.x, y2: p.y, color: c, width: w };
    } else if (toolRef.current === "pen") {
      penPtsRef.current = [...(penPtsRef.current || []), p];
      preview = { type: "pen", pts: penPtsRef.current, color: c, width: w };
    }
    previewRef.current = preview;
    redraw(preview);
  }

  function onPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !startRef.current) return;
    const p = xy(e);
    const start = startRef.current;
    const c = colorRef.current;
    const w = lineWRef.current;
    let next: Shape | null = null;
    if (toolRef.current === "rect") {
      const s = {
        type: "rect" as const,
        x: Math.min(start.x, p.x),
        y: Math.min(start.y, p.y),
        w: Math.abs(p.x - start.x),
        h: Math.abs(p.y - start.y),
        color: c,
        width: w,
      };
      if (s.w > 4 && s.h > 4) next = s;
    } else if (toolRef.current === "arrow") {
      if (Math.hypot(p.x - start.x, p.y - start.y) > 6) {
        next = { type: "arrow", x1: start.x, y1: start.y, x2: p.x, y2: p.y, color: c, width: w };
      }
    } else if (toolRef.current === "pen") {
      if (penPtsRef.current && penPtsRef.current.length > 1) {
        next = { type: "pen", pts: penPtsRef.current, color: c, width: w };
      }
      penPtsRef.current = null;
    }
    drawingRef.current = false;
    startRef.current = null;
    previewRef.current = null;
    if (next) setShapes((prev) => [...prev, next!]);
    else redraw();
  }

  function copyCanvas() {
    const cv = canvasRef.current;
    if (!cv) return;
    cv.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        toast.success(t("chrome.ss_copied"));
      } catch {
        toast.error(t("chrome.ss_copy_fail"));
      }
    }, "image/png");
  }

  function downloadCanvas() {
    const cv = canvasRef.current;
    if (!cv) return;
    cv.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `hongta-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success(t("chrome.ss_downloaded"));
    }, "image/png");
  }

  if (!image) return null;

  return (
    <div
      id="screenshot-overlay"
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/70 p-4"
    >
      <div className="max-h-[94vh] max-w-[95vw] overflow-auto rounded-[14px] bg-white p-3 shadow-[0_20px_60px_rgba(0,0,0,.4)]">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <b className="mr-1 text-sm">{t("chrome.ss_title")}</b>
          {(
            [
              ["rect", "▭", "chrome.ss_tool_rect"],
              ["arrow", "➤", "chrome.ss_tool_arrow"],
              ["pen", "✏️", "chrome.ss_tool_pen"],
              ["text", "🅰", "chrome.ss_tool_text"],
            ] as const
          ).map(([id, icon, key]) => (
            <button
              key={id}
              type="button"
              title={t(key)}
              className={cn(
                "ss-tool h-8 min-w-[34px] rounded-[7px] border-[1.5px] bg-white px-[7px] text-[15px] leading-none",
                tool === id ? "border-sky-600 bg-sky-100" : "border-slate-300",
              )}
              onClick={() => setTool(id)}
            >
              {icon}
            </button>
          ))}
          <span className="w-1.5" />
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              className={cn(
                "size-6 rounded-full border-2 border-white p-0",
                color === c ? "outline outline-[2.5px] outline-slate-900" : "outline outline-[1.5px] outline-slate-300",
              )}
              style={{ background: c }}
              onClick={() => setColor(c)}
            />
          ))}
          <span className="w-1.5" />
          <button
            type="button"
            className="rounded-[7px] border border-slate-300 bg-white px-3 py-1.5 text-[13px]"
            title={t("chrome.ss_undo")}
            onClick={() => setShapes((prev) => prev.slice(0, -1))}
          >
            {t("chrome.ss_undo")}
          </button>
          <button
            type="button"
            className="rounded-[7px] border border-slate-300 bg-white px-3 py-1.5 text-[13px]"
            title={t("chrome.ss_clear")}
            onClick={() => setShapes([])}
          >
            {t("chrome.ss_clear")}
          </button>
          <span className="flex-1" />
          <button
            type="button"
            className="rounded-[7px] border-none bg-primary px-3.5 py-1.5 text-[13px] font-semibold text-primary-foreground"
            onClick={copyCanvas}
          >
            {t("chrome.ss_copy")}
          </button>
          <button
            type="button"
            className="rounded-[7px] border border-slate-300 bg-white px-3.5 py-1.5 text-[13px]"
            onClick={downloadCanvas}
          >
            {t("chrome.ss_download")}
          </button>
          <button
            type="button"
            className="rounded-[7px] border border-slate-300 bg-white px-3 py-1.5 text-[13px]"
            onClick={onClose}
          >
            {t("chrome.ss_close")}
          </button>
        </div>
        <p className="mb-1.5 text-[11.5px] text-slate-500">{t("chrome.ss_hint")}</p>
        <div className="max-h-[75vh] overflow-auto rounded-lg bg-slate-100 p-2 text-center">
          <canvas
            ref={canvasRef}
            className="max-w-full rounded-md border border-slate-200 bg-white"
            style={{ cursor: tool === "text" ? "text" : "crosshair" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          />
        </div>
      </div>
    </div>
  );
}
