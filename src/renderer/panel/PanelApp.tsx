import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { AppThemeProvider } from '@/theme';
import { UiIcon } from '@/icons/UiIcon';
import type { PanelPayload } from '@shared/types';

// ==== 自绘菜单面板：与 main/panel.ts 的 ROW_H=30 / SEP_H=11 / PAD_V=12 / PAD=8 对齐 ====

// 主进程菜单项仍用 /icon/<用途> 传图标名，这里映射到本地 Fluent UI System Icons
const MENU_ICONS: Record<string, string> = {
  '/icon/reload': 'fluent:arrow-clockwise-16-regular',
  '/icon/copy': 'fluent:copy-16-regular',
  '/icon/close': 'fluent:dismiss-16-regular',
  '/icon/external': 'fluent:arrow-up-right-16-regular',
  '/icon/download': 'fluent:arrow-download-16-regular',
  '/icon/globe': 'fluent:globe-16-regular',
  '/icon/search': 'fluent:search-16-regular',
  '/icon/print': 'fluent:print-16-regular',
  '/icon/terminal': 'fluent:code-16-regular',
  '/icon/code': 'fluent:code-16-regular',
  '/icon/newtab': 'fluent:add-16-regular',
  '/icon/private': 'fluent:inprivate-account-16-regular',
  '/icon/history': 'fluent:history-16-regular',
  '/icon/star': 'fluent:star-16-regular',
  '/icon/extension': 'fluent:puzzle-cube-16-regular',
  '/icon/lock': 'fluent:lock-closed-16-regular',
  '/icon/clean': 'fluent:broom-16-regular',
  '/icon/settings': 'fluent:settings-16-regular',
  '/icon/palette': 'fluent:color-16-regular',
  '/icon/keyboard': 'fluent:keyboard-16-regular',
  '/icon/info': 'fluent:info-16-regular',
};

function isRemoteIcon(src?: string | null): boolean {
  return !!src && !src.startsWith('/icon/') && !src.startsWith('fluent:');
}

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
    top: '8px',
    left: '8px',
    padding: '6px 0',
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    overflow: 'hidden',
    boxSizing: 'border-box',
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    height: '30px',
    padding: '0 12px',
    fontSize: '13px',
    lineHeight: '18px',
    color: tokens.colorNeutralForeground1,
    cursor: 'default',
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
  },
  itemActive: {
    backgroundColor: tokens.colorNeutralBackground1Hover,
  },
  danger: {
    color: tokens.colorPaletteRedForeground1,
    ':hover': { backgroundColor: tokens.colorPaletteRedBackground1 },
  },
  dangerActive: {
    backgroundColor: tokens.colorPaletteRedBackground1,
  },
  disabled: {
    color: tokens.colorNeutralForegroundDisabled,
    ':hover': { backgroundColor: 'transparent' },
  },
  slot: {
    flex: '0 0 16px',
    width: '16px',
    height: '16px',
    display: 'grid',
    placeItems: 'center',
    color: tokens.colorNeutralForeground2,
  },
  slotImg: {
    width: '15px',
    height: '15px',
    objectFit: 'contain',
  },
  label: {
    flex: '1 1 auto',
    minWidth: 0,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
  },
  accel: {
    flexShrink: 0,
    fontSize: '11px',
    color: tokens.colorNeutralForeground3,
    letterSpacing: '0.2px',
  },
  sep: {
    height: '1px',
    margin: '5px 0',
    backgroundColor: tokens.colorNeutralStroke2,
  },
});

function iconName(src?: string | null): string | null {
  if (!src) return null;
  if (src.startsWith('fluent:')) return src;
  if (src.startsWith('/icon/')) return MENU_ICONS[src] || 'fluent:globe-16-regular';
  return null;
}

function PanelInner({ payload }: { payload: PanelPayload }) {
  const s = useStyles();
  const items = payload.items || [];
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(-1);

  const enabledAt = (index: number): boolean => {
    const it = items[index];
    return !!it && it.type !== 'separator' && it.enabled !== false;
  };

  const pick = useCallback(
    (index: number) => {
      if (!enabledAt(index)) return;
      window.starfieldPanel?.pick(index);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items],
  );

  // 主进程在隐藏状态下等实测高度再摆窗口：画完立刻量卡片本体（含内边距与边框）
  useLayoutEffect(() => {
    const report = () => {
      const h = Math.ceil(cardRef.current?.offsetHeight || 0);
      if (h > 0) window.starfieldPanel?.rendered(h, payload.seq);
    };
    report();
    const raf = requestAnimationFrame(report);
    return () => cancelAnimationFrame(raf);
  }, [payload]);

  // active 初值由每次打开新建的 PanelInner 保证为 -1，不在被动 effect 里二次置位触发多画一帧

  useEffect(() => {
    const move = (dir: number) => {
      if (!items.length) return;
      let i = active;
      for (let step = 0; step < items.length; step++) {
        i = (i + dir + items.length) % items.length;
        if (enabledAt(i)) {
          setActive(i);
          return;
        }
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        move(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        move(-1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (active >= 0) pick(active);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        window.starfieldPanel?.close();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, active, pick]);

  useEffect(() => {
    const onBlur = () => window.starfieldPanel?.close();
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  return (
    <div className={s.root}>
      <div ref={cardRef} className={s.card} style={{ width: payload.width || 236 }} role="menu">
        {items.map((it, i) => {
          if (it.type === 'separator') return <div key={i} className={s.sep} role="separator" />;
          const disabled = it.enabled === false;
          const flo = iconName(it.icon);
          const remote = !flo && isRemoteIcon(it.icon);
          return (
            <div
              key={i}
              role="menuitem"
              aria-disabled={disabled || undefined}
              className={mergeClasses(
                s.item,
                active === i && !disabled ? s.itemActive : undefined,
                it.danger ? s.danger : undefined,
                active === i && it.danger && !disabled ? s.dangerActive : undefined,
                disabled ? s.disabled : undefined,
              )}
              onMouseEnter={() => {
                if (!disabled) setActive(i);
              }}
              onMouseLeave={() => setActive((cur) => (cur === i ? -1 : cur))}
              onClick={() => pick(i)}
            >
              <span className={s.slot}>
                {flo ? (
                  <UiIcon icon={flo} width={16} height={16} />
                ) : remote ? (
                  <img className={s.slotImg} src={it.icon} alt="" />
                ) : it.checked ? (
                  <UiIcon icon="fluent:checkmark-16-regular" width={14} height={14} />
                ) : null}
              </span>
              <span className={s.label}>{it.label || ''}</span>
              {it.accel ? <span className={s.accel}>{it.accel}</span> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ==== 模块级面板快照：模块求值（早于 React 首次挂载）就订阅 IPC，避免首帧漏收 panel:items ====
let currentPayload: PanelPayload | null = null;
const payloadSubs = new Set<() => void>();

window.starfieldPanel?.onItems((next) => {
  currentPayload = next;
  for (const fn of payloadSubs) fn();
});
window.starfieldPanel?.onClear(() => {
  currentPayload = null;
  for (const fn of payloadSubs) fn();
});

function subscribePayload(fn: () => void): () => void {
  payloadSubs.add(fn);
  return () => {
    payloadSubs.delete(fn);
  };
}

function getPayloadSnapshot(): PanelPayload | null {
  return currentPayload;
}

export default function PanelApp() {
  const payload = useSyncExternalStore(subscribePayload, getPayloadSnapshot);

  if (!payload) return null;
  return (
    <AppThemeProvider theme={payload.theme || null} transparent>
      <PanelInner key={payload.seq} payload={payload} />
    </AppThemeProvider>
  );
}
