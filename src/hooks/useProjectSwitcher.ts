import { useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import { ask } from '@tauri-apps/plugin-dialog';
import { useWorkspaceStore } from '../store/workspace';
import { useSessionsStore } from '../store/sessions';
import { useCanvasStore } from '../store/canvas';
import type { WorkspaceConfig } from '../types';

export function useProjectSwitcher() {
  const projectRoot = useWorkspaceStore((s) => s.projectRoot);
  const setProjectRoot = useWorkspaceStore((s) => s.setProjectRoot);
  const setRecentProjects = useWorkspaceStore((s) => s.setRecentProjects);
  const clearProjectRoot = useWorkspaceStore((s) => s.clearProjectRoot);

  const switchProject = useCallback(async (path: string) => {
    if (path === projectRoot) return;

    // Check for active sessions
    const hasActive = await invoke<boolean>('session_has_active');
    if (hasActive) {
      const confirmed = await ask(
        'You have running sessions. Switching projects will cancel them. Continue?',
        { title: 'Switch Project', kind: 'warning' },
      );
      if (!confirmed) return;

      // Cancel all running sessions
      const sessions = useSessionsStore.getState().sessions;
      for (const session of Object.values(sessions)) {
        if (session.status === 'starting' || session.status === 'thinking' || session.status === 'tool_use') {
          invoke('session_cancel', { sessionId: session.id }).catch(() => {});
        }
      }
    }

    // Update Rust state + persist config with recents
    const configJson = await invoke<string>('workspace_set_root', { path });

    // Clear frontend stores
    useSessionsStore.setState({ sessions: {} });
    useCanvasStore.getState().setNodes([]);
    useCanvasStore.getState().setEdges([]);
    useCanvasStore.getState().setViewport({ x: 0, y: 0, zoom: 1 });

    // Parse updated config for recents
    try {
      const config: WorkspaceConfig = JSON.parse(configJson);
      setRecentProjects(config.recentProjects);
    } catch {
      // ignore
    }

    // Set new project root — triggers persistence hooks to reload
    setProjectRoot(path);
  }, [projectRoot, setProjectRoot, setRecentProjects]);

  const openProjectPicker = useCallback(async () => {
    const selected = await open({
      directory: true,
      title: 'Select Project Folder',
    });
    if (selected) {
      await switchProject(selected);
    }
  }, [switchProject]);

  const closeProject = useCallback(() => {
    // Clear stores but don't cancel sessions — they'll finish in background
    useSessionsStore.setState({ sessions: {} });
    useCanvasStore.getState().setNodes([]);
    useCanvasStore.getState().setEdges([]);
    useCanvasStore.getState().setViewport({ x: 0, y: 0, zoom: 1 });
    clearProjectRoot();
  }, [clearProjectRoot]);

  return { switchProject, openProjectPicker, closeProject };
}
