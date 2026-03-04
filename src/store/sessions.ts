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
  /** Add a file to a session's filesTouched list */
  addFileTouched: (id: string, filePath: string) => void;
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
}));
