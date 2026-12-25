// 外壳布局常量与规范化：标签栏方向（横向顶部 / 纵向左侧侧栏）与侧栏宽度。
// 存 settings.tabLayout / settings.sidebarWidth，由主进程快照带给外壳，外壳把
// chromeHeight 与 sideWidth 一起上报，主进程按 sideWidth 把网页视图整体右移。

import type { TabLayout } from './types';

export const SIDEBAR_MIN = 150;
export const SIDEBAR_MAX = 320;
export const SIDEBAR_DEFAULT = 216;
export const DEFAULT_TAB_LAYOUT: TabLayout = 'horizontal';

export function normalizeTabLayout(value: unknown): TabLayout {
  return value === 'vertical' ? 'vertical' : DEFAULT_TAB_LAYOUT;
}

export function normalizeSidebarWidth(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return SIDEBAR_DEFAULT;
  return Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, Math.round(n)));
}
