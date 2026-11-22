/**
 * A PNG read into 0xRRGGBB pixels (non-interlaced; truecolour, truecolour with alpha, greyscale or
 * palette, 8 bits, palette also 1/2/4): the workshop's level maps (`battletoads-tools-next/public/levels-v2`),
 * which xrom-libs' `encodePng` wrote. A pixel with alpha 0 reads as -1.
 */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export interface Picture {
  width: number;
  height: number;
  rgb: Int32Array;
}

export function readPng(path: string): Picture {
  const b = readFileSync(path);
  let o = 8;
  let width = 0;
  let height = 0;
  let depth = 8;
  let type = 2;
  let palette: Buffer | null = null;
  let trns: Buffer | null = null;
  const idat: Buffer[] = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o);
    const kind = b.toString('latin1', o + 4, o + 8);
    const body = b.subarray(o + 8, o + 8 + len);
    if (kind === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      depth = body[8];
      type = body[9];
      if (body[12]) throw new Error(`${path}: interlaced`);
    } else if (kind === 'PLTE') palette = body;
    else if (kind === 'tRNS') trns = body;
    else if (kind === 'IDAT') idat.push(body);
    else if (kind === 'IEND') break;
    o += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const channels = type === 2 ? 3 : type === 6 ? 4 : type === 4 ? 2 : 1;
  const bpp = Math.max(1, (channels * depth) >> 3);
  const stride = Math.ceil((width * channels * depth) / 8);
  const out = new Int32Array(width * height);
  let prev = new Uint8Array(stride);
  let row = new Uint8Array(stride);
  let p = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[p++];
    for (let i = 0; i < stride; i++) {
      const x = raw[p++];
      const a = i >= bpp ? row[i - bpp] : 0;
      const up = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = x;
      if (filter === 1) v = x + a;
      else if (filter === 2) v = x + up;
      else if (filter === 3) v = x + ((a + up) >> 1);
      else if (filter === 4) {
        const pa = Math.abs(up - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + up - 2 * c);
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c);
      }
      row[i] = v & 255;
    }
    for (let x = 0; x < width; x++) {
      let r: number, g: number, bl: number, al = 255;
      if (type === 3) {
        const bits = depth;
        const idx = (row[(x * bits) >> 3] >> (8 - bits - ((x * bits) & 7))) & ((1 << bits) - 1);
        r = palette![idx * 3];
        g = palette![idx * 3 + 1];
        bl = palette![idx * 3 + 2];
        if (trns && idx < trns.length) al = trns[idx];
      } else if (type === 0 || type === 4) {
        r = g = bl = row[x * channels];
        if (type === 4) al = row[x * channels + 1];
      } else {
        r = row[x * channels];
        g = row[x * channels + 1];
        bl = row[x * channels + 2];
        if (type === 6) al = row[x * channels + 3];
      }
      out[y * width + x] = al === 0 ? -1 : (r << 16) | (g << 8) | bl;
    }
    [prev, row] = [row, prev];
  }
  return { width, height, rgb: out };
}
