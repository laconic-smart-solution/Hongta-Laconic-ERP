// Turns on this repo's Git hooks and reports missing tools. Safe to run again.
// Usage: node tools/setup.mjs
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));

const works = (command) => spawnSync(command, { shell: true, stdio: "ignore" }).status === 0;

if (!works("git config core.hooksPath .githooks")) {
  console.error("FAIL  Could not turn on the Git hooks. Is Git installed, and is this a Git clone?");
  process.exit(1);
}
console.log("OK    Git hooks are on");

const todo = [];
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 12)) todo.push("Install Node.js 24 LTS: https://nodejs.org");
if (!works("git config user.name") || !works("git config user.email")) todo.push("Set the Git name and email for this person");
if (!works("gh --version")) todo.push("Install GitHub CLI: https://cli.github.com");
else if (!works("gh auth status")) todo.push("Sign in to GitHub: gh auth login");
if (!works("java -version")) todo.push("Install Java 21 (needed only for API changes): https://adoptium.net");
if (!existsSync("web/node_modules/vitest")) todo.push("Install web packages: in web/, run yarn install --frozen-lockfile");

todo.forEach((item) => console.log(`TODO  ${item}`));
console.log(todo.length ? "Finish the TODO items above, then run this again." : "Ready.");
