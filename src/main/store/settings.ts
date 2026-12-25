import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import type { Settings, Theme, ThemePatch } from '@shared/types';
import { DEFAULT_ACCENT, normalizeAccent } from '@shared/appearance';
import {
  DEFAULT_TAB_LAYOUT,
  SIDEBAR_DEFAULT,
  normalizeSidebarWidth,
  normalizeTabLayout,
} from '@shared/layout';

// ==== 默认设置 ====

const DEFAULTS: Settings = {
  searchEngine: 'baidu',
  homepage: 'skystar://newtab',
  showBookmarksBar: true,
  restoreTabs: true,
  enableExtensions: true,
  sleepTabs: true,
  sleepMinutes: 5,
  tabLayout: DEFAULT_TAB_LAYOUT,
  sidebarWidth: SIDEBAR_DEFAULT,
  window: { width: 1280, height: 820, x: null, y: null, maximized: false },
};

let data: Settings = { ...DEFAULTS, window: { ...DEFAULTS.window } };
let theme: Theme | null = null;
let file = '';
let timer: NodeJS.Timeout | null = null;

function readJson<T>(p: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

// ==== 主题：默认主题 + 用户覆盖 ====

function loadTheme(): Theme {
  const base = readJson<Partial<Theme> | null>(
    path.join(app.getAppPath(), 'theme', 'theme.json'),
    null,
  );
  const user = readJson<ThemePatch | null>(path.join(app.getPath('userData'), 'theme.json'), null);
  const merged = Object.assign({}, base, user) as Theme;
  merged.name = base?.name || 'SkyStarLight Fluent';
  merged.appearance = Object.assign(
    { mode: 'system', accent: DEFAULT_ACCENT },
    base?.appearance,
    user?.appearance,
  );
  if (!['system', 'light', 'dark'].includes(merged.appearance.mode)) {
    merged.appearance.mode = 'system';
  }
  merged.appearance.accent = normalizeAccent(merged.appearance.accent);
  merged.search = Object.assign({ engine: 'baidu', engines: {} }, base?.search, user?.search);
  // 自定义搜索引擎（设置 → 搜索引擎）覆盖内置表
  if (data?.searchEngines && merged.search) {
    merged.search.engines = Object.assign({}, merged.search.engines, data.searchEngines);
  }
  return merged;
}

function themeFile(): string {
  return path.join(app.getPath('userData'), 'theme.json');
}

// 写入用户主题偏好（只有 appearance / search 两项，传 null 删除覆盖恢复默认）
export function setUserTheme(patch: ThemePatch | null): Theme {
  const p = themeFile();
  if (!patch) {
    try {
      fs.rmSync(p, { force: true });
    } catch {
      /* 文件可能本来就不存在 */
    }
    theme = loadTheme();
    return theme;
  }
  const cur = readJson<ThemePatch>(p, {});
  const next: ThemePatch = { ...cur, ...patch };
  for (const key of ['appearance', 'search'] as const) {
    const patchValue = patch[key];
    if (patchValue) {
      (next as Record<string, unknown>)[key] = Object.assign({}, cur[key], patchValue);
    }
  }
  if (next.appearance) {
    if (!['system', 'light', 'dark'].includes(next.appearance.mode || '')) {
      next.appearance.mode = 'system';
    }
    if (next.appearance.accent !== undefined) {
      next.appearance.accent = normalizeAccent(next.appearance.accent);
    }
  }
  try {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(next, null, 2), 'utf8');
  } catch (e) {
    console.error('[theme] write failed', (e as Error).message);
  }
  theme = loadTheme();
  return theme;
}

// ==== 设置读写 ====

export function loadSettings(): Settings {
  file = path.join(app.getPath('userData'), 'settings.json');
  const raw = readJson<Partial<Settings> | null>(file, null);
  if (raw) {
    data = { ...DEFAULTS, ...raw, window: Object.assign({}, DEFAULTS.window, raw.window) };
  }
  data.tabLayout = normalizeTabLayout(data.tabLayout);
  data.sidebarWidth = normalizeSidebarWidth(data.sidebarWidth);
  theme = loadTheme();
  return data;
}

export function getSettings(): Settings {
  return data;
}

export function getSetting<K extends keyof Settings>(key: K): Settings[K] {
  return data[key];
}

export function setSettings(patch: Partial<Settings> = {}): Settings {
  data = { ...data, ...patch, window: Object.assign({}, data.window, patch.window) };
  if (patch.tabLayout !== undefined) data.tabLayout = normalizeTabLayout(patch.tabLayout);
  if (patch.sidebarWidth !== undefined) {
    data.sidebarWidth = normalizeSidebarWidth(patch.sidebarWidth);
  }
  save();
  return data;
}

export function setWindowState(patch: Partial<Settings['window']> = {}): void {
  data.window = { ...data.window, ...patch };
  save();
}

function save(): void {
  if (!file) file = path.join(app.getPath('userData'), 'settings.json');
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 400);
}

export function flush(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  try {
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
  } catch (e) {
    console.error('[settings] save failed', (e as Error).message);
  }
}

export function getTheme(): Theme {
  if (!theme) theme = loadTheme();
  return theme;
}

export { DEFAULTS };
