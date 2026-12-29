import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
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
    raw[rowStart] = 0; // filter type 0
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function drawWeaveIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const bg = [0x1a, 0x1b, 0x4b, 0xff]; // #1A1B4B deep indigo
  const warp = [0x4c, 0x51, 0xbf, 0xff]; // lighter indigo warp
  const gold = [0xf5, 0x9e, 0x0b, 0xff]; // #F59E0B turmeric gold
  const cyan = [0x06, 0xb6, 0xd4, 0xff]; // #06B6D4 cyan weft

  const pad = maskable ? 0.2 : 0.12;
  const min = size * pad;
  const max = size * (1 - pad);
  const span = max - min;

  const warpCols = [0.18, 0.39, 0.61, 0.82];
  const weftRows = [0.22, 0.5, 0.78];
  const thick = Math.max(4, Math.round(span * 0.08));

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let color = bg;
      const nx = (x - min) / span;
      const ny = (y - min) / span;

      if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
        let isWarp = false;
        let warpIdx = -1;
        for (let i = 0; i < warpCols.length; i++) {
          if (Math.abs(x - (min + warpCols[i] * span)) <= thick / 2) {
            isWarp = true;
            warpIdx = i;
            break;
          }
        }

        let isWeft = false;
        let weftIdx = -1;
        for (let j = 0; j < weftRows.length; j++) {
          if (Math.abs(y - (min + weftRows[j] * span)) <= thick / 1.6) {
            isWeft = true;
            weftIdx = j;
            break;
          }
        }

        if (isWarp && isWeft) {
          // Interlaced over/under weave pattern
          const weftOver = (warpIdx + weftIdx) % 2 === 0;
          color = weftOver ? (weftIdx === 1 ? cyan : gold) : warp;
        } else if (isWeft) {
          color = weftIdx === 1 ? cyan : gold;
        } else if (isWarp) {
          color = warp;
        }
      }

      const idx = (y * size + x) * 4;
      buf[idx] = color[0];
      buf[idx + 1] = color[1];
      buf[idx + 2] = color[2];
      buf[idx + 3] = color[3];
    }
  }
  return encodePNG(size, size, buf);
}

const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon-192.png'), drawWeaveIcon(192, false));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), drawWeaveIcon(512, false));
fs.writeFileSync(path.join(outDir, 'icon-maskable-512.png'), drawWeaveIcon(512, true));
console.log('Generated PWA icons in public/icons');
