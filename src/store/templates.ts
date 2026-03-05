import { create } from 'zustand';
import type { SessionTemplate } from '../types';

interface TemplatesState {
  templates: Record<string, SessionTemplate>;
  addTemplate: (template: SessionTemplate) => void;
  updateTemplate: (id: string, patch: Partial<SessionTemplate>) => void;
  removeTemplate: (id: string) => void;
  incrementLaunchCount: (id: string) => void;
  loadTemplates: (templates: Record<string, SessionTemplate>) => void;
}

export const useTemplatesStore = create<TemplatesState>((set) => ({
  templates: {},

  addTemplate: (template) =>
    set((state) => ({
      templates: { ...state.templates, [template.id]: template },
    })),

  updateTemplate: (id, patch) =>
    set((state) => {
      const existing = state.templates[id];
      if (!existing) return state;
      return {
        templates: {
          ...state.templates,
          [id]: { ...existing, ...patch, updatedAt: Date.now() },
        },
      };
    }),

  removeTemplate: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.templates;
      return { templates: rest };
    }),

  incrementLaunchCount: (id) =>
    set((state) => {
      const existing = state.templates[id];
      if (!existing) return state;
      return {
        templates: {
          ...state.templates,
          [id]: { ...existing, launchCount: existing.launchCount + 1 },
        },
      };
    }),

  loadTemplates: (templates) => set({ templates }),
}));
