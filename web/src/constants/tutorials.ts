/** Testing `_openTutorials` list — HTML guides served by the Testing server under /tutorials. */
export const TUTORIAL_BASE = `${import.meta.env.VITE_TUTORIALS_BASE_URL ?? ""}/tutorials/`;

export const TUTORIAL_STEPS = [
  { key: "d1", no: "①", file: "qt-open.html?v=20261111a", who: "sales" },
  { key: "d2", no: "②", file: "so-open.html?v=20261115-rebased", who: "sales" },
  { key: "d3", no: "③", file: "install-delivery.html?v=20261115-rebased", who: "prod" },
  { key: "d4", no: "④", file: "billing-payment.html?v=20261115-rebased", who: "acct" },
] as const;

export const TUTORIAL_EXTRAS = [
  { key: "x_ss", no: "🔍", file: "ss-sitevisit.html?v=20261105a", who: "sales" },
  { key: "x_wiring", no: "🔌", file: "wiring.html?v=20261109a", who: "sales" },
  { key: "x_sf", no: "🆓", file: "sf-free.html?v=20261105a", who: "sales" },
  { key: "x_soedit", no: "✏️", file: "so-edit.html?v=20261105a", who: "sales" },
  { key: "x_socancel", no: "🚫", file: "so-cancel.html?v=20261105a", who: "sales" },
  { key: "x_variation", no: "➕", file: "variation.html?v=20261105a", who: "sales" },
  { key: "x_sx", no: "🛠", file: "sx-aftersales.html?v=20261105a", who: "sales" },
] as const;
