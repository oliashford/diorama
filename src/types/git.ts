/** Status of a file in the git working tree */
export type FileStatus = 'modified' | 'added' | 'deleted' | 'renamed' | 'untracked' | 'staged';

/** A file with its git status */
export interface GitFile {
  path: string;
  status: FileStatus;
}

/** A git branch with tracking info */
export interface GitBranch {
  name: string;
  isCurrent: boolean;
  trackingRemote: string | null;
  ahead: number;
  behind: number;
}

/** Current git state for the project */
export interface GitState {
  branch: string;
  ahead: number;
  behind: number;
  files: GitFile[];
  branches: GitBranch[];
  /** Counts by category for quick display */
  modifiedCount: number;
  stagedCount: number;
  untrackedCount: number;
}
