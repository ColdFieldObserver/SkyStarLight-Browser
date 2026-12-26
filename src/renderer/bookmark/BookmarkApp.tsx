import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Input,
  Select,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components';
import { AppThemeProvider } from '@/theme';
import { UiIcon } from '@/icons/UiIcon';
import { apiGet } from '@/api';
import type { Theme } from '@shared/types';

// ==== 收藏对话框：独立透明小窗，卡片周围留 8px 透出桌面 ====

const NEW_FOLDER = '__new__';

const useStyles = makeStyles({
  root: {
    position: 'relative',
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  card: {
    position: 'absolute',
    inset: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '9px',
    padding: '14px 18px 12px',
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusXLarge,
    transformOrigin: '82% 8%',
  },
  // 窗口 show 之前保持隐藏，show 之后只播一次进入动画
  cardIdle: { opacity: 0 },
  cardPop: {
    animationName: {
      '0%': { opacity: 0, transform: 'translateY(-10px) scale(0.86)' },
      '60%': { opacity: 1, transform: 'translateY(1px) scale(1.02)' },
      '100%': { transform: 'none', opacity: 1 },
    },
    animationDuration: '190ms',
    animationTimingFunction: 'cubic-bezier(0.22, 1.35, 0.4, 1)',
    animationFillMode: 'both',
    '@media (prefers-reduced-motion: reduce)': {
      animationDuration: '0.01ms',
    },
  },
  cardFly: {
    animationName: {
      '0%': { transform: 'none', opacity: 1 },
      '100%': { transform: 'translate(150px, -96px) scale(0.14) rotate(8deg)', opacity: 0 },
    },
    animationDuration: '260ms',
    animationTimingFunction: 'cubic-bezier(0.5, 0, 0.9, 0.55)',
    animationFillMode: 'both',
    pointerEvents: 'none',
  },
  head: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13.5px',
    lineHeight: '18px',
    fontWeight: 700,
    color: tokens.colorNeutralForeground1,
  },
  favicon: {
    width: '18px',
    height: '18px',
    borderRadius: tokens.borderRadiusSmall,
    objectFit: 'contain',
    flexShrink: 0,
  },
  headIcon: {
    display: 'grid',
    placeItems: 'center',
    width: '18px',
    height: '18px',
    color: tokens.colorBrandForeground1,
    flexShrink: 0,
  },
  host: {
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '12.5px',
    color: tokens.colorNeutralForeground2,
  },
  rowLabel: {
    flex: '0 0 42px',
    whiteSpace: 'nowrap',
  },
  grow: {
    flex: '1 1 auto',
    minWidth: 0,
  },
  newFolderRow: {
    animationName: {
      '0%': { opacity: 0, transform: 'translateY(-10px) scale(0.86)' },
      '60%': { opacity: 1, transform: 'translateY(1px) scale(1.02)' },
      '100%': { transform: 'none', opacity: 1 },
    },
    animationDuration: '150ms',
    animationTimingFunction: 'cubic-bezier(0.22, 1.4, 0.4, 1)',
    animationFillMode: 'both',
    '@media (prefers-reduced-motion: reduce)': {
      animationDuration: '0.01ms',
    },
  },
  actions: {
    marginTop: 'auto',
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '8px',
  },
});

function readFolders(raw: string | null): string[] {
  try {
    const list = JSON.parse(raw || '["书签栏"]') as unknown;
    if (Array.isArray(list) && list.length) return list.map((x) => String(x));
  } catch {
    /* 参数坏了就用默认文件夹 */
  }
  return ['书签栏'];
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname || '收个书签';
  } catch {
    return '收个书签';
  }
}

function BookmarkInner({ entered }: { entered: boolean }) {
  const s = useStyles();
  const q = useMemo(() => new URLSearchParams(location.search), []);
  const url = q.get('url') || '';
  const title = q.get('title') || url;
  const favicon = q.get('favicon') || '';
  const initialFolder = q.get('folder') || '书签栏';
  const folders = useMemo(() => {
    const list = readFolders(q.get('folders'));
    return list.includes(initialFolder) ? list : [initialFolder, ...list];
  }, [q, initialFolder]);

  const [name, setName] = useState(title);
  const [folder, setFolder] = useState(initialFolder);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolder, setNewFolder] = useState('');
  const [flying, setFlying] = useState(false);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const newInputRef = useRef<HTMLInputElement | null>(null);
  const flyingRef = useRef(false);

  const host = useMemo(() => hostOf(url), [url]);
  const folderText = (newFolderOpen ? newFolder.trim() : '') || folder;

  const close = useCallback(() => {
    void window.starfield?.action('dialog.close');
  }, []);

  const save = useCallback(async () => {
    if (flyingRef.current) return;
    flyingRef.current = true;
    setFlying(true);
    await window.starfield?.action('bookmark.save', {
      url,
      title: name.trim() || title,
      favicon,
      folder: folderText,
    });
    window.setTimeout(close, 230);
  }, [url, title, favicon, name, folderText, close]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      nameRef.current?.focus();
      nameRef.current?.select();
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!newFolderOpen) return;
    const id = window.setTimeout(() => newInputRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [newFolderOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (newFolderOpen) setNewFolderOpen(false);
        else close();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        void save();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [newFolderOpen, close, save]);

  const onFolderChange = (value: string) => {
    if (value === NEW_FOLDER) {
      setNewFolderOpen(true);
      setNewFolder('');
    } else {
      setFolder(value);
      setNewFolderOpen(false);
    }
  };

  return (
    <div className={s.root}>
      <div className={mergeClasses(s.card, !entered ? s.cardIdle : flying ? s.cardFly : s.cardPop)}>
        <div className={s.head}>
          {favicon ? (
            <img className={s.favicon} src={favicon} alt="" />
          ) : (
            <span className={s.headIcon}>
              <UiIcon icon="fluent:star-16-regular" width={16} height={16} />
            </span>
          )}
          <span className={s.host}>{host}</span>
        </div>

        <div className={s.row}>
          <span className={s.rowLabel}>名称</span>
          <Input
            ref={nameRef}
            className={s.grow}
            size="small"
            spellCheck={false}
            value={name}
            onChange={(_e, data) => setName(data.value)}
          />
        </div>

        <div className={s.row}>
          <span className={s.rowLabel}>文件夹</span>
          <Select
            className={s.grow}
            size="small"
            value={newFolderOpen ? NEW_FOLDER : folder}
            onChange={(e) => onFolderChange(e.target.value)}
          >
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
            <option value={NEW_FOLDER}>新建文件夹…</option>
          </Select>
        </div>

        {newFolderOpen ? (
          <div className={mergeClasses(s.row, s.newFolderRow)}>
            <span className={s.rowLabel} />
            <Input
              ref={newInputRef}
              className={s.grow}
              size="small"
              placeholder="新文件夹的名字"
              spellCheck={false}
              value={newFolder}
              onChange={(_e, data) => setNewFolder(data.value)}
            />
          </div>
        ) : null}

        <div className={s.actions}>
          <Button appearance="secondary" size="small" onClick={close}>
            取消
          </Button>
          <Button appearance="primary" size="small" onClick={() => void save()}>
            完成
          </Button>
        </div>
      </div>
    </div>
  );
}

// 主进程把当前主题随窗口地址一起带过来，首帧就能按正确的深浅色绘制
function initialTheme(): Theme | null {
  try {
    const raw = new URLSearchParams(location.search).get('theme');
    return raw ? (JSON.parse(raw) as Theme) : null;
  } catch {
    return null;
  }
}

export default function BookmarkApp() {
  const [theme, setTheme] = useState<Theme | null>(initialTheme);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    let alive = true;
    apiGet<Theme>('theme')
      .then((t) => {
        if (alive) setTheme(t);
      })
      .catch(() => undefined);
    const off = window.starfield?.onTheme((t) => setTheme(t));
    return () => {
      alive = false;
      off?.();
    };
  }, []);

  useEffect(() => window.starfield?.onDialogShown(() => setEntered(true)), []);

  return (
    <AppThemeProvider theme={theme} transparent>
      <BookmarkInner entered={entered} />
    </AppThemeProvider>
  );
}
