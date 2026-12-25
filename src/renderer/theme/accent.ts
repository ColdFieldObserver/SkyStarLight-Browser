import {
  createDarkTheme,
  createLightTheme,
  webDarkTheme,
  webLightTheme,
  type BrandVariants,
  type Theme as FluentTheme,
} from '@fluentui/react-components';
import { DEFAULT_ACCENT, normalizeAccent, type ResolvedScheme } from '@shared/appearance';

// ==== 强调色主题：只重建 Fluent 品牌色阶，中性色 / 状态色 / 调色板保持 web 主题不变 ====
// Fluent 的 createLightTheme / createDarkTheme 中，只有 brand[10..160] 衍生的令牌随传入的品牌
// 色阶变化（createLightTheme(brandWeb) 就是 webLightTheme），因此换掉 ramp 就等价于“只改强调色”。
// 色阶亮度分布参照 Fluent web 品牌色（#0f6cbd）的 16 级：80 为主色，往下逐级压暗、往上逐级提亮。

type Step = 10 | 20 | 30 | 40 | 50 | 60 | 70 | 80 | 90 | 100 | 110 | 120 | 130 | 140 | 150 | 160;

const STEPS: Step[] = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160];
// 0 = 最暗端 / 主色端，1 = 主色 / 最亮端
const DARK_T: Record<number, number> = { 10: 0, 20: 0.16, 30: 0.28, 40: 0.44, 50: 0.59, 60: 0.75, 70: 0.875, 80: 1 };
const LIGHT_T: Record<number, number> = { 90: 0.22, 100: 0.4, 110: 0.49, 120: 0.58, 130: 0.69, 140: 0.8, 150: 0.91, 160: 1 };

// 白字 / 深色字都可读的阈值（正文 4.5 过严，UI 图标、选中条、链接按 4.0 取）
const FG_CONTRAST = 4.0;
const WHITE = '#ffffff';
const DARK_INK = '#242424';
// 深色模式的界面底色（grey[16]，与 webDarkTheme 的 colorNeutralBackground1 一致）
const DARK_BG = '#292929';

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return [Math.round(h), s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const to = (v: number): string =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return '#' + to(r) + to(g) + to(b);
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const channel = (v: number): number => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function brandRamp(accent: string): BrandVariants {
  const [h, s, l] = hexToHsl(accent);
  const darkL = Math.max(5, l * 0.22);
  const lightL = Math.min(97, l + (100 - l) * 0.92);
  const out: Record<number, string> = {};
  for (const step of STEPS) {
    if (step <= 80) {
      const t = DARK_T[step] ?? 1;
      out[step] = hslToHex(h, Math.min(100, s * (0.7 + 0.3 * t)), darkL + (l - darkL) * t);
    } else {
      const t = LIGHT_T[step] ?? 1;
      out[step] = hslToHex(h, s * (1 - 0.25 * t * t), l + (lightL - l) * t);
    }
  }
  return out as unknown as BrandVariants;
}

// 把某个颜色沿同色相增减亮度，直到在指定底色上达到可读对比度
function ensureContrast(color: string, bg: string, dir: 1 | -1): string {
  const [h, s, start] = hexToHsl(color);
  let l = start;
  for (let i = 0; i < 100; i++) {
    const next = hslToHex(h, s, l);
    if (contrast(next, bg) >= FG_CONTRAST) return next;
    l = Math.max(0, Math.min(100, l + dir));
  }
  return hslToHex(h, s, l);
}

function shiftLightness(color: string, delta: number): string {
  const [h, s, l] = hexToHsl(color);
  return hslToHex(h, s, Math.max(0, Math.min(100, l + delta)));
}

interface ThemeOverrides {
  colorNeutralForegroundOnBrand: string;
  [key: string]: string;
}

function overridesFor(scheme: ResolvedScheme, ramp: BrandVariants): ThemeOverrides {
  // 实心主色底（主按钮 / 选中项）上的文字：亮色强调色改用深色字，避免白字糊在浅底上
  const solidBg = scheme === 'light' ? ramp[80] : ramp[70];
  const onBrand =
    contrast(solidBg, WHITE) >= contrast(solidBg, DARK_INK) ? WHITE : DARK_INK;
  const base: ThemeOverrides = { colorNeutralForegroundOnBrand: onBrand };

  // 强调色在浅色界面上做文字 / 图标 / 边框时的对比度校正（只影响品牌色令牌，不碰中性色）
  const bg = scheme === 'light' ? WHITE : DARK_BG;
  const start = scheme === 'light' ? ramp[80] : ramp[100];
  if (contrast(start, bg) >= FG_CONTRAST) return base;

  const dir = scheme === 'light' ? -1 : 1;
  const fg = ensureContrast(start, bg, dir);
  const hover = shiftLightness(fg, dir * 5);
  const pressed = shiftLightness(fg, dir * 10);
  return {
    ...base,
    colorBrandForeground1: fg,
    colorBrandForeground2: fg,
    colorBrandForeground2Hover: hover,
    colorBrandForeground2Pressed: pressed,
    colorBrandForegroundLink: fg,
    colorBrandForegroundLinkHover: hover,
    colorBrandForegroundLinkPressed: pressed,
    colorBrandForegroundLinkSelected: fg,
    colorCompoundBrandForeground1: fg,
    colorCompoundBrandForeground1Hover: hover,
    colorCompoundBrandForeground1Pressed: pressed,
    colorNeutralForeground2BrandHover: hover,
    colorNeutralForeground2BrandPressed: pressed,
    colorNeutralForeground2BrandSelected: fg,
    colorNeutralForeground3BrandHover: hover,
    colorNeutralForeground3BrandPressed: pressed,
    colorNeutralForeground3BrandSelected: fg,
    colorBrandStroke1: fg,
    colorCompoundBrandStroke: fg,
    colorCompoundBrandStrokeHover: hover,
    colorCompoundBrandStrokePressed: pressed,
    colorNeutralStrokeAccessibleSelected: fg,
    colorBrandForegroundOnLight: fg,
    colorBrandForegroundOnLightHover: hover,
    colorBrandForegroundOnLightPressed: pressed,
    colorBrandForegroundOnLightSelected: fg,
  };
}

const cache = new Map<string, FluentTheme>();

// 由当前实际显示的深浅模式 + 强调色得到 Fluent 主题；默认强调色直接用原生 web 主题
export function accentTheme(scheme: ResolvedScheme, accentInput?: string | null): FluentTheme {
  const accent = normalizeAccent(accentInput);
  if (accent === DEFAULT_ACCENT) return scheme === 'dark' ? webDarkTheme : webLightTheme;
  const key = `${scheme}:${accent}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const ramp = brandRamp(accent);
  const base = scheme === 'dark' ? createDarkTheme(ramp) : createLightTheme(ramp);
  const themed = { ...base, ...overridesFor(scheme, ramp) } as FluentTheme;
  if (cache.size >= 48) cache.clear();
  cache.set(key, themed);
  return themed;
}
