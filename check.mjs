// ✅ ด่านตรวจ syntax แบบ "โมดูลจริงเหมือนเบราว์เซอร์" — ใช้แทน node --check (ตัวนั้นมีจุดบอด, เหตุการณ์ 2026-07-17: เครื่องหมายคำพูดซ้อนใน i18n ทำระบบล่มทั้งวันแต่ node --check ผ่าน)
// วิธีใช้ · 用法:  node --experimental-vm-modules check.mjs
// (ถ้ามี acorn จะบอกเลขบรรทัดที่พังให้ด้วย: npm i acorn ครั้งเดียว)
import fs from "node:fs";
import vm from "node:vm";

const FILES = ["app.js", "firebase-config.js", "shared/utils.js", "shared/constants.js", "shared/xlsx.js", "shared/exports-basic.js", "shared/prints.js", "shared/ui.js", "shared/text.js", "shared/render-cards.js", "shared/form-helpers.js"];
let bad = 0;
for (const f of FILES) {
  const src = fs.readFileSync(new URL("./" + f, import.meta.url), "utf8");
  try {
    new vm.SourceTextModule(src, { identifier: f });
    console.log(`✅ ${f} — module parse OK`);
  } catch (e) {
    bad++;
    console.log(`❌ ${f} — ${e.message}`);
    try {
      const acorn = await import("acorn");
      try { acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" }); }
      catch (e2) {
        const ln = e2.loc?.line || 0;
        console.log(`   ตำแหน่ง · 位置: บรรทัด ${ln}`);
        src.split("\n").slice(Math.max(0, ln - 2), ln + 1).forEach((l, i) => console.log(`   ${Math.max(0, ln - 2) + i + 1}: ${l.slice(0, 160)}`));
      }
    } catch { console.log("   (อยากรู้เลขบรรทัด: npm i acorn แล้วรันใหม่ · 要行号: npm i acorn 后重跑)"); }
  }
}
process.exit(bad ? 1 : 0);
