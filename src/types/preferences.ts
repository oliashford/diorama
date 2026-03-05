/** Sans-serif font family options */
export type SansFontFamily = 'system' | 'inter' | 'geist';

/** Monospace font family options */
export type MonoFontFamily = 'system' | 'jetbrains-mono' | 'fira-code';

/** User-configurable appearance preferences */
export interface AppearancePreferences {
  sansFontFamily: SansFontFamily;
  monoFontFamily: MonoFontFamily;
  /** Base font size in pixels for card text (11–16) */
  fontSize: number;
  /** Accent color as hex string */
  accentColor: string;
  /** Card minimum width in pixels */
  cardMinWidth: number;
  /** Card maximum width in pixels */
  cardMaxWidth: number;
}

/** User-configurable output/rendering preferences */
export interface OutputPreferences {
  renderMarkdown: boolean;
}

/** Complete user preferences */
export interface Preferences {
  appearance: AppearancePreferences;
  output: OutputPreferences;
}
