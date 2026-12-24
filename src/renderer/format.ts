// 时间、大小、字母头像等展示格式化工具（内部页共用）

function pad2(n: number): string {
  return n < 10 ? '0' + n : '' + n;
}

export function fmtTime(ts: number): string {
  const d = new Date(ts);
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

export function fmtDate(ts: number): string {
  const d = new Date(ts);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

export function fmtDay(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return '今天';
  const y = new Date(now.getTime() - 86400000);
  if (d.toDateString() === y.toDateString()) return '昨天';
  return fmtDate(ts);
}

export function fmtSize(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return (i === 0 ? n : n.toFixed(1)) + ' ' + units[i];
}

export function mb(n: number): string {
  return (n / 1048576).toFixed(1) + ' MB';
}

// Fluent Brand 色阶：蓝、青、紫、绿、橙、玫红、靛蓝、黄
const COLORS = [
  '#0f6cbd',
  '#2899f5',
  '#7f56d9',
  '#107c41',
  '#d83b01',
  '#e3008c',
  '#4f52b2',
  '#fc0',
];

export function palette(seed: string): string {
  let h = 0;
  const s = String(seed || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return COLORS[h % COLORS.length];
}

export function letterOf(text: string | null | undefined): string {
  const s = String(text || '?').replace(/^https?:\/\/(www\.)?/, '');
  return s.slice(0, 1).toUpperCase() || '?';
}
