import { useEffect, useRef, useState } from 'react';
import { Button, ProgressBar, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { UiIcon } from '@/icons/UiIcon';
import { apiPost } from '@/api';
import { useAppTheme } from '@/theme';
import {
  Card,
  Crumb,
  Grow,
  Meta,
  Name,
  PageHead,
  PageRoot,
  Section,
  Tag,
  Wrap,
} from '@/components/Page';
import { normalizeAppearanceMode } from '@shared/appearance';
import type { AppearanceMode, Theme } from '@shared/types';

// ==== 主题与外观：只保留深浅模式（跟随系统 / 浅色 / 深色），改动即时生效并自动保存 ====

const OPTIONS: { value: AppearanceMode; label: string; desc: string; icon: string }[] = [
  {
    value: 'system',
    label: '跟随系统',
    desc: '随系统的深浅色设置自动切换',
    icon: 'fluent:window-20-regular',
  },
  {
    value: 'light',
    label: '浅色模式',
    desc: '始终使用浅色外观',
    icon: 'fluent:weather-sunny-20-regular',
  },
  {
    value: 'dark',
    label: '深色模式',
    desc: '始终使用深色外观',
    icon: 'fluent:weather-moon-20-regular',
  },
];

const useStyles = makeStyles({
  optGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '10px',
    padding: '14px 16px',
    '@media (max-width: 640px)': {
      gridTemplateColumns: '1fr',
    },
  },
  opt: {
    appearance: 'none',
    fontFamily: 'inherit',
    textAlign: 'left',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 14px',
    borderRadius: tokens.borderRadiusXLarge,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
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
  optActive: {
    border: `1px solid ${tokens.colorBrandStroke1}`,
    backgroundColor: tokens.colorBrandBackground2,
    ':hover': {
      border: `1px solid ${tokens.colorBrandStroke1}`,
      backgroundColor: tokens.colorBrandBackground2,
    },
  },
  optIcon: {
    flex: '0 0 32px',
    width: '32px',
    height: '32px',
    display: 'grid',
    placeItems: 'center',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground2,
  },
  optIconActive: {
    backgroundColor: tokens.colorBrandBackground2Pressed,
    color: tokens.colorBrandForeground1,
  },
  optText: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minWidth: 0,
    '> b': { fontSize: '13.5px', lineHeight: '18px', fontWeight: 600 },
    '> span': { fontSize: '11.5px', lineHeight: '16px', color: tokens.colorNeutralForeground3 },
  },
  check: {
    marginLeft: 'auto',
    flexShrink: 0,
    color: tokens.colorBrandForeground1,
  },
  status: {
    fontSize: '12px',
    lineHeight: '16px',
    color: tokens.colorNeutralForeground3,
    alignSelf: 'center',
  },
  previewRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '16px 18px',
  },
  previewBar: { width: '160px' },
  previewTags: { display: 'flex', gap: '6px', alignItems: 'center' },
});

export default function ThemeView() {
  const s = useStyles();
  const { theme, scheme } = useAppTheme();
  const [mode, setMode] = useState<AppearanceMode>('system');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const statusTimer = useRef<number | null>(null);

  useEffect(() => {
    setMode(normalizeAppearanceMode(theme?.appearance?.mode));
  }, [theme]);

  useEffect(
    () => () => {
      if (statusTimer.current !== null) window.clearTimeout(statusTimer.current);
    },
    [],
  );

  const say = (text: string) => {
    setStatus(text);
    if (statusTimer.current !== null) window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus(''), 1400);
  };

  const choose = async (next: AppearanceMode) => {
    if (next === mode || busy) return;
    setMode(next);
    setBusy(true);
    try {
      await apiPost<Theme>('theme/set', { appearance: { mode: next } });
      say('已保存');
    } catch {
      setMode(normalizeAppearanceMode(theme?.appearance?.mode));
      say('保存失败，请再试一次');
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const next = await apiPost<Theme>('theme/reset', {});
      setMode(normalizeAppearanceMode(next?.appearance?.mode));
      say('已恢复默认');
    } catch {
      say('恢复失败，请再试一次');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageRoot>
      <Wrap>
        <Crumb label="主题与外观" />
        <PageHead title="主题与外观" hint="改动会立即生效并自动保存，外壳和内部页面一起变">
          {status ? <span className={s.status}>{status}</span> : null}
          <Button appearance="secondary" disabled={busy} onClick={() => void reset()}>
            恢复默认
          </Button>
        </PageHead>

        <Section title="外观">
          <Card>
            <div className={s.optGrid} role="radiogroup" aria-label="深浅模式">
              {OPTIONS.map((opt) => {
                const active = mode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={mergeClasses(s.opt, active ? s.optActive : undefined)}
                    onClick={() => void choose(opt.value)}
                  >
                    <span className={mergeClasses(s.optIcon, active ? s.optIconActive : undefined)}>
                      <UiIcon icon={opt.icon} width={20} height={20} />
                    </span>
                    <span className={s.optText}>
                      <b>{opt.label}</b>
                      <span>{opt.desc}</span>
                    </span>
                    {active ? (
                      <span className={s.check}>
                        <UiIcon icon="fluent:checkmark-circle-16-filled" width={16} height={16} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </Card>
        </Section>

        <Section title="当前状态">
          <Card>
            <div className={s.previewRow}>
              <Grow>
                <Name>实际显示：{scheme === 'dark' ? '深色' : '浅色'}</Name>
                <Meta>
                  {mode === 'system'
                    ? '正在跟随系统设置，系统切换深浅色时会自动更新'
                    : '已手动指定，不再随系统变化'}
                </Meta>
              </Grow>
              <div className={s.previewTags}>
                <Tag tone="brand">Fluent UI</Tag>
                <Tag>SkyStarLight Fluent</Tag>
              </div>
            </div>
          </Card>
        </Section>

        <Section title="预览">
          <Card>
            <div className={s.previewRow}>
              <Grow>
                <Name>按钮、进度条和标签</Name>
                <Meta>全部取自 Fluent UI 设计令牌，换深浅模式时一起变</Meta>
              </Grow>
              <ProgressBar className={s.previewBar} value={0.62} />
              <Button appearance="primary">示例按钮</Button>
            </div>
          </Card>
        </Section>
      </Wrap>
    </PageRoot>
  );
}
