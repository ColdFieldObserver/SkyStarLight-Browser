import { Icon } from '@iconify/react';
import type { CSSProperties } from 'react';

export interface UiIconProps {
  icon: string;
  width?: number;
  height?: number;
  className?: string;
  style?: CSSProperties;
}

// 统一图标入口：Iconify 渲染本地 Fluent UI System Icons 子集
export function UiIcon({ icon, width = 16, height = 16, className, style }: UiIconProps) {
  return <Icon icon={icon} width={width} height={height} className={className} style={style} />;
}
