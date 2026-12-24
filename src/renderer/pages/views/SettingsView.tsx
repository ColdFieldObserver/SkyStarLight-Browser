import { useEffect, useState } from 'react';
import { Button, Input, Select, Switch, makeStyles, tokens } from '@fluentui/react-components';
import { apiGet, apiPost } from '@/api';
import {
  Card,
  Grow,
  IconTile,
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
import type { AboutInfo, Settings, SyncStatus } from '@shared/types';
import { APP_NAME } from '@shared/constants';

// ==== 设置总览：功能入口 + 常用开关 ====

const NAV = [
  {
    go: 'theme',
    icon: 'fluent:color-20-regular',
    title: '主题与外观',
    desc: '深浅模式，跟随系统或手动指定',
  },
  {
    go: 'engines',
    icon: 'fluent:search-20-regular',
    title: '搜索引擎',
    desc: '改模板、加引擎、设默认',
  },
  {
    go: 'passwords',
    icon: 'fluent:lock-closed-20-regular',
    title: '密码与自动填充',
    desc: '本地加密密码库',
  },
  {
    go: 'privacy',
    icon: 'fluent:shield-checkmark-20-regular',
    title: '隐私与安全',
    desc: '清数据、站点权限规则',
  },
  {
    go: 'shortcuts',
    icon: 'fluent:keyboard-20-regular',
    title: '快捷键',
    desc: '全部键位一览',
  },
  {
    go: 'about',
    icon: 'fluent:info-20-regular',
    title: `关于 ${APP_NAME}`,
    desc: '版本信息、检查更新',
    ver: true,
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
  navGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '10px',
    '@media (max-width: 720px)': {
      gridTemplateColumns: 'repeat(2, 1fr)',
    },
  },
  ncard: {
    appearance: 'none',
    fontFamily: 'inherit',
    textAlign: 'left',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 14px',
    borderRadius: tokens.borderRadiusXLarge,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow2,
    color: tokens.colorNeutralForeground1,
    cursor: 'pointer',
    transitionProperty: 'background-color, border-color',
    transitionDuration: '120ms',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      border: `1px solid ${tokens.colorNeutralStroke1Hover}`,
    },
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '2px',
      outlineColor: tokens.colorStrokeFocus2,
      outlineOffset: '2px',
    },
  },
  ntxt: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minWidth: 0,
    '> b': {
      fontSize: '13.5px',
      lineHeight: '18px',
      fontWeight: 600,
      color: tokens.colorNeutralForeground1,
    },
    '> span': {
      fontSize: '11.5px',
      lineHeight: '16px',
      color: tokens.colorNeutralForeground3,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
  },
  homepageField: { width: '240px' },
  sleepField: { width: '130px' },
  accountField: { width: '150px' },
});

export default function SettingsView() {
  const s = useStyles();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [about, setAbout] = useState<AboutInfo | null>(null);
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
        const [st, ab] = await Promise.all([
          apiGet<Settings>('settings'),
          apiGet<AboutInfo>('about'),
        ]);
        if (!alive) return;
        setSettings(st);
        setAbout(ab);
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

  const go = (name: string) => {
    location.href = 'skystar://' + name + '/';
  };

  const save = async () => {
    if (!settings) return;
    await apiPost('settings/set', {
      homepage: (settings.homepage || '').trim() || 'skystar://newtab',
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
          <PageHead title="设置" hint="读取中…" />
        </Wrap>
      </PageRoot>
    );
  }

  return (
    <PageRoot>
      <Wrap>
        <PageHead title="设置" hint="常用开关放在这一页，其余的点进去改" />

        <Section title="功能入口">
          <div className={s.navGrid}>
            {NAV.map((card) => (
              <button key={card.go} type="button" className={s.ncard} onClick={() => go(card.go)}>
                <IconTile icon={card.icon} />
                <span className={s.ntxt}>
                  <b>{card.title}</b>
                  <span>
                    {card.ver
                      ? `版本 ${about?.app || '-'} · Electron ${about?.electron || '-'}`
                      : card.desc}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </Section>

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
