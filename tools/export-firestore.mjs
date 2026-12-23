// One-shot Firestore export for the Java importer.
// Usage: set GOOGLE_APPLICATION_CREDENTIALS to a service account json, then
//   node tools/export-firestore.mjs D:\hongta-export
// Each file is <collection>.json = [{ "id", "data" }, ...]
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";

const collections = [
  "projects", "customers", "groups", "installers", "subcontractors", "products",
  "stockItems", "stockMovements", "stockJobs", "followups", "mailTracking", "creditNoteWait",
  "productKB", "productKBAsks", "priceItems", "activityLog", "supportTickets", "qrJobs",
  "osShots", "mobileUsage", "pettyCash", "pettyLedger", "pettyBatches", "pettyLinks",
  "pettyConfig", "pettyShots", "lumiKB", "lumiLog", "lumiAsks", "settings", "urgentQuota",
  "users", "loginStats"
];

const out = process.argv[2] || "hongta-export";
const key = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!key) {
  console.error("Set GOOGLE_APPLICATION_CREDENTIALS to a Firebase service account json.");
  process.exit(1);
}
initializeApp({ credential: cert(JSON.parse(readFileSync(key, "utf8"))) });
const db = getFirestore();
await mkdir(out, { recursive: true });
for (const name of collections) {
  const snap = await db.collection(name).get();
  const docs = snap.docs.map(doc => ({ id: doc.id, data: plain(doc.data()) }));
  await writeFile(`${out}/${name}.json`, JSON.stringify(docs));
  console.log(name, docs.length);
}

function plain(value) {
  if (value && typeof value.toDate === "function") return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, item] of Object.entries(value)) out[key] = plain(item);
    return out;
  }
  return value;
}
