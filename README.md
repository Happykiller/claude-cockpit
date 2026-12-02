# Cockpit for Claude Code

**English** · [Français](README.fr.md)

An animated side panel for [Claude Code](https://claude.com/claude-code) that keeps two things in sight while Claude works: **what the session is consuming**, and **where the plan stands**.

<p align="center">
  <img src="docs/cockpit-dock.svg" alt="Cockpit docked beside the Claude Code transcript: activity gauges on top, the plan as a timeline below" width="100%">
</p>

<sub>Animated mockup of the panel, drawn from the mod's layout. In the terminal, the panel is made of character cells and follows your terminal's color theme.</sub>

## What it shows

**Configuration**

- **Model and effort**: `Opus 5.5`, `high / max`, read from every request.
- **Execution mode**: `default`, `accept edits`, `plan`, `auto`, `bypass`. It follows `shift+tab` within a second.

**Statistics**

- **The session**: its duration, its cost at API prices, and how many points of the account's week went by while it ran (`+3,2 pts`, `41 → 44,2 %`).
- **By model**: one line per model the session called, subagents apart (⑂): its share of the cost, its dollars, its output (↓) and its fresh input (↑, cache reads left out, as they cost about ten times less).

**Statistics of the week, `/cockpit stats`**

A wider pane of its own, for the question the weekly limit always raises: what does my 50 % hold?

- **This week, by model**: what this machine used in the account's week (the window that ends at its renewal, not a calendar week), at API prices: dollars, output, fresh input and cache reads, and each model's share.
- **What a point of the week is worth**: the dollars spent here while the weekly percentage rose by one point, this week against the week before. When a point buys clearly less than it did (`-27 %`), the quota has shrunk; within 10 %, it is stable. Points that rose while nothing was spent here (claude.ai, another machine) are kept out of it and flagged ⚠. Below three measured points, it says it is too early; from ten, it trusts the figure.
- **History**: up to 12 weeks, each a bar stacked by model family, with its dollars, the percentage it reached and what a point was worth.

Tokens come from the transcripts Claude Code keeps on this machine (`~/.claude/projects`), read where the last read stopped, from every session, the cockpit loaded or not; the cost uses the prices Claude Code's own `/cost` ledger writes in them. The weekly percentage counts claude.ai and your other machines too; the point's worth only keeps the points that rose while this machine spent.

**Activity, always on**

- **5-hour window**: how much is used, when it renews, and **where it is heading at the current pace**. For example, `⚑ at the current pace: 100 % before the end, around 14:32`.
- **Week**: how much is used and when it renews.
- **Context**: tokens out of the window, split into system, tools, messages and the compaction reserve. A toast warns you when the context reaches 90 % of the auto-compaction threshold.
- **Flow**: output tokens per request, and the size of the latest answer.
- **Cache**: every request sends the whole conversation again; what the API has already seen it reads back from its prompt cache, about ten times cheaper. The cockpit shows the share of what was sent that came from the cache.
- **In the background**: shells and subagents still running, each with its run time.

**The plan, as a timeline**

- Claude declares the plan with an estimate for each step, then reports every transition. The cockpit draws a timeline across the whole width: a node where each step began and a ⚑ where the plan ends, each step as long as it lasts. Above the nodes, the step numbers; below them, the times: real for the steps already started, expected (`~14:56`) for the others, and the expected finish under the ⚑. Under the timeline, each step's time against its estimate, a bar for the running step (it turns red past its estimate), and the elapsed and remaining time on the line under the plan's title.
- **Calibration across sessions**: the cockpit stores the real time against the estimate for every measured step. After five steps, it gives the ratio back to Claude, who adjusts its next estimates. The panel does not show it.
- **Alerts**: a blocked step (Claude waiting for you) and a finished plan each send a terminal notification and a toast.
- The section shows only while there is a plan: with no plan running, it hides. A finished plan stays in sight for ten minutes.

**The session space**

- A block of its own, in magenta and with no timeline, that the session fills as it sees fit through the `mcp__cockpit__board` tool to show you what matters. The plan stays the work Claude does itself; the session space is mostly for when it orchestrates work others carry out (subagents, agents it opened) and follows a plan it wrote.
- It shows:
  - a progress bar by status: done, failed, running, blocked, to come;
  - key figures (`tickets 12/40`), colored ok, watch or alert;
  - the items, each with who runs it, its progress, its time and a note. Past three, the closed items fold into one line; failures stay in sight;
  - the log's last four lines, with their time.
- Each call adds to the space: an `id` already seen updates its item, an empty value removes a figure, `remove` removes items, `reset` starts over, `clear` wipes it.
- An item that becomes blocked or fails sends a notification and a toast.
- With no session space, the block does not show.

**The account's use, for the session too**

- The `mcp__cockpit__usage` tool gives the session what the panel reads of the account's use: the 5-hour window's and the week's percentage, when each renews, where the 5-hour window is heading at the current pace, and the context's fill. It only reads.
- The system prompt tells Claude these limits are the account's, shared by all its sessions, to check them before a long piece of work or before opening several agents, and to slow down when the 5-hour window is set to fill before it renews.

**Foldable sections**

- In the side panel, every section title folds and opens again: click it, or press its key once the panel has the keyboard (`ctrl+x tab`): `1` Configuration, `2` Statistics, `3` Activity, `4` Plan, `5` Session space.
- A folded section keeps a one-line summary. For the configuration: `◆ Opus 5.5 · auto · effort high`. For the activity, the 5-hour window: how full it is, when it ends and where the current pace takes it, in the gauge's colors (`5 H 57 % · fin 15:10 (1 h 12)  ⚑ 100 % vers 14:32`).
- The choice is kept from one session to the next.

**Two layouts, chosen by Claude Code**

In the fullscreen layout, from 110 columns, the cockpit docks to the right of the transcript. In a narrower terminal, it becomes a band above the prompt:

<p align="center">
  <img src="docs/cockpit-band.svg" alt="Cockpit as a band above the prompt in a narrower terminal" width="100%">
</p>

> The panel's labels are in French (`SEMAINE`, `CONTEXTE`, `EN FOND`…). An English version is on the roadmap.

## Install

Requires **Claude Code 2.1.275 or later**: earlier versions cannot install a plugin from its marketplace in one step. The cockpit was developed and tested on 2.1.296.

In a Claude Code session, type:

```text
/plugin install cockpit --marketplace Happykiller/claude-cockpit
```

Answer `y` to add the marketplace, then pick a scope. **User** makes the cockpit available in every project. The cockpit is active right away and opens on its own at the start of each session.

### Recommended setup

**1. Let Claude update the plan without asking.** The cockpit registers four tools, `mcp__cockpit__plan`, `mcp__cockpit__step`, `mcp__cockpit__board` and `mcp__cockpit__usage`. In the default permission mode, Claude Code may ask for approval at every call. To allow them once and for all, add them to `~/.claude/settings.json`:

```json
{
  "permissions": {
    "allow": ["mcp__cockpit__plan", "mcp__cockpit__step", "mcp__cockpit__board", "mcp__cockpit__usage"]
  }
}
```

Merge this with your existing `allow` list rather than replacing it.

**2. Remove the gray tint behind the side panel (optional).** Claude Code paints the docked panel with its own gray (`composerSidebarBackground`), which no plugin can change. The plugin ships a theme that keeps your terminal's background behind the cockpit and is otherwise identical to the dark theme. Pick **"Dark — untinted side panel"** in `/theme`.

If that theme is not listed in `/theme`, install it as a user theme:

```bash
mkdir -p ~/.claude/themes
curl -fsSL https://raw.githubusercontent.com/Happykiller/claude-cockpit/master/themes/cockpit-dark.json \
  -o ~/.claude/themes/cockpit-dark.json
```

Then set `"theme": "custom:cockpit-dark"` in `~/.claude/settings.json`, or pick it in `/theme`.

**3. Give it room.** The docked layout needs Claude Code's fullscreen layout and at least 110 columns. Below that, you get the band.

**4. Turn on auto-update.** Claude Code updates third-party marketplaces only when you ask it to. Run `/plugin`, open the **Marketplaces** tab, pick `claude-cockpit`, then **Enable auto-update**. Or set it in `~/.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "claude-cockpit": {
      "source": { "source": "github", "repo": "Happykiller/claude-cockpit" },
      "autoUpdate": true
    }
  }
}
```

Claude Code then fetches each new version in the background a few minutes into a session, and tells you to run `/reload-plugins`.

## Use

Nothing to do: a section of the system prompt asks Claude to declare a plan for any task of three steps or more, and to report each step as it goes. Another one tells it about the session space, to follow work it orchestrates. You can also ask for it: *"put the plan in the cockpit"*, *"track the agents in the session space"*.

| Command | Effect |
| --- | --- |
| `/cockpit` | Opens the panel again (after you closed it) |
| `/cockpit reset` | Clears the current plan and the session space |
| `/cockpit close` | Closes the panel |
| `/cockpit stats` | Opens the statistics of the week: by model, what a point of the week is worth, and the history |
| `/cockpit largeur [n]` | Sets the side panel's reference width, the current one without `n`: while you resize the panel, its width shows in the top right corner, with ✓ on that width |
| `/cockpit version` | Prints the installed version and the link to the changelog |
| `/cockpit update` | Updates the cockpit to the latest version (the two `claude plugin` commands a terminal would run); `/reload-plugins` then loads it |

The cockpit also follows `TodoWrite` and `TaskCreate` / `TaskUpdate` lists when a session uses them.

To update, disable or uninstall the plugin, use the `/plugin` menu.

## Versions

The installed version shows next to the panel's title (`v0.3.0`). What changed from one version to the next is in [CHANGELOG.md](CHANGELOG.md), and on the [releases page](https://github.com/Happykiller/claude-cockpit/releases).

When a newer version is released, the cockpit says so in a toast, once, and `/cockpit version` repeats it. With auto-update on (step 4 above), Claude Code installs it by itself. Otherwise, run `/cockpit update`, then `/reload-plugins`.

`/reload-plugins` alone loads only what is already on disk: it does not fetch a new version.

## How it works

The cockpit is a Claude Code **mod**: a hooks module (`hooks/register.tsx`) that the engine loads with the plugin. It only reads what the engine exposes to plugins:

| Shown | Source |
| --- | --- |
| Model, effort, context and tokens per request (subagents included for the tokens) | the `turn.step` stream |
| Limits, renewal times, cost, context split | `session.measure` and `$.session.usage()` |
| Execution mode | the `permission_mode` of hook inputs, and between turns the prompt footer's hint: on `shift+tab` the footer is read once with the mode being left, so the cockpit takes the next mode in the cycle it has seen |
| Background work | `classic.Stop` (`background_tasks`), `SubagentStart` / `SubagentStop`, background `Bash` calls, task-end notifications (`prompt.submit`), `$.agent.list()` |
| The plan | its own tools `mcp__cockpit__plan` / `mcp__cockpit__step`, plus `TodoWrite` and the task tools |
| The session space | its own tool `mcp__cockpit__board`, nothing else |
| Tokens by week and by model, prices | the transcripts under `~/.claude/projects` (`$.fs`, read only, where the last read stopped), and their `cost-state` lines |
| What `mcp__cockpit__usage` answers | `$.session.usage()`, read again at the call, and the 5-hour window's readings the panel keeps |

The calibration samples (the last 60 measured steps) the latest finished plans (the last 40, all sessions together, each tagged with its session) the statistics of the weeks (half a year: tokens by model, the weekly readings, how far each transcript was read) and the panel sections you folded are kept in the plugin's local store, under your Claude Code configuration directory. **Nothing about you or your sessions is sent anywhere.** The only request the cockpit makes is to the GitHub API, at most once an hour, to read the latest release's number. It does not make it when `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` is set.

## Develop

```bash
git clone https://github.com/Happykiller/claude-cockpit.git
claude --plugin-dir ./claude-cockpit
```

For hot reloading while you edit, point `CLAUDE_CODE_PLUGIN_DIRS` at the folder, for example in the `env` block of `~/.claude/settings.json`. An interactive session then reloads the mod each time you save.

After the engine has loaded the mod once, it writes its type definitions into `.claude-plugin/types/`. They are git-ignored, and `tsconfig.json` extends them.

```bash
npx -y -p typescript@5.6.3 tsc -p .   # type-check
claude plugin validate .               # manifest, marketplace, hooks
claude plugin test .                   # tests/*.test.ts
python3 docs/make_demo.py              # regenerate the README mockups
scripts/check-version.sh               # the three version numbers agree
```

To release a version:

1. Move the `[Unreleased]` entries of `CHANGELOG.md` under a new `## [x.y.z] - date` heading, and add its compare link at the bottom.
2. Write the same number in `.claude-plugin/plugin.json` and `hooks/version.ts`, then run `scripts/check-version.sh`.
3. Commit, tag `vx.y.z`, and push the commit and the tag.

The tag runs `.github/workflows/release.yml`. It checks that the tag and the three version numbers agree, then publishes the GitHub Release with that version's changelog section. Users with auto-update get the version from the new `plugin.json` on `master`, and the others see the release announced in the panel. So bump the version only in the commit you tag.

| Path | Role |
| --- | --- |
| `hooks/register.tsx` | the hooks: events, tools, the `/cockpit` command, state |
| `hooks/model.ts` | pure logic: formatting, plan transitions, totals, projection, calibration |
| `hooks/view.tsx` | the drawing: the docked panel and the band |
| `types/index.d.ts` | the state contract (`PluginState`) |
| `themes/cockpit-dark.json` | the untinted side-panel theme |
| `hooks/version.ts` | the version shown in the panel |
| `.github/workflows/release.yml` | publishes the GitHub Release for a tag |
| `scripts/check-version.sh` | checks the manifest, the module and the changelog name the same version |
| `docs/make_demo.py` | the animated SVG mockups |

## Limits

- The panel's labels are in French.
- The background list is complete at the end of each turn. Between two turns, it adds what starts, drops a task as soon as its end notification arrives, and checks the subagents against the engine's list every 15 seconds.
- What a point of the week is worth can only be measured from the cockpit's install on: the transcripts keep no reading of the weekly limit. The tokens by model, though, go back as far as the transcripts do (Claude Code removes them after 30 days by default).
- The statistics see this machine alone: claude.ai, the desktop app and your other machines count in the weekly percentage but not in the tokens.
- The session's token tally starts when the mod loads: a session already running when it was installed or reloaded does not count what came before.
- Calibration starts after five measured steps. A step only counts as measured if Claude opened it before closing it.
- No sound: the engine has no audio player on Linux or Windows terminals.

## License

[MIT](LICENSE)
