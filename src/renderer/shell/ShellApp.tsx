import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Button,
  Input,
  Spinner,
  Tooltip,
  makeStyles,
  tokens,
  mergeClasses,
} from '@fluentui/react-components';
import { AppThemeProvider } from '@/theme';
import { UiIcon } from '@/icons/UiIcon';
import type { Bookmark, StateSnapshot, SuggestItem, TabInfo, UiCommand } from '@shared/types';
import { isSettingsSection } from '@shared/constants';
import { normalizeSidebarWidth } from '@shared/layout';

const api = window.starfield!;

// ==== 内部页图标映射（没有 favicon 的页面按路由回退 Fluent 图标） ====

const INTERNAL_TAB_ICONS: Record<string, string> = {
  newtab: 'fluent:star-16-regular',
  settings: 'fluent:settings-16-regular',
  history: 'fluent:history-16-regular',
  bookmarks: 'fluent:bookmark-16-regular',
  downloads: 'fluent:arrow-download-16-regular',
  extensions: 'fluent:puzzle-cube-16-regular',
  error: 'fluent:error-circle-16-regular',
};

function tabFluentIcon(t: TabInfo): string {
  if (!t.url.startsWith('starfield://')) return 'fluent:globe-16-regular';
  const host = t.url
    .slice('starfield://'.length)
    .split(/[/?#]/, 1)[0]
    .toLowerCase()
    .replace(/\.html$/, '');
  return INTERNAL_TAB_ICONS[host] || 'fluent:globe-16-regular';
}

function prettyUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('starfield://')) {
    const rest = url.slice('starfield://'.length);
    const host = rest.split('/')[0];
    const section = /^settings\/([a-z0-9_-]+)\/?$/i.exec(rest);
    if (host === 'settings' && section && isSettingsSection(section[1].toLowerCase())) {
      return 'starfield://settings/' + section[1].toLowerCase();
    }
    return host ? 'starfield://' + host : 'starfield://';
  }
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

const SUGGEST_ITEM_H = 34;
const SUGGEST_PAD = 8;

// ==== Griffel 样式（Fluent 令牌驱动，深浅色自动切换） ====

const useStyles = makeStyles({
  shell: {
    position: 'relative',
    height: '100%',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground1,
    userSelect: 'none',
  },
  band: {
    position: 'relative',
    flex: '0 0 auto',
    backgroundColor: tokens.colorNeutralBackground1,
  },

  // 标题栏 + 横向标签栏
  titlebar: {
    height: '40px',
    display: 'flex',
    alignItems: 'flex-end',
    backgroundColor: tokens.colorNeutralBackground3,
    paddingLeft: '6px',
    columnGap: '4px',
  },
  tabstrip: {
    flex: '1 1 auto',
    minWidth: 0,
    height: '100%',
    display: 'flex',
    alignItems: 'flex-end',
    columnGap: '2px',
  },
  tabsArea: {
    position: 'relative',
    // 按标签内容宽度收缩，右侧留给 titlebar 的 drag 空白区用于拖动窗口
    flex: '0 1 auto',
    minWidth: 0,
    height: '100%',
    display: 'flex',
    alignItems: 'flex-end',
  },
  tabs: {
    display: 'flex',
    alignItems: 'flex-end',
    columnGap: '2px',
    height: '100%',
    paddingTop: '6px',
    overflowX: 'auto',
    overflowY: 'hidden',
    minWidth: 0,
    flex: '0 1 auto',
    // 原生滚动条会挤占 40px 标题栏，翻页按钮与滚轮代替它
    scrollbarWidth: 'none',
    '::-webkit-scrollbar': { display: 'none' },
  },
  scrollBtn: {
    position: 'absolute',
    bottom: 0,
    zIndex: 2,
    width: '24px',
    height: '34px',
    border: 0,
    appearance: 'none',
    display: 'grid',
    placeItems: 'center',
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground2,
    cursor: 'pointer',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground3Hover,
      color: tokens.colorNeutralForeground1,
    },
  },
  scrollLeft: {
    left: 0,
    borderTopRightRadius: tokens.borderRadiusMedium,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  scrollRight: {
    right: 0,
    borderTopLeftRadius: tokens.borderRadiusMedium,
    borderLeft: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  tab: {
    position: 'relative',
    height: '34px',
    minWidth: '96px',
    maxWidth: '220px',
    flex: '1 1 184px',
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    padding: '0 4px 0 10px',
    borderTopLeftRadius: tokens.borderRadiusMedium,
    borderTopRightRadius: tokens.borderRadiusMedium,
    color: tokens.colorNeutralForeground2,
    fontSize: '12.5px',
    cursor: 'default',
    transitionProperty: 'background-color, color, box-shadow',
    transitionDuration: tokens.durationFaster,
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      color: tokens.colorNeutralForeground1,
    },
  },
  tabActive: {
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
    fontWeight: tokens.fontWeightSemibold,
    boxShadow: `inset 0 2px 0 ${tokens.colorBrandBackground}`,
    ':hover': { backgroundColor: tokens.colorNeutralBackground1 },
  },
  tabSleeping: { opacity: 0.62, fontStyle: 'italic' },
  tabDragging: {
    backgroundColor: tokens.colorNeutralBackground1Selected,
    opacity: 0.72,
  },
  tabFav: {
    width: '16px',
    height: '16px',
    flex: '0 0 16px',
    objectFit: 'contain',
    display: 'grid',
    placeItems: 'center',
  },
  tabTitle: {
    flex: '1 1 auto',
    minWidth: 0,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    lineHeight: '16px',
  },
  tabClose: {
    flex: '0 0 22px',
    width: '22px',
    minWidth: '22px',
    height: '22px',
    padding: 0,
    appearance: 'none',
    border: 0,
    borderRadius: tokens.borderRadiusMedium,
    display: 'grid',
    placeItems: 'center',
    color: tokens.colorNeutralForeground3,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    transitionProperty: 'background-color, color',
    transitionDuration: tokens.durationFaster,
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground3Pressed,
      color: tokens.colorNeutralForeground1,
    },
  },
  inco: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '4px',
    alignSelf: 'center',
    height: '24px',
    padding: '0 8px',
    marginTop: '6px',
    marginLeft: '6px',
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorPalettePurpleBackground2,
    color: tokens.colorPalettePurpleForeground2,
    fontSize: '11.5px',
    fontWeight: tokens.fontWeightSemibold,
    whiteSpace: 'nowrap',
  },
  newTab: {
    flex: '0 0 28px',
    width: '28px',
    minWidth: '28px',
    height: '28px',
    marginBottom: '3px',
    marginLeft: '2px',
  },
  dragFill: { flex: '1 1 auto', minWidth: '16px', alignSelf: 'stretch' },
  dragGrip: {
    flex: '0 1 120px',
    minWidth: '12px',
    height: '100%',
  },

  // ==== 纵向标签栏：左侧全高侧栏，标题栏与内容区整体右移 ====
  vsidebar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    zIndex: 8,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    padding: '6px 8px 8px',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    boxSizing: 'border-box',
  },
  vsideHead: {
    flex: '0 0 auto',
    display: 'flex',
    alignItems: 'center',
    columnGap: '4px',
    height: '34px',
    paddingBottom: '4px',
  },
  vnewTab: {
    width: '30px',
    minWidth: '30px',
    height: '30px',
    padding: 0,
  },
  vinco: { marginTop: 0, marginLeft: 0 },
  vtabs: {
    flex: '1 1 auto',
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    rowGap: '2px',
    overflowY: 'auto',
    overflowX: 'hidden',
    padding: '2px',
    margin: '0 -2px',
    scrollbarWidth: 'none',
    '::-webkit-scrollbar': { display: 'none' },
  },
  vtab: {
    position: 'relative',
    flex: '0 0 auto',
    width: '100%',
    minWidth: 0,
    height: '34px',
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    padding: '0 4px 0 10px',
    borderRadius: tokens.borderRadiusMedium,
    color: tokens.colorNeutralForeground2,
    fontSize: '12.5px',
    cursor: 'default',
    transitionProperty: 'background-color, color',
    transitionDuration: tokens.durationFaster,
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground2Hover,
      color: tokens.colorNeutralForeground1,
    },
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0ms' },
  },
  // 选中态：浅底卡片 + 左侧 3px 强调色竖条（与设置侧栏、Win11 Fluent 导航一致）
  vtabActive: {
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
    fontWeight: tokens.fontWeightSemibold,
    boxShadow: tokens.shadow2,
    '::before': {
      content: '""',
      position: 'absolute',
      left: '3px',
      top: '7px',
      bottom: '7px',
      width: '3px',
      borderRadius: '2px',
      backgroundColor: tokens.colorBrandStroke1,
    },
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1,
      color: tokens.colorNeutralForeground1,
    },
  },
  vtabTitle: {
    flex: '1 1 auto',
    minWidth: 0,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    lineHeight: '16px',
  },

  // 窗口控制按钮
  winctl: { display: 'flex', alignItems: 'flex-end', height: '100%', flex: '0 0 auto' },
  wchip: {
    width: '46px',
    height: '40px',
    border: 0,
    appearance: 'none',
    display: 'grid',
    placeItems: 'center',
    backgroundColor: 'transparent',
    color: tokens.colorNeutralForeground2,
    cursor: 'default',
    transitionProperty: 'background-color, color',
    transitionDuration: tokens.durationFaster,
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground3Hover,
      color: tokens.colorNeutralForeground1,
    },
  },
  wclose: {
    ':hover': {
      backgroundColor: '#c42b1c',
      color: '#ffffff',
    },
  },

  // 工具栏
  toolbar: {
    position: 'relative',
    height: '44px',
    display: 'flex',
    alignItems: 'center',
    columnGap: '6px',
    padding: '0 8px',
    backgroundColor: tokens.colorNeutralBackground1,
    borderBottom: `1px solid ${tokens.colorNeutralStroke3}`,
  },
  navbtns: { display: 'flex', alignItems: 'center', columnGap: '2px', flex: '0 0 auto' },
  navBtn: { minWidth: '32px', width: '32px', padding: 0, height: '32px' },
  addrArea: {
    flex: '1 1 auto',
    minWidth: 0,
    display: 'flex',
    alignItems: 'center',
    columnGap: '6px',
  },
  addrWrap: {
    flex: '1 1 auto',
    minWidth: 0,
    position: 'relative',
    height: '32px',
    display: 'flex',
    alignItems: 'center',
    columnGap: '6px',
    padding: '0 10px',
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid transparent`,
    // 地址栏固定铺满中间区域，只对配色与焦点框做过渡，不做宽度动画
    transitionProperty: 'background-color, border-color, box-shadow',
    transitionDuration: '180ms',
    overflow: 'hidden',
    cursor: 'text',
    ':hover': { backgroundColor: tokens.colorNeutralBackground3Hover },
  },
  addrWrapEditing: {
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    boxShadow: `0 0 0 1px ${tokens.colorBrandStroke1}`,
    ':hover': { backgroundColor: tokens.colorNeutralBackground1 },
  },
  secIcon: {
    flex: '0 0 16px',
    width: '16px',
    height: '16px',
    display: 'grid',
    placeItems: 'center',
    color: tokens.colorNeutralForeground3,
  },
  addrInput: {
    flex: '1 1 auto',
    minWidth: 0,
    height: '100%',
    border: 0,
    outline: 'none',
    padding: 0,
    backgroundColor: 'transparent',
    color: tokens.colorNeutralForeground1,
    fontSize: '13px',
    userSelect: 'text',
  },
  stat: {
    position: 'absolute',
    inset: 0,
    zIndex: 2,
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    padding: '0 10px',
    backgroundColor: 'inherit',
    color: tokens.colorNeutralForeground2,
    fontSize: '12.5px',
    pointerEvents: 'none',
    whiteSpace: 'nowrap',
  },
  statText: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  rightBtns: { display: 'flex', alignItems: 'center', columnGap: '2px', flex: '0 0 auto' },
  toolBtn: { minWidth: '32px', width: '32px', height: '32px', padding: 0, flex: '0 0 auto' },
  starOn: { color: tokens.colorBrandForeground1 },
  extbar: { display: 'flex', alignItems: 'center', columnGap: '2px', flex: '0 0 auto' },
  extBtn: {
    width: '30px',
    minWidth: '30px',
    height: '30px',
    padding: 0,
    ':hover img': { opacity: 1 },
    '> img': { width: '18px', height: '18px', objectFit: 'contain' },
  },
  progress: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '2px',
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  progressBar: {
    width: '36%',
    height: '100%',
    backgroundColor: tokens.colorBrandBackground,
    borderRadius: tokens.borderRadiusCircular,
    animationName: {
      from: { transform: 'translateX(-110%)' },
      to: { transform: 'translateX(310%)' },
    },
    animationDuration: '1.15s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'cubic-bezier(0.33, 0, 0.67, 1)',
    '@media (prefers-reduced-motion: reduce)': { animationDuration: '3s' },
  },

  // 页内查找栏
  findbar: {
    height: '38px',
    display: 'flex',
    alignItems: 'center',
    columnGap: '6px',
    padding: '0 10px 0 12px',
    backgroundColor: tokens.colorNeutralBackground1,
    borderTop: `1px solid ${tokens.colorNeutralStroke3}`,
  },
  findInput: { width: '260px', minWidth: '160px', flex: '0 1 260px' },
  findCount: {
    minWidth: '38px',
    fontSize: '12px',
    color: tokens.colorNeutralForeground3,
    fontVariantNumeric: 'tabular-nums',
  },
  findSpacer: { flex: '1 1 auto' },

  // 书签栏
  bookmarks: {
    height: '32px',
    display: 'flex',
    alignItems: 'center',
    columnGap: '2px',
    padding: '0 8px',
    backgroundColor: tokens.colorNeutralBackground1,
    borderTop: `1px solid ${tokens.colorNeutralStroke3}`,
    overflow: 'hidden',
  },
  bm: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '6px',
    height: '26px',
    padding: '0 8px',
    borderRadius: tokens.borderRadiusMedium,
    fontSize: '12px',
    color: tokens.colorNeutralForeground2,
    cursor: 'pointer',
    minWidth: 0,
    maxWidth: '176px',
    flex: '0 1 auto',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      color: tokens.colorNeutralForeground1,
    },
  },
  bmIcon: { width: '14px', height: '14px', flex: '0 0 14px', objectFit: 'contain' },
  bmLabel: { overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' },

  // 地址栏建议下拉（占 chrome 高度，浮在网页视图上方）
  suggest: {
    position: 'absolute',
    zIndex: 20,
    padding: '4px',
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusLarge,
    boxShadow: tokens.shadow16,
    display: 'flex',
    flexDirection: 'column',
  },
  sg: {
    height: `${SUGGEST_ITEM_H}px`,
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    padding: '0 10px',
    borderRadius: tokens.borderRadiusMedium,
    fontSize: '12.5px',
    color: tokens.colorNeutralForeground1,
    cursor: 'pointer',
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
  },
  sgActive: {
    backgroundColor: tokens.colorNeutralBackground1Pressed,
    boxShadow: `inset 2px 0 0 ${tokens.colorBrandBackground}`,
  },
  sgIcon: { flex: '0 0 16px', color: tokens.colorNeutralForeground3, display: 'grid' },
  sgTitle: {
    maxWidth: '48%',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    fontWeight: tokens.fontWeightSemibold,
  },
  sgSub: {
    flex: '1 1 auto',
    minWidth: 0,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    color: tokens.colorNeutralForeground3,
    fontSize: '12px',
  },
});

// 轻量计时器：加载文案轮换与完成提示
const LOADING_TEXTS = ['正在加载…', '正在搬运页面…', '马上就好…', '正在整理内容…'];

export function ShellApp() {
  const s = useStyles();
  const [state, setState] = useState<StateSnapshot | null>(null);
  const [addrEditing, setAddrEditing] = useState(false);
  const [addrValue, setAddrValue] = useState('');
  const [suggestItems, setSuggestItems] = useState<SuggestItem[]>([]);
  const [suggestIndex, setSuggestIndex] = useState(0);
  const [suggestAnchor, setSuggestAnchor] = useState({ left: 0, width: 420 });
  const [findOpen, setFindOpen] = useState(false);
  const [findText, setFindText] = useState('');
  const [findCount, setFindCount] = useState('');
  const [loading, setLoading] = useState(false);
  const [statVisible, setStatVisible] = useState(false);
  const [statText, setStatText] = useState('');
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [tabScroll, setTabScroll] = useState({ left: false, right: false });
  const [bandH, setBandH] = useState(0);
  const [failedFavicons, setFailedFavicons] = useState<Set<string>>(new Set());

  const bandRef = useRef<HTMLDivElement | null>(null);
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const addrWrapRef = useRef<HTMLDivElement | null>(null);
  const addrInputRef = useRef<HTMLInputElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);

  const stateRef = useRef<StateSnapshot | null>(null);
  const addrEditingRef = useRef(false);
  const addrValueRef = useRef('');
  const loadingRef = useRef(false);
  const findOpenRef = useRef(false);
  const suggestItemsRef = useRef<SuggestItem[]>([]);
  const suggestIndexRef = useRef(0);
  const lastActiveIdRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const statHideRef = useRef<number | null>(null);
  const suggestTimerRef = useRef<number | null>(null);
  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const verticalRef = useRef(false);

  stateRef.current = state;
  addrEditingRef.current = addrEditing;
  addrValueRef.current = addrValue;
  findOpenRef.current = findOpen;
  suggestItemsRef.current = suggestItems;
  suggestIndexRef.current = suggestIndex;

  // ==== 标签栏布局：横向顶部（默认）/ 纵向左侧侧栏 ====
  const vertical = state?.tabLayout === 'vertical';
  const sidebarWidth = normalizeSidebarWidth(state?.sidebarWidth);
  verticalRef.current = vertical;

  const tabs = state?.tabs || [];
  const activeTab = useMemo(
    () => tabs.find((t) => t.id === state?.activeId),
    [tabs, state?.activeId],
  );
  const bookmarks: Bookmark[] = state?.bookmarks || [];
  const extensions = state?.extensions || [];
  const suggestOpen = suggestItems.length > 0;

  // ==== 状态快照 ====

  const applyState = useCallback((snap: StateSnapshot) => {
    setState(snap);
    const active = snap.tabs.find((t) => t.id === snap.activeId);
    if (!active) return;
    if (lastActiveIdRef.current !== active.id) {
      addrEditingRef.current = false;
      setAddrEditing(false);
      setSuggestItems([]);
      setFindOpen(false);
      setFindCount('');
      suggestItemsRef.current = [];
      findOpenRef.current = false;
      if (lastActiveIdRef.current !== null) api.action('page.findStop');
    }
    lastActiveIdRef.current = active.id;
    if (!addrEditingRef.current) setAddrValue(prettyUrl(active.url));
    setLoading(!!active.loading);
  }, []);

  // 加载状态变化：轮换文案 + 完成提示
  useEffect(() => {
    if (loadingRef.current === loading) return;
    const was = loadingRef.current;
    loadingRef.current = loading;
    if (copyTimerRef.current) {
      window.clearInterval(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    if (statHideRef.current) {
      window.clearTimeout(statHideRef.current);
      statHideRef.current = null;
    }
    if (loading) {
      let i = Math.floor(Math.random() * LOADING_TEXTS.length);
      setStatVisible(true);
      setStatText(LOADING_TEXTS[i]);
      copyTimerRef.current = window.setInterval(() => {
        i = (i + 1) % LOADING_TEXTS.length;
        setStatText(LOADING_TEXTS[i]);
      }, 1600);
    } else {
      if (was) {
        setStatVisible(true);
        setStatText('加载完成');
        statHideRef.current = window.setTimeout(() => {
          statHideRef.current = null;
          if (!loadingRef.current) {
            setStatVisible(false);
            setStatText('');
          }
        }, 750);
      } else if (!loadingRef.current) {
        setStatVisible(false);
      }
    }
  }, [loading]);

  // ==== 建议 ====

  const hideSuggest = useCallback(() => {
    setSuggestItems([]);
    setSuggestIndex(0);
    suggestItemsRef.current = [];
    suggestIndexRef.current = 0;
  }, []);

  const runSuggest = useCallback(async () => {
    const q = addrValueRef.current.trim();
    if (!q) {
      hideSuggest();
      return;
    }
    const items = (await api.action<SuggestItem[]>('suggest', { q })) || [];
    if (addrValueRef.current.trim() !== q) return; // 输入已变化，丢弃过期结果
    if (items.length) {
      setSuggestItems(items);
      setSuggestIndex(0);
    } else {
      hideSuggest();
    }
  }, [hideSuggest]);

  const chooseSuggest = useCallback(
    (item: SuggestItem) => {
      const target = item.kind === 'search' ? item.title : item.sub;
      hideSuggest();
      addrEditingRef.current = false;
      setAddrEditing(false);
      addrInputRef.current?.blur();
      api.action('nav.go', { input: target });
    },
    [hideSuggest],
  );

  const onAddrInput = (value: string): void => {
    setAddrValue(value);
    setFindCount('');
    if (suggestTimerRef.current) window.clearTimeout(suggestTimerRef.current);
    suggestTimerRef.current = window.setTimeout(() => void runSuggest(), 110);
  };

  const onAddrFocus = (): void => {
    addrEditingRef.current = true;
    setAddrEditing(true);
    const tab = stateRef.current?.tabs.find((t) => t.id === stateRef.current?.activeId);
    if (tab && tab.url) setAddrValue(tab.url);
  };

  const onAddrBlur = (): void => {
    // 点击建议项时由 onMouseDown preventDefault 保留焦点；这里延迟收尾避免误关
    window.setTimeout(() => {
      if (addrEditingRef.current) {
        // 焦点确实离开输入框才收起
        if (document.activeElement === addrInputRef.current) return;
        addrEditingRef.current = false;
        setAddrEditing(false);
        hideSuggest();
        const tab = stateRef.current?.tabs.find((t) => t.id === stateRef.current?.activeId);
        setAddrValue(prettyUrl(tab ? tab.url : ''));
      }
    }, 60);
  };

  const onAddrKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (suggestOpen) {
        const item = suggestItems[Math.max(0, Math.min(suggestIndex, suggestItems.length - 1))];
        if (item) chooseSuggest(item);
        return;
      }
      const v = addrValueRef.current.trim();
      if (v) {
        hideSuggest();
        addrEditingRef.current = false;
        setAddrEditing(false);
        addrInputRef.current?.blur();
        api.action('nav.go', { input: v });
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      hideSuggest();
      addrEditingRef.current = false;
      setAddrEditing(false);
      addrInputRef.current?.blur();
      const tab = stateRef.current?.tabs.find((t) => t.id === stateRef.current?.activeId);
      setAddrValue(prettyUrl(tab ? tab.url : ''));
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!suggestOpen) {
        void runSuggest();
        return;
      }
      const len = suggestItems.length;
      const next =
        e.key === 'ArrowDown' ? (suggestIndex + 1) % len : (suggestIndex - 1 + len) % len;
      setSuggestIndex(next);
      suggestIndexRef.current = next;
    }
  };

  // ==== 命令（快捷键回调） ====

  const openFind = useCallback(() => {
    setFindOpen(true);
    findOpenRef.current = true;
    setFindCount('');
    requestAnimationFrame(() => {
      findInputRef.current?.focus();
      findInputRef.current?.select();
    });
  }, []);

  const closeFind = useCallback(() => {
    if (!findOpenRef.current) return;
    findOpenRef.current = false;
    setFindOpen(false);
    setFindCount('');
    api.action('page.findStop');
  }, []);

  const onCommand = useCallback(
    (cmd: UiCommand) => {
      if (!cmd || !cmd.type) return;
      if (cmd.type === 'focus-address') {
        addrInputRef.current?.focus();
        addrInputRef.current?.select();
      } else if (cmd.type === 'open-find') {
        openFind();
      } else if (cmd.type === 'escape') {
        hideSuggest();
        if (findOpenRef.current) closeFind();
      } else if (cmd.type === 'find-result') {
        setFindCount(cmd.matches ? `${cmd.activeMatchOrdinal}/${cmd.matches}` : '0/0');
      }
    },
    [closeFind, hideSuggest, openFind],
  );

  // ==== 订阅与清理 ====

  useEffect(() => {
    const offState = api.onState(applyState);
    const offCommand = api.onCommand(onCommand);
    api.ready();
    return () => {
      offState?.();
      offCommand?.();
    };
  }, [applyState, onCommand]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearInterval(copyTimerRef.current);
      if (statHideRef.current) window.clearTimeout(statHideRef.current);
      if (suggestTimerRef.current) window.clearTimeout(suggestTimerRef.current);
    };
  }, []);

  // 查找栏文本变化
  const onFindInput = (value: string): void => {
    setFindText(value);
    setFindCount('');
    if (!value) api.action('page.findStop');
    else api.action('page.find', { text: value, forward: true, findNext: false });
  };

  const onFindKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (findText) {
        api.action('page.find', { text: findText, forward: !e.shiftKey, findNext: true });
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeFind();
      addrInputRef.current?.focus();
    }
  };

  const findStep = (forward: boolean): void => {
    if (findText) api.action('page.find', { text: findText, forward, findNext: true });
  };

  // ==== 标签栏滚动（横向：左右翻页按钮 + 滚轮；纵向：原生竖向滚动） ====

  const updateTabScroll = useCallback((): void => {
    const el = tabsRef.current;
    if (!el || verticalRef.current) {
      setTabScroll((prev) => (prev.left || prev.right ? { left: false, right: false } : prev));
      return;
    }
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setTabScroll((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  const scrollTabs = useCallback((dir: -1 | 1): void => {
    const el = tabsRef.current;
    if (!el || verticalRef.current) return;
    const step = Math.max(180, Math.round(el.clientWidth * 0.7));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * step, behavior: reduce ? 'auto' : 'smooth' });
  }, []);

  useLayoutEffect(() => {
    updateTabScroll();
    const el = tabsRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => updateTabScroll());
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateTabScroll, tabs.length, vertical]);

  // 切到可见区域外的标签时瞬时滚入，避免翻页按钮与激活标签脱节
  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    const active = el.querySelector<HTMLElement>('[data-tab][aria-selected="true"]');
    if (!active) return;
    const er = el.getBoundingClientRect();
    const ar = active.getBoundingClientRect();
    if (verticalRef.current) {
      if (ar.top < er.top) el.scrollTop -= er.top - ar.top + 6;
      else if (ar.bottom > er.bottom) el.scrollTop += ar.bottom - er.bottom + 6;
    } else if (ar.left < er.left) el.scrollLeft -= er.left - ar.left + 4;
    else if (ar.right > er.right) el.scrollLeft += ar.right - er.right + 4;
    updateTabScroll();
  }, [state?.activeId, tabs.length, updateTabScroll, vertical]);

  // 横向：竖向滚轮在标签栏上直接横向翻动；非 passive 监听才能阻止页面滚动。
  // 纵向：交给列表原生滚轮滚动。
  useEffect(() => {
    const el = tabsRef.current;
    if (!el || vertical) return;
    const onWheel = (e: WheelEvent): void => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [vertical]);

  // ==== 高度同步 ====

  useLayoutEffect(() => {
    const band = bandRef.current;
    if (!band) return;
    const update = (): void => {
      const h = Math.ceil(band.getBoundingClientRect().height);
      setBandH((prev) => (prev === h ? prev : h));
    };
    update();
    let ro: ResizeObserver | null = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(update);
      ro.observe(band);
    }
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  const suggestH = suggestOpen ? suggestItems.length * SUGGEST_ITEM_H + SUGGEST_PAD : 0;
  useEffect(() => {
    // 纵向模式把侧栏宽度一起上报，主进程据此把网页视图右移，避免被侧栏盖住
    api.chromeHeight(Math.max(40, Math.round(bandH + suggestH)), vertical ? sidebarWidth : 0);
  }, [bandH, suggestH, vertical, sidebarWidth]);

  // 打开建议时记录下拉位置（相对窗口）；地址栏本身由 flex 铺满中间区域
  useLayoutEffect(() => {
    if (!suggestOpen) return;
    const measure = (): void => {
      const wrap = addrWrapRef.current;
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      const width = Math.min(window.innerWidth - rect.left - 12, Math.max(rect.width, 440));
      setSuggestAnchor({ left: Math.round(rect.left), width: Math.round(Math.max(300, width)) });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [suggestOpen, bandH, vertical, sidebarWidth]);

  // ==== 工具栏 / 窗口动作 ====

  const navClick = (act: 'back' | 'forward' | 'reload' | 'home'): void => {
    if (act === 'back') api.action('nav.back');
    else if (act === 'forward') api.action('nav.forward');
    else if (act === 'reload') api.action(loadingRef.current ? 'nav.stop' : 'nav.reload');
    else api.action('nav.home');
  };

  const winClick = (which: 'min' | 'max' | 'close'): void => {
    if (which === 'min') api.action('win.minimize');
    else if (which === 'max') api.action('win.toggleMax');
    else api.action('win.close');
  };

  const onTitlebarDblClick = (e: ReactMouseEvent<HTMLDivElement>): void => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-tab], [data-winctl], [data-newtab], [data-inco]')) return;
    winClick('max');
  };

  const openAppMenu = (): void => {
    const r = menuBtnRef.current?.getBoundingClientRect();
    if (!r) return;
    api.action('menu.app', { x: r.left, y: r.bottom + 4 });
  };

  const onExtClick = (
    x: { id: string; popup: string | null; title: string },
    ev: ReactMouseEvent,
  ): void => {
    ev.stopPropagation();
    if (!x.popup) {
      api.action('ui.openInternal', { name: 'extensions' });
      return;
    }
    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    api.action('ext.popup', { id: x.id, anchor: { rx: r.left, ry: r.bottom + 6 } });
  };

  // ==== 标签交互 ====

  const tabClick = (t: TabInfo): void => {
    if (t.id !== stateRef.current?.activeId) api.action('tab.activate', { id: t.id });
  };

  const onTabAuxClick = (t: TabInfo, e: ReactMouseEvent): void => {
    if (e.button === 1) {
      e.preventDefault();
      api.action('tab.close', { id: t.id });
    }
  };

  const onTabContextMenu = (t: TabInfo, e: ReactMouseEvent): void => {
    e.preventDefault();
    api.action('menu.tab', { id: t.id, x: e.clientX, y: e.clientY });
  };

  const onTabPointerDown = (t: TabInfo, e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-tab-close]')) return;
    dragRef.current = { id: t.id, startX: e.clientX, startY: e.clientY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onTabPointerMove = (t: TabInfo, e: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current;
    if (!drag || drag.id !== t.id) return;
    const verticalDrag = verticalRef.current;
    const movedDist = verticalDrag ? e.clientY - drag.startY : e.clientX - drag.startX;
    if (!drag.moved && Math.abs(movedDist) < 5) return;
    if (!drag.moved) {
      drag.moved = true;
      setDraggingId(t.id);
    }
    const node = e.currentTarget as HTMLElement;
    const siblings = Array.from(tabsRef.current?.querySelectorAll<HTMLElement>('[data-tab]') || []);
    const current = siblings.indexOf(node);
    if (current < 0) return;
    let target = current;
    for (let i = 0; i < siblings.length; i++) {
      const r = siblings[i].getBoundingClientRect();
      const mid = verticalDrag ? r.top + r.height / 2 : r.left + r.width / 2;
      const pos = verticalDrag ? e.clientY : e.clientX;
      if (pos < mid) {
        target = i;
        break;
      }
      target = i;
    }
    if (target !== current) {
      setState((prev) => {
        if (!prev) return prev;
        const list = prev.tabs.slice();
        const [moved] = list.splice(current, 1);
        list.splice(target, 0, moved);
        return { ...prev, tabs: list };
      });
      api.action('tab.move', { id: drag.id, index: target });
    }
  };

  const onTabPointerEnd = (): void => {
    dragRef.current = null;
    setDraggingId(null);
  };

  // ==== 渲染辅助 ====

  const hasFavicon = (t: TabInfo): boolean => !!t.favicon && !failedFavicons.has(t.favicon);
  const markFaviconError = (url: string | null): void => {
    if (!url) return;
    setFailedFavicons((prev) => {
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  const activeInternal = !!activeTab?.url.startsWith('starfield://');
  const secIcon = activeInternal
    ? null
    : activeTab?.url.startsWith('https://')
      ? 'fluent:lock-closed-16-regular'
      : 'fluent:globe-16-regular';
  const reloadIcon = loading ? 'fluent:dismiss-20-regular' : 'fluent:arrow-clockwise-20-regular';

  // 标签项：横向（标题栏）与纵向（左侧栏）共用同一份结构，只换外框与选中样式
  const renderTab = (t: TabInfo, inSidebar: boolean) => {
    const active = t.id === state?.activeId;
    return (
      <div
        key={t.id}
        data-tab
        role="tab"
        aria-selected={active}
        tabIndex={-1}
        className={mergeClasses(
          inSidebar ? s.vtab : s.tab,
          active ? (inSidebar ? s.vtabActive : s.tabActive) : undefined,
          t.sleeping ? s.tabSleeping : undefined,
          draggingId === t.id ? s.tabDragging : undefined,
        )}
        title={t.sleeping ? '（休眠中，点一下唤醒）' + (t.title || '') : t.title || ''}
        onClick={() => tabClick(t)}
        onAuxClick={(e) => onTabAuxClick(t, e)}
        onContextMenu={(e) => onTabContextMenu(t, e)}
        onPointerDown={(e) => onTabPointerDown(t, e)}
        onPointerMove={(e) => onTabPointerMove(t, e)}
        onPointerUp={onTabPointerEnd}
        onPointerCancel={onTabPointerEnd}
      >
        {hasFavicon(t) ? (
          <img
            className={s.tabFav}
            src={t.favicon || ''}
            alt=""
            draggable={false}
            onError={() => markFaviconError(t.favicon)}
          />
        ) : (
          <span className={s.tabFav}>
            <UiIcon icon={tabFluentIcon(t)} width={15} height={15} />
          </span>
        )}
        <span className={inSidebar ? s.vtabTitle : s.tabTitle}>{t.title || '新标签页'}</span>
        <button
          type="button"
          data-tab-close
          aria-label="关闭标签页"
          className={s.tabClose}
          onClick={(e) => {
            e.stopPropagation();
            api.action('tab.close', { id: t.id });
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <UiIcon icon="fluent:dismiss-16-regular" width={12} height={12} />
        </button>
      </div>
    );
  };

  return (
    <AppThemeProvider theme={state?.theme}>
      <div
        className={s.shell}
        style={vertical ? { paddingLeft: `${sidebarWidth}px` } : undefined}
        data-maximized={state?.maximized ? 'true' : 'false'}
        data-layout={vertical ? 'vertical' : 'horizontal'}
      >
        {/* ==== 纵向标签栏：左侧全高侧栏 ==== */}
        {vertical ? (
          <aside className={s.vsidebar} style={{ width: sidebarWidth }} aria-label="标签栏">
            <div className={mergeClasses(s.vsideHead, 'drag')} onDoubleClick={onTitlebarDblClick}>
              <Tooltip content="新建标签页 (Ctrl+T)" relationship="label" withArrow>
                <Button
                  appearance="subtle"
                  className={mergeClasses(s.vnewTab, 'no-drag')}
                  data-newtab
                  icon={<UiIcon icon="fluent:add-16-regular" width={16} height={16} />}
                  onClick={() => api.action('tab.create', {})}
                  aria-label="新建标签页"
                />
              </Tooltip>
              {state?.incognito ? (
                <div className={mergeClasses(s.inco, s.vinco)} data-inco>
                  <UiIcon icon="fluent:inprivate-account-16-regular" width={13} height={13} />
                  无痕
                </div>
              ) : null}
            </div>
            <div
              ref={tabsRef}
              className={mergeClasses(s.vtabs, 'no-drag')}
              role="tablist"
              aria-label="标签页"
            >
              {tabs.map((t) => renderTab(t, true))}
            </div>
          </aside>
        ) : null}
        <div ref={bandRef} className={s.band}>
          {/* ==== 标题栏：横向标签栏（纵向时让位给左侧栏）+ 窗口按钮 ==== */}
          <div className={mergeClasses(s.titlebar, 'drag')} onDoubleClick={onTitlebarDblClick}>
            {vertical ? (
              <div className={s.dragFill} />
            ) : (
              <div className={s.tabstrip}>
                <div className={mergeClasses(s.tabsArea, 'no-drag')}>
                  {tabScroll.left ? (
                    <Tooltip content="向左翻页" relationship="label">
                      <button
                        type="button"
                        className={mergeClasses(s.scrollBtn, s.scrollLeft)}
                        aria-label="向左翻页"
                        onClick={() => scrollTabs(-1)}
                      >
                        <UiIcon icon="fluent:chevron-left-16-regular" width={16} height={16} />
                      </button>
                    </Tooltip>
                  ) : null}
                  <div
                    ref={tabsRef}
                    className={s.tabs}
                    role="tablist"
                    aria-label="标签页"
                    onScroll={updateTabScroll}
                  >
                    {tabs.map((t) => renderTab(t, false))}
                  </div>
                  {tabScroll.right ? (
                    <Tooltip content="向右翻页" relationship="label">
                      <button
                        type="button"
                        className={mergeClasses(s.scrollBtn, s.scrollRight)}
                        aria-label="向右翻页"
                        onClick={() => scrollTabs(1)}
                      >
                        <UiIcon icon="fluent:chevron-right-16-regular" width={16} height={16} />
                      </button>
                    </Tooltip>
                  ) : null}
                </div>
                {/* 标题栏拖动留白：即使标签铺满也保留至少 16px 可拖区域 */}
                <div className={s.dragFill} />
                {state?.incognito ? (
                  <div className={s.inco} data-inco>
                    <UiIcon icon="fluent:inprivate-account-16-regular" width={13} height={13} />
                    无痕
                  </div>
                ) : null}
                <Tooltip content="新建标签页 (Ctrl+T)" relationship="label" withArrow>
                  <Button
                    appearance="subtle"
                    className={mergeClasses(s.newTab, 'no-drag')}
                    data-newtab
                    icon={<UiIcon icon="fluent:add-16-regular" width={16} height={16} />}
                    onClick={() => api.action('tab.create', {})}
                    aria-label="新建标签页"
                  />
                </Tooltip>
              </div>
            )}
            <div className={mergeClasses(s.winctl, 'no-drag')} data-winctl>
              <Tooltip content="最小化" relationship="label">
                <button
                  type="button"
                  className={s.wchip}
                  aria-label="最小化"
                  onClick={() => winClick('min')}
                >
                  <UiIcon icon="fluent:subtract-16-regular" width={14} height={14} />
                </button>
              </Tooltip>
              <Tooltip content={state?.maximized ? '还原' : '最大化'} relationship="label">
                <button
                  type="button"
                  className={s.wchip}
                  aria-label={state?.maximized ? '还原' : '最大化'}
                  onClick={() => winClick('max')}
                >
                  <UiIcon
                    icon={
                      state?.maximized
                        ? 'fluent:square-multiple-16-regular'
                        : 'fluent:maximize-16-regular'
                    }
                    width={13}
                    height={13}
                  />
                </button>
              </Tooltip>
              <Tooltip content="关闭" relationship="label">
                <button
                  type="button"
                  className={mergeClasses(s.wchip, s.wclose)}
                  aria-label="关闭"
                  onClick={() => winClick('close')}
                >
                  <UiIcon icon="fluent:dismiss-16-regular" width={14} height={14} />
                </button>
              </Tooltip>
            </div>
          </div>

          {/* ==== 工具栏 ==== */}
          <div className={s.toolbar}>
            <div className={s.navbtns}>
              <Tooltip content="后退 (Alt+←)" relationship="label" withArrow>
                <Button
                  appearance="subtle"
                  className={s.navBtn}
                  icon={<UiIcon icon="fluent:arrow-left-20-regular" width={20} height={20} />}
                  aria-label="后退"
                  onClick={() => navClick('back')}
                />
              </Tooltip>
              <Tooltip content="前进 (Alt+→)" relationship="label" withArrow>
                <Button
                  appearance="subtle"
                  className={s.navBtn}
                  icon={<UiIcon icon="fluent:arrow-right-20-regular" width={20} height={20} />}
                  aria-label="前进"
                  disabled={!activeTab?.canGoForward}
                  onClick={() => navClick('forward')}
                />
              </Tooltip>
              <Tooltip
                content={loading ? '停止 (Esc)' : '刷新 (Ctrl+R)'}
                relationship="label"
                withArrow
              >
                <Button
                  appearance="subtle"
                  className={s.navBtn}
                  icon={<UiIcon icon={reloadIcon} width={20} height={20} />}
                  aria-label={loading ? '停止' : '刷新'}
                  onClick={() => navClick('reload')}
                />
              </Tooltip>
              <Tooltip content="主页 (Alt+Home)" relationship="label" withArrow>
                <Button
                  appearance="subtle"
                  className={s.navBtn}
                  icon={<UiIcon icon="fluent:home-20-regular" width={20} height={20} />}
                  aria-label="主页"
                  onClick={() => navClick('home')}
                />
              </Tooltip>
            </div>

            <div className={s.addrArea}>
              <div
                ref={addrWrapRef}
                className={mergeClasses(s.addrWrap, addrEditing ? s.addrWrapEditing : undefined)}
                onClick={() => addrInputRef.current?.focus()}
              >
                {activeInternal ? (
                  <span className={s.secIcon}>
                    <img src="/icon/logo" width={14} height={14} alt="" />
                  </span>
                ) : (
                  <span className={s.secIcon}>
                    <UiIcon icon={secIcon || 'fluent:globe-16-regular'} width={14} height={14} />
                  </span>
                )}
                <input
                  ref={addrInputRef}
                  className={s.addrInput}
                  value={addrValue}
                  spellCheck={false}
                  autoComplete="off"
                  aria-label="地址和搜索栏"
                  onChange={(e) => onAddrInput(e.target.value)}
                  onFocus={onAddrFocus}
                  onBlur={onAddrBlur}
                  onKeyDown={onAddrKeyDown}
                />
                {statVisible ? (
                  <div className={s.stat}>
                    <Spinner size="extra-tiny" />
                    <span className={s.statText}>{statText}</span>
                  </div>
                ) : null}
              </div>

              {extensions.length ? (
                <div className={s.extbar}>
                  {extensions.map((x) => (
                    <Tooltip
                      key={x.id + (x.icon || '')}
                      content={x.title || x.name}
                      relationship="label"
                    >
                      <Button
                        appearance="subtle"
                        className={s.extBtn}
                        aria-label={x.title || x.name}
                        icon={
                          x.icon ? (
                            <img src={x.icon} alt="" />
                          ) : (
                            <UiIcon icon="fluent:puzzle-cube-16-regular" width={18} height={18} />
                          )
                        }
                        onClick={(e) => onExtClick(x, e)}
                      />
                    </Tooltip>
                  ))}
                </div>
              ) : null}
            </div>

            <div className={s.rightBtns}>
              <Tooltip content="下载内容" relationship="label" withArrow>
                <Button
                  appearance="subtle"
                  className={s.toolBtn}
                  icon={<UiIcon icon="fluent:arrow-download-20-regular" width={20} height={20} />}
                  aria-label="下载内容"
                  onClick={() => api.action('ui.openInternal', { name: 'downloads' })}
                />
              </Tooltip>
              <Tooltip content="收藏 (Ctrl+D)" relationship="label" withArrow>
                <Button
                  appearance="subtle"
                  className={mergeClasses(s.toolBtn, state?.bookmarked ? s.starOn : undefined)}
                  icon={
                    <UiIcon
                      icon={state?.bookmarked ? 'fluent:star-20-filled' : 'fluent:star-20-regular'}
                      width={20}
                      height={20}
                    />
                  }
                  aria-label="收藏"
                  onClick={() => void api.action('bookmark.dialog')}
                />
              </Tooltip>
              <Tooltip content="菜单" relationship="label" withArrow>
                <Button
                  ref={menuBtnRef}
                  appearance="subtle"
                  className={s.toolBtn}
                  icon={<UiIcon icon="fluent:navigation-20-regular" width={20} height={20} />}
                  aria-label="菜单"
                  onClick={openAppMenu}
                />
              </Tooltip>
            </div>

            {loading ? (
              <div className={s.progress}>
                <div className={s.progressBar} />
              </div>
            ) : null}
          </div>

          {/* ==== 页内查找栏 ==== */}
          {findOpen ? (
            <div className={s.findbar}>
              <Input
                ref={findInputRef}
                className={s.findInput}
                size="small"
                value={findText}
                placeholder="在页面里找点东西…"
                contentBefore={<UiIcon icon="fluent:search-16-regular" width={14} height={14} />}
                onChange={(_e, data) => onFindInput(data.value)}
                onKeyDown={onFindKeyDown}
              />
              <span className={s.findCount}>{findCount}</span>
              <Tooltip content="上一个 (Shift+Enter)" relationship="label">
                <Button
                  appearance="subtle"
                  size="small"
                  icon={<UiIcon icon="fluent:chevron-up-16-regular" width={14} height={14} />}
                  aria-label="上一个"
                  onClick={() => findStep(false)}
                />
              </Tooltip>
              <Tooltip content="下一个 (Enter)" relationship="label">
                <Button
                  appearance="subtle"
                  size="small"
                  icon={<UiIcon icon="fluent:chevron-down-16-regular" width={14} height={14} />}
                  aria-label="下一个"
                  onClick={() => findStep(true)}
                />
              </Tooltip>
              <Tooltip content="关闭 (Esc)" relationship="label">
                <Button
                  appearance="subtle"
                  size="small"
                  icon={<UiIcon icon="fluent:dismiss-16-regular" width={14} height={14} />}
                  aria-label="关闭查找"
                  onClick={closeFind}
                />
              </Tooltip>
              <div className={s.findSpacer} />
            </div>
          ) : null}

          {/* ==== 书签栏 ==== */}
          {state?.showBookmarksBar && bookmarks.length ? (
            <div className={s.bookmarks}>
              {bookmarks.map((b) => (
                <Tooltip key={b.id} content={b.url} relationship="description" withArrow>
                  <div className={s.bm} onClick={() => api.action('nav.go', { input: b.url })}>
                    {b.favicon ? (
                      <img className={s.bmIcon} src={b.favicon} alt="" />
                    ) : (
                      <span className={s.bmIcon}>
                        <UiIcon icon="fluent:bookmark-16-regular" width={14} height={14} />
                      </span>
                    )}
                    <span className={s.bmLabel}>{b.title || b.url}</span>
                  </div>
                </Tooltip>
              ))}
            </div>
          ) : null}
        </div>

        {/* ==== 地址栏建议（浮在外壳下方，并把 chrome 高度撑开避免被网页视图盖住） ==== */}
        {suggestOpen ? (
          <div
            className={s.suggest}
            style={{
              top: bandH,
              left: suggestAnchor.left,
              width: suggestAnchor.width,
              height: suggestH,
            }}
            role="listbox"
          >
            {suggestItems.map((item, i) => (
              <div
                key={i}
                role="option"
                aria-selected={i === suggestIndex}
                className={mergeClasses(s.sg, i === suggestIndex ? s.sgActive : undefined)}
                onMouseEnter={() => setSuggestIndex(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  chooseSuggest(item);
                }}
              >
                <span className={s.sgIcon}>
                  <UiIcon
                    icon={
                      item.kind === 'search'
                        ? 'fluent:search-16-regular'
                        : item.kind === 'history'
                          ? 'fluent:history-16-regular'
                          : 'fluent:globe-16-regular'
                    }
                    width={15}
                    height={15}
                  />
                </span>
                <span className={s.sgTitle}>{item.title || ''}</span>
                <span className={s.sgSub}>{item.sub || ''}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </AppThemeProvider>
  );
}
