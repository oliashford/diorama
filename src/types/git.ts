/** Status of a file in the git working tree */
export type FileStatus = 'modified' | 'added' | 'deleted' | 'renamed' | 'untracked' | 'staged';

/** A file with its git status */
export interface GitFile {
  path: string;
  status: FileStatus;
}

/** Current git state for the project */
export interface GitState {
  branch: string;
  ahead: number;
  behind: number;
  files: GitFile[];
  /** Counts by category for quick display */
  modifiedCount: number;
  stagedCount: number;
  untrackedCount: number;
}
