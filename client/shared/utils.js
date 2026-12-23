// 🧩 shared/utils.js — 纯工具函数(无DOM/无全局/无网络依赖), 重构批2从 app.js 搬出 (2026-10-23)
//    铁律: 这里只放"输入→输出"的纯函数; 任何依赖 currentUser/projects/DOM/权限 的都不准进来。
//    app.js 用 `import { ... } from "./shared/utils.js?v=5.XXXX.0"` 引入; 改这文件要跟着升版本号。

// 🔑 HTML 转义 — 比 encodeURIComponent 安全(它不转 ' , 导致 SWENSEN'S 之类把 onclick 字符串截断崩掉)
export function escapeHTML(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
export function escapeAttr(s) { return escapeHTML(s); }

// 📅 安全取 YYYY-MM-DD — 兼容 字符串/数字/Date/Firestore Timestamp, 防 .slice 崩溃
export function _ymd(v) {
  if (!v) return "";
  if (typeof v === "string") return v.slice(0, 10);
  try {
    if (typeof v.toDate === "function") return v.toDate().toISOString().slice(0, 10);   // Firestore Timestamp
    if (typeof v.seconds === "number") return new Date(v.seconds * 1000).toISOString().slice(0, 10);   // {seconds,nanoseconds}
    if (typeof v === "number") return new Date(v).toISOString().slice(0, 10);   // epoch ms
    if (v instanceof Date) return v.toISOString().slice(0, 10);
  } catch (e) {}
  return "";
}

// 📆 今天 YYYY-MM-DD (本地时区)
export function _todayStr() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

// 🖼 Drive 链接 → 缩略图直链(w1600); 非 Drive 链接原样返回
export function _driveImageUrl(u) {
  u = (u || "").trim();
  const m = u.match(/\/file\/d\/([^/]+)/) || u.match(/[?&]id=([^&]+)/) || u.match(/\/d\/([^/?]+)/);
  if (m && /drive\.google\.com/.test(u)) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1600`;
  return u;
}

// ============ 📅 佛历↔公历 日期工具 (重构批2, 2026-11-02 从 app.js 搬出; 互相调用自洽, 不碰全局/DOM/权限) ============
// ⚠️ 全系统日期统一走这里: Excel/Firestore 可能存佛历(พ.ศ.)或2位年, 这里归一成公历 YYYY-MM-DD
export function fixYear(y) {
  const n = Number(y);
  if (!n) return null;
  if (n >= 2400 && n < 2700) return n - 543;       // พ.ศ. 4 หลัก → ค.ศ.
  if (n >= 1900 && n < 2000) return n + 57;        // เลข 2 หลักที่ Excel mis-parse
  if (n >= 50 && n < 100) return 1957 + n;         // 🆕 ปี พ.ศ. 2 หลัก (69→2026, 68→2025, 67→2024, 66→2023) → ค.ศ. 统一公历
  return n;                                          // ค.ศ. หรือค่าอื่น ๆ
}

export function toIsoDate(v) {
  if (!v) return "";
  let y, m, d;
  if (v instanceof Date) {
    y = v.getFullYear();
    m = v.getMonth() + 1;
    d = v.getDate();
  } else {
    const s = String(v).trim();
    const match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (match) {
      y = Number(match[1]); m = Number(match[2]); d = Number(match[3]);
    } else {
      const dd = new Date(s);
      if (isNaN(dd)) return "";
      y = dd.getFullYear(); m = dd.getMonth() + 1; d = dd.getDate();
    }
  }
  y = fixYear(y);
  if (!y) return "";
  return `${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
}

// แปลงปีที่เก็บใน Firestore เพื่อแสดงผล (กรณีข้อมูลเก่ายังเป็น พ.ศ.)
export function displayYear(y) {
  const fixed = fixYear(y);
  return fixed || "";
}
// รูปแบบ ISO (YYYY-MM-DD) — ใช้คำนวณ/เรียงลำดับ/ส่งออก Excel เท่านั้น
export function isoDate(d) {
  if (!d) return "";
  // 🔧 Firestore Timestamp / Date 对象 → 先转成 ISO 字符串 (owner 2026-09-15: 有单 soReleasedAt 存成 Timestamp, 下游 .slice 崩 → 设计档案卡打不开)
  //    全系统通用加固: 绝不把非字符串对象往下传, 免任何地方 isoDate(...).slice 崩
  if (typeof d === "object") {
    try {
      if (typeof d.toDate === "function") return isoDate(d.toDate().toISOString());
      if (typeof d.seconds === "number") return isoDate(new Date(d.seconds * 1000).toISOString());
      if (d instanceof Date) return isoDate(d.toISOString());
    } catch (e) {}
    return "";   // 未知对象 → 空字符串, 不返回原对象
  }
  const m = String(d).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return typeof d === "string" ? d : "";   // 没匹配也只返回字符串, 数字/其它一律空(防 .slice 崩)
  const fy = fixYear(Number(m[1]));
  if (!fy) return typeof d === "string" ? d : "";
  return `${fy}-${m[2].padStart(2,"0")}-${m[3].padStart(2,"0")}`;
}

// รูปแบบแสดงผล วัน/เดือน/ปี (DD/MM/YYYY) — ใช้โชว์ทุกที่ในโปรแกรม
export function displayDate(d) {
  const iso = isoDate(d);
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}
