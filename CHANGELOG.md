# Changelog

Every notable change to the cockpit. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The version you run shows next to the panel's title (`◢◤ C O C K P I T  v0.3.0`), and `/cockpit version` prints it.

## [Unreleased]

## [0.6.0] - 2026-12-02

### Added

- `/cockpit stats`, a wider pane for the weekly limit: this week's use on this machine by model (dollars at API prices, output, fresh input, cache reads, each model's share), **what one point of the week is worth** (the dollars spent here while the weekly percentage rose by a point) against the week before, with a verdict (`stable`, or `-27 %: a point buys less than before`) and how far to trust it, and a 12-week history stacked by model family. Weeks are the account's own, ending at the limit's renewal.
- The tokens come from the transcripts Claude Code keeps on the machine (`~/.claude/projects`), from every session, the cockpit loaded or not, read where the last read stopped; prices come from Claude Code's own `/cost` ledger in them. Points that rose while nothing was spent here (claude.ai, another machine) are kept out of the point's worth and flagged ⚠. Sessions share one record in the plugin's store, written only on the version they read, so no line counts twice.

### Changed

- The statistics section tells the session apart by model, subagents apart (⑂), with each model's share, dollars, output and fresh input. The tokens tile gives way to **SEMAINE**: the points of the account's week that went by during the session (`+3,2 pts`, `41 → 44,2 %`). The grand token total, swollen by cache reads that cost ten times less, is gone.

## [0.5.1] - 2026-11-06

### Changed

- A newer version no longer shows beside the panel's title (`v0.3.0 → v0.4.0`): in a narrow panel it wrapped onto a line of its own. The title keeps the running version. The toast still announces a new version once, and `/cockpit version` repeats it.

## [0.5.0] - 2026-10-25

### Added

- `mcp__cockpit__usage`, a fourth tool, that only reads: the session gets what the panel shows of the account's use, the 5-hour window's and the week's percentage, when each renews, where the 5-hour window is heading at the current pace, and the context's fill. The usage is read again at the call.
- The system prompt tells Claude these limits are the account's, shared by all its sessions: check them before a long piece of work or before opening several agents, and slow down (fewer agents at a time, what is not critical put off) when the 5-hour window is set to fill before it renews.

## [0.4.1] - 2026-10-23

### Added

- While you resize the side panel, its width shows in the top right corner instead of the clock (`↔ 58 col  +4 → 62`), with ✓ on the reference width, so the panel can be brought back to the same size every time. `/cockpit largeur` takes the panel's current width as the reference, `/cockpit largeur <n>` sets it; it is kept across sessions, and the panel opens at that width when no width you dragged it to is kept. Default: 62.

### Changed

- The system prompt tells Claude not to leave a plan frozen: close the running step before its final answer, keep `blocked` for waiting on an answer, mark the running and remaining steps `skipped` with a note when the work stops before the plan's end, and set the plan right first after an interruption (Escape), during a question included.
- A step closed without having been opened shows its time again, marked as a guess: `≈ 7 min / 6 min`, counted from the end of the step before, instead of `— / 6 min`. The summary of the folded steps counts it too, `≈` in front. It still stays out of the calibration of the estimates.

## [0.4.0] - 2026-10-18

### Added

- The session space: a fifth section (key `5`), apart from the plan, that the session fills through the new `mcp__cockpit__board` tool to show what it finds worth following, most of all work others carry out while it orchestrates (subagents, agents it opened). Items with who runs them, a status (`failed` included), a progress, a note and their time; key figures; a dated log. Each call adds to it; `reset` starts over, `clear` wipes it. An item that becomes blocked or fails rings like a blocked step. The band above the prompt shows it on two lines.
- The system prompt tells Claude about the session space, and that it is not a copy of its plan.

### Changed

- The Plan section shows only while there is a plan: with none, it hides instead of the idle wave and the list of the session's finished plans. A finished plan still stays ten minutes.
- `/cockpit reset` also clears the session space.

## [0.3.3] - 2026-10-12

### Added

- `/cockpit update` updates the cockpit from inside a session: it runs `claude plugin marketplace update` and `claude plugin update`, then says to run `/reload-plugins`. The toast for a new version points to it.

### Changed

- The cockpit checks for a new release every hour instead of every day, so a version released the same day is announced the same day.

## [0.3.2] - 2026-10-12

### Fixed

- A blocked step stays blocked while work goes on with another step: a step waiting for a decision is not done ([#2](https://github.com/Happykiller/claude-cockpit/issues/2)). This takes back part of 0.3.1: moving on to another step no longer closes the earlier ones. A step left running goes back to waiting, as in 0.2.0. Your next prompt still puts a blocked step back in progress.
- The summary of the folded steps no longer counts a time for steps closed without having been opened. It shows `—` when they are the only ones ([#1](https://github.com/Happykiller/claude-cockpit/issues/1)).

### Changed

- A blocked step shows `⏸` in amber, the pause Claude Code's own footer draws, instead of `✗` in coral, which read as a failure ([#3](https://github.com/Happykiller/claude-cockpit/issues/3)).

## [0.3.1] - 2026-10-12

### Fixed

- A blocked step no longer stays "waiting for the operator" once you have answered. Your next prompt puts it back in progress, and Claude moving on to a later step closes the steps it left running or blocked.
- The time a step spends waiting for you is left out of its measured time, so a long wait no longer skews the calibration of Claude's estimates.

## [0.3.0] - 2026-10-12

### Added

- The version number next to the panel's title, and `/cockpit version`, which also says how to update and how to turn on auto-update.
- A newer release shows beside the title (`v0.3.0 → v0.4.0`), and a toast says it once. The cockpit reads the latest release from the GitHub API, at most once a day, and not at all when `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` is set.
- Releases: a tag `vX.Y.Z` publishes the GitHub Release with that version's changelog section, once the tag and the version numbers agree.
- This changelog, and the README's steps to turn on auto-update.

### Fixed

- The execution mode follows `shift+tab` again, `manual` included. When the mode changes, the prompt footer is read once more with the mode being left, then without any mode. The cockpit takes the next mode in the cycle from that. It learns your own cycle (with `bypass permissions`, for example) and keeps it from one session to the next.

## [0.2.0] - 2026-10-11

### Added

- Four sections: Configuration (model, mode, effort), Statistics (duration, cost, tokens sent and received), Activity, Plan. Each title folds on a click or its key (`1` to `4`). A folded section keeps a one-line summary, and the choice is kept across sessions.
- Session tokens added up request by request, subagents included. The cache line gives the share of what was sent that was read back from the prompt cache.
- The timeline runs across the whole width: a node where each step began, ⚑ at the end, step numbers above and real or expected times below.
- The 5-hour window's projection at the pace of the last 45 minutes.
- Background work: shells and subagents still running, each with its run time.
- Calibration: real time against estimate, stored across sessions and given back to Claude.
- A notification and a toast when a step is blocked or a plan ends. A toast before auto-compaction.
- Ten minutes after a plan ends, the panel shows the plans this session finished.
- One-line install from the repository's marketplace, an English and a French README, animated mockups and the MIT license.

### Changed

- The plan's title has its own line, with the elapsed and remaining time under it.
- The history shows only the current session's plans.

### Fixed

- An expired limit window reads as renewed, and the usage is read again right away.
- A step closed without having been opened is marked as not timed.
- Background work empties on time: a task leaves on its end notification, and a new session starts empty.

## [0.1.0] - 2026-10-10

### Added

- The cockpit: an animated panel in terminal cells, docked beside the transcript or as a band above the prompt.
- Live activity: model, effort, execution mode, 5-hour and weekly limits, context split, output per request.
- The plan as a timeline, from Claude's own tools `mcp__cockpit__plan` and `mcp__cockpit__step`, and from `TodoWrite` and `TaskCreate` lists.
- Colors taken from the terminal's theme.

[Unreleased]: https://github.com/Happykiller/claude-cockpit/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/Happykiller/claude-cockpit/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/Happykiller/claude-cockpit/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/Happykiller/claude-cockpit/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/Happykiller/claude-cockpit/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/Happykiller/claude-cockpit/compare/v0.3.3...v0.4.0
[0.3.3]: https://github.com/Happykiller/claude-cockpit/compare/v0.3.2...v0.3.3
[0.3.2]: https://github.com/Happykiller/claude-cockpit/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/Happykiller/claude-cockpit/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/Happykiller/claude-cockpit/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/Happykiller/claude-cockpit/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Happykiller/claude-cockpit/releases/tag/v0.1.0
