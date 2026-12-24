import { useEffect, useState, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import '@/icons';
import { AppThemeProvider } from '@/theme';
import { DialogHost } from '@/dialog';
import { apiGet } from '@/api';
import { BACKGROUND_COLORS, resolveScheme } from '@shared/appearance';
import type { Theme } from '@shared/types';
import NewtabView from './views/NewtabView';
import SettingsView from './views/SettingsView';
import HistoryView from './views/HistoryView';
import BookmarksView from './views/BookmarksView';
import DownloadsView from './views/DownloadsView';
import ExtensionsView from './views/ExtensionsView';
import PasswordsView from './views/PasswordsView';
import PrivacyView from './views/PrivacyView';
import ThemeView from './views/ThemeView';
import EnginesView from './views/EnginesView';
import AboutView from './views/AboutView';
import ShortcutsView from './views/ShortcutsView';
import ErrorView from './views/ErrorView';

// ==== 内部页统一入口：按 body[data-page] 选视图，外面套主题与自定义对话框 ====

const registry: Record<string, ComponentType> = {
  newtab: NewtabView,
  settings: SettingsView,
  history: HistoryView,
  bookmarks: BookmarksView,
  downloads: DownloadsView,
  extensions: ExtensionsView,
  passwords: PasswordsView,
  privacy: PrivacyView,
  theme: ThemeView,
  engines: EnginesView,
  about: AboutView,
  shortcuts: ShortcutsView,
  error: ErrorView,
};

const pageName = document.body.dataset.page || 'newtab';
const View = registry[pageName] || NewtabView;

function PagesRoot({ initialTheme }: { initialTheme: Theme | null }) {
  const [theme, setTheme] = useState<Theme | null>(initialTheme);

  useEffect(() => {
    // 主题页改了深浅模式后主进程会推 page:theme，这里跟着更新
    const off = window.skystarPage?.onTheme((next) => setTheme(next));
    return () => off?.();
  }, []);

  return (
    <AppThemeProvider theme={theme}>
      <View />
      <DialogHost />
    </AppThemeProvider>
  );
}

// 首帧前先拿到主题，避免手动指定的深浅色与系统不一致时闪一帧
async function boot(): Promise<void> {
  let theme: Theme | null = null;
  try {
    theme = await apiGet<Theme>('theme');
  } catch {
    /* 拿不到就按跟随系统画 */
  }
  const dark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const scheme = resolveScheme(theme, dark);
  document.documentElement.style.background = BACKGROUND_COLORS[scheme];
  document.documentElement.style.colorScheme = scheme;
  createRoot(document.getElementById('app')!).render(<PagesRoot initialTheme={theme} />);
}

void boot();
