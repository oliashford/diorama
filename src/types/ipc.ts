/**
 * IPC Contract — typed commands and events between the React frontend and Rust backend.
 *
 * Commands: Frontend → Backend (invoke via Tauri commands)
 * Events: Backend → Frontend (received via Tauri event listeners)
 */

// ─── Commands (Frontend → Backend) ──────────────────────────────────────────

export interface SessionCreateCommand {
  prompt: string;
  workingDirectory: string;
}

export interface SessionResumeCommand {
  sessionId: string;
}

export interface SessionCancelCommand {
  sessionId: string;
}

export interface SessionInputCommand {
  sessionId: string;
  message: string;
}

export interface GitStatusCommand {
  directory: string;
}

export interface GitBranchListCommand {
  directory: string;
}

export interface WorkspaceSetRootCommand {
  path: string;
}

// ─── Events (Backend → Frontend) ────────────────────────────────────────────

export interface SessionInitEvent {
  sessionId: string;
  prompt: string;
  workingDirectory: string;
  cliSessionId: string | null;
}

export interface SessionStreamEvent {
  sessionId: string;
  /** The type of stream chunk */
  kind: string;
  /** Text content */
  text: string | null;
  /** Tool name */
  toolName: string | null;
}

export interface SessionToolStartEvent {
  sessionId: string;
  toolName: string;
  inputPreview: string;
}

export interface SessionToolEndEvent {
  sessionId: string;
  toolName: string;
  success: boolean;
}

export interface SessionSubagentStartEvent {
  sessionId: string;
  parentSessionId: string;
  childSessionId: string;
  prompt: string;
}

export interface SessionSubagentEndEvent {
  sessionId: string;
  childSessionId: string;
}

export interface SessionResultEvent {
  sessionId: string;
  success: boolean;
  error: string | null;
  costUsd: number | null;
  totalTokens: number | null;
  durationMs: number;
}

export interface GitStateChangedEvent {
  branch: string;
  ahead: number;
  behind: number;
  modifiedCount: number;
  stagedCount: number;
  untrackedCount: number;
  files: Array<{ path: string; status: string }>;
}

export interface FileChangedEvent {
  path: string;
  sessionId: string | null;
}

// ─── Event name constants ───────────────────────────────────────────────────

export const IPC_EVENTS = {
  SESSION_INIT: 'session:init',
  SESSION_STREAM: 'session:stream',
  SESSION_TOOL_START: 'session:tool-start',
  SESSION_TOOL_END: 'session:tool-end',
  SESSION_SUBAGENT_START: 'session:subagent-start',
  SESSION_SUBAGENT_END: 'session:subagent-end',
  SESSION_RESULT: 'session:result',
  GIT_STATE_CHANGED: 'git:state-changed',
  FILE_CHANGED: 'file:changed',
} as const;
