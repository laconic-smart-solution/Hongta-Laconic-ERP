import fs from "node:fs";
import path from "node:path";

const root = path.resolve("src/locales");
const namespaces = ["auth", "billing", "ops", "nav"];

function splitBilingual(s) {
  if (typeof s !== "string") return null;
  const hasZh = /[\u4e00-\u9fff]/.test(s);
  const hasTh = /[ก-๙]/.test(s);
  if (!hasZh || !hasTh) return null;

  let best = -1;
  let bestLen = 3;
  for (let i = 0; i < s.length; i += 1) {
    if (s.slice(i, i + 3) === " · ") {
      if (/[\u4e00-\u9fff]/.test(s.slice(i + 3))) {
        best = i;
        bestLen = 3;
      }
    } else if (s[i] === "·") {
      if (/[\u4e00-\u9fff]/.test(s.slice(i + 1))) {
        best = i;
        bestLen = 1;
      }
    }
  }
  if (best < 0) return null;
  return {
    left: s.slice(0, best).trim(),
    right: s.slice(best + bestLen).trim(),
  };
}

function withEmoji(left, right) {
  const leftEmoji = left.match(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s️]+/u);
  if (leftEmoji && !/^[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u.test(right)) {
    return `${leftEmoji[0].trim()} ${right}`.trim();
  }
  return right;
}

function transformTree(obj, lang) {
  if (Array.isArray(obj)) return obj.map((v) => transformTree(v, lang));
  if (obj && typeof obj === "object") {
    const out = {};
    for (const [k, v] of Object.entries(obj)) out[k] = transformTree(v, lang);
    return out;
  }
  if (typeof obj !== "string") return obj;
  const parts = splitBilingual(obj);
  if (!parts) return obj;
  if (lang === "th") return parts.left;
  if (lang === "zh") return withEmoji(parts.left, parts.right);
  return obj;
}

for (const ns of namespaces) {
  const source = JSON.parse(fs.readFileSync(path.join(root, "th", `${ns}.json`), "utf8"));
  // Backup was already bilingual in all langs — rebuild th/zh from current th source
  fs.writeFileSync(path.join(root, "th", `${ns}.json`), `${JSON.stringify(transformTree(source, "th"), null, 2)}\n`);
  fs.writeFileSync(path.join(root, "zh", `${ns}.json`), `${JSON.stringify(transformTree(source, "zh"), null, 2)}\n`);
  console.log("split th/zh", ns);
}
console.log("done — English files left for manual rewrite");
