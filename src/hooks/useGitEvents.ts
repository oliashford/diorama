import { useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';
import { useGitStore } from '../store/git';
import { useCanvasStore } from '../store/canvas';
import { useWorkspaceStore } from '../store/workspace';
import type { GitState } from '../types';
import type { Node } from '@xyflow/react';

const GIT_CARD_ID = 'git-status';

/**
 * Subscribe to git:state-changed events and update the git store.
 * Creates a git card on canvas on first event.
 */
export function useGitEvents() {
  const projectRoot = useWorkspaceStore((s) => s.projectRoot);

  // Create git card immediately when project opens (shows loading placeholder)
  useEffect(() => {
    if (!projectRoot) return;

    useGitStore.getState().clearGitState();

    const nodes = useCanvasStore.getState().nodes;
    if (!nodes.some((n) => n.id === GIT_CARD_ID)) {
      const node: Node = {
        id: GIT_CARD_ID,
        type: 'git',
        position: { x: 20, y: 20 },
        data: {},
      };
      useCanvasStore.getState().addNode(node);
    }
  }, [projectRoot]);

  // Listen for git state updates
  useEffect(() => {
    if (!projectRoot) return;

    const unlistenPromise = listen<GitState>('git:state-changed', (e) => {
      useGitStore.getState().setGitState(e.payload);
    });

    return () => {
      unlistenPromise.then((fn) => fn());
    };
  }, [projectRoot]);
}
