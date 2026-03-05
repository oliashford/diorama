import { useState, useCallback, useRef, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useWorkspaceStore } from '../store/workspace';
import { useProjectSwitcher } from '../hooks/useProjectSwitcher';
import type { RecentProject } from '../types';

export function ProjectSwitcher() {
  const projectRoot = useWorkspaceStore((s) => s.projectRoot);
  const recentProjects = useWorkspaceStore((s) => s.recentProjects);
  const setRecentProjects = useWorkspaceStore((s) => s.setRecentProjects);
  const { switchProject, openProjectPicker, closeProject } = useProjectSwitcher();
  const [isOpen, setIsOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<RecentProject | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const projectName = projectRoot
    ? projectRoot.split('/').filter(Boolean).pop() ?? 'Project'
    : 'Project';

  // Close dropdown on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [isOpen]);

  const handleSwitch = useCallback(async (path: string) => {
    setIsOpen(false);
    await switchProject(path);
  }, [switchProject]);

  const handleOpen = useCallback(async () => {
    setIsOpen(false);
    await openProjectPicker();
  }, [openProjectPicker]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    closeProject();
  }, [closeProject]);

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
    <>
      <div className="project-switcher" ref={dropdownRef}>
        <button
          className="project-switcher__trigger"
          onClick={() => setIsOpen((p) => !p)}
          title={projectRoot ?? ''}
        >
          <span className="project-switcher__name">{projectName}</span>
          <span className="project-switcher__chevron">{isOpen ? '▾' : '▸'}</span>
        </button>

        {isOpen && (
          <div className="project-switcher__dropdown">
            {recentProjects.length > 0 && (
              <div className="project-switcher__recents">
                <div className="project-switcher__section-label">Recent Projects</div>
                {recentProjects.map((project) => (
                  <div
                    key={project.path}
                    className={`project-switcher__item ${project.path === projectRoot ? 'project-switcher__item--active' : ''}`}
                  >
                    <button
                      className="project-switcher__item-button"
                      onClick={() => handleSwitch(project.path)}
                      title={project.path}
                    >
                      <span className="project-switcher__item-name">{project.name}</span>
                      <span className="project-switcher__item-path">{project.path}</span>
                    </button>
                    {project.path !== projectRoot && (
                      <button
                        className="project-switcher__item-remove"
                        onClick={(e) => handleRemoveClick(e, project)}
                        title="Remove from list"
                      >
                        &#128465;
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="project-switcher__actions">
              <button className="project-switcher__action" onClick={handleOpen}>
                Open Project...
              </button>
              <button className="project-switcher__action" onClick={handleClose}>
                Close Project
              </button>
            </div>
          </div>
        )}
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
    </>
  );
}
