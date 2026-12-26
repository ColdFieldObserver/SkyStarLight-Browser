import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Input, makeStyles, tokens } from '@fluentui/react-components';
import { UiIcon } from '@/icons/UiIcon';
import { apiGet } from '@/api';
import { letterOf, palette } from '@/format';
import type { Settings, Theme } from '@shared/types';

// ==== 新标签页：Fluent 搜索框 + 常用站点磁贴 ====

const SHORTCUTS = [
  { name: '百度', url: 'https://www.baidu.com' },
  { name: '哔哩哔哩', url: 'https://www.bilibili.com' },
  { name: '知乎', url: 'https://www.zhihu.com' },
  { name: 'GitHub', url: 'https://github.com' },
  { name: '网易云', url: 'https://music.163.com' },
  { name: '淘宝', url: 'https://www.taobao.com' },
  { name: '微博', url: 'https://weibo.com' },
  { name: '豆瓣', url: 'https://www.douban.com' },
  { name: 'Gitee', url: 'https://gitee.com' },
  { name: 'Bing', url: 'https://cn.bing.com' },
  { name: 'Chrome 商店', url: 'https://chromewebstore.google.com/' },
  {
    name: 'Edge 加载项',
    url: 'https://microsoftedge.microsoft.com/addons/Microsoft-Edge-Extensions-Home',
  },
  { name: 'YouTube', url: 'https://www.youtube.com' },
  { name: '维基', url: 'https://zh.wikipedia.org' },
];

const useStyles = makeStyles({
  root: {
    height: '100%',
    overflowY: 'auto',
    display: 'grid',
    placeItems: 'center',
    padding: '48px 24px 64px',
    backgroundColor: tokens.colorNeutralBackground2,
    backgroundImage: `radial-gradient(680px 320px at 50% -10%, ${tokens.colorBrandBackground2} 0%, transparent 70%), radial-gradient(520px 280px at 88% 108%, ${tokens.colorBrandBackground2} 0%, transparent 60%)`,
  },
  inner: {
    width: 'min(720px, 88vw)',
    paddingBottom: '6vh',
    textAlign: 'center',
  },
  title: {
    margin: '0 0 20px',
    fontSize: '22px',
    lineHeight: '30px',
    fontWeight: 600,
    letterSpacing: '0.2px',
    color: tokens.colorNeutralForeground1,
  },
  search: {
    width: '100%',
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow4,
  },
  searchIcon: {
    display: 'grid',
    placeItems: 'center',
    color: tokens.colorNeutralForeground3,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(6, 1fr)',
    gap: '12px',
    marginTop: '30px',
    '@media (max-width: 640px)': {
      gridTemplateColumns: 'repeat(3, 1fr)',
    },
  },
  tile: {
    appearance: 'none',
    border: 'none',
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    color: tokens.colorNeutralForeground1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px',
    padding: '12px 4px',
    borderRadius: tokens.borderRadiusLarge,
    cursor: 'pointer',
    transitionProperty: 'background-color',
    transitionDuration: '140ms',
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '2px',
      outlineColor: tokens.colorStrokeFocus2,
      outlineOffset: '2px',
    },
  },
  ico: {
    display: 'grid',
    placeItems: 'center',
    width: '42px',
    height: '42px',
    borderRadius: tokens.borderRadiusXLarge,
    color: '#fff',
    fontSize: '17px',
    lineHeight: 1,
    fontWeight: 600,
    boxShadow: tokens.shadow4,
  },
  lbl: {
    maxWidth: '84px',
    overflow: 'hidden',
    fontSize: '12px',
    lineHeight: '16px',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: tokens.colorNeutralForeground2,
  },
});

interface ResolveState {
  engines: Record<string, string>;
  engine: string;
}

function looksLikeUrl(s: string): boolean {
  if (/^(starfield|https?):/i.test(s)) return true;
  if (/\s/.test(s)) return false;
  return (
    /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(s) || /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(s)
  );
}

function resolveUrl(input: string, st: ResolveState): string | null {
  const s = input.trim();
  if (!s) return null;
  if (looksLikeUrl(s)) {
    if (/^[a-z]+:\/\//i.test(s)) return s;
    // starfield:// 已带协议；裸 starfield 不当作网址
    return 'http://' + s;
  }
  const tpl = st.engines[st.engine] || st.engines.baidu || 'https://www.baidu.com/s?wd=%s';
  return tpl.replace('%s', encodeURIComponent(s));
}

export default function NewtabView() {
  const s = useStyles();
  const [q, setQ] = useState('');
  const [engines, setEngines] = useState<Record<string, string>>({
    baidu: 'https://www.baidu.com/s?wd=%s',
  });
  const [engine, setEngine] = useState('baidu');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      apiGet<Theme>('theme').catch(() => null),
      apiGet<Settings>('settings').catch(() => null),
    ]).then(([theme, settings]) => {
      if (!alive) return;
      const list = theme?.search?.engines;
      if (list && Object.keys(list).length) setEngines(list);
      setEngine(settings?.searchEngine || theme?.search?.engine || 'baidu');
    });
    const id = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, []);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const url = resolveUrl(q, { engines, engine });
    if (url) location.href = url;
  };

  const open = (url: string) => {
    location.href = url;
  };

  return (
    <div className={s.root}>
      <div className={s.inner}>
        <h1 className={s.title}>今天想去哪儿逛逛？</h1>

        <form onSubmit={onSubmit}>
          <Input
            ref={inputRef}
            className={s.search}
            size="large"
            appearance="outline"
            value={q}
            onChange={(_e, data) => setQ(data.value)}
            placeholder="搜点什么，或者输个网址"
            autoComplete="off"
            spellCheck={false}
            contentBefore={
              <span className={s.searchIcon}>
                <UiIcon icon="fluent:search-20-regular" width={18} height={18} />
              </span>
            }
          />
        </form>

        <div className={s.grid}>
          {SHORTCUTS.map((item) => (
            <button
              key={item.name}
              type="button"
              className={s.tile}
              title={item.name}
              onClick={() => open(item.url)}
            >
              <span
                className={s.ico}
                style={{
                  background: `linear-gradient(160deg, ${palette(item.name)} 0%, rgba(255,255,255,.35) 160%)`,
                }}
              >
                {letterOf(item.name)}
              </span>
              <span className={s.lbl}>{item.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
