// 深浅模式的主进程入口：把三态偏好同步给 Electron 的 nativeTheme，
// 让窗口外框、网页内容的 prefers-color-scheme 与内部页的 FluentProvider 一起切换。

import { nativeTheme } from 'electron';
import { BACKGROUND_COLORS } from '@shared/appearance';
import type { ResolvedScheme } from '@shared/appearance';
import type { AppearanceMode } from '@shared/types';
import * as settings from './store/settings';

export function mode(): AppearanceMode {
  const raw = settings.getTheme().appearance?.mode;
  return raw === 'light' || raw === 'dark' ? raw : 'system';
}

// 启动时和主题保存 / 重置后调用
export function apply(): void {
  const next = mode();
  if (nativeTheme.themeSource !== next) nativeTheme.themeSource = next;
}

export function resolved(): ResolvedScheme {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
}

// 窗口与标签视图的首帧底色取当前解析模式的底色，避免深色下先闪一下浅色
export function background(): string {
  return BACKGROUND_COLORS[resolved()];
}
