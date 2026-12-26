import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import type { Theme } from '@shared/types';

// 主进程 tsconfig 不带 DOM 类型，这里只需要 preload 运行时的 location.protocol
declare const location: { protocol: string };

interface WrapEvent {
  target: unknown;
  stopImmediatePropagation(): void;
}

// 主进程 tsconfig 没有 DOM 库，只声明这里用到的少量形状
declare const window: {
  addEventListener(type: string, listener: (event: WrapEvent) => void, capture: boolean): void;
};
declare const document: {
  querySelector(selector: string): { className: string } | null;
  addEventListener(
    type: string,
    listener: (event: { target?: unknown; relatedTarget?: unknown }) => void,
    capture: boolean,
  ): void;
};

// 标签页的 WebContentsView 也会加载外站页面：只有 starfield:// 内部页才挂桥，
// 外站脚本拿不到浏览器内部通道，也少一个可被探测的全局对象。
const IS_INTERNAL = typeof location !== 'undefined' && location.protocol === 'starfield:';

const themeHandlers = new Set<(theme: Theme) => void>();

ipcRenderer.on('page:theme', (_event: IpcRendererEvent, theme: Theme) => {
  for (const fn of themeHandlers) {
    try {
      fn(theme);
    } catch (e) {
      console.error(e);
    }
  }
});

// ==== 链接地址气泡：主进程下发的当前链接 ====
// 状态窗与普通内部页共用这份 preload，只有状态窗会订阅 onLinkUrl
const urlHandlers = new Set<(url: string) => void>();

ipcRenderer.on('status:url', (_event: IpcRendererEvent, url: unknown) => {
  const value = typeof url === 'string' ? url : '';
  for (const fn of urlHandlers) {
    try {
      fn(value);
    } catch (e) {
      console.error(e);
    }
  }
});

if (IS_INTERNAL) {
  contextBridge.exposeInMainWorld('starfieldPage', {
    onTheme: (fn: (theme: Theme) => void) => {
      themeHandlers.add(fn);
      return () => themeHandlers.delete(fn);
    },
    onLinkUrl: (fn: (url: string) => void) => {
      urlHandlers.add(fn);
      // 窗口加载早于 React 挂载，最早发出的 status:url 会丢：订阅后主动要一次当前地址
      ipcRenderer.send('status:ready');
      return () => {
        urlHandlers.delete(fn);
      };
    },
  });
}

// ==== 链接地址气泡：键盘焦点落在链接上 ====
// 鼠标悬停由主进程 update-target-url 提供；键盘 Tab 聚焦链接不会触发该事件，
// 只能在页面里监听焦点变化并解析出绝对地址上报（外站页面同样生效，仅在隔离世界运行）。
interface LinkLike {
  href?: unknown;
  closest?: (selector: string) => LinkLike | null;
}

function linkUrlOf(target: unknown): string {
  if (!target || typeof target !== 'object') return '';
  const node = target as LinkLike;
  if (typeof node.closest !== 'function') return '';
  let anchor: LinkLike | null = null;
  try {
    anchor = node.closest('a[href], area[href]');
  } catch {
    return '';
  }
  if (!anchor) return '';
  const href = typeof anchor.href === 'string' ? anchor.href : '';
  // javascript: 伪链接没有可预览的目标地址
  return /^javascript:/i.test(href) ? '' : href;
}

let focusLink = '';

function reportFocusLink(url: string): void {
  if (url === focusLink) return;
  focusLink = url;
  ipcRenderer.send('page:link-focus', url);
}

document.addEventListener(
  'focusin',
  (event) => {
    reportFocusLink(linkUrlOf(event.target));
  },
  true,
);

document.addEventListener(
  'focusout',
  (event) => {
    // 焦点从一个链接跳到另一个链接时直接报新地址，避免先发空串造成气泡闪断；
    // 落到非链接元素（含窗口失焦）时清空
    reportFocusLink(linkUrlOf(event.relatedTarget));
  },
  true,
);

// ==== view-source：接管「自动换行」 ====
// Blink 给源码页的「自动换行」复选框挂了原生 change 监听：切换表格的 line-wrap 类，
// 同时经 PersistentRendererPrefsService 上报偏好。Electron 没有注册这个 Mojo 接口，
// 原生监听一触发就会以坏 IPC 消息终止渲染进程，页面随即掉进错误页。
// 源码页文档里的 location 是内层地址（看不到 view-source: 前缀），只能按页面结构识别：
// 监听器挂在 window 捕获阶段，先把事件截下来，再自己补上表格的 line-wrap 类。
interface WrapTarget {
  tagName?: string;
  checked?: boolean;
  closest?: (selector: string) => unknown;
}

window.addEventListener(
  'change',
  (event) => {
    const target = event.target as WrapTarget | null;
    if (!target || typeof target.closest !== 'function') return;
    if (target.tagName !== 'INPUT' || !target.closest('label.line-wrap-control')) return;
    const table = document.querySelector('.source-container table');
    if (!table) return;
    // 原生监听挂在 checkbox 自身（目标阶段），必须挡住整个传播过程它才不会被调用
    event.stopImmediatePropagation();
    table.className = target.checked ? 'line-wrap' : '';
  },
  true,
);
