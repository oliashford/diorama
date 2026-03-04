import { create } from 'zustand';
import type { GitState } from '../types';

interface GitStoreState {
  gitState: GitState | null;
  /** Replace the entire git state (called on each poll update) */
  setGitState: (state: GitState) => void;
  /** Clear git state (e.g. when no project is open) */
  clearGitState: () => void;
}

export const useGitStore = create<GitStoreState>((set) => ({
  gitState: null,

  setGitState: (gitState) => set({ gitState }),

  clearGitState: () => set({ gitState: null }),
}));
