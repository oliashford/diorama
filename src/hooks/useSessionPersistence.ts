import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useSessionsStore } from '../store/sessions';
import { useCanvasStore } from '../store/canvas';
import { useWorkspaceStore } from '../store/workspace';
import type { Session } from '../types';
import type { Node } from '@xyflow/react';

/**
 * Persist completed sessions to .diorama/sessions.json and restore them on startup.
 * Only saves sessions that have finished (done, error, cancelled).
 */
export function useSessionPersistence() {
  const projectRoot = useWorkspaceStore((s) => s.projectRoot);
  const loaded = useRef(false);

  // Load persisted sessions when project root changes
  useEffect(() => {
    loaded.current = false;
    if (!projectRoot) return;
    loaded.current = true;

    invoke<string | null>('sessions_load')
      .then((json) => {
        if (!json) return;
        try {
          const persisted = JSON.parse(json) as {
            sessions: Record<string, Session>;
            nodePositions: Record<string, { x: number; y: number }>;
          };

          if (!persisted.sessions || Object.keys(persisted.sessions).length === 0) return;

          // Load sessions into the store
          useSessionsStore.getState().loadSessions(persisted.sessions);

          // Restore canvas nodes for persisted sessions
          const existingNodes = useCanvasStore.getState().nodes;
          const existingIds = new Set(existingNodes.map((n) => n.id));
          const newNodes: Node[] = [];

          for (const session of Object.values(persisted.sessions)) {
            if (existingIds.has(session.id)) continue;
            const pos = persisted.nodePositions?.[session.id] ?? {
              x: 100 + (newNodes.length % 3) * 320,
              y: 100 + Math.floor(newNodes.length / 3) * 200,
            };
            newNodes.push({
              id: session.id,
              type: 'session',
              position: pos,
              data: { sessionId: session.id },
            });
          }

          if (newNodes.length > 0) {
            const canvasStore = useCanvasStore.getState();
            canvasStore.setNodes([...canvasStore.nodes, ...newNodes]);
          }
        } catch {
          // Invalid JSON — ignore
        }
      })
      .catch(() => {});
  }, [projectRoot]);

  // Debounced save when sessions change
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!projectRoot) return;

    const unsub = useSessionsStore.subscribe((state) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        const sessions = state.sessions;
        const finished: Record<string, Session> = {};
        for (const [id, session] of Object.entries(sessions)) {
          if (session.status === 'done' || session.status === 'error' || session.status === 'cancelled') {
            finished[id] = session;
          }
        }

        if (Object.keys(finished).length === 0) return;

        // Capture node positions from canvas
        const nodes = useCanvasStore.getState().nodes;
        const nodePositions: Record<string, { x: number; y: number }> = {};
        for (const node of nodes) {
          if (finished[node.id]) {
            nodePositions[node.id] = node.position;
          }
        }

        const payload = JSON.stringify({ sessions: finished, nodePositions });
        invoke('sessions_save', { sessionsJson: payload }).catch(() => {});
      }, 1000);
    });

    return () => {
      unsub();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [projectRoot]);
}
