import { open } from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';
import { useWorkspaceStore } from '../store/workspace';

export function ProjectSetup() {
  const setProjectRoot = useWorkspaceStore((s) => s.setProjectRoot);

  const handleSelectFolder = async () => {
    const selected = await open({
      directory: true,
      title: 'Select Project Folder',
    });

    if (selected) {
      await invoke('workspace_set_root', { path: selected });
      setProjectRoot(selected);
    }
  };

  return (
    <div className="project-setup">
      <div className="project-setup__content">
        <h1 className="project-setup__title">Diorama</h1>
        <p className="project-setup__subtitle">
          Spatial canvas for Claude Code sessions
        </p>
        <button
          className="project-setup__button"
          onClick={handleSelectFolder}
        >
          Select Project Folder
        </button>
      </div>
    </div>
  );
}
