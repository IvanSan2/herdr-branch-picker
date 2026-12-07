// node tests/branches.test.mjs: the list and the switch, against a throwaway repository with a bare "remote".
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { READ, LIST, parseBranches, matching, switchArgs, gitError } from "../mods/branch-picker/branches.js";

const dir = mkdtempSync(join(tmpdir(), "branch-picker-"));
const g = (cwd, ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...a], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const run = (cwd, args) => { const r = spawnSync("git", args, { cwd, encoding: "utf8" }); return { code: r.status, stdout: r.stdout, stderr: r.stderr }; };
const list = (cwd) => { const r = run(cwd, [...READ, ...LIST]); assert.equal(r.code, 0, r.stderr); return parseBranches(r.stdout); };
try {
  const a = join(dir, "a"), b = join(dir, "b");
  g(dir, "init", "-q", "--bare", "-b", "main", "remote.git");
  g(dir, "clone", "-q", "remote.git", "b");
  g(b, "checkout", "-q", "-b", "main"); g(b, "commit", "-q", "--allow-empty", "-m", "one"); g(b, "push", "-q", "-u", "origin", "main");
  g(b, "checkout", "-q", "-b", "feat/x"); g(b, "commit", "-q", "--allow-empty", "-m", "x"); g(b, "push", "-q", "-u", "origin", "feat/x");
  g(dir, "clone", "-q", "remote.git", "a");
  g(a, "branch", "local-only");

  let rows = list(a);
  assert.deepEqual(rows.map((r) => [r.name, r.local, r.current]), [["main", true, true], ["local-only", true, false], ["origin/feat/x", false, false]],
    "current first; origin/main (tracked by main) and origin/HEAD are left out");
  assert.deepEqual(matching(rows, " FEAT ").map((r) => r.name), ["origin/feat/x"]);
  assert.equal(matching(rows, "").length, 3);

  // A remote branch: a local one that tracks it, then it's listed as local and current.
  assert.equal(run(a, switchArgs(rows[2])).code, 0);
  rows = list(a);
  // main and local-only share a commit: git breaks the date tie by name.
  assert.deepEqual(rows.map((r) => [r.name, r.current]), [["feat/x", true], ["local-only", false], ["main", false]]);
  assert.equal(g(a, "rev-parse", "--abbrev-ref", "feat/x@{upstream}"), "origin/feat/x");

  // A local branch.
  assert.equal(run(a, switchArgs(rows.find((r) => r.name === "main"))).code, 0);
  assert.equal(g(a, "symbolic-ref", "--short", "HEAD"), "main");

  // A branch another worktree holds is marked, and git's refusal is what the picker shows.
  g(a, "worktree", "add", "-q", join(dir, "wt"), "local-only");
  const held = list(a).find((r) => r.name === "local-only");
  assert.equal(held.elsewhere, true);
  const refused = run(a, switchArgs(held));
  assert.notEqual(refused.code, 0);
  assert.match(gitError(refused), /worktree/);
  assert.equal(g(a, "symbolic-ref", "--short", "HEAD"), "main", "nothing changed");

  // A branch deleted since the list was read fails; it never names a path.
  assert.notEqual(run(a, switchArgs({ name: "gone", local: true })).code, 0);
  assert.throws(() => switchArgs({ name: "--force", local: true }));
  console.log("branch-picker ok");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
