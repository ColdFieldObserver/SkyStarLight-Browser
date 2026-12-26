// 收藏对话框：一个居中的独立透明小窗（内容区是原生 WebContentsView，画在外壳里会被盖住）
import { BrowserWindow } from 'electron';
import path from 'node:path';
import { getTheme } from './store/settings';

export interface BookmarkDialogInfo {
  url?: string;
  title?: string;
  favicon?: string | null;
  folders?: string[];
  folder?: string;
}

let dlg: BrowserWindow | null = null;

export function closeDialog(): void {
  if (dlg && !dlg.isDestroyed()) dlg.close();
  dlg = null;
}

export function isOpen(): boolean {
  return !!(dlg && !dlg.isDestroyed() && dlg.isVisible());
}

export function openBookmark(win: BrowserWindow | null, info: BookmarkDialogInfo): BrowserWindow {
  closeDialog();
  const W = 420;
  const H = 258;
  let x: number | undefined;
  let y: number | undefined;
  try {
    const b = win && !win.isDestroyed() ? win.getContentBounds() : null;
    if (b) {
      x = Math.round(b.x + (b.width - W) / 2);
      y = Math.round(b.y + (b.height - H) / 2 - 30);
    }
  } catch {
    /* 忽略 */
  }

  dlg = new BrowserWindow({
    width: W,
    height: H,
    x,
    y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    roundedCorners: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    // 卡片自带 1px 描边与透明留边，原生阴影会在外围带出一圈黑色渐变
    hasShadow: false,
    show: false,
    parent: win && !win.isDestroyed() ? win : undefined,
    webPreferences: {
      preload: path.join(__dirname, '../preload/shell.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  const q =
    '?url=' +
    encodeURIComponent(info?.url || '') +
    '&title=' +
    encodeURIComponent(info?.title || '') +
    '&favicon=' +
    encodeURIComponent(info?.favicon || '') +
    '&folder=' +
    encodeURIComponent(info?.folder || '书签栏') +
    '&folders=' +
    encodeURIComponent(JSON.stringify(info?.folders || ['书签栏'])) +
    // 首帧就带正确深浅主题，避免先按浅色画一帧再切深色造成的闪烁
    '&theme=' +
    encodeURIComponent(JSON.stringify(getTheme()));
  dlg.loadURL('starfield://bookmark/' + q);
  dlg.once('ready-to-show', () => {
    if (!dlg || dlg.isDestroyed()) return;
    dlg.show();
    dlg.focus();
    // 窗口真正显示后再让渲染层播一次打开动画，避免隐藏期动画跑掉或重播
    dlg.webContents.send('dialog:shown');
  });
  dlg.on('closed', () => {
    dlg = null;
  });
  return dlg;
}
