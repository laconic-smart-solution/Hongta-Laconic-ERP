// @ts-nocheck
/**
 * Testing warehouse balance and idle predicates — verbatim from client/app.js.
 * Balance is computed from stockMovements; it is not stored on stockItems.
 */
export const WH_IDLE_DAYS = 30;
export const WH_NOTWANT_REASONS = ["ผลิตผิด", "ลูกค้าเปลี่ยนแบบ", "ลูกค้าคืนของเก่า"];

export function _whTs(m) {
  const t = m && m.createdAt;
  if (!t) return 0;
  try {
    if (typeof t.toDate === "function") return t.toDate().getTime();
    const d = new Date(t);
    return isNaN(d) ? 0 : d.getTime();
  } catch (e) { return 0; }
}

export function _whBalance(itemId, stockMovements) {
  let bal = 0;
  for (const m of stockMovements || []) {
    if (m.itemId !== itemId) continue;
    const q = Number(m.qty) || 0;
    if (m.direction === "in") bal += q;
    else if (m.direction === "adjust") bal += q;
    else if (m.direction === "out" && m.released) bal -= q;
  }
  return bal;
}

export function _whLastIn(itemId, stockMovements) {
  let best = null, bt = -1;
  for (const m of stockMovements || []) {
    if (m.itemId !== itemId || m.direction !== "in" || m.cancelled || m.reversed) continue;
    const t = _whTs(m); if (t >= bt) { bt = t; best = m; }
  }
  return best;
}

export function _whLastMoveTs(itemId, stockMovements) {
  let mx = 0;
  for (const m of stockMovements || []) { if (m.itemId !== itemId) continue; const t = _whTs(m); if (t > mx) mx = t; }
  return mx;
}

export function _whIdleDays(itemId, stockMovements) {
  const t = _whLastMoveTs(itemId, stockMovements);
  return t ? Math.max(0, Math.floor((Date.now() - t) / 86400000)) : null;
}

export function _whIsNotWanted(m) {
  const r = String((m && m.reason) || "");
  return WH_NOTWANT_REASONS.some(k => r.includes(k));
}

export function moveDate(m) {
  const t = _whTs(m);
  if (!t) return String(m?.createdIso || m?.date || "").slice(0, 10);
  const d = new Date(t);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}
