// 深浅模式解析：主进程与渲染层共用同一套规则。
// 偏好存在 theme.appearance（mode + accent），实际配色由 Fluent UI v9 设计令牌提供。

import type { AppearanceMode, Theme } from './types';

export type ResolvedScheme = 'light' | 'dark';

export const APPEARANCE_MODES: AppearanceMode[] = ['system', 'light', 'dark'];

// 默认强调色与 Fluent UI web 主题的品牌主色一致
export const DEFAULT_ACCENT = '#0f6cbd';

// 主题强调色调色板：都是白底与白字上都可读的中深色（自定义取色另行校正对比度）
export const ACCENT_PRESETS: { label: string; value: string }[] = [
  { label: '星蓝', value: '#0f6cbd' },
  { label: '靛蓝', value: '#5b5fc7' },
  { label: '紫罗兰', value: '#8764b8' },
  { label: '玫红', value: '#c239b3' },
  { label: '绯红', value: '#d13438' },
  { label: '暖橙', value: '#ca5010' },
  { label: '琥珀', value: '#e6a100' },
  { label: '松绿', value: '#107c10' },
  { label: '青碧', value: '#038387' },
];

export function normalizeAppearanceMode(value: unknown): AppearanceMode {
  return value === 'light' || value === 'dark' ? value : 'system';
}

// 接受 #rrggbb / rrggbb / #rgb，统一输出小写 #rrggbb；无法识别时回退默认强调色
export function normalizeAccent(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_ACCENT;
  const raw = value.trim().toLowerCase();
  const full = /^#?([0-9a-f]{6})$/.exec(raw);
  if (full) return '#' + full[1];
  const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(raw);
  if (short) return '#' + short[1] + short[1] + short[2] + short[2] + short[3] + short[3];
  return DEFAULT_ACCENT;
}

// 是否是合法的完整/缩写十六进制色值（供输入框校验，不自动回退）
export function isHexColor(value: string): boolean {
  return /^#?(?:[0-9a-f]{6}|[0-9a-f]{3})$/i.test(value.trim());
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
