// 内置矢量图标：logo 与菜单/网页的兜底 SVG，全部使用 Fluent 蓝色系
import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';

export const ASSETS = path.join(app.getAppPath(), 'assets');
const UI_DIR = path.join(ASSETS, 'ui');
const EXT_ORDER = ['.webp', '.svg', '.png', '.gif', '.jpg', '.jpeg'];

let map: Map<string, string> | null = null;

function scan(): Map<string, string> {
  map = new Map();
  let files: string[] = [];
  try {
    files = fs.readdirSync(UI_DIR);
  } catch {
    return map;
  }
  for (const f of files) {
    const ext = path.extname(f.toLowerCase());
    if (!EXT_ORDER.includes(ext)) continue;
    const name = f.slice(0, -ext.length).toLowerCase();
    map.set(name, path.join(UI_DIR, f));
  }
  return map;
}

export function getIconPath(name: string): string | null {
  if (!name) return null;
  const hit = (map || scan()).get(name.toLowerCase());
  if (hit) return hit;
  scan();
  return (map as Map<string, string>).get(name.toLowerCase()) || null;
}

const PATHS: Record<string, string> = {
  back: '<path d="M15 4.5 7.5 12 15 19.5"/>',
  forward: '<path d="M9 4.5 16.5 12 9 19.5"/>',
  reload: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 3.5V8h-4.5"/>',
  stop: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  home: '<path d="M4 11.2 12 4l8 7.2V20h-5.6v-5.2h-4.8V20H4z"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  minimize: '<path d="M5 12h14"/>',
  maximize: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  newtab: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M15.5 15.5 20 20"/>',
  star: '<path d="M12 3.8l2.6 5.3 5.8.9-4.2 4.1 1 5.8L12 17.2 6.8 19.9l1-5.8-4.2-4.1 5.8-.9z"/>',
  bookmark: '<path d="M6.5 3.5h11v17l-5.5-3.9-5.5 3.9z"/>',
  history:
    '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 3.5V9h5.5"/><path d="M12 7.5V12l3.2 2"/>',
  download:
    '<path d="M12 4v10.5"/><path d="M7.8 10.5 12 14.7l4.2-4.2"/><path d="M4.5 17.5v2.5h15v-2.5"/>',
  extension:
    '<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M12 7.5v3M12 13.5v3M7.5 12h3M13.5 12h3"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.6"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  globe:
    '<circle cx="12" cy="12" r="8.2"/><path d="M3.8 12h16.4"/><path d="M12 3.8c2.4 2.4 3.6 5.2 3.6 8.2s-1.2 5.8-3.6 8.2c-2.4-2.4-3.6-5.2-3.6-8.2S9.6 6.2 12 3.8z"/>',
  settings:
    '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18"/>',
  trash: '<path d="M5 7h14"/><path d="M9 7V4.8h6V7"/><path d="M7 7l1 12.5h8L17 7"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M16 5.5H6.5A1 1 0 0 0 5.5 6.5V16"/>',
  external:
    '<path d="M14 4.5h5.5V10"/><path d="M19.5 4.5 11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
  shield: '<path d="M12 3.5 19 6v6c0 4.2-3 7.4-7 8.5-4-1.1-7-4.3-7-8.5V6z"/>',
  code: '<path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15"/>',
  print:
    '<path d="M7 8V4h10v4"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
  info: '<circle cx="12" cy="12" r="8.2"/><path d="M12 10.6v6"/><circle cx="12" cy="7.6" r="1.1" fill="#FFFFFF" stroke="none"/>',
};

export function fallbackSvg(name: string): string {
  const inner = PATHS[name] || PATHS.globe;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs><linearGradient id="chip" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#60a5fa"/><stop offset="1" stop-color="#2563eb"/>
  </linearGradient></defs>
  <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#chip)"/>
  <g transform="translate(14 14) scale(1.5)" fill="none" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${inner}</g>
</svg>`;
}

export function plainSvg(name: string): string {
  const inner = PATHS[name] || PATHS.globe;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#606060" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}

export function logoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#3b82f6"/><stop offset="1" stop-color="#1d4ed8"/>
  </linearGradient></defs>
  <rect x="2" y="2" width="60" height="60" rx="14" fill="url(#bg)"/>
  <path d="M32 9 L37 27 L55 32 L37 37 L32 55 L27 37 L9 32 L27 27 Z" fill="#FFFFFF"/>
</svg>`;
}
