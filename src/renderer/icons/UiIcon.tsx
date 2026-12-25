import type { CSSProperties } from 'react';
import fluent from './fluent.json';

interface FluentIconDef {
  body: string;
  width?: number;
  height?: number;
}

const icons = fluent.icons as Record<string, FluentIconDef>;

export interface UiIconProps {
  icon: string;
  width?: number;
  height?: number;
  className?: string;
  style?: CSSProperties;
}

// 直接从本地 Fluent 子集同步渲染 SVG：
// 不走 @iconify/react 的 mounted useEffect 二段状态，避免首帧画空占位、下一帧再补图标造成闪动
export function UiIcon({ icon, width = 16, height = 16, className, style }: UiIconProps) {
  const name = icon.startsWith('fluent:') ? icon.slice('fluent:'.length) : icon;
  const def = icons[name];
  if (!def) return null;
  const vw = def.width || 20;
  const vh = def.height || 20;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${vw} ${vh}`}
      width={width}
      height={height}
      className={className}
      style={{ display: 'inline-block', ...style }}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: def.body }}
    />
  );
}
