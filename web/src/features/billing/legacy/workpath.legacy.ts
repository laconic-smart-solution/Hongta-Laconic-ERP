// @ts-nocheck
/* eslint-disable */
/**
 * Legacy predicates/helpers — VERBATIM port of Hongta-Laconic-Testing client/app.js (+ shared/*.js),
 * extracted mechanically with an AST walk. Do not hand-edit: they must stay identical to Testing
 * so the numbers match. Regenerate from Testing instead.
 */
function escapeHTML(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function escapeAttr(s) { return escapeHTML(s); }

function displayDate(d) {
  const iso = isoDate(d);
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function fixYear(y) {
  const n = Number(y);
  if (!n) return null;
  if (n >= 2400 && n < 2700) return n - 543;       // พ.ศ. 4 หลัก → ค.ศ.
  if (n >= 1900 && n < 2000) return n + 57;        // เลข 2 หลักที่ Excel mis-parse
  if (n >= 50 && n < 100) return 1957 + n;         // 🆕 ปี พ.ศ. 2 หลัก (69→2026, 68→2025, 67→2024, 66→2023) → ค.ศ. 统一公历
  return n;                                          // ค.ศ. หรือค่าอื่น ๆ
}

function isoDate(d) {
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

let projects = [];

let allUsers = [];

function _userOwnerName(u) {
  const full = [u?.firstName, u?.lastName].filter(Boolean).join(" ").trim();
  const nick = (u?.nickname || "").trim();
  return full ? (full + (nick ? ` (${nick})` : "")) : (nick || u?.email || "");
}

function _ownerAliasesOf(u) {
  return (Array.isArray(u && u.ownerAliases) ? u.ownerAliases : []).map(s => String(s || "").trim()).filter(Boolean);
}

function _userByOwnerName(ownerStr) {
  const s = String(ownerStr || "").trim().toLowerCase(); if (!s) return null;
  return (allUsers || []).find(u => [_userOwnerName(u), u.nickname, [u.firstName, u.lastName].filter(Boolean).join(" "), u.email]
    .concat(_ownerAliasesOf(u))
    .some(k => String(k || "").trim().toLowerCase() === s)) || null;
}

function _ownerKey(s) {
  const raw = String(s || "").trim();
  if (!raw) return "";
  if (!_ownerKey._c || _ownerKey._c.src !== allUsers) _ownerKey._c = { src: allUsers, m: new Map() };
  const m = _ownerKey._c.m;
  if (m.has(raw)) return m.get(raw);
  const u = _userByOwnerName(raw);
  const k = u ? "u:" + String(u.email || u.uid || raw).toLowerCase() : "?" + raw.toLowerCase();
  m.set(raw, k);
  return k;
}

function _ownerLabel(s) { const u = _userByOwnerName(s); return u ? _userOwnerName(u) : String(s || "").trim(); }

function _ownerMatch(ownerStr, sel) {
  const b = String(sel || "").trim();
  if (!b) return true;                                  // ไม่ได้เลือก = ผ่านหมด
  const a = String(ownerStr || "").trim();
  if (a === b) return true;
  const ka = _ownerKey(a);
  return !!ka && ka === _ownerKey(b);
}

function _ownerGroups(rawNames) {
  const m = new Map();
  (rawNames || []).forEach(s => {
    const raw = String(s || "").trim(); if (!raw) return;
    const k = _ownerKey(raw); if (!k) return;
    if (!m.has(k)) m.set(k, { key: k, label: _ownerLabel(raw), raws: [], known: k.startsWith("u:") });
    const g = m.get(k);
    if (!g.raws.includes(raw)) g.raws.push(raw);
  });
  const arr = [...m.values()];
  const byTh = (a, b) => String(a.label).localeCompare(String(b.label), "th");
  return arr.filter(g => g.known).sort(byTh).concat(arr.filter(g => !g.known).sort(byTh));
}

function _ownerOptionsHTML(rawNames, cur) {
  const gs = _ownerGroups(rawNames);
  const opt = g => `<option value="${escapeAttr(g.raws[0])}"${(cur && _ownerMatch(g.raws[0], cur)) ? " selected" : ""}>${escapeHTML(g.label)}${g.raws.length > 1 ? ` (${g.raws.length} สะกด·写法)` : ""}</option>`;
  const known = gs.filter(g => g.known), unk = gs.filter(g => !g.known);
  return known.map(opt).join("")
    + (unk.length ? `<optgroup label="— ยังไม่รู้ว่าเป็นใคร · 未识别 (${unk.length}) —">${unk.map(opt).join("")}</optgroup>` : "");
}

function _allOwnerNamesRaw() { return (projects || []).map(p => String(p.primaryOwner || "").trim()).filter(Boolean); }

function docLabel(p) { return (p?.docNumber || "").trim() || (p?.stages?.QT?.docNumber || "").trim() || "-"; }

function daysInCurrentStage(p) {
  const st = p.stages?.[p.currentStage];
  let start = st?.startDate || p.startDate;
  if (!start) {
    const u = p.updatedAt;
    if (u?.toDate) return Math.floor((Date.now() - u.toDate().getTime()) / 86400000);
    return 0;
  }
  // แก้ปีให้เป็น ค.ศ. ก่อนคำนวณ (กันกรณีเก็บเป็น พ.ศ. หรือถูก Excel mis-parse)
  start = isoDate(start);
  const d = new Date(start);
  if (isNaN(d)) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
}

function setLegacyData(p, u) { projects = p || []; allUsers = u || []; }

export { daysInCurrentStage, docLabel, isoDate, displayDate, _ownerMatch, _ownerGroups, setLegacyData };
