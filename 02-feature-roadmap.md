# Diorama — Feature Roadmap

> Each milestone should be usable. No milestone exists purely as scaffolding for the next one.

---

## v0.1 — "The Canvas Exists" (MVP)

**Goal:** Replace "multiple terminal tabs running Claude Code" with a single visual workspace. You should be able to do your actual daily work in this from day one, even if it's rough.

**Exit criteria:** You can open the app, point it at a project directory, spawn Claude Code sessions, see them as cards on a canvas, watch their progress, and see the results — without ever opening a separate terminal for Claude Code.

### Core Capabilities

**Canvas**
- React Flow canvas with pan, zoom, minimap
- Dot grid background for spatial reference
- Canvas state (node positions, zoom level) persisted to a local JSON file per project
- Dark theme only

**Session Cards**
- Create a new Claude Code session via a prompt input (command palette or sidebar)
- Each session appears as a card on the canvas
- Card shows: session status (idle/thinking/tool-use/done/error), prompt summary, elapsed time
- Card visual states driven by Framer Motion:
  - **Thinking:** subtle breathing glow on border
  - **Tool use:** pulsing indicator with tool name
  - **Complete:** settled, muted appearance
  - **Error:** red accent pulse
- Click card to expand inline detail panel showing the streaming text output
- Drag cards to arrange on canvas
- Right-click or button to cancel a running session

**Edges (automatic)**
- When two sessions touch the same file, draw a faint edge between them
- When a session spawns a subagent, draw a parent→child edge

**Git State**
- A persistent "git status" card pinned to a corner (or freely positionable)
- Shows: current branch, number of modified/staged/untracked files
- Updates on file change events and after session completion
- Click to expand a list of changed files

**Project Setup**
- On first launch, select a project root directory
- App remembers last project root
- All sessions spawn with this as their working directory

### Technical Deliverables

- Tauri v2 app scaffold with Rust backend and React frontend
- Rust: process spawner for `claude -p` with `--output-format stream-json`
- Rust: stdout line parser producing typed events
- Rust: basic `git status` / `git branch` polling (every 5s + on file change)
- Rust: `notify-rs` file watcher on project root
- IPC: typed command/event protocol (see architecture doc)
- React: Zustand store for sessions, git state, canvas layout
- React: React Flow canvas with custom SessionCard and GitCard nodes
- React: Framer Motion animation variants for card states
- React: basic prompt input for creating sessions

### Out of Scope for v0.1

- Multiple project roots
- Session history persistence across app restarts
- Session input/follow-up (sessions are one-shot)
- Any settings UI
- Light theme
- Auto-layout / arrangement
- Undo/redo on canvas

---

## v0.2 — "Conversations, Not Commands"

**Goal:** Sessions become interactive conversations. You can follow up, steer agents, and see richer detail about what they're doing.

**Exit criteria:** You can have a multi-turn conversation with an agent from within a card, see what tools it's using in detail, and manage permissions.

### Capabilities

**Interactive Sessions**
- Send follow-up messages to a running or completed session
- Session card expands into a conversation view (prompt → response → follow-up → response)
- Migrate from CLI integration to TypeScript Agent SDK (via Node sidecar) for streaming input support

**Permission Handling**
- When an agent requests permission (file edit, bash command), surface it as a card-level notification
- Approve/deny from the card without switching context

**Richer Tool Visibility**
- Tool use shows as nested "sub-cards" or expandable sections within a session card
- File reads/writes show the file path; bash commands show the command
- Subagent cards show their parent relationship visually (indented, connected)

**Session History**
- Completed sessions persist across app restarts (stored in a local SQLite db or JSON)
- Canvas shows session history as faded cards; toggle to hide/show
- Search/filter past sessions

**Improved Git Integration**
- Git card shows branch graph (simplified — just branch names with ahead/behind counts)
- Session cards annotated with which git branch they were active on
- "Files touched" summary on session completion

---

## v0.3 — "The Workspace"

**Goal:** The app becomes a genuine workspace, not just a viewer. Multiple projects, templates, and workflow patterns.

**Exit criteria:** You can manage multiple projects, save common session patterns as templates, and the canvas intelligently helps you organise your work.

### Capabilities

**Multi-Project**
- Tabs or separate canvases per project root
- Switch between projects without restarting

**Session Templates**
- Save a prompt + tool permissions + working directory as a reusable template
- "Review this PR", "Run tests and fix failures", "Refactor module X" as one-click launches
- Templates appear as draggable items in a sidebar

**Smart Layout**
- Auto-arrange cards by relationship (file overlap, parent-child, branch)
- Cluster detection: cards that share many files form visual groups
- Manual grouping: drag cards into named groups (like Figma frames)

**Canvas Utilities**
- Undo/redo for canvas operations
- Keyboard shortcuts for common actions
- Command palette for all operations
- Export canvas snapshot as image (for sharing/documentation)

**Cost and Usage Dashboard**
- Aggregate token usage and cost across sessions
- Per-session cost visible on cards
- Daily/weekly usage summary panel

---

## v0.4 — "Collaboration and Polish"

**Goal:** Ready for other people to use. Polished UX, onboarding, and shareable workflows.

### Capabilities

**Onboarding**
- First-run experience: detect Claude Code installation, guide through project setup
- Tooltip hints for canvas interactions

**Settings**
- Theme toggle (dark/light)
- Default tool permissions per project
- Canvas behaviour preferences (snap to grid, auto-connect edges, animation speed)

**Workflow Sharing**
- Export a set of session templates as a shareable config file
- Import templates from file or URL (team workflow sharing)

**Notifications**
- System notifications when a background session completes or errors
- Configurable: notify on completion, error only, or never

**Performance**
- Handle 50+ cards on canvas without degradation
- Virtualise off-screen cards
- Lazy-load session history

---

## v1.0 — "Release"

**Goal:** Public release. Stable, documented, installable.

### Capabilities

- Stable IPC contract (breaking changes require major version bump)
- Cross-platform builds (macOS, Linux, Windows)
- Auto-updater via Tauri's built-in update mechanism
- Documentation site (installation, usage guide, configuration reference)
- Proper branding (icon, website at diorama.sh)
- Telemetry (opt-in, anonymised, usage patterns only)
- Plugin/extension API for custom card types (stretch goal)

---

## Future / Backlog (Unprioritised)

These are ideas worth capturing but not committed to any milestone:

- **MCP server browser** — Visualise connected MCP servers and their tools as cards
- **Diff viewer** — Inline diff view for files modified by agents
- **Voice input** — Dictate prompts to agent cards
- **Mobile companion** — Read-only view of canvas on phone (see what agents are doing)
- **AI-assisted canvas** — "Arrange my workspace for this task" using Claude to suggest layout
- **Integration with JetBrains / VS Code** — Deep-link from a card to the relevant file in your editor
- **Team mode** — Shared canvas for pair programming with agents (requires server component)
- **Replay mode** — Scrub through a session's timeline to see what happened when
- **Custom card types** — Plugin system for non-Claude cards (Docker containers, CI pipelines, API monitors)
- **Android companion app** — Since you use Android, a Flutter-based read-only companion could leverage your Dart experience

---

## Milestone Dependencies

```
v0.1 (MVP)
 └─► v0.2 (Interactive sessions — requires SDK migration)
      └─► v0.3 (Workspace features — builds on session history from v0.2)
           └─► v0.4 (Polish — builds on all prior features)
                └─► v1.0 (Release — stabilisation of v0.4)
```

Each milestone is independently useful. If you ship v0.1 and never do v0.2, you still have a better workflow than terminal tabs. If you ship v0.2, you have something genuinely compelling. v0.3 is where it becomes a product rather than a tool.
