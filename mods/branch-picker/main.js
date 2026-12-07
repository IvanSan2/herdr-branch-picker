// A branch list for the shown space's repository: local branches, then the
// remote ones no local branch tracks yet. Opened as a popup from the palette,
// a key, or the status bar's branch (docs/status-bar.md). Type to filter, ↑/↓
// and Enter to switch, Esc to leave. Git's refusal stays in the popup.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, Scrollbar, ScrollHandle } from "gpui-base";
import { spaces, panes, exec, theme, props, closeOverlay, notify, setShared } from "herdr";
import { READ, LIST, parseBranches, matching, switchArgs, gitError } from "./branches.js";

// The popup stops growing at mod.json's height, so the list gives up room for git's words.
const ROW = 30, HEAD = 26, MAX = 320, MAX_WITH_ERROR = 176;

// The repository the status bar's branch belongs to: the shown space's first
// terminal on that branch, else where the space was made. props.folder names another.
function place() {
  const p = props() ?? {};
  if (p.folder) return { cwd: p.folder, on: p.on ?? null };
  const s = spaces().find((s) => s.active);
  if (!s) return null;
  const tabs = new Set((s.tabs ?? []).map((c) => c.id));
  const here = panes().filter((pane) => tabs.has(pane.tab) && pane.cwd);
  return { cwd: (here.find((pane) => pane.branch === s.branch) ?? here[0])?.cwd || s.folder, on: s.machine ?? null };
}

export default class BranchPicker extends View {
  init(_props, cx) {
    this.where = place();
    this.branches = null; this.filter = ""; this.at = 0; this.busy = null; this.error = null;
    this.scroll = ScrollHandle.new();
    this.handle = cx.focus_handle();
    this.input = InputState.new({ placeholder: "Find a branch…" });
    this.input.on("change", (_e, cx) => { this.filter = this.input.value(); this.at = 0; this.error = null; cx.notify(); });
    this.input.on("submit", (_e, cx) => this.choose(this.shown()[this.at], cx));
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
    cx.spawn(async (cx) => {
      const r = await this.git([...READ, ...LIST]);
      this.branches = r.code === 0 ? parseBranches(r.stdout) : [];
      if (r.code !== 0) this.error = gitError(r);
      cx.notify();
    });
  }

  async git(args) {
    if (!this.where) return { code: 1, stdout: "", stderr: "No folder to look in." };
    try { return await exec("git", args, this.where); } catch (e) { return { code: 1, stdout: "", stderr: String(e?.message ?? e) }; }
  }

  shown() { return matching(this.branches ?? [], this.filter); }
  close() { const overlay = props()?.overlay; if (overlay) closeOverlay(overlay); }

  choose(b, cx) {
    if (!b || this.busy) return;
    if (b.current) return this.close();
    this.busy = b.ref; this.error = null;
    // Runs here, then closes: a closed popup's tasks would be cancelled.
    cx.spawn(async (cx) => {
      let r;
      try { r = await this.git(switchArgs(b)); } catch (e) { r = { code: 1, stdout: "", stderr: String(e?.message ?? e) }; }
      this.busy = null;
      if (r.code !== 0) { this.error = gitError(r); cx.notify(); return; }
      setShared("git-graph.changed", Date.now()); // herdr-git-graph, if installed, redraws without waiting for its folder watch
      notify({ title: b.local ? `Switched to ${b.name}` : `New local branch tracking ${b.name}`, level: "success", timeout: 3000 });
      this.close(); cx.notify();
    });
    cx.notify();
  }

  render() {
    const t = theme(), rows = this.shown(), firstRemote = rows.findIndex((b) => !b.local), localHead = rows[0]?.local ? 1 : 0;
    // A row's place among the list's children, group headings counted.
    const childOf = (i) => i + localHead + (firstRemote >= 0 && i >= firstRemote ? 1 : 0);
    const head = (text) => h_flex().h(HEAD).flex_none().px(8).pb(4).items_end().text_size(10.5).font_semibold().text_color(t.dim).child(text);
    const note = (text) => h_flex().h(ROW).flex_none().px(8).items_center().text_color(t.dim).child(text);
    const row = (b, i) => h_flex().id(`bp-${i}`).h(ROW).flex_none().px(8).gap(8).items_center().rounded(7).cursor_pointer()
      .when(i === this.at || this.busy === b.ref, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.choose(b, cx))
      .child(div().w(14).flex_none().when(b.current, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(14).text_color(t.accent))))
      .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).when(b.current, (el) => el.font_semibold()).child(this.busy === b.ref ? "Switching…" : b.name))
      .when(b.elsewhere, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("worktree")));
    // A popup is as tall as its content, so the list's height is counted, up to MAX.
    const items = []; let total = 0;
    const add = (el, height) => { items.push(el); total += height; };
    rows.forEach((b, i) => {
      if (i === 0 && localHead) add(head("LOCAL"), HEAD);
      if (i === firstRemote) add(head("REMOTE"), HEAD);
      add(row(b, i), ROW);
    });
    if (this.branches === null) add(note("…"), ROW);
    else if (!rows.length && !this.error) add(note(this.filter.trim() ? "No matching branches." : "No branches."), ROW);

    return v_flex().id("branch-picker").track_focus(this.handle).w_full().min_h(0).p(8).gap(6).bg(t.popover).text_size(12.8)
      .on_key_down((e, cx) => {
        const n = rows.length;
        if (e.key === "escape") this.close();
        else if (e.key === "down" && n) this.at = (this.at + 1) % n;
        else if (e.key === "up" && n) this.at = (this.at + n - 1) % n;
        else return;
        if (n) this.scroll.scroll_to_item(childOf(this.at));
        cx.stop_propagation(); cx.notify();
      })
      .child(h_flex().h(32).flex_none().px(9).gap(7).items_center().rounded(8).border_1().border_color(t.accent).bg(t.background)
        .child(svg("mods/workspace-chrome/search.svg").size(14).flex_none().text_color(t.dim))
        .child(Input.new(this.input).flex_1().h_full().text_size(12.8).text_color(t.foreground)))
      // shortcut: every row is drawn, fine for hundreds of branches; a repository with thousands needs v_virtual_list.
      .child(div().relative().h(Math.min(this.error ? MAX_WITH_ERROR : MAX, total)).flex_none()
        .child(v_flex().id("bp-list").size_full().overflow_y_scroll().track_scroll(this.scroll).children(items))
        .child(Scrollbar.vertical("bp-list").absolute().inset_0()))
      .when(Boolean(this.error), (el) => el.child(v_flex().flex_none().px(8).pb(4).text_size(11.5).text_color(t.ansi1)
        .children(this.error.split("\n").map((line) => div().child(line.trim())))));
  }
}
