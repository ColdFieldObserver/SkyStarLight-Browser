import { BrowserWindow, ipcMain, screen } from 'electron';
import path from 'node:path';
import * as debug from './debug';
import { getTheme } from './store/settings';
import type { MenuItem, PanelPayload } from '@shared/types';

// 自绘菜单面板：不用系统原生菜单，全部走这个透明小窗
// 尺寸常量与 PanelApp.tsx 的 card / item / sep 保持一致：
// 行高 30px，分隔线 1px + 上下各 5px 外边距 = 11px，面板上下 padding 6px、边框 1px
const ROW_H = 30;
const SEP_H = 11;
const PAD_V = 12;
const BORDER = 2;
const PANEL_W = 236;
// 卡片四周留出的透明边距：圆角在这里裁，边缘不会出现硬色差
const PAD = 8;

type MenuHandler = ((item: MenuItem | null | undefined) => void) | null;

interface OpenMenuOptions {
  items: MenuItem[];
  handlers?: MenuHandler[];
  win?: BrowserWindow | null;
  x?: number;
  y?: number;
  width?: number;
}

let panel: BrowserWindow | null = null;
let panelReady: Promise<BrowserWindow> | null = null;
let handlers: MenuHandler[] | null = null;
let items: MenuItem[] | null = null;

// 打开菜单时先让隐藏的面板把新内容画完、量出真实高度，再一次性摆好位置并显示。
// 之前先按估算高度 show 出来、渲染完再 resize，窗口会先空一帧再跳高度，看起来像闪了两下。
let openSeq = 0;
let pendingRender: {
  seq: number;
  timer: ReturnType<typeof setTimeout>;
  resolve: (height: number | null) => void;
} | null = null;

function settlePending(height: number | null): void {
  const p = pendingRender;
  if (!p) return;
  pendingRender = null;
  clearTimeout(p.timer);
  p.resolve(height);
}

function waitRendered(seq: number): Promise<number | null> {
  return new Promise((resolve) => {
    settlePending(null);
    const timer = setTimeout(() => {
      if (pendingRender && pendingRender.seq === seq) settlePending(null);
    }, 240);
    pendingRender = { seq, timer, resolve };
  });
}

function estimateHeight(list: MenuItem[]): number {
  let h = PAD_V + BORDER;
  for (const it of list) h += it.type === 'separator' ? SEP_H : ROW_H;
  return Math.max(56, Math.round(h));
}

export function isOpen(): boolean {
  return !!(panel && !panel.isDestroyed() && panel.isVisible());
}

export function closePanel(): void {
  // 作废还在等待渲染回调的打开请求，防止关闭后异步回调又把窗口 show 出来
  openSeq += 1;
  settlePending(null);
  handlers = null;
  items = null;
  if (panel && !panel.isDestroyed()) {
    // 窗口留着不销毁，下次弹出来就没有创建+首屏渲染的延迟
    if (panel.isVisible()) panel.hide();
    panel.webContents.send('panel:clear');
  }
}

function clampToWorkArea(
  x: number,
  y: number,
  w: number,
  h: number,
  win: BrowserWindow | null,
): { x: number; y: number } {
  let box: Electron.Rectangle | null = null;
  try {
    box = win && !win.isDestroyed() ? win.getContentBounds() : null;
  } catch {
    /* 忽略 */
  }
  if (box) {
    // 先夹在父窗口内容区里，超出就贴着边
    if (x + w > box.x + box.width) x = box.x + box.width - w - 4;
    if (y + h > box.y + box.height) y = box.y + box.height - h - 4;
    if (x < box.x + 4) x = box.x + 4;
    if (y < box.y + 4) y = box.y + 4;
  }
  const area = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y) }).workArea;
  if (x + w > area.x + area.width) x = area.x + area.width - w;
  if (y + h > area.y + area.height) y = area.y + area.height - h;
  if (x < area.x) x = area.x;
  if (y < area.y) y = area.y;
  return { x: Math.round(x), y: Math.round(y) };
}

function ensurePanel(win: BrowserWindow | null): Promise<BrowserWindow> {
  if (panel && !panel.isDestroyed() && panelReady) return panelReady;
  panel = new BrowserWindow({
    width: PANEL_W + PAD * 2,
    height: 200,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    roundedCorners: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    parent: win || undefined,
    webPreferences: {
      preload: path.join(__dirname, '../preload/panel.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      // 隐藏状态下也要及时处理 panel:clear 清空旧卡片，不能被后台节流拖住
      backgroundThrottling: false,
    },
  });

  panelReady = new Promise<BrowserWindow>((resolve) => {
    panel?.webContents.once('did-finish-load', () => resolve(panel as BrowserWindow));
    panel?.loadURL('starfield://app/panel/index.html');
  });

  panel.on('blur', () => {
    if (debug.enabled) console.log('[panel] blur → close');
    if (panel && !panel.isDestroyed()) closePanel();
  });
  panel.on('closed', () => {
    panel = null;
    panelReady = null;
    handlers = null;
    items = null;
  });
  return panelReady;
}

export function openMenu(opts: OpenMenuOptions): Promise<BrowserWindow | null> | null {
  const list = opts?.items || [];
  if (!list.length) return null;

  const win = opts.win && !opts.win.isDestroyed() ? opts.win : null;
  const width = opts.width || PANEL_W;
  const height = estimateHeight(list);
  // 窗口是「卡片 + 一圈透明边」，所以整体尺寸和位置都要往外撑 PAD
  const winW = width + PAD * 2;
  const originX = (opts.x || 0) - PAD;
  const originY = (opts.y || 0) - PAD;
  // 估算高度只用于兜底，真正显示前会按实测高度一次性定位与定尺寸

  items = list;
  handlers = opts.handlers || [];
  const mySeq = ++openSeq;

  return ensurePanel(win).then(async (p) => {
    if (!p || p.isDestroyed()) return null;
    // 连续打开两次时只让最新的一次继续，旧回调退出，免得旧菜单盖回去
    if (mySeq !== openSeq) return null;
    if (win && p.getParentWindow() !== win) {
      try {
        p.setParentWindow(win);
      } catch {
        /* 忽略 */
      }
    }
    const theme = getTheme();
    const payload: PanelPayload = { items: list, width, theme, seq: mySeq };
    // 隐藏期间先渲染卡片并量出实测高度，得到最终窗口宽高后再进入预绘阶段
    p.webContents.send('panel:items', payload);
    const measured = await waitRendered(mySeq);
    if (mySeq !== openSeq || p.isDestroyed()) return null;
    const cardH = measured && measured > 0 ? measured : height;
    const winH = cardH + PAD * 2;
    const pos = clampToWorkArea(originX, originY, winW, winH, win);
    // 屏外预绘：隐藏窗口不跑合成帧，直接改尺寸再 show 会让 DWM 先贴旧纹理或旧尺寸半截 tile；
    // 而放在目标位置透明预热也无法保证 opacity 恢复前新帧已提交。
    // 因此在所有显示器最左边界之外以最终宽高 showInactive（不抢焦点、不在任何屏幕可见），
    // 跑完两帧 rAF 并留出光栅化缓冲后纯平移回目标位置，用户看到的第一帧就是完整菜单。
    // offX 与目标 pos.x 差值取 step 整数倍（step 保证乘缩放比后为整数物理像素），减小高 DPR 平移带来的尺寸舍入变化。
    const displays = screen.getAllDisplays();
    const minX = displays.length ? Math.min(...displays.map((d) => d.bounds.x)) : 0;
    const scale = screen.getDisplayNearestPoint(pos).scaleFactor || 1;
    const step = Number.isInteger(2 * scale) ? 2 : 4;
    const rawOffX = minX - winW - 64;
    const offX = pos.x - Math.round((pos.x - rawOffX) / step) * step;
    p.setBounds({ x: offX, y: pos.y, width: winW, height: winH });
    if (!p.isVisible()) p.showInactive();
    await Promise.race([
      p.webContents
        .executeJavaScript(
          'new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(function () { setTimeout(r, 20); }); }); })',
        )
        .catch(() => null),
      new Promise((r) => setTimeout(r, 150)),
    ]);
    if (mySeq !== openSeq || p.isDestroyed()) return null;
    p.setPosition(pos.x, pos.y);
    if (!p.isVisible()) p.show();
    if (!p.isFocused()) {
      p.focus();
      p.webContents.focus();
    }
    if (debug.enabled)
      console.log(
        '[panel] open',
        list.length,
        'items at',
        pos.x,
        pos.y,
        width + 'x' + cardH,
        'measured=' + measured,
      );
    if (debug.enabled) console.log('[panel] shown, visible=' + p.isVisible());
    return p;
  });
}

let wired = false;

export function register(): void {
  if (wired) return;
  wired = true;

  ipcMain.on('panel:pick', (event, payload: { index?: number }) => {
    if (!panel || panel.isDestroyed() || event.sender !== panel.webContents) return;
    const index = payload && typeof payload.index === 'number' ? payload.index : -1;
    const fn = handlers && handlers[index];
    const item = items && items[index];
    closePanel();
    if (typeof fn === 'function') {
      try {
        fn(item);
      } catch (e) {
        console.error('[panel] handler', (e as Error).message);
      }
    }
  });

  ipcMain.on('panel:close', (event) => {
    if (panel && !panel.isDestroyed() && event.sender === panel.webContents) closePanel();
  });

  ipcMain.on('panel:rendered', (event, payload: { height?: number; seq?: number }) => {
    if (!panel || panel.isDestroyed() || event.sender !== panel.webContents) return;
    if (!pendingRender || !payload || payload.seq !== pendingRender.seq) return;
    const h = Math.round(Number(payload.height) || 0);
    settlePending(h > 0 ? h : null);
  });
}
