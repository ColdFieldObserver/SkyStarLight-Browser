import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  Button,
  Input,
  Select,
  Switch,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components';
import { apiGet, apiPost } from '@/api';
import {
  Card,
  Grow,
  Meta,
  Name,
  Note,
  PageHead,
  PageRoot,
  Row,
  Section,
  Wrap,
  Code,
} from '@/components/Page';
import { UiIcon } from '@/icons/UiIcon';
import AboutView from './AboutView';
import EnginesView from './EnginesView';
import PasswordsView from './PasswordsView';
import PrivacyView from './PrivacyView';
import ShortcutsView from './ShortcutsView';
import ThemeView from './ThemeView';
import type { Settings, SyncStatus } from '@shared/types';
import { APP_NAME } from '@shared/constants';

// ==== 设置体系：左侧侧边栏 + 前端 Router，所有设置项都在 starfield://settings/[page] 下切换 ====

const NAV = [
  {
    to: '/',
    icon: 'fluent:settings-20-regular',
    title: '常规',
    desc: '主页、书签栏与休眠',
  },
  {
    to: '/theme',
    icon: 'fluent:color-20-regular',
    title: '主题与外观',
    desc: '深浅模式、主色与标签栏',
  },
  {
    to: '/engines',
    icon: 'fluent:search-20-regular',
    title: '搜索引擎',
    desc: '改模板、加引擎、设默认',
  },
  {
    to: '/passwords',
    icon: 'fluent:lock-closed-20-regular',
    title: '密码与自动填充',
    desc: '本地加密密码库',
  },
  {
    to: '/privacy',
    icon: 'fluent:shield-checkmark-20-regular',
    title: '隐私与安全',
    desc: '清数据、站点权限规则',
  },
  {
    to: '/shortcuts',
    icon: 'fluent:keyboard-20-regular',
    title: '快捷键',
    desc: '全部键位一览',
  },
  {
    to: '/about',
    icon: 'fluent:info-20-regular',
    title: `关于 ${APP_NAME}`,
    desc: '版本信息、检查更新',
  },
];

const SLEEP_OPTIONS = [
  { label: '1 分钟', value: '1' },
  { label: '5 分钟', value: '5' },
  { label: '15 分钟', value: '15' },
  { label: '30 分钟', value: '30' },
  { label: '从不休眠', value: '0' },
];

const useStyles = makeStyles({
  layout: {
    display: 'flex',
    height: '100%',
    minHeight: 0,
    backgroundColor: tokens.colorNeutralBackground3,
    '@media (max-width: 720px)': { flexDirection: 'column' },
  },
  sidebar: {
    flex: '0 0 232px',
    width: '232px',
    height: '100%',
    overflowY: 'auto',
    padding: '22px 12px',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    boxSizing: 'border-box',
    '@media (max-width: 720px)': {
      flex: '0 0 auto',
      width: '100%',
      height: 'auto',
      maxHeight: '132px',
      overflowX: 'auto',
      overflowY: 'hidden',
      display: 'flex',
      alignItems: 'center',
      gap: '4px',
      padding: '10px 12px',
      borderRight: 'none',
      borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    },
  },
  brand: {
    padding: '0 10px 16px',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
    '@media (max-width: 720px)': { display: 'none' },
  },
  navLink: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    minHeight: '42px',
    padding: '7px 10px 7px 12px',
    marginBottom: '2px',
    borderRadius: tokens.borderRadiusMedium,
    color: tokens.colorNeutralForeground2,
    textDecoration: 'none',
    transitionProperty: 'background-color, color',
    transitionDuration: '120ms',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      color: tokens.colorNeutralForeground1,
    },
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '2px',
      outlineColor: tokens.colorStrokeFocus2,
      outlineOffset: '-2px',
    },
    '@media (max-width: 720px)': {
      flex: '0 0 auto',
      marginBottom: 0,
      minHeight: '34px',
      padding: '6px 10px',
    },
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0ms' },
  },
  // Win11 Fluent NavigationView 选中态：左侧 3px 垂直强调色条 + 选中图标着色
  navActive: {
    backgroundColor: tokens.colorNeutralBackground1Selected,
    color: tokens.colorNeutralForeground1Selected,
    '::before': {
      content: '""',
      position: 'absolute',
      left: 0,
      top: '7px',
      bottom: '7px',
      width: '3px',
      borderRadius: '2px',
      backgroundColor: tokens.colorBrandStroke1,
    },
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Selected,
      color: tokens.colorNeutralForeground1Selected,
    },
    '@media (max-width: 720px)': {
      '::before': {
        left: '10px',
        right: '10px',
        top: 'auto',
        bottom: 0,
        width: 'auto',
        height: '3px',
        borderRadius: '2px 2px 0 0',
      },
    },
  },
  navIcon: {
    flex: '0 0 20px',
    display: 'grid',
    placeItems: 'center',
  },
  navActiveIcon: {
    color: tokens.colorBrandForeground1,
  },
  navActiveTitle: {
    fontWeight: 600,
  },
  navText: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1px',
    minWidth: 0,
  },
  navTitle: {
    fontSize: '13px',
    lineHeight: '18px',
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  navDesc: {
    fontSize: '11px',
    lineHeight: '15px',
    color: tokens.colorNeutralForeground3,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    '@media (max-width: 720px)': { display: 'none' },
  },
  main: {
    flex: '1 1 auto',
    minWidth: 0,
    height: '100%',
    overflow: 'hidden',
  },
  homepageField: { width: '240px' },
  sleepField: { width: '130px' },
  accountField: { width: '150px' },
});

function Sidebar() {
  const s = useStyles();
  const { pathname } = useLocation();
  return (
    <aside className={s.sidebar} aria-label="设置导航">
      <div className={s.brand}>设置</div>
      {NAV.map((item) => {
        const active = pathname === item.to;
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            className={mergeClasses(s.navLink, active && s.navActive)}
          >
            <span className={mergeClasses(s.navIcon, active && s.navActiveIcon)}>
              <UiIcon icon={item.icon} width={20} height={20} />
            </span>
            <span className={s.navText}>
              <span className={mergeClasses(s.navTitle, active && s.navActiveTitle)}>
                {item.title}
              </span>
              <span className={s.navDesc}>{item.desc}</span>
            </span>
          </Link>
        );
      })}
    </aside>
  );
}

function GeneralSettings() {
  const s = useStyles();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [sync, setSync] = useState<SyncStatus | null>(null);
  const [sleepMinutes, setSleepMinutes] = useState('5');
  const [accInput, setAccInput] = useState('');
  const [saved, setSaved] = useState(false);

  const patch = (p: Partial<Settings>) => {
    setSettings((cur) => (cur ? { ...cur, ...p } : cur));
  };

  const loadAccount = async () => {
    try {
      setSync(await apiGet<SyncStatus>('sync/status'));
    } catch {
      setSync(null);
    }
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const st = await apiGet<Settings>('settings');
        if (!alive) return;
        setSettings(st);
        setSleepMinutes(String(st.sleepMinutes === 0 ? 0 : st.sleepMinutes || 5));
      } catch {
        /* 读不到设置就保持空态 */
      }
      await loadAccount();
    })();
    return () => {
      alive = false;
    };
  }, []);

  const save = async () => {
    if (!settings) return;
    await apiPost('settings/set', {
      homepage: (settings.homepage || '').trim() || 'starfield://newtab',
      showBookmarksBar: !!settings.showBookmarksBar,
      enableExtensions: !!settings.enableExtensions,
      restoreTabs: !!settings.restoreTabs,
      sleepTabs: !!settings.sleepTabs,
      sleepMinutes: Number(sleepMinutes),
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1200);
  };

  const login = async () => {
    const name = accInput.trim();
    if (!name) return;
    const res = await apiPost<{ ok: boolean }>('sync/login', { name });
    if (res && res.ok) await loadAccount();
  };

  const logout = async () => {
    await apiPost('sync/logout', {});
    await loadAccount();
  };

  if (!settings) {
    return (
      <PageRoot>
        <Wrap>
          <PageHead title="常规" hint="读取中…" />
        </Wrap>
      </PageRoot>
    );
  }

  return (
    <PageRoot>
      <Wrap>
        <PageHead title="常规" hint="主页、书签栏、扩展与标签休眠" />

        <Section title="基础">
          <Card>
            <Row>
              <Grow>
                <Name>主页</Name>
                <Meta>点主页按钮、开新窗口时打开</Meta>
              </Grow>
              <Input
                className={s.homepageField}
                size="small"
                value={settings.homepage || ''}
                spellCheck={false}
                onChange={(_e, d) => patch({ homepage: d.value })}
              />
            </Row>
            <Row>
              <Grow>
                <Name>显示书签栏</Name>
                <Meta>Ctrl+Shift+B 也可以切换</Meta>
              </Grow>
              <Switch
                checked={!!settings.showBookmarksBar}
                onChange={(_e, d) => patch({ showBookmarksBar: d.checked })}
              />
            </Row>
            <Row>
              <Grow>
                <Name>启用扩展</Name>
                <Meta>下次启动时加载 userData/extensions 里的扩展</Meta>
              </Grow>
              <Switch
                checked={!!settings.enableExtensions}
                onChange={(_e, d) => patch({ enableExtensions: d.checked })}
              />
            </Row>
            <Row>
              <Grow>
                <Name>恢复上次的标签页</Name>
                <Meta>关掉窗口前开着什么，下次就还开着</Meta>
              </Grow>
              <Switch
                checked={!!settings.restoreTabs}
                onChange={(_e, d) => patch({ restoreTabs: d.checked })}
              />
            </Row>
          </Card>
        </Section>

        <Section title="省电">
          <Card>
            <Row>
              <Grow>
                <Name>标签自动休眠</Name>
                <Meta>非活动标签待够时间就卸掉渲染进程，切回来自动重新加载</Meta>
              </Grow>
              <Switch
                checked={!!settings.sleepTabs}
                onChange={(_e, d) => patch({ sleepTabs: d.checked })}
              />
            </Row>
            <Row>
              <Grow>
                <Name>休眠等待时间</Name>
                <Meta>播着声音的标签不会休眠</Meta>
              </Grow>
              <Select
                className={s.sleepField}
                size="small"
                value={sleepMinutes}
                onChange={(e) => setSleepMinutes(e.target.value)}
              >
                {SLEEP_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </Row>
          </Card>
        </Section>

        <Section title="账户与同步">
          <Card>
            <Row>
              <Grow>
                <Name>{sync?.user ? sync.user.name : '未登录'}</Name>
                <Meta>
                  {sync?.note ||
                    (sync?.cloud ? '云同步' : '本机账户：数据只存在这台电脑，云同步未开启')}
                </Meta>
              </Grow>
              {!sync?.user ? (
                <>
                  <Input
                    className={s.accountField}
                    size="small"
                    placeholder="起个昵称"
                    value={accInput}
                    onChange={(_e, d) => setAccInput(d.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void login();
                    }}
                  />
                  <Button appearance="secondary" size="small" onClick={() => void login()}>
                    登录
                  </Button>
                </>
              ) : (
                <Button appearance="subtle" size="small" onClick={() => void logout()}>
                  退出
                </Button>
              )}
            </Row>
          </Card>
          <Note spaced>
            现在是 <b>LocalSync</b>
            ：昵称、书签同步逻辑都在本机跑，接口形状和云端一模一样。以后要换成 Cloudflare
            Workers，只需在 <Code>src/main/sync/</Code> 里换上 CloudSync 实现，不用动界面。
          </Note>
        </Section>

        <Section title="保存">
          <Card>
            <Row>
              <Grow>
                <Meta>主页、书签栏、扩展、恢复标签页和休眠策略</Meta>
              </Grow>
              <Button appearance="primary" onClick={() => void save()}>
                {saved ? '已保存' : '保存设置'}
              </Button>
            </Row>
          </Card>
        </Section>
      </Wrap>
    </PageRoot>
  );
}

function SettingsLayout() {
  const s = useStyles();
  return (
    <div className={s.layout}>
      <Sidebar />
      <main className={s.main}>
        <Routes>
          <Route path="/" element={<GeneralSettings />} />
          <Route path="/theme" element={<ThemeView />} />
          <Route path="/engines" element={<EnginesView />} />
          <Route path="/passwords" element={<PasswordsView />} />
          <Route path="/privacy" element={<PrivacyView />} />
          <Route path="/shortcuts" element={<ShortcutsView />} />
          <Route path="/about" element={<AboutView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function SettingsView() {
  return (
    <BrowserRouter>
      <SettingsLayout />
    </BrowserRouter>
  );
}
