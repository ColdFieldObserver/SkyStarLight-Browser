import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Checkbox, makeStyles, tokens } from '@fluentui/react-components';
import { apiGet, apiPost } from '@/api';
import { confirmDialog } from '@/dialog';
import { fmtDay, fmtSize, fmtTime, letterOf } from '@/format';
import {
  Actions,
  Card,
  Crumb,
  Empty,
  Grid3,
  Grow,
  LetterIco,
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
import type { PermissionLogItem, PrivacyStats } from '@shared/types';

// ==== 隐私与安全：数据概览、清理、站点权限规则、权限请求日志 ====

const PERM_CN: Record<string, string> = {
  media: '摄像头 / 麦克风',
  geolocation: '定位',
  notifications: '通知',
  midi: 'MIDI',
  midiSysex: 'MIDI 系统专用',
  pointerLock: '指针锁定',
  fullscreen: '全屏',
  openExternal: '打开外部应用',
  clipboardRead: '读取剪贴板',
  'clipboard-sanitized-write': '写入剪贴板',
  'display-capture': '屏幕共享',
  serial: '串口',
  hid: 'HID 设备',
  usb: 'USB 设备',
  'idle-detection': '空闲检测',
  'accessibility-events': '无障碍事件',
  'window-management': '窗口管理',
  unknown: '未知权限',
};

interface RuleRow {
  origin: string;
  permission: string;
  allowed: boolean;
}

const CHECKS = [
  { key: 'cache', label: '缓存的图片和文件', note: '可释放空间', danger: false },
  { key: 'cookies', label: 'Cookie 与登录状态', note: '会让所有网站退出登录', danger: true },
  { key: 'storage', label: '网站本地数据', note: 'localStorage / IndexedDB', danger: false },
  { key: 'history', label: '浏览历史', note: '书签不受影响', danger: false },
  { key: 'downloads', label: '下载记录', note: '已下载的文件不删', danger: false },
] as const;

const useStyles = makeStyles({
  stat: {
    padding: '14px 16px',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusXLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow2,
    '> b': {
      display: 'block',
      fontSize: '19px',
      lineHeight: '26px',
      fontWeight: 600,
      letterSpacing: '0.4px',
      color: tokens.colorNeutralForeground1,
    },
    '> span': {
      display: 'block',
      marginTop: '3px',
      fontSize: '11.5px',
      color: tokens.colorNeutralForeground3,
    },
  },
  clearActions: { marginTop: '12px' },
});

export default function PrivacyView() {
  const s = useStyles();
  const [stats, setStats] = useState<PrivacyStats>({
    cache: 0,
    history: 0,
    downloads: 0,
    vault: { exists: false, unlocked: false, count: 0, encrypted: false },
  });
  const [rules, setRules] = useState<Record<string, Record<string, boolean>>>({});
  const [log, setLog] = useState<PermissionLogItem[]>([]);
  const [checks, setChecks] = useState<Record<string, boolean>>({
    cache: true,
    cookies: false,
    storage: false,
    history: false,
    downloads: false,
  });
  const [clearLabel, setClearLabel] = useState('立即清除');
  const timer = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [st, p] = await Promise.all([
        apiGet<PrivacyStats>('privacy/stats'),
        apiGet<{
          allowed: string[];
          log: PermissionLogItem[];
          rules: Record<string, Record<string, boolean>>;
        }>('privacy/permissions'),
      ]);
      setStats(st);
      setRules(p.rules || {});
      setLog(p.log || []);
    } catch {
      /* 刷新失败保留旧数据 */
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [load]);

  const ruleRows = useMemo<RuleRow[]>(() => {
    const out: RuleRow[] = [];
    for (const origin of Object.keys(rules)) {
      const perms = rules[origin] || {};
      for (const permission of Object.keys(perms)) {
        out.push({ origin, permission, allowed: perms[permission] });
      }
    }
    return out;
  }, [rules]);

  const flip = async (row: RuleRow) => {
    await apiPost('privacy/rule', {
      origin: row.origin,
      permission: row.permission,
      allowed: !row.allowed,
    });
    await load();
  };

  const removeRule = async (row: RuleRow) => {
    await apiPost('privacy/rule', {
      origin: row.origin,
      permission: row.permission,
      allowed: null,
    });
    await load();
  };

  const clearData = async () => {
    const kinds = Object.keys(checks).filter((k) => checks[k]);
    if (!kinds.length) return;
    if (kinds.includes('cookies')) {
      const ok = await confirmDialog('清 Cookie 会让所有网站退出登录，继续？', '清除浏览数据');
      if (!ok) return;
    }
    const res = await apiPost<{ done: string[] }>('privacy/clear', { kinds });
    setClearLabel('已清除 ' + (res.done || []).length + ' 项');
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setClearLabel('立即清除'), 1400);
    await load();
  };

  return (
    <PageRoot>
      <Wrap>
        <Crumb label="隐私与安全" />
        <PageHead title="隐私与安全" hint="谁想用摄像头、麦克风、位置，都要过这一关">
          <Button appearance="secondary" onClick={() => void load()}>
            刷新
          </Button>
        </PageHead>

        <Section title="概览">
          <Grid3>
            <div className={s.stat}>
              <b>{fmtSize(stats.cache)}</b>
              <span>缓存占用</span>
            </div>
            <div className={s.stat}>
              <b>{stats.history}</b>
              <span>历史记录</span>
            </div>
            <div className={s.stat}>
              <b>{stats.downloads}</b>
              <span>下载记录</span>
            </div>
          </Grid3>
        </Section>

        <Section title="清除浏览数据">
          <Card>
            {CHECKS.map((c) => (
              <Row key={c.key}>
                <Checkbox
                  checked={!!checks[c.key]}
                  onChange={(_e, d) => setChecks((cur) => ({ ...cur, [c.key]: !!d.checked }))}
                  label={c.label}
                />
                <Grow />
                <Tag tone={c.danger ? 'no' : undefined}>
                  {c.key === 'cache' ? fmtSize(stats.cache) : c.note}
                </Tag>
              </Row>
            ))}
          </Card>
          <div className={s.clearActions}>
            <Actions flush>
              <Button appearance="primary" onClick={() => void clearData()}>
                {clearLabel}
              </Button>
            </Actions>
          </div>
        </Section>

        <Section title="站点权限规则">
          <Note>
            默认放行的只有：全屏、指针锁定、剪贴板写入、无障碍事件。摄像头、麦克风、定位、通知、MIDI、串口等一律拒绝。
            下面可以给具体站点单独放行或封禁，优先于默认值。
          </Note>
          <Card>
            {!ruleRows.length ? <Empty>还没有自定义规则，全部走默认</Empty> : null}
            {ruleRows.map((row) => (
              <Row key={row.origin + row.permission}>
                <LetterIco text={letterOf(row.origin.replace(/^https?:\/\//, ''))} />
                <Grow>
                  <Name>{row.origin}</Name>
                  <Meta>{PERM_CN[row.permission] || row.permission}</Meta>
                </Grow>
                <Tag tone={row.allowed ? 'ok' : 'no'}>{row.allowed ? '放行' : '拒绝'}</Tag>
                <Button appearance="secondary" size="small" onClick={() => void flip(row)}>
                  改为{row.allowed ? '拒绝' : '放行'}
                </Button>
                <Button appearance="subtle" size="small" onClick={() => void removeRule(row)}>
                  删除
                </Button>
              </Row>
            ))}
          </Card>
        </Section>

        <Section title="最近的权限请求">
          <Card>
            {!log.length ? <Empty>还没有网站申请过权限</Empty> : null}
            {log.map((it, i) => (
              <Row key={i}>
                <LetterIco text={letterOf(it.origin.replace(/^https?:\/\//, ''))} />
                <Grow>
                  <Name>{PERM_CN[it.permission] || it.permission}</Name>
                  <Meta>
                    {it.origin} · {fmtDay(it.at)} {fmtTime(it.at)}
                  </Meta>
                </Grow>
                <Tag tone={it.allowed ? 'ok' : 'no'}>{it.allowed ? '已允许' : '已拒绝'}</Tag>
              </Row>
            ))}
          </Card>
        </Section>
      </Wrap>
    </PageRoot>
  );
}
