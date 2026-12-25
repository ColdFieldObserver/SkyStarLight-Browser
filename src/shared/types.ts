// ==== 主进程与渲染层共用的数据结构 ====

export type AppearanceMode = 'system' | 'light' | 'dark';

export type TabLayout = 'horizontal' | 'vertical';

export interface ThemeAppearance {
  mode: AppearanceMode;
  // 强调色（#rrggbb）：只重建 Fluent 品牌色令牌，中性色与状态色不变
  accent: string;
}

export interface ThemeSearch {
  engine: string;
  engines: Record<string, string>;
  homepage?: string;
}

// 主题只保留深浅模式、强调色与搜索引擎配置；其余视觉样式由 Fluent UI v9 设计令牌统一提供
export interface Theme {
  name: string;
  appearance: ThemeAppearance;
  search: ThemeSearch;
}

export type ThemePatch = {
  appearance?: Partial<ThemeAppearance>;
  search?: Partial<ThemeSearch>;
};

export interface WindowState {
  width: number;
  height: number;
  x: number | null;
  y: number | null;
  maximized: boolean;
}

export interface Settings {
  searchEngine: string;
  homepage: string;
  showBookmarksBar: boolean;
  restoreTabs: boolean;
  enableExtensions: boolean;
  sleepTabs: boolean;
  sleepMinutes: number;
  // 标签栏布局：横向顶部（默认）/ 纵向左侧全高侧栏
  tabLayout: TabLayout;
  sidebarWidth: number;
  searchEngines?: Record<string, string>;
  permissionRules?: Record<string, Record<string, boolean>>;
  window: WindowState;
}

export interface TabInfo {
  id: number;
  title: string;
  url: string;
  display: string;
  favicon: string | null;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  sleeping: boolean;
  isActive: boolean;
}

export interface Bookmark {
  id: string;
  url: string;
  title: string;
  favicon: string | null;
  folder: string;
  added: number;
}

export interface HistoryItem {
  id: string;
  url: string;
  title: string;
  time: number;
}

export interface HistorySite {
  host: string;
  count: number;
  last: number;
  title: string;
  url: string;
}

export interface DownloadRecord {
  id: string;
  filename: string;
  url: string;
  savePath: string;
  total: number;
  received: number;
  state: 'progressing' | 'completed' | 'cancelled' | 'interrupted';
  started: number;
  done?: number;
  mime: string;
}

export interface ExtensionInfo {
  id: string;
  name: string;
  version: string;
  path: string;
  manifest: { name?: string; version?: string } | null;
}

export interface ToolbarExtension {
  id: string;
  name: string;
  version: string;
  icon: string | null;
  popup: string | null;
  title: string;
}

export interface StateSnapshot {
  tabs: TabInfo[];
  activeId: number | null;
  maximized: boolean;
  fullscreen: boolean;
  bookmarked: boolean;
  showBookmarksBar: boolean;
  tabLayout: TabLayout;
  sidebarWidth: number;
  bookmarks: Bookmark[];
  incognito: boolean;
  extensions: ToolbarExtension[];
  theme: Theme;
}

export interface SuggestItem {
  kind: 'url' | 'search' | 'history';
  title: string;
  sub: string;
}

export interface MenuItem {
  label?: string;
  type?: 'separator';
  icon?: string;
  accel?: string;
  enabled?: boolean;
  danger?: boolean;
  checked?: boolean;
}

export interface PanelPayload {
  items: MenuItem[];
  width: number;
  // 弹出时连主题一起下发，面板不用再异步取一遍，避免先按旧配色画一帧
  theme?: Theme;
  // 打开序号：面板渲染完成后原样带回，主进程据此等到尺寸稳定再显示
  seq?: number;
}

export interface UiCommand {
  type: string;
  activeMatchOrdinal?: number;
  matches?: number;
}

export interface VaultEntry {
  id: string;
  pass?: string;
  site: string;
  url: string;
  user: string;
  note: string;
  updated: number;
  hasPass?: boolean;
}

export interface VaultSaveBody {
  id?: string;
  site?: string;
  url?: string;
  user?: string;
  pass?: string;
  note?: string;
}

export interface ShortcutGroup {
  group: string;
  items: [string, string][];
}

export interface AboutInfo {
  app: string;
  name: string;
  electron: string;
  chrome: string;
  node: string;
  platform: string;
  userData: string;
  repo: string;
}

export interface UpdateCheckResult {
  ok: boolean;
  reason?: string;
  latest?: string;
  current?: string;
  publishedAt?: string | null;
  url?: string | null;
  asset?: { name: string; size: number; url: string } | null;
  zip?: { name: string; size: number; url: string } | null;
}

export interface UpdateProgress {
  status: 'idle' | 'downloading' | 'done' | 'error';
  version: string | null;
  mirror: string | null;
  received: number;
  total: number;
  file: string | null;
  error: string | null;
  startedAt: number;
}

export interface SyncStatus {
  loggedIn: boolean;
  cloud: boolean;
  user: {
    id: string;
    name: string;
    avatar: string | null;
    createdAt: number;
    cloud: boolean;
  } | null;
  provider: string;
  note?: string;
  ready?: boolean;
}

export interface PermissionLogItem {
  origin: string;
  permission: string;
  allowed: boolean;
  at: number;
}

export interface PrivacyStats {
  cache: number;
  history: number;
  downloads: number;
  vault: { exists: boolean; unlocked: boolean; count: number; encrypted: boolean };
}

export interface VaultStatus {
  exists: boolean;
  unlocked: boolean;
  count: number;
  encrypted: boolean;
}
