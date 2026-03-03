# Diorama — Architecture Overview

> Domain secured: **diorama.sh**

## Vision

A spatial, canvas-based desktop application for visualising and managing concurrent Claude Code agent sessions alongside git state and file activity. The goal is to replace the "stack of terminal tabs" workflow with a persistent, glanceable 2D workspace where every active agent, branch, and file group is a visible, interactive card.

## Design Principles

1. **Peripheral legibility** — You should be able to glance at the canvas and know "three things running, one done, one errored" without reading any text.
2. **Owned canvas, borrowed infrastructure** — We own the card/node rendering and interaction model. We borrow pan/zoom/edge/layout from React Flow. We borrow animation physics from Framer Motion.
3. **Typed boundary, independent layers** — The IPC contract between Rust backend and React frontend is the critical seam. Either side can be rebuilt independently if the contract is stable.
4. **No hobbyist traps** — Every foundational choice should support a professional-quality product. We accept slower starts to avoid painful migrations later.

---

## System Layers

```
┌─────────────────────────────────────────────────────┐
│                   React Frontend                     │
│                                                      │
│  ┌─────────┐  ┌───────────┐  ┌───────────────────┐  │
│  │ Canvas  │  │ Card      │  │ Detail Panels     │  │
│  │ (React  │  │ Components│  │ (terminal view,   │  │
│  │  Flow)  │  │ (Framer   │  │  conversation,    │  │
│  │         │  │  Motion)  │  │  diff viewer)     │  │
│  └─────────┘  └───────────┘  └───────────────────┘  │
│                      │                               │
│              ┌───────────────┐                        │
│              │ Zustand Store │                        │
│              └───────┬───────┘                        │
├──────────────────────┼──────────────────────────────┤
│               Tauri IPC Bridge                       │
│          (typed commands ↓  events ↑)                │
├──────────────────────┼──────────────────────────────┤
│                  Rust Backend                        │
│                                                      │
│  ┌──────────────┐ ┌────────────┐ ┌───────────────┐  │
│  │ Session      │ │ Git        │ │ File           │  │
│  │ Manager      │ │ Monitor    │ │ Watcher        │  │
│  │ (Claude      │ │ (branch,   │ │ (chokidar or  │  │
│  │  Agent SDK   │ │  status,   │ │  notify-rs)   │  │
│  │  via CLI)    │ │  log)      │ │               │  │
│  └──────────────┘ └────────────┘ └───────────────┘  │
│                                                      │
│  ┌──────────────────────────────────────────────┐    │
│  │ Event Bus (tokio broadcast channels)         │    │
│  └──────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

---

## Technology Choices

### Desktop Shell: Tauri v2

**Why:** Rust backend for process management, small binary (~10MB vs Electron's 150MB+), web frontend means React skills transfer directly. Tauri v2 supports multi-window if we ever need detachable panels.

**Risk:** Smaller ecosystem than Electron. Mitigated by the fact our Rust backend is straightforward process/IO management, not complex native UI.

### Frontend Framework: React + TypeScript

**Why:** React Flow and Framer Motion are both React-native. TypeScript gives us the type safety across the IPC boundary that prevents integration bugs. Massive ecosystem for any UI need that arises.

### Canvas: React Flow (@xyflow/react)

**Why:** Mature node-graph library. Handles pan, zoom, minimap, edge routing, node selection, keyboard navigation, drag-and-drop — all the canvas infrastructure we'd otherwise spend months building. Custom nodes are just React components, so we can style them however we want.

**What we use it for:** Viewport management, edge rendering, node positioning/snapping, minimap, grouping.

**What we DON'T use it for:** Card visual design (that's our custom node + Framer Motion).

### Card Animation: Framer Motion (motion/react)

**Why:** Declarative animation that bypasses React re-renders. Spring physics for lift/settle. `whileHover`, `whileTap`, `layout` props give us physical card feel with minimal code. Animates `boxShadow`, `scale`, `borderColor` — all the properties we need for activity indicators.

**Scope:** Framer Motion is used ONLY inside custom node components. React Flow handles all canvas-level interaction.

### State Management: Zustand

**Why:** Minimal boilerplate, performant with frequent updates (streaming events from agents), works well with both React rendering and imperative operations. Selector-based subscriptions mean only the card that changed re-renders.

### Backend Process Management: Claude Agent SDK (via CLI)

**Why:** The Agent SDK provides typed streaming events (StreamEvent, AssistantMessage, ResultMessage) with session IDs, subagent parent tracking, tool use notifications, cost/token data. This is our primary data source.

**Integration approach:** Rust backend spawns `claude -p` processes with `--output-format stream-json --verbose --include-partial-messages`. Each line of stdout is a typed JSON event. Rust parses these and forwards them over IPC.

**Alternative for later:** The TypeScript SDK (`@anthropic-ai/claude-agent-sdk`) could be used directly from a Node sidecar, bypassing the CLI. This gives richer control (streaming input, session resumption, permission hooks) but adds complexity. CLI-first for v0.1.

### Git Integration: Direct CLI calls from Rust

**Why:** `git status`, `git branch`, `git log --oneline` are fast, well-understood, and give us everything we need. No need for a git library in v0.1. Poll on a timer + trigger on file change events.

### File Watching: notify-rs (Rust)

**Why:** Cross-platform file system event library for Rust. We watch the project directory and correlate file changes with active agent sessions (which agent touched which file).

---

## Key Architectural Decisions

### ADR-1: CLI-first Agent SDK integration

**Context:** The Claude Agent SDK is available as CLI (`claude -p`), Python package, and TypeScript package.

**Decision:** Use CLI integration via Rust process spawning for v0.1.

**Rationale:** The CLI with `--output-format stream-json` gives us all the typed events we need. Rust is excellent at managing child processes. This avoids adding a Node.js runtime dependency. We can migrate to the TypeScript SDK later if we need richer interaction (streaming input, permission callbacks).

**Consequences:** We depend on the user having Claude Code CLI installed. We parse JSON from stdout rather than getting native objects. Session management is via `--resume` flag with session IDs.

### ADR-2: React Flow for canvas, Framer Motion for cards

**Context:** We need a spatial canvas with physical-feeling cards.

**Decision:** Use React Flow for all canvas infrastructure. Use Framer Motion inside custom React Flow node components for card animation/interaction feel.

**Rationale:** React Flow gives us pan/zoom/edges/minimap/snapping/grouping for free. Framer Motion gives us spring physics, shadow animation, and gesture response inside nodes. They compose cleanly because React Flow nodes are just React components. Building a custom canvas would consume 50%+ of dev time for the same result.

**Consequences:** We're coupled to React Flow's node model. If we need interactions that conflict with React Flow's event handling (unlikely), we'd need workarounds. The `nodrag` CSS class handles most conflicts with interactive elements inside nodes.

### ADR-3: Zustand over Redux/MobX/Jotai

**Context:** Need a state store that handles frequent updates from streaming events without performance issues.

**Decision:** Zustand with selector-based subscriptions.

**Rationale:** Streaming events from multiple concurrent agents means potentially dozens of state updates per second. Zustand's selector model means only the specific card component whose data changed will re-render. Minimal boilerplate compared to Redux. Simpler mental model than MobX observables.

### ADR-4: Tauri over Electron

**Context:** Need a desktop shell that can manage child processes and serve a web UI.

**Decision:** Tauri v2 with Rust backend.

**Rationale:** Rust backend is ideal for long-running process management (won't leak memory over time with many agent sessions). 10MB binary vs 150MB+. Tauri v2 supports the IPC patterns we need. The Rust learning curve is acceptable because our backend logic is primarily process spawning, stdout parsing, and event forwarding — not complex business logic.

**Consequences:** Smaller ecosystem. Debugging crosses the Rust/JS boundary. Team members need at least basic Rust familiarity.

---

## IPC Contract (High Level)

The IPC boundary is the most important API in the system. All communication is typed JSON.

### Commands (Frontend → Backend)

- `session:create` — Spawn a new Claude Code session with a prompt and working directory
- `session:resume` — Resume an existing session by ID
- `session:cancel` — Terminate a running session
- `session:input` — Send follow-up input to a session (v0.2+)
- `git:status` — Request current git state for a directory
- `git:branch-list` — List branches
- `workspace:set-root` — Set the project root directory

### Events (Backend → Frontend)

- `session:init` — Session created, includes session_id
- `session:stream` — Raw streaming event (text delta, tool use start/stop, thinking)
- `session:tool-start` — Agent started using a tool (name, input preview)
- `session:tool-end` — Tool finished (success/failure)
- `session:subagent-start` — Subagent spawned (parent session, child session, prompt)
- `session:subagent-end` — Subagent completed
- `session:result` — Session finished (cost, tokens, duration, success/error)
- `git:state-changed` — Git state updated (branch, modified files, ahead/behind)
- `file:changed` — File modification detected (path, which session touched it)

---

## Directory Structure (Planned)

```
diorama/
├── src-tauri/              # Rust backend
│   ├── src/
│   │   ├── main.rs
│   │   ├── session/        # Claude Code process management
│   │   ├── git/            # Git state monitoring
│   │   ├── files/          # File watching
│   │   └── ipc/            # Command/event handlers
│   ├── Cargo.toml
│   └── tauri.conf.json
├── src/                    # React frontend
│   ├── App.tsx
│   ├── store/              # Zustand stores
│   ├── canvas/             # React Flow canvas setup
│   ├── cards/              # Custom node components
│   │   ├── SessionCard.tsx
│   │   ├── GitCard.tsx
│   │   └── FileGroupCard.tsx
│   ├── panels/             # Detail panels (terminal, conversation)
│   ├── hooks/              # Custom hooks (IPC, subscriptions)
│   └── types/              # Shared TypeScript types
├── docs/                   # Planning and architecture docs
├── package.json
└── README.md
```

---

## Open Questions

1. **Multi-project support** — Do we support multiple project roots simultaneously, or one at a time? (Suggest: one for v0.1, configurable for later.)
2. **Persistence** — Do we save canvas layout between app restarts? (Suggest: yes, from v0.1. Store node positions in a local JSON file per project.)
3. **Theme** — Dark mode only for v0.1? (Suggest: yes. It's the natural fit for a dev tool and halves the design work.)
4. **Session history** — Do we show completed sessions or only active ones? (Suggest: show all from current app session, with completed ones visually faded. Persist across restarts in v0.2.)
5. **Claude.ai integration** — The consumer chat product has no programmatic API. This tool is Claude Code only. Should we make that explicit in messaging?
