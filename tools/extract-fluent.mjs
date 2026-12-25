// 从 @iconify-json/fluent 抽取用到的图标子集到 src/renderer/icons/fluent.json
// 渲染层只注册本地集合，CSP 下不会请求 Iconify 在线 API
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'node_modules', '@iconify-json', 'fluent', 'icons.json');
const target = path.join(root, 'src', 'renderer', 'icons', 'fluent.json');

// 这里列出渲染层用到的所有 Fluent UI System Icons 名称（不含尺寸与风格后缀）
const NAMES = [
  'add',
  'arrow-clockwise',
  'arrow-down',
  'arrow-download',
  'arrow-left',
  'arrow-redo',
  'arrow-right',
  'arrow-sync',
  'arrow-undo',
  'arrow-up',
  'arrow-up-right',
  'arrow-reset',
  'apps',
  'broom',
  'developer-board',
  'bookmark',
  'bookmark-add',
  'calendar',
  'checkmark',
  'checkmark-circle',
  'chevron-down',
  'chevron-left',
  'chevron-right',
  'chevron-up',
  'clipboard',
  'cloud',
  'code',
  'color',
  'copy',
  'cut',
  'dark-theme',
  'database',
  'delete',
  'dismiss',
  'document',
  'document-code',
  'edit',
  'error-circle',
  'eye',
  'eye-off',
  'filter',
  'folder',
  'glance',
  'globe',
  'history',
  'home',
  'inprivate-account',
  'info',
  'key',
  'keyboard',
  'line-horizontal-1',
  'link',
  'lock-closed',
  'maximize',
  'minimize',
  'more-horizontal',
  'navigation',
  'panel-left',
  'paperclip',
  'paint-bucket',
  'paste',
  'password',
  'person',
  'play',
  'print',
  'puzzle-cube',
  'save',
  'search',
  'settings',
  'shield',
  'shield-checkmark',
  'square-multiple',
  'star',
  'star-add',
  'subtract',
  'tab',
  'tab-in-private',
  'terminal',
  'text-description',
  'wand',
  'warning',
  'weather-moon',
  'weather-sunny',
  'window',
  'window-console',
  'window-new',
];

const SIZES = ['16', '20', '24'];
const STYLES = ['regular', 'filled'];

const all = JSON.parse(fs.readFileSync(source, 'utf8'));
const icons = {};
for (const name of NAMES) {
  for (const size of SIZES) {
    for (const style of STYLES) {
      const key = `${name}-${size}-${style}`;
      if (all.icons[key]) icons[key] = all.icons[key];
    }
  }
}

const out = {
  prefix: all.prefix,
  icons,
  width: all.width,
  height: all.height,
};

fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, JSON.stringify(out), 'utf8');
console.log(
  `[icons:fluent] 已抽取 ${Object.keys(icons).length} 个图标到 ${path.relative(root, target)}`,
);
