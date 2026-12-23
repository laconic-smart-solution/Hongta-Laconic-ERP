// Safety rules for Git. Called by .githooks/ and by CI.
//   node tools/guard.mjs commit            staged changes
//   node tools/guard.mjs message <file>    commit message
//   node tools/guard.mjs push              refs on stdin, as Git's pre-push hook sends them
//   node tools/guard.mjs range <base>      everything since <base> (CI)
//   node tools/guard.mjs flow              BASE_BRANCH, HEAD_BRANCH, BASE_REPO and HEAD_REPO are set by CI
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const PROTECTED = ["develop", "testing", "production"];
// Release branches accept pull requests only from these branches of this repository.
const RELEASE_SOURCES = { testing: /^develop$/, production: /^(testing|hotfix\/.+)$/ };
const TYPES = "feat|fix|docs|test|refactor|perf|style|build|ci|chore|revert";
const BLOCKED_FILES = [
  [/(^|\/)\.env(\.(?!example$)[^/]*)?$/i, "environment file with secrets"],
  [/\.(xlsx?|csv)$/i, "possible customer data"],
  [/\.(pem|p12|pfx|jks|keystore|key)$/i, "key file"],
  [/(^|\/)(service-?account[^/]*\.json|application-local\.ya?ml)$/i, "secrets file"],
  [/(^|\/)(node_modules|target|dist)\//, "generated files"],
];
const SECRETS = [
  [/-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/, "private key"],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/, "GitHub token"],
  [/\bsk-[A-Za-z0-9_-]{30,}/, "AI service key"],
  [/\bAKIA[A-Z0-9]{16}\b/, "AWS key"],
];
const TEST_FILE = /(\.test\.[cm]?[jt]sx?|Tests?\.java)$/;

const problems = [];
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1024 ** 3 });
const names = (...args) => git("diff", "--name-only", "-z", ...args).split("\0").filter(Boolean);

function checkContent(...range) {
  for (const file of names("--diff-filter=d", ...range)) {
    const hit = BLOCKED_FILES.find(([pattern]) => pattern.test(file));
    if (hit) problems.push(`${file}: ${hit[1]} must not be committed.`);
  }
  let file = "";
  for (const line of git("diff", "--unified=0", "--no-color", "--no-ext-diff", ...range).split("\n")) {
    if (line.startsWith("+++ ")) file = line.slice(4).replace(/^b\//, "").trim();
    else if (line.startsWith("+")) {
      const hit = SECRETS.find(([pattern]) => pattern.test(line));
      // Never print the line itself: it holds the secret.
      if (hit) problems.push(`${file}: contains a ${hit[1]}. Remove it and tell a developer.`);
    }
  }
}

const [mode, arg] = process.argv.slice(2);

if (mode === "commit") {
  const branch = git("branch", "--show-current").trim();
  if (PROTECTED.includes(branch)) {
    problems.push(`You are on "${branch}". Create a branch first: git switch -c feature/<short-name>`);
  }
  checkContent("--cached");
  // A merge may bring in deletions that were already reviewed on develop.
  if (!existsSync(git("rev-parse", "--git-path", "MERGE_HEAD").trim())) {
    for (const file of names("--cached", "--diff-filter=D").filter((name) => TEST_FILE.test(name))) {
      problems.push(`${file}: deleting a test needs a developer's approval.`);
    }
  }
} else if (mode === "message") {
  const subject = readFileSync(arg, "utf8").split(/\r?\n/).find((line) => line.trim() && !line.startsWith("#")) ?? "";
  if (!new RegExp(`^((${TYPES})(\\([^)]+\\))?!?: \\S|Merge |Revert )`).test(subject)) {
    problems.push(`Commit message must look like "fix: short summary". Allowed types: ${TYPES.replaceAll("|", ", ")}`);
  }
} else if (mode === "push") {
  for (const line of readFileSync(0, "utf8").split("\n").filter(Boolean)) {
    const [, localSha, remoteRef, remoteSha] = line.split(" ");
    const isNone = (sha) => /^0+$/.test(sha);
    if (PROTECTED.includes(remoteRef.replace("refs/heads/", ""))) {
      problems.push(`Direct push to "${remoteRef.replace("refs/heads/", "")}" is not allowed. Open a pull request into develop.`);
    } else if (!isNone(localSha) && !isNone(remoteSha)) {
      const isFastForward = spawnSync("git", ["merge-base", "--is-ancestor", remoteSha, localSha], { stdio: "ignore" }).status === 0;
      if (!isFastForward) problems.push("This push would overwrite work on GitHub. Fetch and merge first; never force push.");
    }
  }
} else if (mode === "flow") {
  const { BASE_BRANCH, HEAD_BRANCH, BASE_REPO, HEAD_REPO } = process.env;
  if (!BASE_BRANCH || !HEAD_BRANCH || !BASE_REPO) {
    problems.push("BASE_BRANCH, HEAD_BRANCH and BASE_REPO are required.");
  } else {
    const allowed = RELEASE_SOURCES[BASE_BRANCH];
    if (allowed && !(allowed.test(HEAD_BRANCH) && HEAD_REPO === BASE_REPO)) {
      const from = BASE_BRANCH === "testing" ? "develop" : "testing or hotfix/*";
      problems.push(`"${HEAD_BRANCH}" cannot go into "${BASE_BRANCH}". Only ${from} can. Normal work goes into develop.`);
    }
  }
} else if (mode === "range" && arg) {
  checkContent(`${arg}...HEAD`);
} else {
  problems.push("Usage: node tools/guard.mjs commit | message <file> | push | range <base> | flow");
}

if (problems.length) {
  console.error("\nBLOCKED by project rules (see AGENTS.md):");
  problems.forEach((problem) => console.error(`  - ${problem}`));
  process.exit(1);
}
