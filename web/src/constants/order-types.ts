export const ORDER_TYPES = [
  { value: "SO" },
  { value: "SN" },
  { value: "SX" },
  { value: "SF" },
  { value: "SS" },
  { value: "SD" },
  { value: "Stock" },
] as const;

export type OrderType = (typeof ORDER_TYPES)[number]["value"];
export type InstallMode = "" | "install" | "none" | "delivery";

export const JOB_OWNERS = ["Nack", "Paul", "Oh"] as const;
