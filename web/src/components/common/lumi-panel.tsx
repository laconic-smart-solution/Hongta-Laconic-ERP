import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import {
  LUMI_DEPT_LABEL,
  LUMI_DEPT_TOPICS,
  LUMI_KB,
  rankLumiKb,
} from "@/components/common/lumi-kb";
import { captureScreenForAnnotate } from "@/components/common/screenshot-annotator";
import { useSession } from "@/shared/queries/auth.query";
import { useStoreCreate } from "@/shared/queries/store.query";

interface ChatMessage {
  id: number;
  sender: "lumi" | "me";
  html?: string;
  text?: string;
  chips?: string[];
  showDeptBtns?: string;
  showEscalate?: string;
}

interface LumiPanelProps {
  open: boolean;
  onClose: () => void;
  dockRef: React.RefObject<HTMLDivElement | null>;
}

const DEFAULT_CHIPS = [
  "เปิด SO ใหม่",
  "อัปโหลดไม่ได้",
  "กรอก/บันทึกไม่ได้",
  "งานค้างที่รอรับงาน",
  "单子在哪张卡",
  "开新单",
];

function computePanelPosition(dockEl: HTMLDivElement | null, expanded: boolean): React.CSSProperties {
  if (expanded) {
    return {
      left: 16,
      right: 16,
      top: 16,
      bottom: 16,
      width: "auto",
      height: "auto",
      maxWidth: "none",
      maxHeight: "none",
    };
  }
  if (!dockEl) {
    return { right: 22, bottom: 90, width: 370, height: 560, maxWidth: "93vw", maxHeight: "80vh" };
  }
  const r = dockEl.getBoundingClientRect();
  const w = Math.min(370, window.innerWidth - 16);
  const left = Math.max(8, r.right - w);
  const bottom = Math.max(12, window.innerHeight - r.top + 10);
  return {
    left,
    bottom,
    top: "auto",
    right: "auto",
    width: w,
    height: 560,
    maxWidth: "93vw",
    maxHeight: "80vh",
  };
}

export function LumiPanel({ open, onClose, dockRef }: LumiPanelProps) {
  const { data: session } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const createTicket = useStoreCreate("supportTickets");

  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [lastQ, setLastQ] = useState("");
  const [attachedImg, setAttachedImg] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({});

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const nextId = useRef(1);

  const pushMsg = (msg: Omit<ChatMessage, "id">) => {
    setMessages((prev) => [...prev, { ...msg, id: nextId.current++ }]);
  };

  useEffect(() => {
    if (!open) return;
    setPanelStyle(computePanelPosition(dockRef.current, expanded));
    const onResize = () => setPanelStyle(computePanelPosition(dockRef.current, expanded));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open, expanded, dockRef]);

  useEffect(() => {
    if (!open) return;
    if (messages.length === 0) {
      const dept = session?.department || "";
      const deptTopics = LUMI_DEPT_TOPICS[dept];
      const initial: ChatMessage[] = [
        {
          id: nextId.current++,
          sender: "lumi",
          html: "สวัสดีค่ะ ฉัน <b>Lumi</b> 🌟 ผู้ช่วยสอนใช้ระบบ HONGTA<br>你好，我是 <b>Lumi</b>，帮你学会用这个系统。问我任何操作问题吧 👇",
        },
      ];
      if (deptTopics) {
        initial.push({
          id: nextId.current++,
          sender: "lumi",
          html: `📌 คำถามยอดฮิตของ <b>${dept}</b> · ${(LUMI_DEPT_LABEL[dept] || dept).replace(/^[①-④🎨👑]\s*/, "")}`,
          chips: deptTopics,
          showDeptBtns: dept,
        });
      } else {
        initial.push({
          id: nextId.current++,
          sender: "lumi",
          chips: DEFAULT_CHIPS,
          showDeptBtns: "",
        });
      }
      setMessages(initial);
    }
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [open, messages.length, session?.department]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages]);

  if (!open) return null;

  function pickDept(dept: string) {
    const topics = LUMI_DEPT_TOPICS[dept] || [];
    pushMsg({
      sender: "lumi",
      html: `📌 คำถามยอดฮิตของ <b>${dept}</b> · ${(LUMI_DEPT_LABEL[dept] || dept).replace(/^[①-④🎨👑]\s*/, "")}`,
      chips: topics,
      showDeptBtns: dept,
    });
  }

  function showTopic(topic: string) {
    const entry = LUMI_KB.find((x) => x.topic === topic);
    if (!entry) return;
    pushMsg({
      sender: "lumi",
      html: entry.a,
      showEscalate: topic,
    });
  }

  function handleAsk(rawQ: string) {
    const q = rawQ.trim();
    if (!q && !attachedImg) return;
    setLastQ(q);
    setInput("");

    if (q) {
      pushMsg({ sender: "me", text: q });
    }

    if (attachedImg) {
      pushMsg({
        sender: "lumi",
        html: "📷 Lumi ยังดูรูปเองไม่ได้ค่ะ แต่กดปุ่ม «🆘 ส่งช่างเทคนิค» ด้านล่างได้เลย เดี๋ยวรูปจะถูกส่งไปให้ช่างดูให้ · Lumi 还看不了图片，但点下面「🆘 发给技术支持」，图片会一起发过去帮你看",
        showEscalate: q || "แนบรูปจาก Lumi · Lumi 附图求助",
      });
      return;
    }

    const ranked = rankLumiKb(q);
    const top = ranked[0] ?? null;
    if (top && top.score >= 3) {
      pushMsg({
        sender: "lumi",
        html: `${top.entry.a}<div style="margin-top:8px;font-size:11px;color:#94a3b8;">ยังไม่หาย? · 照做还是不行?</div>`,
        showEscalate: q,
      });
      const others = ranked
        .slice(1, 3)
        .map((r) => r.entry.topic)
        .filter(Boolean);
      if (others.length) {
        pushMsg({
          sender: "lumi",
          html: "เกี่ยวข้อง · 相关：",
          chips: others,
        });
      }
      return;
    }

    const hints = ranked
      .slice(0, 3)
      .map((r) => r.entry.topic)
      .filter(Boolean);
    pushMsg({
      sender: "lumi",
      html: "🤔 Lumi ยังไม่แน่ใจคำถามนี้ ลองเลือกหัวข้อใกล้เคียง หรือส่งให้ช่างเทคนิคช่วยดูได้เลย · Lumi 暂不确定这个问题，可点下方相近主题或发给技术支持：",
      chips: hints.length ? hints : undefined,
      showEscalate: q,
    });
  }

  async function handleEscalate(questionText?: string) {
    const desc = (questionText || lastQ || "ขอความช่วยเหลือจาก Lumi · Lumi 转技术支持").trim();
    try {
      await createTicket.mutateAsync({
        kind: "support",
        category: "other",
        description: desc,
        status: "open",
        page: location.pathname,
        byName: session?.displayName || session?.email || "",
        byEmail: session?.email || "",
        department: session?.department || "",
        screenshotDataUrl: attachedImg || undefined,
      });
      setAttachedImg(null);
      toast.success("✅ ส่งเรื่องให้ช่างเทคนิคแล้ว · 已发给技术支持");
      onClose();
      navigate("/support");
    } catch {
      toast.error("ส่งเรื่องไม่สำเร็จ · 发送失败");
    }
  }

  async function handleAttachScreenshot() {
    try {
      const img = await captureScreenForAnnotate();
      if (!img) return;
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        setAttachedImg(canvas.toDataURL("image/jpeg", 0.8));
      }
    } catch {
      toast.error("ถ่ายภาพหน้าจอไม่สำเร็จ · 截图失败");
    }
  }

  return (
    <div
      id="lumi-panel"
      style={{
        display: "flex",
        position: "fixed",
        zIndex: 9000,
        background: "#fff",
        border: "1px solid #e5e7eb",
        borderRadius: 16,
        boxShadow: "0 14px 44px rgba(0,0,0,.24)",
        flexDirection: "column",
        overflow: "hidden",
        ...panelStyle,
      }}
    >
      <div
        style={{
          background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
          color: "#fff",
          padding: "13px 16px",
          display: "flex",
          alignItems: "center",
          gap: 9,
        }}
      >
        <span style={{ fontSize: 22 }}>🌟</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: 16 }}>Lumi</div>
          <div style={{ fontSize: 11, opacity: 0.9 }}>ผู้ช่วยใช้งานระบบ · 系统使用助理</div>
        </div>
        <button
          id="lumi-tech-btn"
          type="button"
          title="ส่งปัญหาให้ช่างเทคนิค · 发给技术支持"
          onClick={() => void handleEscalate()}
          style={{
            background: "rgba(255,255,255,.22)",
            border: "none",
            color: "#fff",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
            borderRadius: 7,
            padding: "4px 9px",
          }}
        >
          🆘 ช่าง·技术
        </button>
        <button
          id="lumi-expand"
          type="button"
          title="ขยาย/ย่อ · 满屏/缩小"
          onClick={() => setExpanded((v) => !v)}
          style={{
            background: "none",
            border: "none",
            color: "#fff",
            fontSize: 17,
            cursor: "pointer",
            lineHeight: 1,
          }}
        >
          ⛶
        </button>
        <button
          id="lumi-close"
          type="button"
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            color: "#fff",
            fontSize: 22,
            cursor: "pointer",
            lineHeight: 1,
          }}
        >
          ×
        </button>
      </div>

      <div
        id="lumi-body"
        ref={bodyRef}
        style={{
          flex: 1,
          overflowY: "auto",
          padding: 14,
          background: "#f8fafc",
          fontSize: 13,
          lineHeight: 1.55,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              alignSelf: m.sender === "me" ? "flex-end" : "flex-start",
              maxWidth: "90%",
              background: m.sender === "me" ? "#6366f1" : "#fff",
              color: m.sender === "me" ? "#fff" : "#1e293b",
              border: m.sender === "me" ? "none" : "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "9px 12px",
              boxShadow: "0 1px 2px rgba(0,0,0,.04)",
            }}
          >
            {m.text ? <div>{m.text}</div> : null}
            {m.html ? <div dangerouslySetInnerHTML={{ __html: m.html }} /> : null}
            {m.chips?.length ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 8 }}>
                {m.chips.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => showTopic(topic)}
                    style={{
                      background: "#eef2ff",
                      color: "#4338ca",
                      border: "1px solid #c7d2fe",
                      borderRadius: 999,
                      padding: "3px 9px",
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {topic}
                  </button>
                ))}
              </div>
            ) : null}
            {m.showDeptBtns !== undefined ? (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 5,
                  marginTop: 9,
                  paddingTop: 7,
                  borderTop: "1px dashed #e2e8f0",
                }}
              >
                <span style={{ fontSize: 11, color: "#94a3b8", width: "100%" }}>เลือกฝ่าย · 按部门看：</span>
                {Object.keys(LUMI_DEPT_TOPICS).map((dept) => {
                  const active = dept === m.showDeptBtns;
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => pickDept(dept)}
                      style={{
                        background: active ? "#6366f1" : "#f8fafc",
                        color: active ? "#fff" : "#475569",
                        border: "1px solid #cbd5e1",
                        borderRadius: 8,
                        padding: "3px 8px",
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {LUMI_DEPT_LABEL[dept] || dept}
                    </button>
                  );
                })}
              </div>
            ) : null}
            {m.showEscalate !== undefined ? (
              <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => void handleEscalate(m.showEscalate)}
                  style={{
                    background: "#fee2e2",
                    color: "#b91c1c",
                    border: "1px solid #fecaca",
                    borderRadius: 8,
                    padding: "4px 10px",
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  🆘 ส่งช่างเทคนิค · 发给技术支持
                </button>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {attachedImg ? (
        <div
          id="lumi-imgchip"
          style={{
            padding: "6px 10px 0",
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: "#fff",
          }}
        >
          <img
            src={attachedImg}
            alt="attachment"
            style={{ height: 36, width: 56, objectFit: "cover", borderRadius: 6, border: "1px solid #cbd5e1" }}
          />
          <span style={{ fontSize: 11.5, color: "#475569", flex: 1 }}>แนบภาพแล้ว · 已附截图</span>
          <button
            type="button"
            onClick={() => setAttachedImg(null)}
            style={{ background: "none", border: "none", color: "#dc2626", cursor: "pointer", fontSize: 14 }}
          >
            ✕
          </button>
        </div>
      ) : null}

      <div
        style={{
          borderTop: "1px solid #e5e7eb",
          padding: 10,
          display: "flex",
          gap: 6,
          background: "#fff",
          alignItems: "center",
        }}
      >
        <button
          id="lumi-img-btn"
          type="button"
          title="แนบรูป/สกรีนช็อต · 加图片"
          onClick={() => void handleAttachScreenshot()}
          style={{
            background: "#eef2ff",
            color: "#4338ca",
            border: "1px solid #c7d2fe",
            borderRadius: 9,
            padding: "0 10px",
            height: 38,
            fontSize: 16,
            cursor: "pointer",
            flex: "none",
          }}
        >
          📷
        </button>
        <input
          id="lumi-input"
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAsk(input);
          }}
          placeholder="พิมพ์คำถาม · 输入问题…"
          autoComplete="off"
          style={{
            flex: 1,
            minWidth: 0,
            padding: "9px 11px",
            border: "1px solid #cbd5e1",
            borderRadius: 9,
            fontSize: 13,
          }}
        />
        <button
          id="lumi-send"
          type="button"
          onClick={() => handleAsk(input)}
          style={{
            background: "#6366f1",
            color: "#fff",
            border: "none",
            borderRadius: 9,
            padding: "0 15px",
            height: 38,
            fontSize: 15,
            cursor: "pointer",
            flex: "none",
          }}
        >
          ➤
        </button>
      </div>
    </div>
  );
}
