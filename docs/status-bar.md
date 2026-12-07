# Open the picker from the status bar

Herdr ships a status bar mod, `workspace-status`: a 28px row with the machine, the shown space's git branch and the agent count. These steps turn the branch name into a button that opens the picker. An agent can follow them, and so can you.

Herdr replaces its own mods and layouts on every start, so the edit goes into a clone of the bar. This mod doesn't ship that clone: it would be a frozen copy of Herdr's code. You make it from the version you have.

A clone is yours and Herdr doesn't update it. When a release changes the status bar, your clone keeps the old one until you clone again and repeat step 2.

## 1. Clone the status bar

```sh
herdr-app do mod.clone '{"name":"workspace-status","as":"status-branch"}'
```

## 2. Make the branch a button: `mods/status-branch/main.js`

One line changes. In Herdr 0.1.18 and 0.1.20 it reads as below; in another version, find the line that draws the `branch` label.

```js
// before
      .when(Boolean(space?.branch), el => el.child(label("branch", space.branch)))
// after
      .when(Boolean(space?.branch), el => el.child(label("branch", space.branch).id("branch").tooltip("Switch branch").cursor_pointer()
        .hover(s => s.text_color(t.foreground)).on_click(() => run("mod.open", { name: "branch-picker" }))))
```

`run` and `t` already exist in that file. `mod.open` shows the picker as its `mod.json` describes it: a popup at the pointer.

## 3. Point your layout at the clone

Open the layout you use, `~/.config/herdr-app/layouts/<name>.json`, find the block whose `content.mod` is `"workspace-status"` and change it to `"status-branch"`.

If that block sits in one of Herdr's own layouts, clone the layout first and edit the clone:

```sh
herdr-app do layout.clone '{"name":"<name>","as":"<name>-branch"}'
```

`layout.clone` switches the window to the clone.

## 4. Check

```sh
herdr-app check ~/.config/herdr-app/mods/status-branch
herdr-app status
```

`check` passes and `status` lists no errors. Hover the branch in the bar: the pointer turns into a hand and a tooltip says "Switch branch". A click opens the picker.

## No status bar in your layout?

Herdr's default layout has no status row. Its pane headers show the branch instead. You can add the bar to a clone of your layout, as the last child of the column that holds the tabs and the panes:

```json
{ "id": "status", "type": "block", "content": { "mod": "status-branch" }, "size": { "px": 28 } }
```

I run it this way in a layout based on [Estro](https://github.com/munza/herdr-mods). I haven't tried it in the default layout.

## Another place for the button

Any mod can open the picker. For the shown space:

```js
run("mod.open", { name: "branch-picker" })
```

For a folder you name, such as the one a pane header shows:

```js
openOverlay({ mod: "branch-picker", kind: "popup", width: 320, props: { folder: pane.cwd } })
```
