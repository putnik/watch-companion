import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.resolve(__dirname, '..', 'public', 'icons');
fs.mkdirSync(iconsDir, { recursive: true });

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function samplePixel(nx, ny) {
  // Rounded square background (#18181b dark slate)
  const r = 0.22;
  const dx = Math.max(0, Math.abs(nx - 0.5) - (0.5 - r));
  const dy = Math.max(0, Math.abs(ny - 0.5) - (0.5 - r));
  if (dx * dx + dy * dy > r * r) {
    return [0, 0, 0, 0];
  }

  // Stylized Wikidata barcode (top half) + Crunchyroll orange accent bar (bottom)
  const bars = [
    { x0: 0.16, x1: 0.24, color: [204, 34, 34, 255] },
    { x0: 0.27, x1: 0.31, color: [204, 34, 34, 255] },
    { x0: 0.35, x1: 0.43, color: [51, 168, 102, 255] },
    { x0: 0.46, x1: 0.50, color: [51, 168, 102, 255] },
    { x0: 0.54, x1: 0.62, color: [0, 122, 184, 255] },
    { x0: 0.65, x1: 0.70, color: [0, 122, 184, 255] },
    { x0: 0.74, x1: 0.84, color: [244, 117, 33, 255] },
  ];

  if (ny >= 0.22 && ny <= 0.78) {
    for (const bar of bars) {
      if (nx >= bar.x0 && nx <= bar.x1) {
        return bar.color;
      }
    }
  }

  return [24, 24, 27, 255];
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 4;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const nx = (x + (sx + 0.5) / samples) / size;
          const ny = (y + (sy + 0.5) / samples) / size;
          const [pr, pg, pb, pa] = samplePixel(nx, ny);
          r += pr * (pa / 255);
          g += pg * (pa / 255);
          b += pb * (pa / 255);
          a += pa;
        }
      }
      const total = samples * samples;
      const avgA = a / total;
      const idx = (y * size + x) * 4;
      if (avgA > 0) {
        rgba[idx] = Math.round((r / total) / (avgA / 255));
        rgba[idx + 1] = Math.round((g / total) / (avgA / 255));
        rgba[idx + 2] = Math.round((b / total) / (avgA / 255));
        rgba[idx + 3] = Math.round(avgA);
      }
    }
  }

  return encodePng(size, size, rgba);
}

for (const size of [16, 48, 128]) {
  const png = renderIcon(size);
  const outPath = path.join(iconsDir, `icon-${size}.png`);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${size}x${size})`);
}
