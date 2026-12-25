import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Input,
  ProgressBar,
  Slider,
  Tooltip,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components';
import { UiIcon } from '@/icons/UiIcon';
import { apiGet, apiPost } from '@/api';
import { useAppTheme } from '@/theme';
import { Card, Grow, Meta, Name, PageHead, PageRoot, Section, Tag, Wrap } from '@/components/Page';
import {
  ACCENT_PRESETS,
  isHexColor,
  normalizeAccent,
  normalizeAppearanceMode,
} from '@shared/appearance';
import {
  DEFAULT_TAB_LAYOUT,
  SIDEBAR_DEFAULT,
  SIDEBAR_MAX,
  SIDEBAR_MIN,
  normalizeSidebarWidth,
  normalizeTabLayout,
} from '@shared/layout';
import type { AppearanceMode, Settings, TabLayout, Theme } from '@shared/types';

// ==== 主题与外观：深浅模式、强调色（只改品牌色）与标签栏布局，改动即时生效并自动保存 ====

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

const LAYOUT_OPTIONS: { value: TabLayout; label: string; desc: string; icon: string }[] = [
  {
    value: 'horizontal',
    label: '横向（顶部）',
    desc: '标签排在标题栏里，内容区占满宽度',
    icon: 'fluent:window-20-regular',
  },
  {
    value: 'vertical',
    label: '纵向（左侧）',
    desc: '左侧一整条侧栏，能塞下很多标签',
    icon: 'fluent:panel-left-20-regular',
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
  optGrid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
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

  // 主色调色板
  paletteRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    padding: '12px 16px',
    boxShadow: `inset 0 -1px 0 ${tokens.colorNeutralStroke3}`,
  },
  palette: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '6px',
  },
  swatchBtn: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    border: 0,
    width: '34px',
    height: '34px',
    display: 'grid',
    placeItems: 'center',
    backgroundColor: 'transparent',
    borderRadius: tokens.borderRadiusCircular,
    cursor: 'pointer',
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '2px',
      outlineColor: tokens.colorStrokeFocus2,
      outlineOffset: '1px',
    },
  },
  swatch: {
    width: '24px',
    height: '24px',
    borderRadius: tokens.borderRadiusCircular,
    boxShadow: `inset 0 0 0 1px ${tokens.colorNeutralStroke1}`,
    boxSizing: 'border-box',
    transitionProperty: 'box-shadow',
    transitionDuration: '120ms',
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0ms' },
  },
  // 选中环用中性色双层留白，任何强调色上都能看清
  swatchOn: {
    boxShadow: `inset 0 0 0 1px ${tokens.colorNeutralStroke1}, 0 0 0 2px ${tokens.colorNeutralBackground1}, 0 0 0 4px ${tokens.colorNeutralForeground1}`,
  },
  customRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px',
    padding: '12px 16px',
  },
  colorInput: {
    width: '32px',
    height: '32px',
    flex: '0 0 32px',
    padding: 0,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    cursor: 'pointer',
  },
  hexInput: { width: '108px', fontFamily: "'Cascadia Mono', Consolas, monospace" },
  // 纵向标签栏的宽度调节
  sliderRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    padding: '12px 16px',
    borderTop: `1px solid ${tokens.colorNeutralStroke3}`,
    flexWrap: 'wrap',
  },
  widthSlider: { width: '220px', flex: '0 1 220px' },
  sliderValue: {
    minWidth: '48px',
    textAlign: 'right',
    fontSize: '12px',
    color: tokens.colorNeutralForeground3,
    fontVariantNumeric: 'tabular-nums',
  },
});

export default function ThemeView() {
  const s = useStyles();
  const { theme, scheme } = useAppTheme();
  const [mode, setMode] = useState<AppearanceMode>('system');
  const [hexDraft, setHexDraft] = useState(() => normalizeAccent(null).toUpperCase());
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const statusTimer = useRef<number | null>(null);
  const accentSeq = useRef(0);

  // 标签栏布局存在 settings（不属于主题文件），通过 settings/set 即时驱动外壳
  const [tabLayout, setTabLayout] = useState<TabLayout>(DEFAULT_TAB_LAYOUT);
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT);
  const layoutTimer = useRef<number | null>(null);
  const pendingLayout = useRef<Partial<Settings>>({});

  const accent = normalizeAccent(theme?.appearance?.accent);

  const flushLayoutPatch = () => {
    if (layoutTimer.current !== null) {
      window.clearTimeout(layoutTimer.current);
      layoutTimer.current = null;
    }
    const patch = pendingLayout.current;
    pendingLayout.current = {};
    if (Object.keys(patch).length) void apiPost('settings/set', patch).catch(() => {});
  };

  useEffect(() => {
    setMode(normalizeAppearanceMode(theme?.appearance?.mode));
    setHexDraft(normalizeAccent(theme?.appearance?.accent).toUpperCase());
  }, [theme]);

  useEffect(() => {
    let alive = true;
    apiGet<Settings>('settings')
      .then((st) => {
        if (!alive) return;
        setTabLayout(normalizeTabLayout(st.tabLayout));
        setSidebarWidth(normalizeSidebarWidth(st.sidebarWidth));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (statusTimer.current !== null) window.clearTimeout(statusTimer.current);
      flushLayoutPatch();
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

  const applyAccent = async (raw: string) => {
    const next = normalizeAccent(raw);
    setHexDraft(next.toUpperCase());
    if (next === accent) return;
    const seq = ++accentSeq.current;
    try {
      await apiPost<Theme>('theme/set', { appearance: { accent: next } });
      if (seq === accentSeq.current) say('已保存');
    } catch {
      if (seq === accentSeq.current) {
        setHexDraft(accent.toUpperCase());
        say('保存失败，请再试一次');
      }
    }
  };

  const applyHexDraft = () => {
    if (isHexColor(hexDraft)) void applyAccent(hexDraft);
    else setHexDraft(accent.toUpperCase());
  };

  const chooseLayout = async (next: TabLayout) => {
    if (next === tabLayout || busy) return;
    const prev = tabLayout;
    setTabLayout(next);
    setBusy(true);
    try {
      await apiPost('settings/set', { tabLayout: next });
      say('已保存');
    } catch {
      setTabLayout(prev);
      say('保存失败，请再试一次');
    } finally {
      setBusy(false);
    }
  };

  const changeSidebarWidth = (raw: number) => {
    const next = normalizeSidebarWidth(raw);
    if (next === sidebarWidth) return;
    setSidebarWidth(next);
    pendingLayout.current = { ...pendingLayout.current, sidebarWidth: next };
    if (layoutTimer.current !== null) window.clearTimeout(layoutTimer.current);
    layoutTimer.current = window.setTimeout(() => {
      layoutTimer.current = null;
      const patch = pendingLayout.current;
      pendingLayout.current = {};
      if (Object.keys(patch).length) void apiPost('settings/set', patch).catch(() => {});
    }, 120);
  };

  const reset = async () => {
    if (busy) return;
    setBusy(true);
    // 取消可能还在防抖中的宽度写入，避免恢复默认后被旧值覆盖
    if (layoutTimer.current !== null) {
      window.clearTimeout(layoutTimer.current);
      layoutTimer.current = null;
    }
    pendingLayout.current = {};
    try {
      // 恢复默认同时复位主题（深浅模式 + 强调色）与标签栏布局（横向 + 默认宽度）
      const [next] = await Promise.all([
        apiPost<Theme>('theme/reset', {}),
        apiPost<Settings>('settings/set', {
          tabLayout: DEFAULT_TAB_LAYOUT,
          sidebarWidth: SIDEBAR_DEFAULT,
        }),
      ]);
      accentSeq.current++;
      setMode(normalizeAppearanceMode(next?.appearance?.mode));
      setHexDraft(normalizeAccent(next?.appearance?.accent).toUpperCase());
      setTabLayout(DEFAULT_TAB_LAYOUT);
      setSidebarWidth(SIDEBAR_DEFAULT);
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
        <PageHead
          title="主题与外观"
          hint="深浅模式、主色与标签栏的改动会立即生效并自动保存，外壳和内部页面一起变"
        >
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

        <Section title="主色">
          <Card>
            <div className={s.paletteRow}>
              <Grow>
                <Name>强调色</Name>
                <Meta>
                  只改强调色：主按钮、选中条、进度条与焦点框等品牌色跟着变，背景与文字仍是 Fluent
                  中性色
                </Meta>
              </Grow>
              <div className={s.palette} role="radiogroup" aria-label="主色调色板">
                {ACCENT_PRESETS.map((c) => {
                  const on = accent === c.value;
                  return (
                    <Tooltip
                      key={c.value}
                      content={`${c.label} · ${c.value.toUpperCase()}`}
                      relationship="label"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={`${c.label} ${c.value.toUpperCase()}`}
                        className={s.swatchBtn}
                        onClick={() => void applyAccent(c.value)}
                      >
                        <span
                          className={mergeClasses(s.swatch, on ? s.swatchOn : undefined)}
                          style={{ backgroundColor: c.value }}
                        />
                      </button>
                    </Tooltip>
                  );
                })}
              </div>
            </div>
            <div className={s.customRow}>
              <Grow>
                <Name>自定义取色</Name>
                <Meta>用取色器选色，或输入十六进制色值后按回车；当前 {accent.toUpperCase()}</Meta>
              </Grow>
              <input
                type="color"
                className={s.colorInput}
                value={accent}
                aria-label="自定义强调色"
                onChange={(e) => void applyAccent(e.target.value)}
              />
              <Input
                className={s.hexInput}
                size="small"
                value={hexDraft}
                maxLength={7}
                spellCheck={false}
                aria-label="强调色十六进制"
                onChange={(_e, d) => setHexDraft(d.value)}
                onBlur={applyHexDraft}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') applyHexDraft();
                }}
              />
              <Button
                appearance="secondary"
                size="small"
                disabled={!isHexColor(hexDraft) || busy}
                onClick={applyHexDraft}
              >
                应用
              </Button>
            </div>
          </Card>
        </Section>

        <Section title="标签栏">
          <Card>
            <div className={s.optGrid2} role="radiogroup" aria-label="标签栏方向">
              {LAYOUT_OPTIONS.map((opt) => {
                const active = tabLayout === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={mergeClasses(s.opt, active ? s.optActive : undefined)}
                    onClick={() => void chooseLayout(opt.value)}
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
            {tabLayout === 'vertical' ? (
              <div className={s.sliderRow}>
                <Grow>
                  <Name>侧栏宽度</Name>
                  <Meta>
                    纵向标签栏占用的左侧宽度，范围 {SIDEBAR_MIN}–{SIDEBAR_MAX}px
                  </Meta>
                </Grow>
                {/* 不传 step：Fluent 对带 step 的滑块会在轨道上叠重复渐变刻度（像梳齿/滚动条），去掉后是干净实线 */}
                <Slider
                  className={s.widthSlider}
                  min={SIDEBAR_MIN}
                  max={SIDEBAR_MAX}
                  value={sidebarWidth}
                  aria-label="侧栏宽度"
                  onChange={(_e, d) => changeSidebarWidth(d.value)}
                />
                <span className={s.sliderValue}>{sidebarWidth}px</span>
              </div>
            ) : null}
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
                <Meta>全部取自 Fluent UI 设计令牌，换深浅模式或主色时一起变</Meta>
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
