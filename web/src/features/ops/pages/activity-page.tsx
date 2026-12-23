import { useMemo, useState } from "react";

import {
  ACTION_LABELS,
  ACTION_OPTIONS,
  filterActivity,
  latestActivity,
  startOfToday,
  stamp,
  userChoices,
  EMPTY_ACTIVITY_FILTER,
} from "@/features/ops/lib/activity-log";
import { useStoreDocs } from "@/shared/queries/store.query";
import { oldToast } from "@/util/old-toast";
import { downloadXlsxSheets } from "@/util/xlsx";
import "@/styles/activity-screen.css";

const COLUMNS = [
  ["เวลา", "时间"],
  ["ผู้ใช้", "用户"],
  ["ชื่อเล่น", "昵称"],
  ["ฝ่าย", "部门"],
  ["ตำแหน่ง", "职位"],
  ["การกระทำ", "操作"],
  ["เป้าหมาย", "目标"],
  ["รายละเอียด", "详情"],
];

const EXPORT_HEAD = ["เวลา·时间", "ผู้ใช้·用户", "ฝ่าย·部门", "การกระทำ·操作", "เป้าหมาย·对象", "รายละเอียด·详情"];

/** Same screen as the old client's `tab-activity`, which shows Thai and Chinese together in every language. */
export function ActivityPage() {
  const logQ = useStoreDocs("activityLog");
  const [filter, setFilter] = useState(EMPTY_ACTIVITY_FILTER);
  const log = useMemo(() => latestActivity(logQ.data ?? []), [logQ.data]);
  const rows = useMemo(() => filterActivity(log, filter), [log, filter]);
  const shown = rows.slice(0, 300);

  const today = startOfToday();
  const todays = log.filter((entry) => (stamp(entry)?.getTime() ?? 0) >= today);
  const kpis = [
    { tone: "k-total", th: "ผู้ใช้งานวันนี้", zh: "今日用户", value: new Set(todays.map((a) => a.userEmail)).size, sub: "คน · 人" },
    { tone: "k-amount", th: "กิจกรรมวันนี้", zh: "今日操作", value: todays.length, sub: "รายการ · 项" },
    { tone: "k-done", th: "สร้างงานใหม่", zh: "新增工作", value: todays.filter((a) => a.action === "create").length, sub: "วันนี้ · 今日" },
    { tone: "k-wait", th: "แก้ไขงาน", zh: "编辑工作", value: todays.filter((a) => a.action === "update").length, sub: "วันนี้ · 今日" },
  ];
  const departments = [...new Set(log.map((a) => a.department).filter(Boolean) as string[])].sort();
  const users = userChoices(log);
  const set = (patch: Partial<typeof filter>) => setFilter((current) => ({ ...current, ...patch }));

  function exportRows() {
    if (!rows.length) return oldToast("ไม่มีข้อมูล · 无数据", "error");
    const pad = (n: number) => String(n).padStart(2, "0");
    const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const body = rows.map((a) => {
      const d = stamp(a);
      return [
        d ? `${day(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}` : "",
        a.userName || a.nickname || a.userEmail || "",
        a.department || "",
        a.action || "",
        a.targetName || "",
        a.details || "",
      ];
    });
    try {
      downloadXlsxSheets(`操作历史_${day(new Date())}.xlsx`, [{ name: "历史记录", rows: [EXPORT_HEAD, ...body] }]);
    } catch (error) {
      oldToast(`ส่งออกไม่สำเร็จ · 导出失败: ${(error as Error).message}`, "error");
    }
  }

  return (
    <div className="activity-screen">
      <div className="page-head">
        <div>
          <div className="breadcrumb">
            <span>หน้าหลัก · 主页</span> › <b>ประวัติการใช้งาน · 使用历史</b>
          </div>
          <h2 className="page-h">
            ประวัติการใช้งาน <span className="zh">使用历史</span>
          </h2>
          <div className="page-h-sub">บันทึกการทำงานของผู้ใช้ — ใครทำอะไร เมื่อไหร่ · 用户操作记录</div>
        </div>
      </div>

      <div className="sd-kpi-grid">
        {kpis.map((kpi) => (
          <div key={kpi.tone} className={`sd-kpi ${kpi.tone}`}>
            <div className="sd-kpi-lbl">
              {kpi.th} <span className="zh-inline">{kpi.zh}</span>
            </div>
            <div className="sd-kpi-val">{kpi.value}</div>
            <div className="sd-kpi-sub">{kpi.sub}</div>
          </div>
        ))}
      </div>

      <div className="sd-filter-bar">
        <input
          className="search-input"
          type="text"
          placeholder="🔍 ค้นหาชื่อผู้ใช้ / เลขเอกสาร / รายละเอียด · 搜索"
          value={filter.keyword}
          onChange={(event) => set({ keyword: event.target.value })}
        />
        <select className="filter-select" value={filter.range} onChange={(event) => set({ range: event.target.value })}>
          <option value="today">วันนี้ · 今天</option>
          <option value="yesterday">เมื่อวาน · 昨天</option>
          <option value="week">7 วันล่าสุด · 近 7 天</option>
          <option value="month">30 วันล่าสุด · 近 30 天</option>
          <option value="all">ทั้งหมด · 全部</option>
        </select>
        <select className="filter-select" value={filter.department} onChange={(event) => set({ department: event.target.value })}>
          <option value="">ทุกฝ่าย · 全部部门</option>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select className="filter-select" value={filter.user} onChange={(event) => set({ user: event.target.value })}>
          <option value="">ทุกผู้ใช้ · 全部用户</option>
          {users.map(([email, name]) => (
            <option key={email} value={email}>{name}</option>
          ))}
        </select>
        <select className="filter-select" value={filter.action} onChange={(event) => set({ action: event.target.value })}>
          <option value="">ทุกการกระทำ · 全部操作</option>
          {ACTION_OPTIONS.map((key) => (
            <option key={key} value={key}>{ACTION_LABELS[key].label}</option>
          ))}
        </select>
        <button type="button" className="btn-secondary" onClick={() => setFilter(EMPTY_ACTIVITY_FILTER)}>
          รีเซ็ต · 重置
        </button>
        <button type="button" className="btn-secondary" style={{ whiteSpace: "nowrap" }} onClick={exportRows}>
          📤 ส่งออก · 导出
        </button>
      </div>

      <div className="sd-table-wrap">
        <table className="sd-table">
          <thead>
            <tr>
              <th className="num">#</th>
              {COLUMNS.map(([th, zh]) => (
                <th key={zh}>
                  {th}
                  <br />
                  <small className="zh-inline">{zh}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((entry, index) => {
              const when = stamp(entry);
              const badge = ACTION_LABELS[entry.action ?? ""] ?? { label: entry.action, color: "#6b7280", bg: "#f3f4f6" };
              return (
                <tr key={entry.id ?? index}>
                  <td className="num">
                    <small style={{ color: "var(--muted-foreground)" }}>{index + 1}</small>
                  </td>
                  <td>
                    <small>{when ? when.toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" }) : "-"}</small>
                  </td>
                  <td>{entry.userName || "-"}</td>
                  <td>{entry.nickname || "-"}</td>
                  <td>{entry.department || "-"}</td>
                  <td>
                    <small>{entry.position || "-"}</small>
                  </td>
                  <td>
                    <span className="act-badge" style={{ background: badge.bg, color: badge.color }}>{badge.label}</span>
                  </td>
                  <td>
                    <code style={{ fontSize: 11 }}>{entry.targetName || "-"}</code>
                  </td>
                  <td>
                    <small>{entry.details || ""}</small>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 ? <div className="sd-empty">ไม่มีประวัติการใช้งานในช่วงเวลานี้ · 此时段暂无使用记录</div> : null}
      </div>
      <div className="sd-footer">
        📊 แสดง {shown.length.toLocaleString()} จากทั้งหมด {rows.length.toLocaleString()} รายการ · 显示 {shown.length.toLocaleString()} / 共{" "}
        {rows.length.toLocaleString()} 项
      </div>
    </div>
  );
}
