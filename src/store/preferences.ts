import { create } from 'zustand';
import type { Preferences, AppearancePreferences, OutputPreferences } from '../types';

export const DEFAULT_PREFERENCES: Preferences = {
  appearance: {
    sansFontFamily: 'system',
    monoFontFamily: 'system',
    fontSize: 13,
    accentColor: '#6366f1',
    cardMinWidth: 260,
    cardMaxWidth: 340,
  },
  output: {
    renderMarkdown: false,
  },
};

interface PreferencesState {
  preferences: Preferences;
  loaded: boolean;
  setPreferences: (prefs: Preferences) => void;
  updateAppearance: (patch: Partial<AppearancePreferences>) => void;
  updateOutput: (patch: Partial<OutputPreferences>) => void;
}

export const usePreferencesStore = create<PreferencesState>((set) => ({
  preferences: DEFAULT_PREFERENCES,
  loaded: false,

  setPreferences: (prefs) => set({ preferences: prefs, loaded: true }),

  updateAppearance: (patch) =>
    set((state) => ({
      preferences: {
        ...state.preferences,
        appearance: { ...state.preferences.appearance, ...patch },
      },
    })),

  updateOutput: (patch) =>
    set((state) => ({
      preferences: {
        ...state.preferences,
        output: { ...state.preferences.output, ...patch },
      },
    })),
}));
