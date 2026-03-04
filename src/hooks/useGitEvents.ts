import { useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';
import { useGitStore } from '../store/git';
import { useCanvasStore } from '../store/canvas';
import type { GitState } from '../types';
import type { Node } from '@xyflow/react';

const GIT_CARD_ID = 'git-status';

/**
 * Subscribe to git:state-changed events and update the git store.
 * Creates a git card on canvas on first event.
 */
export function useGitEvents() {
  useEffect(() => {
    let gitCardCreated = false;

    const unlistenPromise = listen<GitState>('git:state-changed', (e) => {
      useGitStore.getState().setGitState(e.payload);

      // Create git card node on first event if it doesn't exist
      if (!gitCardCreated) {
        const nodes = useCanvasStore.getState().nodes;
        const exists = nodes.some((n) => n.id === GIT_CARD_ID);
        if (!exists) {
          const node: Node = {
            id: GIT_CARD_ID,
            type: 'git',
            position: { x: 20, y: 20 },
            data: {},
          };
          useCanvasStore.getState().addNode(node);
        }
        gitCardCreated = true;
      }
    });

    return () => {
      unlistenPromise.then((fn) => fn());
    };
  }, []);
}
