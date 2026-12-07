// Git for the branch picker, with no herdr imports so node can test it.
// Commands are argv arrays, never a shell line.

// Reads write nothing under .git, so a folder watch never wakes for them.
export const READ = ["--no-optional-locks", "-c", "core.fsmonitor=false"];
// Newest commit first. A ref name can't hold a tab.
export const LIST = ["for-each-ref", "--sort=-committerdate",
  "--format=%(refname)%09%(HEAD)%09%(upstream)%09%(worktreepath)%09%(symref)", "refs/heads", "refs/remotes"];

// The list's rows: local branches (the checked-out one first), then the remote
// branches no local branch tracks yet. Each group keeps git's newest-first order.
export function parseBranches(text) {
  const all = text.split("\n").filter(Boolean).map((line) => {
    const [ref, head, upstream, worktree, symref] = line.replace(/\r$/, "").split("\t");
    const local = ref.startsWith("refs/heads/");
    // Checked out in another worktree: git refuses to check it out here.
    return { ref, local, name: ref.slice(local ? 11 : 13), current: head === "*", upstream, elsewhere: Boolean(worktree) && head !== "*", symref };
  }).filter((b) => !b.symref && (b.local || b.ref.startsWith("refs/remotes/"))); // origin/HEAD is a symref
  const tracked = new Set(all.filter((b) => b.local).map((b) => b.upstream));
  return [...all.filter((b) => b.local).sort((a, b) => b.current - a.current), ...all.filter((b) => !b.local && !tracked.has(b.ref))];
}

export const matching = (branches, filter) => {
  const f = filter.trim().toLowerCase();
  return f ? branches.filter((b) => b.name.toLowerCase().includes(f)) : branches;
};

// "--" ends the arguments: a branch deleted since the list was read fails
// instead of naming a path. A remote branch gets a local one that tracks it,
// named by git from the remote's own refspec.
export function switchArgs(b) {
  if (!b.name || b.name.startsWith("-")) throw new Error("Invalid branch name");
  return b.local ? ["checkout", b.name, "--"] : ["checkout", "--track", b.name, "--"];
}

// Git's own words, without its hints.
export function gitError(result) {
  const lines = (result.stderr || result.stdout || "").split("\n").map((l) => l.trimEnd()).filter((l) => l && !l.startsWith("hint:"));
  return lines.slice(-6).join("\n") || `git exited with ${result.code}`;
}
