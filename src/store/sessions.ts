import { create } from 'zustand';
import type { Session, SessionStatus, ConversationTurn, ToolInvocation } from '../types';

interface SessionsState {
  sessions: Record<string, Session>;
  addSession: (session: Session) => void;
  updateStatus: (id: string, status: SessionStatus) => void;
  updateSession: (id: string, patch: Partial<Session>) => void;
  /** Append text to outputText and to the latest assistant turn's content */
  appendOutput: (id: string, text: string) => void;
  /** Add a conversation turn */
  addTurn: (id: string, turn: ConversationTurn) => void;
  /** Append a tool invocation to the latest assistant turn */
  addToolInvocation: (id: string, invocation: ToolInvocation) => void;
  /** Update the last tool invocation's success status */
  updateLastToolSuccess: (id: string, success: boolean) => void;
  addFileTouched: (id: string, filePath: string) => void;
  removeSession: (id: string) => void;
  /** Bulk-load sessions (for persistence restore) */
  loadSessions: (sessions: Record<string, Session>) => void;
}

export const useSessionsStore = create<SessionsState>((set) => ({
  sessions: {},

  addSession: (session) =>
    set((state) => ({
      sessions: { ...state.sessions, [session.id]: session },
    })),

  updateStatus: (id, status) =>
    set((state) => {
      const session = state.sessions[id];
      if (!session) return state;
      return {
        sessions: {
          ...state.sessions,
          [id]: { ...session, status },
        },
      };
    }),

  updateSession: (id, patch) =>
    set((state) => {
      const session = state.sessions[id];
      if (!session) return state;
      return {
        sessions: {
          ...state.sessions,
          [id]: { ...session, ...patch },
        },
      };
    }),

  appendOutput: (id, text) =>
    set((state) => {
      const session = state.sessions[id];
      if (!session) return state;

      // Also append to the latest assistant turn if one exists
      const turns = [...session.turns];
      const lastTurn = turns[turns.length - 1];
      if (lastTurn && lastTurn.role === 'assistant') {
        turns[turns.length - 1] = {
          ...lastTurn,
          content: lastTurn.content + text,
        };
      }

      return {
        sessions: {
          ...state.sessions,
          [id]: { ...session, outputText: session.outputText + text, turns },
        },
      };
    }),

  addTurn: (id, turn) =>
    set((state) => {
      const session = state.sessions[id];
      if (!session) return state;
      return {
        sessions: {
          ...state.sessions,
          [id]: { ...session, turns: [...session.turns, turn] },
        },
      };
    }),

  addToolInvocation: (id, invocation) =>
    set((state) => {
      const session = state.sessions[id];
      if (!session) return state;

      const turns = [...session.turns];
      const lastTurn = turns[turns.length - 1];
      if (lastTurn && lastTurn.role === 'assistant') {
        turns[turns.length - 1] = {
          ...lastTurn,
          toolInvocations: [...lastTurn.toolInvocations, invocation],
        };
      }

      return {
        sessions: {
          ...state.sessions,
          [id]: { ...session, turns },
        },
      };
    }),

  updateLastToolSuccess: (id, success) =>
    set((state) => {
      const session = state.sessions[id];
      if (!session) return state;

      const turns = [...session.turns];
      const lastTurn = turns[turns.length - 1];
      if (lastTurn && lastTurn.role === 'assistant' && lastTurn.toolInvocations.length > 0) {
        const tools = [...lastTurn.toolInvocations];
        tools[tools.length - 1] = { ...tools[tools.length - 1], success };
        turns[turns.length - 1] = { ...lastTurn, toolInvocations: tools };
      }

      return {
        sessions: {
          ...state.sessions,
          [id]: { ...session, turns },
        },
      };
    }),

  addFileTouched: (id, filePath) =>
    set((state) => {
      const session = state.sessions[id];
      if (!session || session.filesTouched.includes(filePath)) return state;
      return {
        sessions: {
          ...state.sessions,
          [id]: { ...session, filesTouched: [...session.filesTouched, filePath] },
        },
      };
    }),

  removeSession: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.sessions;
      return { sessions: rest };
    }),

  loadSessions: (sessions) =>
    set((state) => ({
      sessions: { ...state.sessions, ...sessions },
    })),
}));
