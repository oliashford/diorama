import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useTemplatesStore } from '../store/templates';
import { useWorkspaceStore } from '../store/workspace';
import type { SessionTemplate } from '../types';

export function useTemplatePersistence() {
  const projectRoot = useWorkspaceStore((s) => s.projectRoot);
  const templates = useTemplatesStore((s) => s.templates);
  const loadTemplates = useTemplatesStore((s) => s.loadTemplates);
  const loaded = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Load templates when project root changes
  useEffect(() => {
    loaded.current = false;

    if (!projectRoot) return;

    invoke<string | null>('templates_load')
      .then((json) => {
        if (json) {
          try {
            const parsed: Record<string, SessionTemplate> = JSON.parse(json);
            loadTemplates(parsed);
          } catch {
            // Invalid JSON, ignore
          }
        }
        loaded.current = true;
      })
      .catch(() => {
        loaded.current = true;
      });
  }, [projectRoot, loadTemplates]);

  // Save templates on changes (debounced)
  useEffect(() => {
    if (!projectRoot || !loaded.current) return;

    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const json = JSON.stringify(templates);
      invoke('templates_save', { templatesJson: json }).catch(() => {});
    }, 1000);

    return () => clearTimeout(saveTimer.current);
  }, [projectRoot, templates]);
}
