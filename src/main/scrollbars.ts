// 给所有页面统一注入 Fluent 配色的默认滚动条，深浅模式跟随 nativeTheme
import { app, webContents } from 'electron';
import type { WebContents } from 'electron';
import * as appearance from './appearance';

const COLORS = {
  light: { thumb: '#c8c8c8', track: '#f3f3f3' },
  dark: { thumb: '#616161', track: '#202020' },
};

let css: string | null = null;
const injectedKeys = new Map<number, string>();

function build(): string {
  const c = COLORS[appearance.resolved()];
  css = `:root { scrollbar-color: ${c.thumb} ${c.track}; }\n`;
  return css;
}

export function apply(wc: WebContents | null | undefined): void {
  if (!wc || wc.isDestroyed()) return;
  const rule = css || build();
  const prev = injectedKeys.get(wc.id);
  if (prev) {
    wc.removeInsertedCSS(prev).catch(() => {});
    injectedKeys.delete(wc.id);
  }
  try {
    wc.insertCSS(rule, { cssOrigin: 'user' })
      .then((key) => {
        if (!wc.isDestroyed()) injectedKeys.set(wc.id, key);
      })
      .catch(() => {});
  } catch {
    /* 页面可能正在销毁 */
  }
}

export function refresh(): void {
  build();
  for (const wc of webContents.getAllWebContents()) apply(wc);
}

export function register(): void {
  app.on('web-contents-created', (_e, wc) => {
    wc.on('did-finish-load', () => apply(wc));
    wc.on('destroyed', () => injectedKeys.delete(wc.id));
  });
}
