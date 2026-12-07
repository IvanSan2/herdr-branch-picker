# Branch Picker

A popup that lists the git branches of the shown space's repository: local ones first with the checked-out branch on top, then the remote branches no local branch tracks yet. The person types to filter and picks one with a click or `Enter`, and git switches to it. When git refuses, its message stays in the popup. It opens from the command palette ("Switch branch"), from a key, or from a click on the branch in a status bar (see docs/status-bar.md).

![Branch Picker](preview.png)

## What you see

A popup at the pointer, 320px wide, as tall as its content up to 520px, on the `popover` color, 8px padding, 6px between its parts, base type 12.8px. Top to bottom:

- **Search field**, 32px tall, radius 8, a 1px `accent` border on `background`, 9px side padding: a 14px search icon in `dim`, then the input with the placeholder `Find a branch…`. It has the keyboard when the popup opens.
- **The list**, as tall as its rows up to 320px, then it scrolls with a scrollbar on the right.
  - A heading `LOCAL` above the local branches and `REMOTE` above the remote ones: 26px tall, 10.5px semibold in `dim`, 8px side padding, text on the bottom edge with 4px under it. A group with no rows has no heading.
  - Rows 30px tall, radius 7, 8px side padding, 8px gaps: a 14px column that holds a check icon in `accent` on the checked-out branch and stays empty on the others, then the branch name in `foreground` (semibold on the checked-out branch, cut with an ellipsis when long). A branch checked out in another worktree ends with the word `worktree`, 11px in `dim`.
  - Local branches read as `feat/x`, remote ones as `origin/feat/x`.
  - The row the keys are on has the `selected` background; the row under the pointer has `hover`.
  - Before git answers the list is one `dim` row `…`. With nothing to show it reads `No matching branches.` (a filter is typed) or `No branches.`
- **Git's refusal**, when there is one: its lines at 11.5px in `ansi1` under the list, 8px side padding. While it shows, the list is at most 176px tall, so the message fits under the 520px limit.

## How it behaves

- Opening reads the branches once. Order: the checked-out branch, the other local branches by newest commit, then the remote branches by newest commit. A remote branch that a local branch tracks is left out, and so is `origin/HEAD`.
- Typing filters both groups by a case-insensitive substring of the name, moves the selection to the first row and clears an earlier refusal.
- `↓` and `↑` move the selection, wrap at the ends and scroll the row into view. `Enter` picks the selected row. A click picks the clicked row. `Esc` closes.
- Picking the checked-out branch closes the popup.
- Picking a local branch runs `git checkout <name> --`. Picking a remote one runs `git checkout --track <remote>/<name> --`, so git makes a local branch that tracks it. While git runs, that row reads `Switching…`.
- After a switch a success toast shows for 3 seconds (`Switched to <name>`, or `New local branch tracking <remote>/<name>`) and the popup closes.
- When git refuses (uncommitted changes in the way, a branch another worktree holds, a branch deleted since the list was read), nothing closes: the last 6 lines of git's message, without its `hint:` lines, show under the list.
- No agent status is drawn. The popup doesn't fetch, pull, create or delete.

## Built from

- `mods/branch-picker/mod.json`: `"place": "none"`, `"overlay": { "kind": "popup", "width": 320, "height": 520 }`, and a `palette` entry `Switch branch` that runs `mod.open {name: "branch-picker"}` with the words `git checkout branches`.
- `mods/branch-picker/branches.js`: the git side with no `herdr` imports, so Node can test it. `LIST` is `for-each-ref --sort=-committerdate --format=%(refname)%09%(HEAD)%09%(upstream)%09%(worktreepath)%09%(symref) refs/heads refs/remotes`, read with `--no-optional-locks -c core.fsmonitor=false`. `parseBranches` builds the rows, `matching` filters them, `switchArgs` builds the checkout, `gitError` trims git's message.
- `mods/branch-picker/main.js`: the view. From `herdr`: `spaces`, `panes`, `exec`, `theme`, `props`, `closeOverlay`, `notify`, `setShared`. From `gpui-base`: `InputState`, `Input`, `ScrollHandle`, `Scrollbar`, `v_flex`, `h_flex`.
- The repository: `props().folder` when given (with `props().on` for its machine). Otherwise the shown space: among the panes of its tabs, the first whose `branch` equals the space's `branch`, else the first with a `cwd`, else the space's `folder`; `exec` gets the space's `machine` as `on`.
- Programs: `git`, through `exec` with an argument list.
- Art: two icons Herdr ships, `mods/workspace-chrome/check.svg` and `mods/workspace-chrome/search.svg`.
- After a switch it sets shared `git-graph.changed` to the current time, which makes the `git-graph` mod redraw if the person has it.
- `tests/branches.test.mjs` runs `branches.js` against a throwaway repository with a bare remote.

## Watch out

- A popup is as tall as its content. `size_full()` and `flex_1()` inside it collapse to nothing, so the list gets an explicit height: the sum of its rows and headings, capped.
- The `height` in `mod.json` is a ceiling. A full list plus a long refusal would run past it and lose git's last lines, which is why the list shrinks to 176px while a refusal shows.
- Run the checkout before closing the popup. A closed popup's tasks are cancelled.
- `%(symref)` is how `origin/HEAD` is recognized and dropped. A ref name can't hold a tab, so tabs separate the fields.
- End the checkout arguments with `--`. A branch deleted since the list was read then fails instead of naming a path. Reject a name that starts with `-`.
- Branches that share a commit tie on date, and git breaks the tie by name.
- The search field asks for focus in `init` and again 600 ms later, in case the opening click took it. `herdr-app check` reports that timer as a stranded task; that warning is expected.
- Every row is drawn. That is fine for hundreds of branches; a repository with thousands needs a virtual list.
- Near the bottom edge Herdr moves the popup up to fit, so one opened from a status bar covers part of the bar.
- Herdr stops a command after 30 seconds.
- Built and run on Windows 11 with Herdr 0.1.20. The popup wasn't run on macOS, Linux or a space on another machine.

## Done when

- `herdr-app check mods/branch-picker` passes.
- `node tests/branches.test.mjs` prints `branch-picker ok`.
- In a space whose terminal sits in a repository, `herdr-app do mod.open '{"name":"branch-picker"}'` shows the list with a check on the checked-out branch, and the same command closes it.
- Picking another local branch changes what `git symbolic-ref --short HEAD` prints in that folder.
- Picking a remote branch creates a local branch whose upstream is that remote branch.
- With an uncommitted change that the target branch would overwrite, picking it leaves the branch as it was and shows git's message in the popup.
