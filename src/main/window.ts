import { app, BrowserWindow, screen, webContents } from 'electron';
import path from 'node:path';
import * as debug from './debug';
import { TabManager } from './tabs';
import * as settings from './store/settings';
import * as bookmarks from './store/bookmarks';
import * as sessionMod from './session';
import * as appearance from './appearance';
import * as status from './status';
import type { StateSnapshot, ToolbarExtension, WindowState } from '@shared/types';
import { APP_NAME, APP_SHORT_NAME, isSettingsSection, settingsSectionUrl } from '@shared/constants';
import { normalizeSidebarWidth, normalizeTabLayout } from '@shared/layout';

// 多窗口：普通窗口 + 无痕窗口各自一套标签，统一在 records 里管
interface WindowRecord {
  id: number;
  win: BrowserWindow;
  incognito: boolean;
  chromeHeight: number;
  // 纵向标签栏占掉的左侧宽度：内容视图要跟着右移，横向模式下为 0
  sideWidth: number;
  tabs: TabManager | null;
  extensions: ToolbarExtension[];
  stateTimer: NodeJS.Timeout | null;
  boundsTimer: NodeJS.Timeout | null;
}

const records = new Map<number, WindowRecord>();
let activeId: number | null = null;
let seq = 0;
let ctx: WindowRecord | null = null; // 处理某个窗口发来的 IPC 时，临时指向那个窗口

export function current(): WindowRecord | null {
  if (ctx) return ctx;
  if (activeId && records.has(activeId)) return records.get(activeId) as WindowRecord;
  const first = records.values().next();
  return first.done ? null : first.value;
}

export function recordOf(wc: Electron.WebContents): WindowRecord | null {
  for (const r of records.values()) {
    if (r.win && !r.win.isDestroyed() && r.win.webContents === wc) return r;
  }
  return null;
}

// 标签页 preload 上报的键盘焦点链接：只有当前活动标签的页面才能驱动地址气泡
export function setFocusLink(wc: Electron.WebContents, url: string): void {
  for (const r of records.values()) {
    if (!r.tabs) continue;
    const tab = r.tabs.tabs.find((t) => t.view && t.view.webContents === wc);
    if (!tab) continue;
    if (r.tabs.activeId !== tab.id) return;
    status.setLink(r.win, 'focus', url);
    return;
  }
}

export function getMainWindow(): BrowserWindow | null {
  const r = current();
  return r && !r.win.isDestroyed() ? r.win : null;
}

export function getTabs(): TabManager | null {
  const r = current();
  return r ? r.tabs : null;
}

export function layout(rec?: WindowRecord | null): void {
  const r = rec || current();
  if (!r || r.win.isDestroyed() || !r.tabs) return;
  const [w, h] = r.win.getContentSize();
  // 横向标签栏：内容层从外壳底部开始铺满宽度；纵向标签栏：左侧让出侧栏宽度，其余不变
  const side = Math.max(0, Math.round(r.sideWidth || 0));
  r.tabs.layout({
    x: side,
    y: r.chromeHeight,
    width: Math.max(1, w - side),
    height: Math.max(1, h - r.chromeHeight),
  });
  // 内容区尺寸或顶部外框变化时，可见的链接气泡跟着贴到新的左下角
  status.syncStatus(r.win);
}

function snapshot(rec: WindowRecord): StateSnapshot {
  const theme = settings.getTheme();
  return {
    tabs: rec.tabs ? rec.tabs.serialize() : [],
    activeId: rec.tabs ? rec.tabs.activeId : null,
    maximized: !rec.win.isDestroyed() && rec.win.isMaximized(),
    fullscreen: !rec.win.isDestroyed() && rec.win.isFullScreen(),
    bookmarked: rec.tabs ? rec.tabs.activeBookmarked : false,
    showBookmarksBar: !!settings.getSetting('showBookmarksBar'),
    tabLayout: normalizeTabLayout(settings.getSetting('tabLayout')),
    sidebarWidth: normalizeSidebarWidth(settings.getSetting('sidebarWidth')),
    bookmarks: bookmarks.list(),
    incognito: !!rec.incognito,
    extensions: rec.extensions || [],
    theme,
  };
}

export function scheduleState(rec?: WindowRecord | null): void {
  const r = rec || current();
  if (!r) return;
  if (r.stateTimer) return;
  r.stateTimer = setTimeout(() => {
    if (!r) return;
    r.stateTimer = null;
    if (!r.win || r.win.isDestroyed()) return;
    if (r.win.webContents.isDestroyed()) return;
    const snap = snapshot(r);
    // 原生外框底色跟着当前深浅模式的底色走，避免窗口边缘与页面底色不一致
    const bg = appearance.background();
    if (r.win.getBackgroundColor() !== bg) r.win.setBackgroundColor(bg);
    // 窗口标题跟着当前标签页走（自绘标题栏看不到，但任务栏、Alt+Tab、任务管理器都用它）
    const active = r.tabs ? r.tabs.active : null;
    const name = (active && (active.title || active.display)) || '新标签页';
    const title = (r.incognito ? `${APP_NAME}（无痕）` : APP_NAME) + ' - ' + name;
    if (r.win.getTitle() !== title) r.win.setTitle(title);
    if (debug.enabled)
      console.log('[state] send', r.id, 'tabs=' + snap.tabs.length, 'active=' + snap.activeId);
    r.win.webContents.send('ui:state', snap);
  }, 16);
}

// 主题变更或系统深浅色切换时，所有窗口都要重新推状态
export function scheduleAll(): void {
  for (const r of records.values()) scheduleState(r);
}

// 主题写入后推给所有 starfield:// 页面（内部页 / 书签弹窗）；外站页面既不接收，预加载也不会向它们暴露桥
export function broadcastTheme(): void {
  const theme = settings.getTheme();
  for (const wc of webContents.getAllWebContents()) {
    if (wc.isDestroyed()) continue;
    let url = '';
    try {
      url = wc.getURL();
    } catch {
      continue;
    }
    if (!url.startsWith('starfield://')) continue;
    try {
      wc.send('page:theme', theme);
    } catch {
      /* 视图可能正在销毁 */
    }
  }
}

function saveBounds(rec?: WindowRecord | null): void {
  const r = rec || current();
  if (!r || !r.win || r.win.isDestroyed() || r.incognito) return;
  // 最大化时 getBounds() 返回的是最大化外框（比工作区略大），不能当普通还原尺寸存；
  // getNormalBounds() 才是取消最大化后应该恢复的尺寸
  let b = r.win.getBounds();
  try {
    const normal = r.win.getNormalBounds();
    if (normal && normal.width > 0 && normal.height > 0) b = normal;
  } catch {
    /* 平台不支持时退回 getBounds */
  }
  settings.setWindowState({
    width: b.width,
    height: b.height,
    x: b.x,
    y: b.y,
    maximized: r.win.isMaximized(),
  });
}

function saveBoundsDebounced(rec?: WindowRecord | null): void {
  const r = rec || current();
  if (!r) return;
  if (r.boundsTimer) clearTimeout(r.boundsTimer);
  r.boundsTimer = setTimeout(() => saveBounds(r), 500);
}

export function createWindow(opts: { incognito?: boolean; startUrl?: string } = {}): BrowserWindow {
  const incognito = !!opts.incognito;
  const saved: Partial<WindowState> = incognito ? {} : settings.getSetting('window') || {};
  let x = typeof saved.x === 'number' ? saved.x : undefined;
  let y = typeof saved.y === 'number' ? saved.y : undefined;
  let width = Math.max(900, saved.width || 1280);
  let height = Math.max(560, saved.height || 820);

  // 旧版本在最大化时把最大化外框当普通尺寸存了，直接用来创建会超出工作区；
  // 检测到这种记录就退回适配工作区的默认还原尺寸并居中
  if (saved.maximized && typeof x === 'number' && typeof y === 'number') {
    const area = screen.getDisplayNearestPoint({ x, y }).workArea;
    if (width > area.width || height > area.height) {
      width = Math.min(1280, Math.max(900, area.width - 80));
      height = Math.min(820, Math.max(560, area.height - 80));
      x = Math.round(area.x + (area.width - width) / 2);
      y = Math.round(area.y + (area.height - height) / 2);
    }
  }

  if (x !== undefined && y !== undefined) {
    const ok = screen.getAllDisplays().some((d) => {
      const a = d.workArea;
      return (
        x! >= a.x - 60 && x! <= a.x + a.width - 120 && y! >= a.y - 20 && y! <= a.y + a.height - 120
      );
    });
    if (!ok) {
      x = undefined;
      y = undefined;
    }
  }

  const win = new BrowserWindow({
    width: incognito ? Math.min(width, 1200) : width,
    height: incognito ? Math.min(height, 800) : height,
    x: incognito ? undefined : x,
    y: incognito ? undefined : y,
    minWidth: 900,
    minHeight: 560,
    // 保留系统窗口外框（非 frame:false），通过 hidden 标题栏隐藏系统标题栏，
    // 只显示自绘按钮；最大化/最小化/贴靠都走 Windows 原生动画。
    frame: true,
    titleBarStyle: 'hidden',
    transparent: false,
    backgroundColor: appearance.background(),
    show: false,
    hasShadow: true,
    icon: path.join(app.getAppPath(), 'assets', 'brand', 'starfield.png'),
    title: incognito ? `${APP_SHORT_NAME} · 无痕` : APP_NAME,
    webPreferences: {
      preload: path.join(__dirname, '../preload/shell.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: true,
    },
  });

  const rec: WindowRecord = {
    id: ++seq,
    win,
    incognito,
    chromeHeight: 116,
    sideWidth: 0,
    tabs: null,
    extensions: [],
    stateTimer: null,
    boundsTimer: null,
  };
  records.set(rec.id, rec);
  activeId = rec.id;

  win.loadURL('starfield://app/shell/index.html');

  rec.tabs = new TabManager(win, {
    partition: incognito ? sessionMod.INCOGNITO_PARTITION : sessionMod.PERSIST,
    recordHistory: !incognito,
  });
  rec.tabs.changed = () => scheduleState(rec);

  win.once('ready-to-show', () => {
    rec.tabs?.raise();
    // 预创建链接地址气泡窗口并开始加载，首次悬停不用再等窗口创建与页面初始渲染
    status.warmup(win);
    // 自动化测试（截图/执行 JS）时把窗口挪到屏幕外面、只 showInactive：
    // 不抢焦点也不挡人，但窗口算"可见"，WebContentsView 才能截到图
    const testing =
      !process.env.STARFIELD_SHOW &&
      !!(
        process.env.STARFIELD_SHOT ||
        process.env.STARFIELD_SHOT_PAGE ||
        process.env.STARFIELD_SHOT_MENU ||
        process.env.STARFIELD_EXEC_SHELL
      );
    if (testing) {
      const b = win.getBounds();
      win.setBounds({ x: -4000, y: 60, width: b.width, height: b.height });
      win.showInactive();
      return;
    }
    if (debug.enabled) {
      console.log('[window] ready-to-show', rec.id, saved.maximized ? 'maximize-direct' : 'show');
    }
    // 恢复最大化的窗口直接在隐藏状态 maximize()：Windows 会一步以最大化状态显示，不播放
    // 「普通窗 → 最大化」的展开动画；先 show() 再 maximize() 的动画期间 WebContentsView
    // 首帧还没合成，会闪一下黑底。
    if (!incognito && saved.maximized) win.maximize();
    else win.show();
  });

  win.on('show', () => {
    if (debug.enabled)
      console.log('[window] show', rec.id, win.isMaximized() ? 'maximized' : 'normal');
  });
  win.on('maximize', () => {
    if (debug.enabled) console.log('[window] maximize', rec.id);
  });
  win.on('focus', () => {
    activeId = rec.id;
  });
  const relayout = () => {
    layout(rec);
    scheduleState(rec);
  };
  win.on('maximize', relayout);
  win.on('unmaximize', relayout);
  win.on('enter-full-screen', relayout);
  win.on('leave-full-screen', relayout);
  win.on('resize', () => {
    layout(rec);
    saveBoundsDebounced(rec);
  });
  win.on('move', () => {
    saveBoundsDebounced(rec);
    status.syncStatus(win);
  });
  // 窗口失去焦点或最小化：键盘焦点链接的提示不能滞留
  win.on('blur', () => status.clearLinks(win));
  win.on('minimize', () => status.clearLinks(win));
  win.on('close', () => {
    if (rec.tabs) rec.tabs.quitting = true;
    status.destroyStatus(win);
    saveBounds(rec);
    settings.flush();
  });
  win.on('closed', () => {
    records.delete(rec.id);
    if (activeId === rec.id) {
      const next = records.values().next();
      activeId = next.done ? null : next.value.id;
    }
  });

  win.webContents.on('did-finish-load', () => {
    rec.tabs?.raise();
    scheduleState(rec);
  });
  debug.logConsole(win.webContents, incognito ? 'shell-incog' : 'shell');

  const home = settings.getSetting('homepage') || 'starfield://newtab';
  rec.tabs.create({ url: opts.startUrl || home });
  win.webContents.once('did-finish-load', () => {
    if (incognito) rec.extensions = [];
  });
  return win;
}

export function createMainWindow(startUrl?: string): BrowserWindow {
  return createWindow({ startUrl });
}

export function createIncognitoWindow(startUrl?: string): BrowserWindow {
  return createWindow({ incognito: true, startUrl });
}

export function openInternal(name: string, rec?: WindowRecord | null): void {
  const r = rec || current();
  if (!r || !r.tabs) return;
  const tabs = r.tabs;
  const setting = isSettingsSection(name);
  const url = setting ? settingsSectionUrl(name) : 'starfield://' + name + '/';
  const exist = tabs.tabs.find((t) => t.url === url || t.url === url.slice(0, -1));
  if (exist) {
    tabs.activate(exist.id);
    return;
  }
  if (setting) {
    // 设置页各分区共用同一个标签：已开着设置页时直接改前端路由，不另开标签也不整页重载
    const settingsTab = tabs.tabs.find((t) => /^starfield:\/\/settings(?:\/|$)/.test(t.url));
    if (settingsTab) {
      tabs.activate(settingsTab.id);
      if (settingsTab.view && !settingsTab.hibernated) {
        settingsTab.view.webContents
          .executeJavaScript(
            `history.pushState({}, '', ${JSON.stringify('/' + name)}); window.dispatchEvent(new PopStateEvent('popstate'));`,
          )
          .catch(() => tabs.go(url, settingsTab.id));
      } else {
        tabs.go(url, settingsTab.id);
      }
      return;
    }
  }
  tabs.create({ url, activate: true });
}

export function focusMain(argv: string[]): void {
  const r = current();
  if (!r || r.win.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (r.win.isMinimized()) r.win.restore();
  r.win.show();
  r.win.focus();
  const urlArg = (argv || []).find((a) => /^https?:\/\//i.test(a));
  if (urlArg && r.tabs) r.tabs.create({ url: urlArg, activate: true });
}

export function setChromeHeight(h: number, side?: number, wc?: Electron.WebContents): void {
  const rec = wc ? recordOf(wc) : current();
  if (!rec) return;
  const next = Math.max(40, Math.round(h));
  const nextSide =
    typeof side === 'number' && Number.isFinite(side)
      ? Math.max(0, Math.round(side))
      : rec.sideWidth;
  if (Math.abs(next - rec.chromeHeight) < 1 && nextSide === rec.sideWidth) return;
  rec.chromeHeight = next;
  rec.sideWidth = nextSide;
  status.setSideOffset(rec.win, nextSide);
  if (debug.enabled) console.log('[layout]', rec.id, 'chrome=' + next, 'side=' + nextSide);
  layout(rec);
}

export function toggleMaximize(rec?: WindowRecord | null): void {
  const r = rec || current();
  if (!r || r.win.isDestroyed()) return;
  if (r.win.isMaximized()) r.win.unmaximize();
  else r.win.maximize();
}

export function minimize(rec?: WindowRecord | null): void {
  const r = rec || current();
  if (r && !r.win.isDestroyed()) r.win.minimize();
}

export function closeWindow(rec?: WindowRecord | null): void {
  const r = rec || current();
  if (r && !r.win.isDestroyed()) r.win.close();
}

export function withContext<T>(rec: WindowRecord | null, fn: () => T): T {
  ctx = rec || null;
  try {
    return fn();
  } finally {
    ctx = null;
  }
}

export function recordCount(): number {
  return records.size;
}

export function setExtensions(list: ToolbarExtension[]): void {
  for (const r of records.values()) {
    r.extensions = list || [];
    scheduleState(r);
  }
}

export function allRecords(): WindowRecord[] {
  return Array.from(records.values());
}

export type { WindowRecord };
