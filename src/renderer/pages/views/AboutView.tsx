import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, ProgressBar, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { UiIcon } from '@/icons/UiIcon';
import { apiGet, apiPost } from '@/api';
import { fmtDate, mb } from '@/format';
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
  Tag,
  Wrap,
} from '@/components/Page';
import type { AboutInfo, UpdateCheckResult, UpdateProgress } from '@shared/types';
import { APP_FULL_NAME, APP_NAME, APP_REPO_URL } from '@shared/constants';

// ==== 关于：版本信息、检查更新、下载进度、数据目录 ====

const useStyles = makeStyles({
  brandHead: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
  },
  brandLogo: {
    width: '52px',
    height: '52px',
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow8,
    objectFit: 'contain',
    flexShrink: 0,
  },
  upName: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  upSpin: {
    display: 'inline-flex',
    animationName: {
      from: { transform: 'rotate(0deg)' },
      to: { transform: 'rotate(360deg)' },
    },
    animationDuration: '900ms',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'linear',
    '@media (prefers-reduced-motion: reduce)': {
      animationName: 'none',
    },
  },
  upIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    color: tokens.colorNeutralForeground2,
  },
  upBar: {
    marginTop: '8px',
    width: '100%',
  },
  noteSpaced: { marginTop: '12px' },
  breakAll: { wordBreak: 'break-all' },
  plain: { fontSize: '14px', color: tokens.colorNeutralForeground1 },
});

export default function AboutView() {
  const s = useStyles();
  const navigate = useNavigate();
  const [about, setAbout] = useState<AboutInfo | null>(null);
  const [latest, setLatest] = useState<UpdateCheckResult | null>(null);
  const [upName, setUpName] = useState('还没检查');
  const [upMeta, setUpMeta] = useState('从 GitHub Releases 取最新版本号');
  const [upBarVisible, setUpBarVisible] = useState(false);
  const [upFill, setUpFill] = useState(0);
  const [checkText, setCheckText] = useState('检查更新');
  const [checkAct, setCheckAct] = useState<'' | 'install'>('');
  const [checking, setChecking] = useState(false);
  const polling = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (polling.current !== null) window.clearInterval(polling.current);
    polling.current = null;
  }, []);

  useEffect(() => {
    let alive = true;
    apiGet<AboutInfo>('about')
      .then((a) => {
        if (alive) setAbout(a);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      stopPolling();
    };
  }, [stopPolling]);

  const startDownload = useCallback(async () => {
    const asset = latest?.asset;
    const ver = latest?.latest;
    if (!latest || !asset || !ver) return;
    setCheckAct('');
    setChecking(true);
    setUpName('正在下载 ' + ver + '…');
    setUpMeta('正在挑镜像');
    setUpBarVisible(true);
    setUpFill(0);

    void apiPost('update/download', { url: asset.url, version: ver }).catch(() => undefined);

    let lastPct = -1;
    stopPolling();
    polling.current = window.setInterval(async () => {
      let p: UpdateProgress | null = null;
      try {
        p = await apiGet<UpdateProgress>('update/progress');
      } catch {
        return;
      }
      if (!p) return;
      if (p.status === 'downloading') {
        const total = p.total || asset.size || 0;
        const pct = total ? Math.min(100, Math.round((p.received / total) * 100)) : 0;
        if (pct !== lastPct) {
          lastPct = pct;
          setUpFill(pct);
        }
        setUpMeta(
          (p.mirror || '下载中') +
            ' · ' +
            mb(p.received) +
            (total ? ' / ' + mb(total) + ' · ' + pct + '%' : ''),
        );
      } else if (p.status === 'done') {
        stopPolling();
        setUpFill(100);
        setUpName('下载完成，正在安装…');
        setUpMeta('程序会自己退出，安装完成后重新打开就行');
        await apiPost('update/install', { file: p.file }).catch(() => undefined);
      } else if (p.status === 'error') {
        stopPolling();
        setChecking(false);
        setCheckAct('install');
        setCheckText('重试下载');
        setUpName('下载失败');
        setUpMeta(p.error || '所有镜像都不通');
      }
    }, 600);
  }, [latest, stopPolling]);

  const check = async () => {
    // 已经是「下载并安装」状态就直接走下载，不重复检查
    if (checkAct === 'install' && latest && latest.asset) {
      await startDownload();
      return;
    }
    setChecking(true);
    setCheckAct('');
    setUpName('正在检查…');
    setUpMeta('');
    setUpBarVisible(false);
    try {
      const res = await apiPost<UpdateCheckResult>('update/check', {});
      if (res.ok) {
        setLatest(res);
        const same = res.latest === (res.current || about?.app);
        if (same) {
          setUpName('已经是最新版 ' + res.latest);
          setUpMeta(res.publishedAt ? '发布于 ' + fmtDate(Date.parse(res.publishedAt)) : '');
          setCheckText('检查更新');
        } else if (res.asset) {
          setUpName('发现新版本 ' + res.latest);
          setUpMeta(
            (res.asset.name || '') +
              (res.asset.size ? ' · ' + mb(res.asset.size) : '') +
              ' · 走加速镜像',
          );
          setCheckText('下载并安装');
          setCheckAct('install');
        } else {
          setUpName('发现新版本 ' + res.latest + '，但没找到安装包');
          setUpMeta('可能是 Actions 只产出了 artifact，去仓库的 Release 页面看看');
        }
      } else if (res.reason === 'no-release') {
        setUpName('还没有发布版本');
        setUpMeta('去仓库的 Actions 里跑一次带 tag 的构建就会出 Release');
      } else {
        setUpName('检查失败');
        setUpMeta(
          (res.reason === 'timeout' ? '请求超时' : res.reason) + '，可能是网络连不上 GitHub',
        );
      }
    } catch (e) {
      setUpName('检查失败');
      setUpMeta((e as Error).message || '未知错误');
    } finally {
      setChecking(false);
    }
  };

  const openRepo = () => {
    void apiPost('window/openExternal', {
      url: about?.repo || APP_REPO_URL,
    });
  };

  const openData = () => {
    if (about) void apiPost('window/openFolder', { path: about.userData });
  };

  const upIcon = checking
    ? 'fluent:arrow-sync-16-regular'
    : upName.startsWith('检查失败') || upName.startsWith('下载失败')
      ? 'fluent:error-circle-16-regular'
      : upName.startsWith('已经是最新版') || upName.startsWith('下载完成')
        ? 'fluent:checkmark-circle-16-regular'
        : 'fluent:info-16-regular';

  return (
    <PageRoot>
      <Wrap>
        {about ? (
          <>
            <PageHead
              title={
                <span className={s.brandHead}>
                  <img className={s.brandLogo} src="/asset/brand/ces.png" alt="" />
                  <span>
                    {APP_NAME}
                    <span
                      style={{
                        display: 'block',
                        marginTop: 4,
                        fontSize: 13,
                        lineHeight: '18px',
                        fontWeight: 400,
                        color: tokens.colorNeutralForeground3,
                      }}
                    >
                      {APP_FULL_NAME}
                    </span>
                    <span
                      style={{
                        display: 'block',
                        marginTop: 2,
                        fontSize: 13,
                        lineHeight: '18px',
                        fontWeight: 400,
                        color: tokens.colorNeutralForeground3,
                      }}
                    >
                      版本 {about.app} · {about.platform}
                    </span>
                  </span>
                </span>
              }
            >
              <Button appearance="secondary" disabled={checking} onClick={() => void check()}>
                {checkText}
              </Button>
            </PageHead>

            <Section title="运行环境">
              <Card>
                <Row>
                  <Grow>
                    <span className={s.plain}>应用版本</span>
                  </Grow>
                  <Tag>{about.app}</Tag>
                </Row>
                <Row>
                  <Grow>
                    <span className={s.plain}>Electron</span>
                  </Grow>
                  <Tag>{about.electron}</Tag>
                </Row>
                <Row>
                  <Grow>
                    <span className={s.plain}>Chromium</span>
                  </Grow>
                  <Tag>{about.chrome}</Tag>
                </Row>
                <Row>
                  <Grow>
                    <span className={s.plain}>Node</span>
                  </Grow>
                  <Tag>{about.node}</Tag>
                </Row>
                <Row>
                  <Grow>
                    <span className={s.plain}>平台</span>
                  </Grow>
                  <Tag>{about.platform}</Tag>
                </Row>
              </Card>
            </Section>

            <Section title="更新">
              <Card>
                <Row>
                  <Grow>
                    <Name>
                      <span
                        className={mergeClasses(checking ? s.upSpin : s.upIcon)}
                        aria-hidden="true"
                      >
                        <UiIcon icon={upIcon} width={14} height={14} />
                      </span>
                      {upName}
                    </Name>
                    <Meta>{upMeta}</Meta>
                    {upBarVisible ? <ProgressBar className={s.upBar} value={upFill / 100} /> : null}
                  </Grow>
                  <Button appearance="secondary" onClick={openRepo}>
                    打开仓库
                  </Button>
                </Row>
              </Card>
              <Note spaced>
                不做代码签名（Windows 弹蓝色 SmartScreen 提示，点「更多信息 →
                仍要运行」即可）。点「下载并安装」会自动挑最快的加速镜像下载安装包，下完静默覆盖安装，用户数据不丢。
              </Note>
            </Section>

            <Section title="数据">
              <Card>
                <Row>
                  <Grow>
                    <Name>用户数据目录</Name>
                    <Meta className={s.breakAll}>{about.userData}</Meta>
                  </Grow>
                  <Button appearance="secondary" onClick={openData}>
                    打开
                  </Button>
                </Row>
                <Row>
                  <Grow>
                    <Name>浏览数据</Name>
                    <Meta>缓存、Cookie、历史、下载记录</Meta>
                  </Grow>
                  <Button appearance="secondary" onClick={() => navigate('/privacy')}>
                    去清理
                  </Button>
                </Row>
              </Card>
            </Section>

            <Section title="说明">
              <Card>
                <Row>
                  <IconTile icon="fluent:window-20-regular" neutral />
                  <Grow>
                    <Name>内核</Name>
                    <Meta>
                      用的是 Electron 自带的
                      Chromium，没有改一行内核源码，功能、渲染、扩展支持都跟着官方走。
                    </Meta>
                  </Grow>
                </Row>
                <Row>
                  <IconTile icon="fluent:color-20-regular" neutral />
                  <Grow>
                    <Name>风格</Name>
                    <Meta>
                      外壳用 React + Fluent UI v9 自绘，图标来自 Iconify 的 Fluent UI System
                      Icons，深浅两套设计令牌统一驱动外观。
                    </Meta>
                  </Grow>
                </Row>
              </Card>
            </Section>
          </>
        ) : null}
      </Wrap>
    </PageRoot>
  );
}
