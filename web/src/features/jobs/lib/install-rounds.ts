/** Chronological visit displayNo; keeps seq for payments. */

export type VisitLike = {
  kind?: string;
  id?: string;
  seq?: number;
  date?: string;
  type?: string;
  done?: boolean;
  [key: string]: unknown;
};

export function visitTimeline(project: {
  installDate?: string;
  soDate?: string;
  installMainType?: string;
  installRounds?: VisitLike[];
}): VisitLike[] {
  const visits: VisitLike[] = [
    {
      kind: "main",
      seq: 0,
      id: "main",
      date: project.installDate || project.soDate || "",
      type: project.installMainType || "install",
    },
  ];
  (project.installRounds || []).forEach((round, i) => {
    visits.push({
      ...round,
      kind: "round",
      seq: Number(round.seq ?? i + 1),
      id: String(round.id || `r${i + 1}`),
      date: String(round.date || round.installDate || ""),
      type: String(round.type || "install"),
    });
  });
  const sorted = [...visits].sort((a, b) => {
    const da = blankDateSortKey(String(a.date || ""));
    const db = blankDateSortKey(String(b.date || ""));
    if (da !== db) return da < db ? -1 : 1;
    return Number(a.seq || 0) - Number(b.seq || 0);
  });
  return sorted.map((visit, index) => ({ ...visit, displayNo: index + 1 }));
}

function blankDateSortKey(date: string) {
  if (!date || date === "null") return "9999-99-99";
  return date.slice(0, 10);
}
