import { useState } from "react";
import { toast } from "sonner";

import { formatWhen, isoTime, str } from "@/features/ops/lib/ops-collections";
import type { UsersActor } from "@/features/ops/lib/use-users-actor";
import { useStoreDocs } from "@/shared/queries/store.query";

interface UsersMobileUsageProps {
  actor: UsersActor;
}

function shortAgent(ua: string) {
  const os = /iPhone|iPad|iPod/i.test(ua) ? "iOS" : /Android/i.test(ua) ? "Android" : /Windows Phone/i.test(ua) ? "WinPhone" : "?";
  const browser = /CriOS|Chrome/i.test(ua)
    ? "Chrome"
    : /FxiOS|Firefox/i.test(ua)
      ? "Firefox"
      : /EdgiOS|Edg/i.test(ua)
        ? "Edge"
        : /Line/i.test(ua)
          ? "LINE"
          : /Safari/i.test(ua)
            ? "Safari"
            : "?";
  return `${os} · ${browser}`;
}

function MobileRecords() {
  const usageQ = useStoreDocs("mobileUsage");
  const rows = (usageQ.data ?? [])
    .map((doc) => ({ doc, at: isoTime(doc.createdAt ?? doc.at) }))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 200);

  if (usageQ.isLoading) return <div style={{ color: "var(--muted-foreground)" }}>กำลังโหลด · 加载中…</div>;
  if (!rows.length) return <div style={{ color: "var(--muted-foreground)" }}>ยังไม่มีบันทึกการใช้มือถือ · 暂无手机使用记录</div>;

  return (
    <>
      <div style={{ marginBottom: 6 }}>
        📱 บันทึกล่าสุด · 最近记录 <b>{rows.length}</b> ครั้ง · รายการ (สูงสุด·最多 200)
      </div>
      <div style={{ overflow: "auto", maxHeight: "72vh" }}>
        <table className="um-report is-teal">
          <thead>
            <tr>
              <th className="left">วันที่เวลา · 日期时间</th>
              <th className="left">ชื่อ · 姓名</th>
              <th>แผนก · 部门</th>
              <th>อุปกรณ์ · 设备/UA</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ doc, at }, i) => (
              <tr key={str(doc.id) || i}>
                <td style={{ whiteSpace: "nowrap" }}>{formatWhen(at) || "—"}</td>
                <td>{str(doc.name || doc.email)}</td>
                <td className="muted">{str(doc.department) || "—"}</td>
                <td className="muted" title={str(doc.ua)}>{shortAgent(str(doc.ua))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>
        💡 เก็บไว้เป็นบันทึกเท่านั้น · 仅作留档记录; 手机访问目前正常开放, 计划观察后再决定是否关闭。
      </div>
    </>
  );
}

export function UsersMobileUsage({ actor }: UsersMobileUsageProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="um-tool-section">
      <div className="um-tool-title">📱 ประวัติการใช้มือถือ · 手机使用记录</div>
      <div className="um-tool-hint">
        เก็บไว้ดูว่าใครใช้แอปผ่านมือถือ (ไว้ทบทวน ~3 เดือนก่อนตัดสินใจปิดมือถืออีกครั้ง) · 留档记录谁用手机开app(约3个月后再决定是否关闭手机)。ตอนนี้ยังเปิดให้ใช้มือถือได้ตามปกติ ·
        目前手机仍可正常使用。
      </div>
      <div className="um-tool-row">
        <button
          type="button"
          className="btn-secondary"
          style={{ fontSize: 13, color: "#0f766e", borderColor: "#5eead4" }}
          onClick={() => {
            if (!actor.isAdmin && !actor.isPaul) return void toast.error("ไม่มีสิทธิ์ · 无权限");
            setOpen(true);
          }}
        >
          📱 ดูประวัติการใช้มือถือ · 查看手机使用记录
        </button>
      </div>
      {open ? (
        <div style={{ marginTop: 10, fontSize: 12 }}>
          <MobileRecords />
        </div>
      ) : null}
    </div>
  );
}
