import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  FluentProvider,
  webLightTheme,
  type Theme as FluentTheme,
} from '@fluentui/react-components';
import { resolveScheme, type ResolvedScheme } from '@shared/appearance';
import { accentTheme } from './accent';
import type { Theme } from '@shared/types';

// ==== 深浅模式：偏好来自 theme.appearance.mode，实际配色由 Fluent UI v9 设计令牌提供 ====

export function useSystemDark(): boolean {
  const [dark, setDark] = useState(
    () =>
      typeof window !== 'undefined' &&
      !!window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return dark;
}

export function useResolvedScheme(theme: Theme | null | undefined): ResolvedScheme {
  const dark = useSystemDark();
  return resolveScheme(theme ?? null, dark);
}

export interface AppThemeValue {
  theme: Theme | null;
  scheme: ResolvedScheme;
  fluentTheme: FluentTheme;
}

const ThemeCtx = createContext<AppThemeValue>({
  theme: null,
  scheme: 'light',
  fluentTheme: webLightTheme,
});

export function useAppTheme(): AppThemeValue {
  return useContext(ThemeCtx);
}

export function AppThemeProvider({
  theme,
  transparent,
  children,
}: {
  theme?: Theme | null;
  // 面板 / 弹窗是透明小窗：FluentProvider 默认会铺一层 colorNeutralBackground1，
  // 会把卡片四周的透明留边盖成实色，这两类窗口要显式透出桌面
  transparent?: boolean;
  children: ReactNode;
}) {
  const scheme = useResolvedScheme(theme);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = scheme;
    root.style.colorScheme = scheme;
  }, [scheme]);
  // 强调色只替换 Fluent 品牌色阶；默认色直接复用 webLightTheme / webDarkTheme
  const accent = theme?.appearance?.accent;
  const fluentTheme = useMemo(() => accentTheme(scheme, accent), [scheme, accent]);
  const value = useMemo<AppThemeValue>(
    () => ({ theme: theme ?? null, scheme, fluentTheme }),
    [theme, scheme, fluentTheme],
  );
  return (
    <ThemeCtx.Provider value={value}>
      <FluentProvider
        theme={fluentTheme}
        style={{ height: '100%', backgroundColor: transparent ? 'transparent' : undefined }}
        className="fluent-root"
      >
        {children}
      </FluentProvider>
    </ThemeCtx.Provider>
  );
}
