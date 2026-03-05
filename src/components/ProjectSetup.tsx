import { useState, useCallback } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';
import { useWorkspaceStore } from '../store/workspace';
import type { RecentProject, WorkspaceConfig } from '../types';

export function ProjectSetup() {
  const setProjectRoot = useWorkspaceStore((s) => s.setProjectRoot);
  const setRecentProjects = useWorkspaceStore((s) => s.setRecentProjects);
  const recentProjects = useWorkspaceStore((s) => s.recentProjects);
  const [removeTarget, setRemoveTarget] = useState<RecentProject | null>(null);

  const openProject = useCallback(async (path: string) => {
    const configJson = await invoke<string>('workspace_set_root', { path });
    try {
      const config: WorkspaceConfig = JSON.parse(configJson);
      setRecentProjects(config.recentProjects);
    } catch {
      // ignore
    }
    setProjectRoot(path);
  }, [setProjectRoot, setRecentProjects]);

  const handleSelectFolder = useCallback(async () => {
    const selected = await open({
      directory: true,
      title: 'Select Project Folder',
    });
    if (selected) {
      await openProject(selected);
    }
  }, [openProject]);

  const handleRemoveClick = useCallback((e: React.MouseEvent, project: RecentProject) => {
    e.stopPropagation();
    setRemoveTarget(project);
  }, []);

  const handleRemoveConfirm = useCallback(async () => {
    if (!removeTarget) return;
    await invoke('workspace_remove_recent', { path: removeTarget.path });
    setRecentProjects(recentProjects.filter((p) => p.path !== removeTarget.path));
    setRemoveTarget(null);
  }, [removeTarget, recentProjects, setRecentProjects]);

  const handleRemoveCancel = useCallback(() => {
    setRemoveTarget(null);
  }, []);

  return (
    <div className="project-setup">
      <div className="project-setup__content">
        <h1 className="project-setup__title">Diorama</h1>
        <p className="project-setup__subtitle">
          Spatial canvas for Claude Code sessions
        </p>

        {recentProjects.length > 0 && (
          <div className="project-setup__recents">
            <h2 className="project-setup__recents-title">Recent Projects</h2>
            {recentProjects.map((project) => (
              <button
                key={project.path}
                className="project-setup__recent-item"
                onClick={() => openProject(project.path)}
                title={project.path}
              >
                <div className="project-setup__recent-info">
                  <span className="project-setup__recent-name">{project.name}</span>
                  <span className="project-setup__recent-path">{project.path}</span>
                </div>
                <span
                  className="project-setup__recent-remove"
                  onClick={(e) => handleRemoveClick(e, project)}
                  title="Remove from list"
                >
                  &#128465;
                </span>
              </button>
            ))}
          </div>
        )}

        <button
          className="project-setup__button"
          onClick={handleSelectFolder}
        >
          Open Project Folder
        </button>
      </div>

      {removeTarget && (
        <div className="confirm-modal__backdrop" onClick={handleRemoveCancel}>
          <div className="confirm-modal" onClick={(e) => e.stopPropagation()}>
            <p className="confirm-modal__message">
              Are you sure you want to remove <strong>{removeTarget.name}</strong> from the projects list?
            </p>
            <div className="confirm-modal__actions">
              <button className="confirm-modal__button confirm-modal__button--cancel" onClick={handleRemoveCancel}>
                Cancel
              </button>
              <button className="confirm-modal__button confirm-modal__button--confirm" onClick={handleRemoveConfirm}>
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
