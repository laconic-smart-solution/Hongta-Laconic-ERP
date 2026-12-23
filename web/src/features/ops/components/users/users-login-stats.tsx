import { useState } from "react";

import { str } from "@/features/ops/lib/ops-collections";
import { useStoreDoc } from "@/shared/queries/store.query";

const today = () => new Date().toISOString().slice(0, 10);

function isoToDmy(iso: string) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** Accepts 日/月/年, including two-digit or Buddhist-era years. */
function dmyToIso(text: string) {
  const m = text.trim().match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (!m) return "";
  const d = Number(m[1]);
  const mo = Number(m[2]);
  let y = Number(m[3]);
  if (y < 100) y += 2500;
  if (y >= 2400) y -= 543;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return "";
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function UsersLoginStats() {
  const [date, setDate] = useState("");
  const [text, setText] = useState("");
  const [shownDay, setShownDay] = useState("");
  const statsQ = useStoreDoc("loginStats", shownDay, Boolean(shownDay));

  const rows = Object.values((statsQ.data?.users ?? {}) as Record<string, Record<string, unknown>>)
    .map((r) => ({
      name: str(r.name || r.email),
      department: str(r.department),
      device: str(r.device),
      loads: Number(r.loads) || 0,
      reloads: Number(r.reloads) || 0,
    }))
    .sort((a, b) => b.loads - a.loads);
  const loads = rows.reduce((sum, r) => sum + r.loads, 0);
  const reloads = rows.reduce((sum, r) => sum + r.reloads, 0);

  function show() {
    const day = date || today();
    if (day === shownDay) void statsQ.refetch();
    else setShownDay(day);
  }

  return (
    <div className="um-tool-section">
      <div className="um-tool-title">📊 สถิติเข้าระบบ/รีเฟรชรายวัน · 每日登录 / 刷新(F5)统计</div>
      <div className="um-tool-hint">ดูว่าใครเปิด/รีเฟรชบ่อย (คนที่เปลืองโควตาอ่าน) · 看谁开app/刷新最多(耗读额度的人)。数字越大读得越多。</div>
      <div className="um-tool-row">
        <div className="um-date">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="วว/ดด/ปปปป · 日/月/年"
            value={text}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, "").slice(0, 8);
              const out =
                digits.length > 4
                  ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
                  : digits.length > 2
                    ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                    : digits;
              setText(out);
              const iso = dmyToIso(out);
              if (iso || !out) setDate(iso);
            }}
            onBlur={() => setText(isoToDmy(date))}
          />
          <label className="um-date-cal" title="เปิดปฏิทิน · 打开日历">
            📅
            <input
              type="date"
              value={date}
              onClick={(event) => event.currentTarget.showPicker?.()}
              onChange={(event) => {
                setDate(event.target.value);
                setText(isoToDmy(event.target.value));
              }}
            />
          </label>
        </div>
        <button type="button" className="btn-secondary" style={{ fontSize: 13, color: "#4338ca", borderColor: "#c7d2fe" }} onClick={show}>
          📊 ดูสถิติ · 查看统计
        </button>
      </div>
      {shownDay ? (
        <div style={{ marginTop: 10, fontSize: 12 }}>
          {statsQ.isFetching ? (
            <div style={{ color: "var(--muted-foreground)" }}>กำลังโหลด · 加载中…</div>
          ) : rows.length === 0 ? (
            <div style={{ color: "var(--muted-foreground)" }}>ยังไม่มีข้อมูลวันนี้ · 这天暂无数据(v5.173 后才开始记录)</div>
          ) : (
            <>
              <div style={{ marginBottom: 6 }}>
                📅 {shownDay} · เปิดรวม·总打开 <b>{loads}</b> ครั้ง · รีเฟรช F5·刷新 <b>{reloads}</b>
              </div>
              <div style={{ overflow: "auto", maxHeight: "72vh" }}>
                <table className="um-report is-indigo">
                  <thead>
                    <tr>
                      <th className="left">名字</th>
                      <th>部门</th>
                      <th>设备</th>
                      <th>打开次数</th>
                      <th>刷新F5</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={`${r.name}-${i}`}>
                        <td>{r.name}</td>
                        <td className="muted">{r.department || "—"}</td>
                        <td className="mid">{r.device === "mobile" ? "📱" : "💻"}</td>
                        <td className="mid" style={{ fontWeight: 700, color: r.loads >= 15 ? "#b91c1c" : undefined }}>{r.loads}</td>
                        <td className="mid" style={r.reloads >= 10 ? { color: "#b91c1c", fontWeight: 700 } : undefined}>{r.reloads}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3}>รวมทั้งหมด · 合计 ({rows.length} คน·人)</td>
                      <td className="mid">{loads}</td>
                      <td className="mid">{reloads}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>
                💡 เปิด/รีเฟรชแต่ละครั้ง ≈ อ่านข้อมูลทั้งหมด 1 รอบ (~2000 ครั้งอ่าน) สีแดง=เยอะไป มือถือ📱เปลืองสุด ·
                每次"打开/刷新"≈全读一遍单据(~2000读)。红色=偏多。手机📱尤其费(缓存留不住)。
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
