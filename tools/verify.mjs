// Runs the checks for the areas you changed, at the same time.
//   node tools/verify.mjs            changes since origin/develop, including uncommitted ones
//   node tools/verify.mjs --staged   staged changes only (pre-commit hook)
//   node tools/verify.mjs --all      everything, plus the web production build
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));

const all = process.argv.includes("--all");
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1024 ** 3 }).split("\0").filter(Boolean);

function changedFiles() {
  if (process.argv.includes("--staged")) return git("diff", "--cached", "--name-only", "-z");
  let base;
  try {
    base = execFileSync("git", ["merge-base", "HEAD", "origin/develop"], { encoding: "utf8" }).trim();
  } catch {
    console.error("FAIL  Cannot compare with origin/develop. Run: git fetch origin");
    process.exit(1);
  }
  return [...git("diff", "--name-only", "-z", base), ...git("ls-files", "--others", "--exclude-standard", "-z")];
}

const files = all ? [] : changedFiles();
const touches = (pattern) => all || files.some((file) => pattern.test(file));
const checks = [];
const add = (name, command, args, options = {}) => checks.push({ name, command, args, options });

if (touches(/^(?!web\/|src\/).*\.([cm]?js|html)$/)) {
  for (const root of [".", "client"]) {
    add(`${root}/check.mjs`, "node", ["--experimental-vm-modules", "check.mjs"], { cwd: root });
    for (const file of readdirSync(`${root}/tests`).filter((name) => /\.test\.[cm]?js$/.test(name))) {
      add(`${root}/tests/${file}`, "node", [`tests/${file}`], { cwd: root });
    }
  }
}

if (touches(/^web\//)) {
  if (!existsSync("web/node_modules/vitest")) {
    console.error("FAIL  Web packages are missing. In web/, run: yarn install --frozen-lockfile");
    process.exit(1);
  }
  add("web typecheck", "node", ["node_modules/typescript/bin/tsc", "-b"], { cwd: "web" });
  add("web tests", "node", ["node_modules/vitest/vitest.mjs", "run"], { cwd: "web" });
  if (all) add("web build", "node", ["node_modules/vite/bin/vite.js", "build"], { cwd: "web" });
}

if (touches(/^(src\/|pom\.xml$)/)) {
  // Tests tagged "oracle" need a real database, so they do not run here.
  const args = ["-B", "-q", "test", "-DexcludedGroups=oracle"];
  if (process.platform === "win32") add("API compile and tests", "cmd.exe", ["/d", "/c", ".\\mvnw.cmd", ...args]);
  else add("API compile and tests", "sh", ["mvnw", ...args]);
}

function run({ name, command, args, options }) {
  return new Promise((done) => {
    const started = Date.now();
    let output = "";
    const child = spawn(command, args, { ...options, stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    const finish = (ok) => {
      console.log(`${ok ? "PASS" : "FAIL"}  ${name} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
      done({ name, ok, output });
    };
    child.on("error", (error) => {
      output += error.message;
      finish(false);
    });
    child.on("close", (code) => finish(code === 0));
  });
}

const failed = (await Promise.all(checks.map(run))).filter((result) => !result.ok);
for (const { name, output } of failed) console.error(`\n--- ${name} ---\n${output.trim().slice(-6000)}`);
if (failed.length) {
  console.error(`\n${failed.length} check(s) failed. Fix the code; do not skip or delete the test.`);
  process.exit(1);
}
console.log(checks.length ? "All checks passed." : "No code changes to check.");
