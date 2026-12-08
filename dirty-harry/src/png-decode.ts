// A PNG read into RGBA bytes (palette with tRNS, RGB, RGBA; 8 bit or less a palette pixel), for Node:
// src/level1-3d.ts measures the rooms' pictures with the player's own measures (games/dirty-harry.js).
import { inflateSync } from 'node:zlib';
/** A PNG (palette 1-8 bit with tRNS, RGB, RGBA; 8 bit) as RGBA bytes. */
export function decodePng(buf: Buffer): { width: number; height: number; data: Uint8ClampedArray } {
  let p = 8, w = 0, h = 0, depth = 8, type = 0, pal: Buffer | null = null, trns: Buffer | null = null;
  const idat: Buffer[] = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), kind = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (kind === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; }
    else if (kind === 'PLTE') pal = d; else if (kind === 'tRNS') trns = d; else if (kind === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const ch = type === 3 ? 1 : type === 2 ? 3 : type === 6 ? 4 : type === 0 ? 1 : 2;
  const bpp = Math.max(1, (ch * depth) >> 3), stride = Math.ceil((w * ch * depth) / 8);
  const out = new Uint8Array(h * stride);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = out.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = v & 255;
    }
    prev = cur;
  }
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4, row = out.subarray(y * stride);
    if (type === 3) {
      const bit = x * depth, idx = (row[bit >> 3] >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
      data[o] = pal![idx * 3]; data[o + 1] = pal![idx * 3 + 1]; data[o + 2] = pal![idx * 3 + 2]; data[o + 3] = trns && idx < trns.length ? trns[idx] : 255;
    } else if (type === 2) { data[o] = row[x * 3]; data[o + 1] = row[x * 3 + 1]; data[o + 2] = row[x * 3 + 2]; data[o + 3] = 255; }
    else if (type === 6) { data.set(row.subarray(x * 4, x * 4 + 4), o); }
    else { data[o] = data[o + 1] = data[o + 2] = row[x]; data[o + 3] = 255; }
  }
  return { width: w, height: h, data };
}
