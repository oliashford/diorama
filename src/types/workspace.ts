export interface RecentProject {
  path: string;
  name: string;
  lastOpened: number;
}

export interface WorkspaceConfig {
  currentProject: string | null;
  recentProjects: RecentProject[];
}
