// 生成 Fluent 风格应用图标：蓝色渐变圆角方块 + 四角星光
// 纯 Node 实现 PNG 编码，不依赖图像库或 ffmpeg
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SIZE = 256;

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tag = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tag, data])), 0);
  return Buffer.concat([len, tag, data, crc]);
}

// 四角星形距离场：两条交叉的尖角菱形
function starDistance(x, y) {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  // 星形由横竖两条尖角组成，中部收腰
  const d1 = ax * 0.36 + ay * 1.0 - 0.42;
  const d2 = ax * 1.0 + ay * 0.36 - 0.42;
  const d3 = Math.hypot(ax, ay) - 0.24;
  return Math.min(Math.min(d1, d2), d3);
}

const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  const row = y * (SIZE * 4 + 1);
  raw[row] = 0; // 过滤器：None
  for (let x = 0; x < SIZE; x++) {
    const u = (x + 0.5) / SIZE;
    const v = (y + 0.5) / SIZE;
    // 圆角矩形 SDF
    const r = 0.22;
    const qx = Math.abs(u - 0.5) - (0.5 - r);
    const qy = Math.abs(v - 0.5) - (0.5 - r);
    const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
    const inside = Math.min(Math.max(qx, qy), 0);
    const sdf = outside + inside - r;
    const alpha = Math.max(0, Math.min(1, 0.5 - sdf * SIZE * 0.5));

    // 蓝色 Fluent 渐变（左上浅、右下深）
    const t = Math.max(0, Math.min(1, (u + v) * 0.5));
    let cr = Math.round(56 + t * 8);
    let cg = Math.round(132 + t * 16);
    let cb = Math.round(240 - t * 16);

    // 星形：白色带柔光边
    const sd = starDistance((u - 0.5) * 2, (v - 0.5) * 2);
    const star = Math.max(0, Math.min(1, 0.5 - sd * 36));
    if (star > 0) {
      cr = Math.round(cr + (255 - cr) * star);
      cg = Math.round(cg + (255 - cg) * star);
      cb = Math.round(cb + (255 - cb) * star);
    }

    const o = row + 1 + x * 4;
    raw[o] = cr;
    raw[o + 1] = cg;
    raw[o + 2] = cb;
    raw[o + 3] = Math.round(alpha * 255);
  }
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // 位深
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

for (const rel of ['build/icon.png', 'assets/brand/starfield.png']) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, png);
  console.log(`[build-icon] 已生成 ${rel}`);
}
