/** View-only debt follow-up alerts (Asia/Bangkok). */

const bangkokFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dayNumber(value: string | undefined | null) {
  const s = String(value || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const ms = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === s ? ms / 86400000 : null;
}

export function debtBangkokDay(now = new Date()) {
  const parts = bangkokFormatter.formatToParts(now);
  return ["year", "month", "day"].map((k) => parts.find((p) => p.type === k)?.value).join("-");
}

type Follow = { at?: string; by?: string; scope?: string; note?: string; result?: string; channel?: string; reason?: string; kind?: string };
type Order = { id: string; debtNextDate?: string; debtNextAt?: string; debtFollowUps?: Follow[] };

export function debtFollowupAlerts(orders: Order[], today = debtBangkokDay()) {
  const current = dayNumber(today);
  if (current === null || !Array.isArray(orders)) return [];
  const events = followEvents(orders).filter((f) => f.day != null && f.day <= current);
  const buckets = new Map<string, { date: string; days: number; round: number; ids: string[] }>();
  for (const p of orders) {
    const due = dayNumber(p.debtNextDate);
    if (due === null || due - current > 3) continue;
    const scheduled = Date.parse(String(p.debtNextAt || ""));
    const completed = events.some(
      (f) => (f.company || f.id === p.id) && f.day! >= due && (!Number.isFinite(scheduled) || f.time >= scheduled),
    );
    if (completed) continue;
    const date = String(p.debtNextDate).slice(0, 10);
    const alert = buckets.get(date) || { date, days: due - current, round: events.length + 1, ids: [] as string[] };
    if (!alert.ids.includes(p.id)) alert.ids.push(p.id);
    buckets.set(date, alert);
  }
  return [...buckets.values()].sort((a, b) => a.days - b.days);
}

function followEvents(orders: Order[]) {
  const events = new Map<string, { time: number; day: number | null; company: boolean; id: string }>();
  for (const p of orders) {
    for (const f of Array.isArray(p.debtFollowUps) ? p.debtFollowUps : []) {
      if (!f || !(f.note || f.result || f.channel || f.reason || f.kind === "progress")) continue;
      const time = Date.parse(String(f.at || ""));
      if (!Number.isFinite(time) || f.kind === "system") continue;
      const key = [f.scope === "company" ? "company" : p.id, f.by || "", time].join("|");
      if (events.has(key)) continue;
      events.set(key, {
        time,
        day: dayNumber(debtBangkokDay(new Date(time))),
        company: f.scope === "company",
        id: p.id,
      });
    }
  }
  return [...events.values()];
}
