// Builds the dashboard card engine that the Java API runs (`/api/v1/dashboard/*`).
//
//   node scripts/build-card-engine.mjs [path-to-backend-root]
//
// Sources: the ported card rules and account check in src/features/billing/legacy, plus the few
// table-cell helpers taken from the old client's app.js. Run it again whenever those rules change.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backend = path.resolve(process.argv[2] ?? path.join(root, ".."));
const legacy = path.join(root, "src/features/billing/legacy");
const read = (file) => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");

function topLevel(file) {
  const text = read(file);
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const found = new Map();
  source.statements.forEach((node) => {
    const code = text.slice(node.getStart(source), node.end).replace(/^export\s+/, "");
    if (ts.isFunctionDeclaration(node) && node.name) found.set(node.name.text, { node, code });
    if (ts.isVariableStatement(node)) {
      node.declarationList.declarations.forEach((decl) => {
        if (ts.isIdentifier(decl.name)) found.set(decl.name.text, { node, code });
      });
    }
  });
  return found;
}

function identifiers(node, out = new Set()) {
  if (ts.isIdentifier(node) && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node)) {
    out.add(node.text);
  }
  // forEachChild stops at the first truthy result, so the callback must return nothing.
  node.forEachChild((child) => {
    identifiers(child, out);
  });
  return out;
}

const engine = read(path.join(legacy, "home-todos.legacy.ts"));
const declared = new Set([...engine.matchAll(/^\s*(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]));

// Old-client helpers the engine does not already carry.
const sources = [path.join(backend, "client/app.js"), path.join(backend, "client/shared/constants.js")]
  .filter((file) => fs.existsSync(file))
  .map(topLevel);
const extra = [];
const seen = new Set();
function pull(name) {
  if (seen.has(name) || declared.has(name)) return;
  seen.add(name);
  const hit = sources.map((map) => map.get(name)).find(Boolean);
  if (!hit) return;
  identifiers(hit.node).forEach(pull);
  extra.push(hit.code);
}
["_whichCard", "slaStatus"].forEach(pull);

const rowCode = `
  ${extra.join("\n")}
  const __years = new Set(), __owners = new Set();
  for (const p of projects) {
    const y = workYear(p);
    if (y) __years.add(String(y));
    if (p.primaryOwner) __owners.add(String(p.primaryOwner));
  }
  const __rowInfo = {};
  if (!ctx.summaryOnly) {
    const __cardIds = new Set(rows.flatMap((r) => r.tiles.flatMap((t) => t.jobIds || [])));
    for (const p of projects) {
      const id = String(p.id);
      if (!__cardIds.has(id)) continue;
      const info = {};
      try { info.stuckDays = Number(daysInCurrentStage(p)) || 0; } catch (e) { info.stuckDays = 0; }
      try { const s = slaStatus(p); if (s && s.overdue) info.overDays = s.over; } catch (e) {}
      try { info.where = String(_whichCard(p)); } catch (e) { info.where = ""; }
      try {
        const iso = String(isoDate(effectiveInstallDate(p)) || isoDate(p.installDate || "") || "").slice(0, 10);
        info.installDate = /^\\d{4}-\\d{2}-\\d{2}$/.test(iso) ? iso : "";
      } catch (e) { info.installDate = ""; }
      info.installDone = !!p.stages?.STEP?.installApproved;
      info.installLate = !info.installDone && !!info.installDate && info.installDate < _todayStr();
      info.docNo = String(docLabel(p));
      __rowInfo[id] = info;
    }
  }
  return { rows, sysTotal, canSeeAmount: !!canSeeAmount(), rowInfo: __rowInfo, years: [...__years].sort().reverse(), owners: [...__owners].sort() };`;

const anchor = "  return { rows, sysTotal, canSeeAmount: !!canSeeAmount() };";
if (!engine.includes(anchor)) throw new Error("Card engine return statement not found");
const patched = engine.replace(anchor, () => rowCode);

const entry = `
import { computeLegacyHomeTodos } from "virtual:cards";
import { computeReconcile } from "./recon.legacy.ts";
// Collections are passed already parsed from Java and reused until store data changes.
globalThis.hongtaDashboard = function (inputJson, projects, customers, groups, users, creditNoteWait) {
  const input = JSON.parse(inputJson);
  const result = computeLegacyHomeTodos({
    projects,
    customers,
    groups,
    allUsers: users,
    creditNoteWait,
    currentUser: input.currentUser,
    filters: input.filters,
    viewDept: input.viewDept,
    summaryOnly: !!input.summaryOnly,
  });
  if (input.skipReconcile) {
    result.reconcile = { dataFound: false, dataDocs: 0 };
  } else {
    const rec = computeReconcile(projects);
    result.reconcile = { dataFound: rec.dataFound, dataDocs: rec.dataDocs };
  }
  return JSON.stringify(result);
};
`;

const outfile = path.join(backend, "src/main/resources/dashboard/card-engine.js");
await build({
  stdin: { contents: entry, resolveDir: legacy, loader: "ts" },
  bundle: true,
  format: "iife",
  target: "es2022",
  charset: "utf8",
  outfile,
  banner: { js: "// Generated by web/scripts/build-card-engine.mjs. Do not edit by hand." },
  plugins: [
    {
      name: "cards",
      setup(b) {
        b.onResolve({ filter: /^virtual:cards$/ }, () => ({ path: "cards", namespace: "cards" }));
        b.onLoad({ filter: /.*/, namespace: "cards" }, () => ({ contents: patched, loader: "ts", resolveDir: legacy }));
      },
    },
  ],
});
console.log(`wrote ${outfile} (${Math.round(fs.statSync(outfile).size / 1024)} KB), ${extra.length} old-client helpers`);
