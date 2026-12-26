import { useEffect, useState } from 'react';
import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { AppThemeProvider } from '@/theme';
import type { Theme } from '@shared/types';

// ==== 链接地址气泡：主进程 status.ts 建的 480×42 透明小窗，卡片四周留 8px 透明边 ====
// 卡片在透明留边内按文字收缩、单行省略；显隐只做 opacity 淡入淡出（不位移、不缩放）

const useStyles = makeStyles({
  root: {
    position: 'relative',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    userSelect: 'none',
  },
  card: {
    position: 'absolute',
    left: '8px',
    top: '8px',
    display: 'block',
    maxWidth: 'calc(100% - 16px)',
    padding: '4px 10px',
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow4,
    color: tokens.colorNeutralForeground2,
    fontSize: '12px',
    lineHeight: '16px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    boxSizing: 'border-box',
    transitionProperty: 'opacity',
    transitionDuration: '120ms',
    transitionTimingFunction: 'ease',
    '@media (prefers-reduced-motion: reduce)': {
      transitionDuration: '0.01ms',
    },
  },
  // 显隐用互斥的原子类切换：同时挂 opacity 0/1 两个类时，原子 CSS 的先后顺序不由类名顺序决定
  cardHidden: { opacity: 0 },
  cardShown: { opacity: 1 },
});

// 主进程把当前主题随窗口地址带过来，首帧就能按正确深浅色绘制
function initialTheme(): Theme | null {
  try {
    const raw = new URLSearchParams(location.search).get('theme');
    return raw ? (JSON.parse(raw) as Theme) : null;
  } catch {
    return null;
  }
}

export default function StatusApp() {
  const s = useStyles();
  const [theme, setTheme] = useState<Theme | null>(initialTheme);
  // 隐藏时保留文本只淡出，等主进程延迟隐藏窗口，避免淡出过程中内容先被卸掉
  const [text, setText] = useState('');
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const offTheme = window.starfieldPage?.onTheme(setTheme);
    const offUrl = window.starfieldPage?.onLinkUrl((url) => {
      if (url) setText(url);
      setShown(!!url);
    });
    return () => {
      offTheme?.();
      offUrl?.();
    };
  }, []);

  return (
    <AppThemeProvider theme={theme} transparent>
      <div className={s.root}>
        <div className={mergeClasses(s.card, shown ? s.cardShown : s.cardHidden)}>{text}</div>
      </div>
    </AppThemeProvider>
  );
}
