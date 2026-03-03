# Diorama

Spatial canvas desktop app for visualising concurrent Claude Code agent sessions, git state, and file activity. Replaces "stack of terminal tabs" with a glanceable 2D workspace.

**Website:** diorama.sh
**Repo:** github.com/oliashford/diorama

## Tech Stack

- **Desktop shell:** Tauri v2 (Rust backend)
- **Frontend:** React + TypeScript + Vite
- **Canvas:** React Flow (@xyflow/react) — pan/zoom/edges/minimap/snapping
- **Animation:** Framer Motion (motion/react) — inside custom nodes only
- **State:** Zustand — selector-based subscriptions for streaming performance
- **Agent integration:** Claude Agent SDK via CLI (`claude -p --output-format stream-json`)
- **Git:** Direct CLI calls from Rust, polled + file-change triggered
- **File watching:** notify-rs (Rust)

## Architecture

See @docs/01-architecture.md for full details including ADRs and IPC contract.

```
React Frontend (Canvas/Cards/Panels)
    ↓
Zustand Store
    ↓
Tauri IPC Bridge (typed commands ↓ events ↑)
    ↓
Rust Backend (Session Manager, Git Monitor, File Watcher)
```

## Project Structure

```
diorama/
├── src-tauri/              # Rust backend
│   └── src/
│       ├── main.rs
│       ├── session/        # Claude Code process management
│       ├── git/            # Git state monitoring
│       ├── files/          # File watching
│       └── ipc/            # Command/event handlers
├── src/                    # React frontend
│   ├── App.tsx
│   ├── store/              # Zustand stores
│   ├── canvas/             # React Flow canvas setup
│   ├── cards/              # Custom node components
│   │   ├── SessionCard.tsx
│   │   ├── GitCard.tsx
│   │   └── FileGroupCard.tsx
│   ├── panels/             # Detail panels
│   ├── hooks/              # Custom hooks (IPC, subscriptions)
│   └── types/              # Shared TypeScript types
├── docs/                   # Planning docs
├── package.json
└── README.md
```

## Commands

```bash
# Dev
npm run tauri dev         # Start Tauri dev (frontend + backend)
npm run dev               # Frontend only (Vite)
cargo build               # Rust backend only (from src-tauri/)
cargo test                # Rust tests (from src-tauri/)

# Build
npm run tauri build       # Production build

# Lint/Format
npm run lint              # ESLint
npm run typecheck         # tsc --noEmit
cargo clippy              # Rust linting (from src-tauri/)
cargo fmt --check         # Rust formatting (from src-tauri/)
```

## Code Conventions

- TypeScript strict mode. No `any` types.
- React functional components with hooks only. No class components.
- Zustand stores in `src/store/` — one file per domain (sessions, git, canvas).
- Framer Motion is used ONLY inside custom React Flow node components, never at canvas level.
- Tauri IPC types must stay in sync between Rust (`src-tauri/src/ipc/`) and TypeScript (`src/types/`).
- Dark theme only for now. Use CSS custom properties for colours.
- Prefer `const` over `let`. Destructure props and state.

## Current Milestone

v0.1 — "The Canvas Exists" (MVP). See @docs/02-feature-roadmap.md for details.

Goal: spawn Claude Code sessions as cards on a React Flow canvas, see their status, click to expand detail. Git status card. Canvas state persisted per project.

## Developer Context

- Developer has 20 years experience, uses JetBrains Rider/WebStorm
- Familiar with Flutter/Dart but new to React/Tauri — explain React/Tauri patterns when making non-obvious choices
- Prioritise professional-quality foundations over quick prototyping
