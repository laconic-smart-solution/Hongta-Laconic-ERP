import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { LumiPanel } from "@/components/common/lumi-panel";
import {
  captureScreenForAnnotate,
  ScreenshotAnnotator,
} from "@/components/common/screenshot-annotator";

const FAB_POS_KEY = "hongta_fab_dock_pos";

/** FAB dock — screenshot + Lumi. Drive connect removed (Laconic file-service uploads). */
export function FabDock() {
  const { t } = useTranslation("billing");
  const [shotImage, setShotImage] = useState<HTMLImageElement | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [lumiOpen, setLumiOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;

    const clampApply = (left: number, top: number) => {
      const maxL = window.innerWidth - dock.offsetWidth - 4;
      const maxT = window.innerHeight - dock.offsetHeight - 4;
      const cl = Math.max(4, Math.min(maxL, left));
      const ct = Math.max(4, Math.min(maxT, top));
      dock.style.left = `${cl}px`;
      dock.style.top = `${ct}px`;
      dock.style.right = "auto";
      dock.style.bottom = "auto";
      return { left: cl, top: ct };
    };

    try {
      const saved = JSON.parse(localStorage.getItem(FAB_POS_KEY) || "null") as { left?: number; top?: number } | null;
      if (saved && typeof saved.left === "number" && typeof saved.top === "number") {
        clampApply(saved.left, saved.top);
      }
    } catch {
      // ignore invalid stored position
    }

    let dragged = false;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button != null && e.button !== 0) return;
      const r = dock.getBoundingClientRect();
      const ox = e.clientX - r.left;
      const oy = e.clientY - r.top;
      const sx = e.clientX;
      const sy = e.clientY;
      dragged = false;

      const onMove = (ev: PointerEvent) => {
        if (!dragged && Math.abs(ev.clientX - sx) < 5 && Math.abs(ev.clientY - sy) < 5) return;
        dragged = true;
        const pos = clampApply(ev.clientX - ox, ev.clientY - oy);
        try {
          localStorage.setItem(FAB_POS_KEY, JSON.stringify(pos));
        } catch {
          // ignore storage failure
        }
      };

      const onUp = () => {
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
      };
      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
    };

    const onClickCapture = (e: MouseEvent) => {
      if (dragged) {
        e.stopPropagation();
        e.preventDefault();
        dragged = false;
      }
    };

    const onResize = () => {
      if (dock.style.left) {
        const r = dock.getBoundingClientRect();
        clampApply(r.left, r.top);
      }
    };

    dock.addEventListener("pointerdown", onPointerDown);
    dock.addEventListener("click", onClickCapture, true);
    window.addEventListener("resize", onResize);
    return () => {
      dock.removeEventListener("pointerdown", onPointerDown);
      dock.removeEventListener("click", onClickCapture, true);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  async function onScreenshot() {
    if (capturing) return;
    if (!navigator.mediaDevices?.getDisplayMedia) {
      toast.error(t("chrome.ss_unsupported"));
      return;
    }
    setCapturing(true);
    try {
      const img = await captureScreenForAnnotate();
      if (img) setShotImage(img);
    } catch {
      toast.error(t("chrome.ss_fail"));
    } finally {
      setCapturing(false);
    }
  }

  return (
    <>
      <div id="fab-dock" ref={dockRef} className="fab-dock" style={{ touchAction: "none" }}>
        <button
          type="button"
          className="fab-btn shot"
          title={t("chrome.fab_shot")}
          disabled={capturing}
          onClick={() => void onScreenshot()}
        >
          📷
        </button>
        <button
          type="button"
          id="lumi-fab"
          className="fab-btn lumi"
          title={t("chrome.fab_lumi")}
          onClick={() => setLumiOpen((v) => !v)}
        >
          💬
        </button>
      </div>
      <LumiPanel open={lumiOpen} onClose={() => setLumiOpen(false)} dockRef={dockRef} />
      <ScreenshotAnnotator image={shotImage} onClose={() => setShotImage(null)} />
    </>
  );
}
