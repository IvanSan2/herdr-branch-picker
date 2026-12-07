![Branch Picker: switch git branches from Herdr's palette or status bar](docs/cover.png)

# Branch Picker for Herdr

[![test](https://github.com/IvanSan2/herdr-branch-picker/actions/workflows/test.yml/badge.svg)](https://github.com/IvanSan2/herdr-branch-picker/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-d8b25d)](LICENSE)
[![Herdr mod](https://img.shields.io/badge/Herdr-mod-101114)](https://herdr.dev/mods)

A popup for the [Herdr](https://herdr.dev) desktop app. It lists the branches of the repository you're working in and switches to the one you pick. Open it from the command palette in any layout. In a layout with a status bar, a click on the branch name opens it too.

![The picker open above Herdr's status bar](preview.png)

## What it does

- **Local branches first.** The checked-out branch sits on top with a ✓. The rest follow, newest commit first.
- **Remote branches you don't have yet.** REMOTE lists the branches of your remotes that no local branch tracks. Pick one and git creates the local branch for it.
- **Filter as you type.** The search field has the keyboard when the popup opens. `↑` and `↓` move, `Enter` switches, `Esc` closes.
- **Git's own words.** When git refuses a switch, nothing changes and its message stays in the popup.
- **Worktrees.** A branch checked out in another worktree carries a `worktree` tag, so you know why git refuses it here.

| Type to filter | A refused switch |
| --- | --- |
| <img src="docs/filter.png" width="320" alt="The list filtered by the word fix"> | <img src="docs/refusal.png" width="320" alt="Git's message about uncommitted changes, shown in the popup"> |

## Examples

**Review a teammate's branch.** Open the picker, type `gift`, press `Enter` on `origin/feat/gift-cards`. The picker runs

```sh
git checkout --track origin/feat/gift-cards --
```

and you're on a new local `feat/gift-cards` that tracks the remote one. A toast confirms it, and from then on the branch shows under LOCAL.

**Go back to main.** Open, type `main`, `Enter`:

```sh
git checkout main --
```

**Uncommitted work in the way.** Git stops the checkout and you read its reason in the popup:

```
error: Your local changes to the following files would be overwritten by checkout:
	src/cart.js
Please commit your changes or stash them before you switch branches.
Aborting
```

Commit or stash in your terminal, then pick the branch again.

## Install

Ask your Herdr agent: *"add the mod at github.com/IvanSan2/herdr-branch-picker"*. It reads [RECIPE.md](RECIPE.md) and the files, copies `mods/branch-picker/` into `~/.config/herdr-app/mods/`, and checks it.

Or by hand:

```sh
git clone https://github.com/IvanSan2/herdr-branch-picker
cp -R herdr-branch-picker/mods/branch-picker ~/.config/herdr-app/mods/
```

In PowerShell:

```powershell
git clone https://github.com/IvanSan2/herdr-branch-picker
Copy-Item -Recurse herdr-branch-picker\mods\branch-picker $HOME\.config\herdr-app\mods\
```

Herdr loads the folder while it runs. To update, pull and copy the folder again.

## Open it

**Command palette.** Open the palette and run **Switch branch**. This works in every layout.

**Status bar.** A layout that shows Herdr's `workspace-status` bar can turn its branch name into a button. [docs/status-bar.md](docs/status-bar.md) has the steps: one edited line in a clone of the bar. Herdr's default layout has no status row, so there you use the palette or a key.

**A key.** Add a binding to the `global` section of `~/.config/herdr-app/keys.json`:

```json
"alt-shift-b": "mod.open:branch-picker"
```

Pick a combination you don't use yet. Herdr's docs warn that an edited `keys.json` stops receiving new default shortcuts.

**Another mod.** `run("mod.open", { name: "branch-picker" })` opens the picker for the shown space. To name the folder yourself:

```js
openOverlay({ mod: "branch-picker", kind: "popup", width: 320, props: { folder: "/path/to/repo" } });
```

Without `folder`, the picker reads the shown space: it takes the first terminal there that sits on the branch Herdr shows for the space, and falls back to the folder the space started in.

## What it runs

- `git for-each-ref` when the popup opens, to read the branch names. It writes nothing.
- `git checkout <branch> --` when you pick a local branch, `git checkout --track <remote>/<branch> --` for a remote one. A checkout runs the hooks and filters your repository defines, as it does in your terminal.

The mod makes no network requests, runs no update check and reads no files. It passes git an argument list, never a shell line, and rejects a branch name that starts with `-`. For a space on another machine, Herdr runs git on that machine.

## Limits

- **No fetch.** REMOTE shows what your last `git fetch` saw.
- **Switching only.** The picker doesn't create, delete, rename or pull.
- **Agents.** A switch changes the files under any agent working in that folder. Look at who's running before you pick.
- **30 seconds.** Herdr stops a command after 30 seconds, so a slower checkout fails.
- **Hundreds of branches.** The list draws every row. Thousands will feel slow.
- **Bottom edge.** Herdr moves a popup up to keep it inside the window, so a picker opened from the status bar covers part of the bar.
- **Tested** on Windows 11 with Herdr 0.1.20 and git 2.56. CI runs the git tests on Linux, macOS and Windows. I haven't run the popup itself on macOS or Linux, or in a space on another machine.

## Development

`mods/branch-picker/branches.js` holds the git logic with no Herdr imports, so Node can test it:

```sh
node tests/branches.test.mjs
```

The test builds a throwaway repository with a bare remote. It checks the list order, the filter, both kinds of switch, a branch another worktree holds and a branch deleted after the list was read.

`herdr-app check mods/branch-picker` loads the mod once and reports what's wrong.

## License

[MIT](LICENSE)
