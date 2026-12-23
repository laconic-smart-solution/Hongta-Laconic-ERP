export const STAGES = [
  { key: "QT", short: "QT" },
  { key: "PO", short: "PO" },
  { key: "SO", short: "SO/SN" },
  { key: "AI", short: "AI" },
  { key: "STEP", short: "STEP" },
  { key: "CM", short: "CM" },
  { key: "CAPEX", short: "Capex/GR" },
  { key: "IV", short: "IV" },
  { key: "BI", short: "BI" },
  { key: "PAID", short: "RE" },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];
