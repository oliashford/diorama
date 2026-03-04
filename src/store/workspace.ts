import { create } from 'zustand';

interface WorkspaceState {
  projectRoot: string | null;
  setProjectRoot: (path: string) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  projectRoot: null,
  setProjectRoot: (path) => set({ projectRoot: path }),
}));
