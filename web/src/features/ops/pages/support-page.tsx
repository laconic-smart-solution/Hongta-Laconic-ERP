import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { PageHead } from "@/components/common/page-head";
import { FILTER_SELECT_CLASS } from "@/constants/filter";
import { str } from "@/features/ops/lib/ops-collections";
import { useSession } from "@/shared/queries/auth.query";
import { useStoreDocs, useStoreSave } from "@/shared/queries/store.query";

const SUP_CATS: Record<string, { th: string; zh: string; perm?: boolean }> = {
  input: { th: "กรอก/บันทึกไม่ได้", zh: "输入不了/存不了", perm: true },
  upload: { th: "อัปโหลดรูป/ไฟล์ไม่ได้", zh: "传不了图/文件" },
  slow: { th: "ช้า/เปิดไม่ขึ้น/ค้าง", zh: "很慢/打不开/卡住" },
  other: { th: "อื่น ๆ", zh: "其它" },
};

const SUP_STATUS: Record<string, { th: string; zh: string; bg: string; color: string }> = {
  open: { th: "รอดูแล", zh: "未处理", bg: "#fef3c7", color: "#92400e" },
  resolved: { th: "แก้แล้ว", zh: "已解决", bg: "#dcfce7", color: "#166534" },
  toPaul: { th: "ปัญหาสิทธิ์·แจ้ง Paul", zh: "权限问题·转Paul", bg: "#e0e7ff", color: "#3730a3" },
  toBoss: { th: "บั๊ก·ส่งอัง", zh: "真bug·转 Ang(助理)", bg: "#fee2e2", color: "#b91c1c" },
};

const SUPPORT_FIXES: Record<string, string[]> = {
  upload: [
    "รีเฟรชหน้า Ctrl+Shift+R แล้วอัปโหลดอีกครั้ง · 刷新页面 Ctrl+Shift+R 再传一次",
    "ใบเสนอราคา(QT) ต้องเป็น PDF เท่านั้น ห้ามรูปถ่าย/สกรีนช็อต · 报价单(QT)只能传PDF,不能拍照/截图",
    "ไฟล์ใหญ่เกินไป → ย่อรูป/บีบไฟล์ก่อน · 文件太大→先压小/压缩再传",
  ],
  input: [
    "รีเฟรชหน้า Ctrl+Shift+R แล้วลองใหม่ · 刷新页面 Ctrl+Shift+R 再试",
    "อาจไม่มีสิทธิ์ 'บันทึก/แก้ไข' → แจ้ง Paul เปิดสิทธิ์ให้ · 可能没'保存/编辑'权限→通知 Paul 开",
    "งานของฝ่ายอื่น/ของคนอื่น ระบบล็อกไว้ (ปกติ) → ให้คนที่รับผิดชอบทำ · 别的部门/别人负责的单会被锁(正常)→找负责人做",
  ],
  slow: [
    "รีเฟรช Ctrl+Shift+R · 刷新 Ctrl+Shift+R",
    "ลองสลับเน็ต Wi-Fi / 4G แล้วเข้าใหม่ · 切换网络后重试",
  ],
  other: [
    "รีเฟรช Ctrl+Shift+R แล้วลองใหม่ · 刷新 Ctrl+Shift+R 再试",
  ],
};

function formatDateTime(value: unknown): string {
  const s = str(value);
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s.slice(0, 16).replace("T", " ");
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear() + 543).slice(-2)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SupportPage() {
  const { t } = useTranslation("ops");
  const { t: tCommon } = useTranslation("common");
  const { data: session } = useSession();
  const store = useStoreDocs("supportTickets");
  const save = useStoreSave("supportTickets");
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [replies, setReplies] = useState<Record<string, string>>({});

  const all = useMemo(() => {
    return (store.data ?? [])
      .filter((doc) => str(doc.kind) !== "ops")
      .sort((a, b) => str(b.createdAt).localeCompare(str(a.createdAt)));
  }, [store.data]);

  const rows = useMemo(
    () => (filter === "open" ? all.filter((doc) => (str(doc.status) || "open") === "open") : all),
    [all, filter],
  );

  async function updateTicket(id: string, status: string, replyText: string) {
    try {
      const patch: Record<string, unknown> = {
        status,
        handledBy: session?.id || "",
        handledByName: session?.displayName || session?.email || "",
        handledAt: new Date().toISOString(),
      };
      if (replyText.trim()) patch.reply = replyText.trim();
      await save.mutateAsync({ id, body: patch });
      toast.success(status === "resolved" ? "✅ แก้แล้ว · 已解决" : "อัปเดตแล้ว · 已更新");
    } catch {
      toast.error(tCommon("error"));
    }
  }

  function copyTicket(doc: Record<string, unknown>) {
    const catKey = str(doc.category) || "other";
    const cat = SUP_CATS[catKey] ?? SUP_CATS.other;
    const ctx = (doc.ctx as Record<string, unknown> | undefined) ?? {};
    const txt = [
      "🛠 报障 / 系统问题 (HONGTA Tracker)",
      `类型: ${cat.zh}`,
      `问题: ${str(doc.message ?? doc.title ?? doc.body)}`,
      `报告人: ${str(doc.reporterName ?? doc.reporterEmail)} · ${str(doc.reporterDept) || "—"}`,
      `版本: ${str(ctx.version) || "—"} · 出问题的页面: ${str(ctx.page) || "—"}`,
      str(doc.imageUrl) ? `截图(可直接打开): ${str(doc.imageUrl)}` : doc.imageData ? "截图: 有(已存系统里, 让Claude读 supportTickets 那条看)" : "截图: 无",
      `设备: ${str(ctx.ua) || "—"}`,
    ].join("\n");
    const msg = "📋 คัดลอกแล้ว! วางให้โปรแกรมเมอร์/Claude ได้เลย · 已复制，可直接发给程序员";
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(txt).then(() => toast.success(msg));
    } else {
      const ta = document.createElement("textarea");
      ta.value = txt;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast.success(msg);
    }
  }

  if (store.isLoading) return <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>;

  return (
    <div>
      <PageHead crumb={t("sup.crumb")} title={t("sup.title")} subtitle={t("sup.sub")} />
      <div className="mb-4 flex items-center gap-2">
        <label className="text-[13px] text-muted-foreground">{t("sup.show")}:</label>
        <select className={FILTER_SELECT_CLASS} value={filter} onChange={(event) => setFilter(event.target.value as "open" | "all")}>
          <option value="open">{t("sup.open")}</option>
          <option value="all">{t("sup.all")}</option>
        </select>
      </div>
      {rows.length === 0 ? (
        <div className="sd-empty">{t("sup.empty")}</div>
      ) : (
        <div className="space-y-2.5">
          {rows.map((doc) => {
            const id = str(doc.id);
            const catKey = str(doc.category) || "other";
            const cat = SUP_CATS[catKey] ?? SUP_CATS.other;
            const statusKey = str(doc.status) || "open";
            const st = SUP_STATUS[statusKey] ?? SUP_STATUS.open;
            const isOpen = statusKey === "open";
            const ctx = (doc.ctx as Record<string, unknown> | undefined) ?? {};
            const img = str(doc.imageData ?? doc.imageUrl);
            const fixes = SUPPORT_FIXES[catKey] ?? SUPPORT_FIXES.other;
            const replyVal = replies[id] ?? (fixes[0] || "");
            const msgText = str(doc.message ?? doc.title ?? doc.body);

            return (
              <div key={id} className="rounded-[10px] border border-border bg-card px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-foreground">
                    {cat.th} <span className="text-[0.85em] font-medium text-muted-foreground">{cat.zh}</span>
                  </div>
                  <span
                    className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                    style={{ background: st.bg, color: st.color }}
                  >
                    {st.th}·{st.zh}
                  </span>
                </div>

                <div className="mt-1.5 whitespace-pre-wrap text-[14px] text-foreground">{msgText}</div>

                {img ? (
                  <div className="mt-2">
                    <img
                      src={img}
                      alt="report"
                      className="max-h-[240px] max-w-[340px] cursor-zoom-in rounded-lg border border-border object-contain"
                      onClick={() => window.open(img, "_blank", "noopener,noreferrer")}
                    />
                  </div>
                ) : null}

                <div className="mt-1.5 text-xs text-muted-foreground">
                  👤 {str(doc.reporterName ?? doc.reporterEmail) || "—"} · {formatDateTime(doc.createdAt)}
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground">
                  🖥 {str(ctx.version) || "—"} · หน้า/页 {str(ctx.page) || "—"} · ฝ่าย/部门 {str(doc.reporterDept) || "—"}
                </div>

                {cat.perm ? (
                  <div className="mt-1.5 text-[11px] text-muted-foreground">
                    💡 กรอก/บันทึกไม่ได้ มักเป็นเรื่องสิทธิ์ → แจ้ง Paul · &quot;存不了&quot;多为权限 → 找Paul
                  </div>
                ) : null}

                {isOpen ? (
                  <div className="mt-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs">
                    <div className="mb-1 font-bold text-green-800">
                      💡 วิธีแก้ที่พบบ่อย (ให้พนักงานลองก่อน) · 常见解法(先让员工照这个试)
                    </div>
                    <ol className="m-0 list-decimal space-y-0.5 pl-4 text-slate-700">
                      {fixes.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ol>
                  </div>
                ) : null}

                {str(doc.reply) ? (
                  <div className="mt-2 border-l-[3px] border-slate-400 bg-slate-50 px-2.5 py-1.5 text-xs">
                    💬 {str(doc.reply)}{" "}
                    {str(doc.handledByName) ? <span className="text-muted-foreground">— {str(doc.handledByName)}</span> : null}
                  </div>
                ) : null}

                {isOpen ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <input
                      type="text"
                      value={replyVal}
                      onChange={(e) => setReplies((prev) => ({ ...prev, [id]: e.target.value }))}
                      placeholder="ตอบ/บันทึกวิธีแก้ · 回复/记录处理办法"
                      className="min-w-[150px] flex-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={save.isPending}
                      onClick={() => void updateTicket(id, "resolved", replyVal)}
                      className="rounded-md border border-green-300 bg-green-50 px-2.5 py-1.5 text-xs font-bold text-green-800 hover:bg-green-100"
                    >
                      ✅ แก้แล้ว·已解决
                    </button>
                    <button
                      type="button"
                      disabled={save.isPending}
                      onClick={() => void updateTicket(id, "toPaul", replyVal)}
                      className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
                    >
                      🔑 สิทธิ์·转Paul
                    </button>
                    <button
                      type="button"
                      disabled={save.isPending}
                      onClick={() => void updateTicket(id, "toBoss", replyVal)}
                      className="rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      🐞 บั๊กจริง·ส่งอัง
                    </button>
                    <button
                      type="button"
                      onClick={() => copyTicket(doc)}
                      className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                    >
                      📋 คัดลอกให้โปรแกรมเมอร์·复制给程序员
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyTicket(doc)}
                      className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100"
                    >
                      📋 คัดลอกให้โปรแกรมเมอร์·复制给程序员
                    </button>
                    <button
                      type="button"
                      disabled={save.isPending}
                      onClick={() => void updateTicket(id, "open", "")}
                      className="rounded-md border border-border bg-card px-2.5 py-1 text-[11px] hover:bg-muted"
                    >
                      ↩ เปิดใหม่·重开
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
