import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useCanvasStore } from '../store/canvas';
import { useWorkspaceStore } from '../store/workspace';
import type { Node, Viewport } from '@xyflow/react';

interface PersistedLayout {
  nodes: Array<{ id: string; type: string; position: { x: number; y: number }; data: Record<string, unknown> }>;
  viewport: Viewport;
}

/**
 * Persist canvas layout to .diorama/layout.json.
 * Debounced save on every node/viewport change. Load on mount.
 */
export function useCanvasPersistence() {
  const projectRoot = useWorkspaceStore((s) => s.projectRoot);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedRef = useRef(false);

  // Load layout on project root change
  useEffect(() => {
    if (!projectRoot) return;
    loadedRef.current = false;

    invoke<string | null>('canvas_load_layout')
      .then((json) => {
        if (json) {
          try {
            const layout: PersistedLayout = JSON.parse(json);
            if (layout.nodes?.length > 0) {
              const nodes: Node[] = layout.nodes.map((n) => ({
                id: n.id,
                type: n.type,
                position: n.position,
                data: n.data,
              }));
              useCanvasStore.getState().setNodes(nodes);
            }
            if (layout.viewport) {
              useCanvasStore.getState().setViewport(layout.viewport);
            }
          } catch {
            // Invalid JSON, ignore
          }
        }
        loadedRef.current = true;
      })
      .catch(() => {
        loadedRef.current = true;
      });
  }, [projectRoot]);

  // Save layout on changes (debounced)
  useEffect(() => {
    if (!projectRoot) return;

    const unsub = useCanvasStore.subscribe((state) => {
      if (!loadedRef.current) return;

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      saveTimerRef.current = setTimeout(() => {
        const layout: PersistedLayout = {
          nodes: state.nodes.map((n) => ({
            id: n.id,
            type: n.type ?? 'default',
            position: n.position,
            data: n.data as Record<string, unknown>,
          })),
          viewport: state.viewport,
        };

        invoke('canvas_save_layout', {
          layoutJson: JSON.stringify(layout, null, 2),
        }).catch(() => {
          // Silently fail — layout save is best-effort
        });
      }, 1000);
    });

    return () => {
      unsub();
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [projectRoot]);
}
