// 深浅模式解析：主进程与渲染层共用同一套规则。
// 偏好存在 theme.appearance.mode（system / light / dark），实际配色由 Fluent UI v9 设计令牌提供。

import type { AppearanceMode, Theme } from './types';

export type ResolvedScheme = 'light' | 'dark';

export const APPEARANCE_MODES: AppearanceMode[] = ['system', 'light', 'dark'];

export function normalizeAppearanceMode(value: unknown): AppearanceMode {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function resolveScheme(
  theme: Theme | null | undefined,
  systemPrefersDark: boolean,
): ResolvedScheme {
  const mode = normalizeAppearanceMode(theme?.appearance?.mode);
  if (mode === 'dark') return 'dark';
  if (mode === 'light') return 'light';
  return systemPrefersDark ? 'dark' : 'light';
}

// 与 Fluent UI 中性底色对齐，避免首帧闪白
export const BACKGROUND_COLORS: Record<ResolvedScheme, string> = {
  light: '#f3f3f3',
  dark: '#202020',
};
