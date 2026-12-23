# HONGTA Tracker: rules for AI coding agents

These rules apply to every AI agent (Claude Code, Codex, Cursor and others) and to every person using one.
`CLAUDE.md` imports this file, so edit rules here only.

## Who you are working with

Many people on this project are not developers and do not know Git.

- Do all Git and GitHub work yourself. Never tell the user to run Git commands or fix a conflict.
- Reply in the user's own language (Thai, Chinese, Burmese or English), in plain words.
- If a rule stops you, say what is blocked and what happens next. Do not work around it.
- If a request breaks a rule below, explain why and offer the safe way. Only a developer listed in
  `.github/CODEOWNERS` can approve an exception.

## Project map

| Path | What | Status |
| --- | --- | --- |
| `src/`, `pom.xml` | Spring Boot API, Java 21, Oracle, port 8088 | Active |
| `web/` | React + TypeScript frontend, port 5173 | Active: new UI goes here |
| `sql/` | Oracle schema | Ask before changing |
| `client/` | Old client, served by the API; behavior reference for `web/` | Fixes only |
| `app.js`, `index.html`, `shared/`, `functions/` | Old Firebase tracker | Fixes only |

- Before editing `web/`, read `web/.cursor/rules/frontend-rule.mdc`.
- Before editing the old Firebase tracker, read `docs/LEGACY-FIREBASE-RULES.md`.

## Branches

| Branch | Purpose | Changes arrive by pull request from |
| --- | --- | --- |
| `develop` (default) | Daily integration | `feature/*`, `fix/*`, and `production` after a hotfix |
| `testing` | Users try the next release | `develop` only |
| `production` | What users run | `testing`, or `hotfix/*` in an emergency |

- Normal work always starts from `develop` and goes back to `develop`.
- Open a release PR (`develop` to `testing`, or `testing` to `production`) only when a developer asks for it.
  These are merged with a merge commit, never squashed.
- Hotfix, only when a developer asks for one: branch `hotfix/<short-name>` from `origin/production` and open the PR into
  `production`. After it is merged, open a PR from `production` into `develop` so the fix is not lost.

## Workflow: follow every step, in order

### 1. Prepare

1. Run `node tools/setup.mjs`. It turns on the Git hooks and is safe to repeat.
2. Run `git status`. If there are changes you did not make, stop and ask the user about them. Never discard them.
3. Run `git fetch origin`.
4. New task: `git switch -c feature/<short-name> origin/develop --no-track` (or `fix/<short-name>`).
   Same task as an open PR: stay on that PR's branch.

One feature or fix = one branch = one pull request. Never mix unrelated work.

### 2. Write the change and its test

- **Fix:** first write a test that fails because of the bug, then fix the code until it passes.
- **Feature:** add tests for the normal case and for at least one bad or empty input.
- If something truly cannot be tested automatically (for example, pure styling), check it by running the app
  and say so in the PR.
- Change only what the task needs. No unrelated refactoring, renaming or reformatting.

| Area | Where tests go |
| --- | --- |
| `web/` | `web/src/**/<name>.test.ts`, next to the code (Vitest) |
| `src/` | `src/test/java/**` (JUnit). A test that needs the database gets `@Tag("oracle")` |
| Old JavaScript | `tests/*.test.mjs` and `client/tests/*.test.mjs` |

### 3. Verify

Run `node tools/verify.mjs`. It checks the areas you changed; add `--all` to check everything.

- Every check must pass before you commit.
- Never delete, skip or weaken a test to get a pass. Fix the code.
- Never claim a check passed unless you ran it and saw it pass.

### 4. Commit

- Stage files by name and review `git diff --cached` before committing.
- Message format: `type: short summary`, in English. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`,
  `style`, `build`, `ci`, `chore`, `revert`. Example: `fix: stop VAT being added twice on quotations`.
- Never use `--no-verify` or turn the hooks off.

### 5. Push and open the pull request

1. Bring in the latest work: `git fetch origin`, then `git merge origin/develop`. Verify again if anything came in.
2. `git push -u origin HEAD`
3. Open a PR into `develop` and fill in every section of `.github/pull_request_template.md`
   (`gh pr create --base develop`). If this branch already has an open PR, the push updates it.
4. Check CI with `gh pr checks`. If it fails, fix it on the same branch and push again.
5. Give the user the PR link and a short summary in their language. Say that a developer will review it.

If `gh` is missing or not signed in, help the user sign in with `gh auth login`. Never ask for a password or token
in chat.

## Never do these

- Commit or push directly to `develop`, `testing` or `production`, force push, or rewrite pushed history.
- Merge or approve a pull request, or enable auto-merge. A developer does this.
- Deploy anything, including `firebase deploy` and the `Deploy-*.bat` files.
- Commit secrets (`.env`, passwords, tokens, private keys) or customer data (Excel, CSV, exports, screenshots showing
  real customer details). **Assume anything pushed can be seen by the public.**
- Run scripts that write to, migrate or delete real data.
- Discard someone else's work (`git reset --hard`, `git clean`, `git checkout -- .`), or resolve a conflict by
  simply dropping the other side. If you are not sure how to combine both sides, stop and ask a developer.

## Ask first

Explain the effect in plain words and wait for a clear yes from the user before you:

- change the database schema or anything in `sql/`
- change login, permissions or roles
- change the meaning of existing data, or a core flow such as quotation, sales order, billing or payment
- add, remove or upgrade a dependency
- delete a feature or a file, or change `.github/`, `.githooks/`, `tools/verify.mjs`, `tools/guard.mjs` or this file

Also write it under "Risk" in the PR so the reviewer sees it.

## Business rules

- Fill only empty fields. Never overwrite existing data unless the project owner, Jessie, explicitly asks.
- Permissions come from the permission table (`PERM_CAPS` + `permCan` in the old client). Never hardcode new ones.
- Only thanaporn and Paul may delete a job. Only thanaporn may clear data, with double confirmation.
- Check permissions in the API too, not only by hiding a button.
- User-facing text in `web/` goes through i18n, in every existing language.
- Inside JavaScript strings, quote Chinese text with 「」 or 『』, never with nested ASCII `"`. This once broke the whole
  site for a day.
- Check old JavaScript with `node --experimental-vm-modules check.mjs`, never `node --check` alone.

## Done means

- [ ] Tests for the change exist, and `node tools/verify.mjs` passes
- [ ] Committed on its own branch and pushed
- [ ] PR into `develop` is open with the template filled in, and CI is green
- [ ] The user has the PR link and a plain-language summary
