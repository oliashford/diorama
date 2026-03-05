import { useEffect, useRef, useCallback } from 'react';

export interface HotkeyBinding {
  /** Key combo, e.g. 'mod+k', 'mod+shift+z', 'escape' */
  keys: string;
  /** Human-readable label for command palette */
  label: string;
  /** Category for grouping */
  category: 'canvas' | 'session' | 'navigation' | 'general';
  /** Action to execute */
  action: () => void;
  /** Whether to fire even when an input/textarea is focused */
  global?: boolean;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform);

function parseKeys(keys: string): { key: string; mod: boolean; shift: boolean; alt: boolean } {
  const parts = keys.toLowerCase().split('+');
  return {
    key: parts[parts.length - 1],
    mod: parts.includes('mod'),
    shift: parts.includes('shift'),
    alt: parts.includes('alt'),
  };
}

function matchesEvent(parsed: ReturnType<typeof parseKeys>, e: KeyboardEvent): boolean {
  const modPressed = isMac ? e.metaKey : e.ctrlKey;
  if (parsed.mod && !modPressed) return false;
  if (!parsed.mod && modPressed) return false;
  if (parsed.shift && !e.shiftKey) return false;
  if (!parsed.shift && e.shiftKey && parsed.mod) return false;
  if (parsed.alt && !e.altKey) return false;

  return e.key.toLowerCase() === parsed.key;
}

function isInputFocused(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || (el as HTMLElement).isContentEditable;
}

/** Format a key combo for display (e.g. '⌘K') */
export function formatShortcut(keys: string): string {
  const parts = keys.toLowerCase().split('+');
  const symbols: string[] = [];

  if (parts.includes('mod')) symbols.push(isMac ? '\u2318' : 'Ctrl');
  if (parts.includes('shift')) symbols.push(isMac ? '\u21E7' : 'Shift');
  if (parts.includes('alt')) symbols.push(isMac ? '\u2325' : 'Alt');

  const key = parts[parts.length - 1];
  symbols.push(key.length === 1 ? key.toUpperCase() : key.charAt(0).toUpperCase() + key.slice(1));

  return symbols.join(isMac ? '' : '+');
}

export function useHotkeys(bindings: HotkeyBinding[]) {
  const bindingsRef = useRef(bindings);
  bindingsRef.current = bindings;

  const getBindings = useCallback(() => bindingsRef.current, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      for (const binding of bindingsRef.current) {
        const parsed = parseKeys(binding.keys);
        if (matchesEvent(parsed, e)) {
          if (!binding.global && isInputFocused()) continue;
          e.preventDefault();
          e.stopPropagation();
          binding.action();
          return;
        }
      }
    };

    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  return { getBindings };
}
