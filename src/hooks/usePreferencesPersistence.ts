import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { usePreferencesStore, DEFAULT_PREFERENCES } from '../store/preferences';
import type { Preferences } from '../types';

const SANS_FONT_MAP: Record<string, string> = {
  system: "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', sans-serif",
  inter: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  geist: "'Geist', -apple-system, BlinkMacSystemFont, sans-serif",
};

const MONO_FONT_MAP: Record<string, string> = {
  system: "'SF Mono', 'Fira Code', 'Cascadia Code', monospace",
  'jetbrains-mono': "'JetBrains Mono', 'SF Mono', monospace",
  'fira-code': "'Fira Code', 'SF Mono', monospace",
};

function applyPreferencesToCSS(prefs: Preferences): void {
  const root = document.documentElement;
  const { appearance } = prefs;

  root.style.setProperty(
    '--font-sans',
    SANS_FONT_MAP[appearance.sansFontFamily] ?? SANS_FONT_MAP.system,
  );
  root.style.setProperty(
    '--font-mono',
    MONO_FONT_MAP[appearance.monoFontFamily] ?? MONO_FONT_MAP.system,
  );
  root.style.setProperty('--font-size-card', `${appearance.fontSize}px`);
  root.style.setProperty('--color-accent', appearance.accentColor);

  // Derive accent-glow from accent color
  const hex = appearance.accentColor.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  root.style.setProperty('--color-accent-glow', `rgba(${r},${g},${b},0.15)`);

  root.style.setProperty('--card-min-width', `${appearance.cardMinWidth}px`);
  root.style.setProperty('--card-max-width', `${appearance.cardMaxWidth}px`);
}

export function usePreferencesPersistence(): void {
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load on mount
  useEffect(() => {
    invoke<string | null>('preferences_load')
      .then((json) => {
        if (json) {
          try {
            const prefs = JSON.parse(json) as Partial<Preferences>;
            const merged: Preferences = {
              appearance: { ...DEFAULT_PREFERENCES.appearance, ...prefs.appearance },
              output: { ...DEFAULT_PREFERENCES.output, ...prefs.output },
            };
            usePreferencesStore.getState().setPreferences(merged);
            applyPreferencesToCSS(merged);
          } catch {
            usePreferencesStore.getState().setPreferences(DEFAULT_PREFERENCES);
          }
        } else {
          usePreferencesStore.getState().setPreferences(DEFAULT_PREFERENCES);
        }
      })
      .catch(() => {
        usePreferencesStore.getState().setPreferences(DEFAULT_PREFERENCES);
      });
  }, []);

  // Subscribe to changes: save to disk + update CSS
  useEffect(() => {
    const unsub = usePreferencesStore.subscribe((state) => {
      if (!state.loaded) return;

      applyPreferencesToCSS(state.preferences);

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      saveTimerRef.current = setTimeout(() => {
        invoke('preferences_save', {
          preferencesJson: JSON.stringify(state.preferences, null, 2),
        }).catch(() => {
          // Best-effort save
        });
      }, 500);
    });

    return () => {
      unsub();
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);
}
