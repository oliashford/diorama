import { create } from 'zustand';
import type { Session, SessionStatus } from '../types';

interface SessionsState {
  sessions: Record<string, Session>;
  /** Add a new session */
  addSession: (session: Session) => void;
  /** Update a session's status */
  updateStatus: (id: string, status: SessionStatus) => void;
  /** Update a session with partial data */
  updateSession: (id: string, patch: Partial<Session>) => void;
  /** Append text to a session's output */
  appendOutput: (id: string, text: string) => void;
  /** Remove a session */
  removeSession: (id: string) => void;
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
      return {
        sessions: {
          ...state.sessions,
          [id]: { ...session, outputText: session.outputText + text },
        },
      };
    }),

  removeSession: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.sessions;
      return { sessions: rest };
    }),
}));
