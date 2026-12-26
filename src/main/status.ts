import { BrowserWindow } from 'electron';
import path from 'node:path';
import * as debug from './debug';
import { getTheme } from './store/settings';

// ==== 链接地址气泡 ====
// 网页是独立的 WebContentsView，盖在外壳 DOM 之上，左下角的链接预览只能用透明小窗承载。
// 窗口尺寸固定、卡片按文字收缩单行省略，避免每次换链接都 resize 造成闪动；
// 显隐只做 opacity 淡入淡出，不平移窗口本身。
const WIN_W = 480;
const WIN_H = 42;
const GAP = 8;
// 与 StatusApp 的 opacity 过渡（120ms）对齐：等卡片淡出完成再隐藏窗口
const FADE_OUT_MS = 140;
// 链接可能很长（data: 之类），超长文本在卡片里本来就会省略，限制 IPC 体积
const MAX_URL = 2048;

export type LinkSource = 'hover' | 'focus';

interface StatusEntry {
  owner: BrowserWindow;
  win: BrowserWindow;
  hover: string;
  focus: string;
  // 已下发给渲染层的地址：'' 表示卡片已淡出或尚未显示
  shown: string;
  hideTimer: NodeJS.Timeout | null;
}

const entries = new Map<number, StatusEntry>();
// 纵向标签栏时左侧被侧栏占掉，气泡要贴到网页内容区左下角而不是盖在侧栏上
const sideOffsets = new Map<number, number>();

function place(win: BrowserWindow, s: BrowserWindow): void {
  if (win.isDestroyed() || s.isDestroyed()) return;
  const cb = win.getContentBounds();
  const side = sideOffsets.get(win.id) || 0;
  const next = {
    x: cb.x + side,
    y: cb.y + cb.height - WIN_H - GAP,
    width: WIN_W,
    height: WIN_H,
  };
  const cur = s.getBounds();
  if (
    cur.x !== next.x ||
    cur.y !== next.y ||
    cur.width !== next.width ||
    cur.height !== next.height
  ) {
    s.setBounds(next);
  }
}

// 外壳上报 sideWidth 变化时调用：让可见气泡跟着侧栏边界移动
export function setSideOffset(win: BrowserWindow, side: number): void {
  if (!win || win.isDestroyed()) return;
  const next = Math.max(0, Math.round(side || 0));
  if (next === (sideOffsets.get(win.id) || 0)) return;
  if (next) sideOffsets.set(win.id, next);
  else sideOffsets.delete(win.id);
  const entry = entries.get(win.id);
  if (entry && !entry.win.isDestroyed() && entry.win.isVisible()) place(win, entry.win);
}

// 窗口加载完成或渲染层订阅就绪时补发当前地址（加载期间发出的消息会丢）
function flush(entry: StatusEntry): void {
  if (entry.win.isDestroyed() || !entry.shown) return;
  entry.win.webContents.send('status:url', entry.shown);
}

function ensure(win: BrowserWindow): StatusEntry | null {
  if (!win || win.isDestroyed()) return null;
  const id = win.id;
  const exist = entries.get(id);
  if (exist && !exist.win.isDestroyed()) return exist;
  if (exist) entries.delete(id);

  let s: BrowserWindow;
  try {
    s = new BrowserWindow({
      width: WIN_W,
      height: WIN_H,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      roundedCorners: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      // 气泡只做展示：不抢焦点、不响应鼠标，点击直接穿透到底下的网页
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      show: false,
      parent: win,
      webPreferences: {
        preload: path.join(__dirname, '../preload/page.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
        backgroundThrottling: false,
      },
    });
  } catch (e) {
    if (debug.enabled) console.log('[status] create failed', (e as Error).message);
    return null;
  }
  s.setIgnoreMouseEvents(true);

  const entry: StatusEntry = {
    owner: win,
    win: s,
    hover: '',
    focus: '',
    shown: '',
    hideTimer: null,
  };
  entries.set(id, entry);
  place(win, s);
  if (debug.enabled) console.log('[status] create', id);

  // 渲染层挂载并订阅 onLinkUrl 后会发 status:ready，补发加载期间错过的地址
  s.webContents.on('ipc-message', (_e, channel) => {
    if (channel === 'status:ready') flush(entry);
  });
  s.webContents.once('did-finish-load', () => flush(entry));
  s.on('closed', () => {
    if (entry.hideTimer) clearTimeout(entry.hideTimer);
    entry.hideTimer = null;
    if (entries.get(id) === entry) entries.delete(id);
  });

  // 首帧就带正确深浅主题，避免先按浅色画一帧再切深色造成闪烁
  s.loadURL(
    'starfield://app/status/index.html?theme=' + encodeURIComponent(JSON.stringify(getTheme())),
  );
  return entry;
}

function apply(entry: StatusEntry): void {
  const next = (entry.focus || entry.hover || '').slice(0, MAX_URL);
  if (next === entry.shown) return;
  entry.shown = next;
  const s = entry.win;
  if (s.isDestroyed()) return;

  if (!next) {
    // 先让卡片用 opacity 淡出，播完再从屏幕上隐藏窗口，避免内容被硬切
    s.webContents.send('status:url', '');
    if (!entry.hideTimer) {
      entry.hideTimer = setTimeout(() => {
        entry.hideTimer = null;
        if (s.isDestroyed() || entry.shown) return;
        if (s.isVisible()) {
          if (debug.enabled) console.log('[status] hide');
          s.hide();
        }
      }, FADE_OUT_MS);
    }
    return;
  }

  // 淡出途中来了新链接：取消隐藏，卡片原地淡回
  if (entry.hideTimer) {
    clearTimeout(entry.hideTimer);
    entry.hideTimer = null;
  }
  place(entry.owner, s);
  // 先让窗口可见再发地址：隐藏文档里的 CSS 过渡会直接跳到终态，先发就看不到淡入
  const wasVisible = s.isVisible();
  if (!wasVisible) s.showInactive();
  if (debug.enabled) console.log('[status]', wasVisible ? 'update' : 'show', next.slice(0, 120));
  s.webContents.send('status:url', next);
}

// 鼠标悬停（主进程 update-target-url）与键盘焦点（页面 preload 上报）共用；
// 同时存在时优先键盘焦点，焦点移开后回到当前悬停的链接
export function setLink(win: BrowserWindow, source: LinkSource, url: string): void {
  const entry = ensure(win);
  if (!entry) return;
  const value = typeof url === 'string' ? url.trim() : '';
  const prev = source === 'hover' ? entry.hover : entry.focus;
  if (debug.enabled && prev !== value) {
    console.log('[status]', source, JSON.stringify(value.slice(0, 120)));
  }
  if (source === 'hover') entry.hover = value;
  else entry.focus = value;
  apply(entry);
}

// 切换标签、主导航开始、窗口失焦时清空两种来源，避免残留上一页的链接
export function clearLinks(win: BrowserWindow): void {
  if (!win || win.isDestroyed()) return;
  const entry = entries.get(win.id);
  if (!entry) return;
  entry.hover = '';
  entry.focus = '';
  apply(entry);
}

// 主窗就绪时预创建状态窗并开始加载：首次悬停不用再等窗口创建与页面初始渲染
export function warmup(win: BrowserWindow): void {
  ensure(win);
}

// 主窗移动、缩放、切换全屏或改变布局时让可见气泡跟着内容区左下角走
export function syncStatus(win: BrowserWindow): void {
  if (!win || win.isDestroyed()) return;
  const entry = entries.get(win.id);
  if (!entry || !entry.win.isVisible()) return;
  place(win, entry.win);
}

export function destroyStatus(win: BrowserWindow): void {
  const entry = entries.get(win.id);
  if (!entry) return;
  if (entry.hideTimer) clearTimeout(entry.hideTimer);
  entry.hideTimer = null;
  entries.delete(win.id);
  sideOffsets.delete(win.id);
  if (!entry.win.isDestroyed()) entry.win.destroy();
}
