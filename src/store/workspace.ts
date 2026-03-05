import { create } from 'zustand';
import type { RecentProject } from '../types';

interface WorkspaceState {
  projectRoot: string | null;
  recentProjects: RecentProject[];
  setProjectRoot: (path: string) => void;
  setRecentProjects: (projects: RecentProject[]) => void;
  clearProjectRoot: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  projectRoot: null,
  recentProjects: [],
  setProjectRoot: (path) => set({ projectRoot: path }),
  setRecentProjects: (projects) => set({ recentProjects: projects }),
  clearProjectRoot: () => set({ projectRoot: null }),
}));
