// @ts-nocheck
/**
 * Testing QT-IV (qrJobs) status and day calculations — verbatim from client/app.js qrCalc.
 */
export const QR_OVERDUE_DAYS = 20;

function fixYear(y) {
  const n = Number(y);
  if (!n) return null;
  if (n >= 2400 && n < 2700) return n - 543;
  if (n >= 1900 && n < 2000) return n + 57;
  if (n >= 50 && n < 100) return 1957 + n;
  return n;
}

function isoDate(d) {
  if (!d) return "";
  if (typeof d === "object") {
    try {
      if (typeof d.toDate === "function") return isoDate(d.toDate().toISOString());
      if (typeof d.seconds === "number") return isoDate(new Date(d.seconds * 1000).toISOString());
      if (d instanceof Date) return isoDate(d.toISOString());
    } catch (e) {}
    return "";
  }
  const m = String(d).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return typeof d === "string" ? d : "";
  const fy = fixYear(Number(m[1]));
  if (!fy) return typeof d === "string" ? d : "";
  return `${fy}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
}

function qrDaysBetween(d1, d2) {
  if (!d1 || !d2) return null;
  const a = new Date(isoDate(d1));
  const b = new Date(isoDate(d2));
  if (isNaN(a) || isNaN(b)) return null;
  return Math.max(0, Math.floor((b - a) / 86400000));
}

function qrDaysSince(d) {
  if (!d) return null;
  const a = new Date(isoDate(d));
  if (isNaN(a)) return null;
  return Math.max(0, Math.floor((Date.now() - a.getTime()) / 86400000));
}

export function qrCalc(j) {
  const install = j.installDate;
  const qtSign = j.qtSign1Date;
  const ivSign = j.ivSign1Date;
  const installed = !!install || j.installByHongta;
  const qtSigned = !!qtSign;
  const ivSigned = !!ivSign;

  const o = (installed && qtSigned) ? qrDaysBetween(install, qtSign) : null;
  const p = (qtSigned && ivSigned) ? qrDaysBetween(qtSign, ivSign) : null;
  const q = (o !== null && p !== null) ? o + p : null;

  let status = "wait-install", statusText = "ยังไม่ติดตั้ง · 未安装";
  if (j.creditNote && String(j.creditNote).trim()) { status = "credit"; statusText = "มี Credit Note · 有信用单"; }
  else if (ivSigned) { status = "done"; statusText = "เสร็จสมบูรณ์ · 已完成"; }
  else if (qtSigned) { status = "wait-iv"; statusText = "รอออก IV · 等开 IV"; }
  else if (installed) { status = "wait-qt"; statusText = "รอเจ้านายเซ็น QT · 等老板签 QT"; }

  let waitDays = 0;
  if (status === "wait-qt") waitDays = qrDaysSince(install) || 0;
  else if (status === "wait-iv") waitDays = qrDaysSince(qtSign) || 0;
  const overdue = (status === "wait-qt" || status === "wait-iv") && waitDays > QR_OVERDUE_DAYS;

  const amt = Number(j.amount) || 0;
  const disc = Number(j.discount) || 0;
  const net = amt - disc;

  return { o, p, q, status, statusText, waitDays, overdue, net };
}

export function qrAvg(arr) {
  return arr.length ? Math.round(arr.reduce((s, x) => s + x, 0) / arr.length) : 0;
}
