/**
 * The user's own play in the workshop's player ("Record screens": every 8th frame's RAM, nametables
 * and palette, ~/.cache/xrom-player/snapshots/<cartridge>/<session>.jsonl): each stair the hero
 * takes — the section `$2D` changing — drawn as the screen before and the screen after, the
 * camera's field (nametable rows 6-29 at the camera `$26:$27`), the hero marked at (`$30`, `$32`).
 * The tiles are the stage's CHR from the cartridge (level.ts `chr`): the snapshots carry no CHR.
 *   node --experimental-strip-types --no-warnings src/experiments/play-stairs.ts <session.jsonl> [out dir]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { chr, stage, stairs, sections } from '../level.ts';

const [file, outDir = 'out/play-stairs'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const rows = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const dec = (s: string) => Uint8Array.from(Buffer.from(s, 'base64'));

function screen(r: { ram: string; vram: string; palette: string; pages: number[] }) {
  const ram = dec(r.ram), vram = dec(r.vram), pal = dec(r.palette);
  const s = ram[0xee];
  const pt = chr(stage(s));
  const cam = ram[0x26] | (ram[0x27] << 8);
  const W = 256, H = 192, px = new Uint32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = (cam + x) & 511, nt = r.pages[wx >> 8], row = 6 + (y >> 3), col = (wx & 255) >> 3;
    const t = vram[nt + row * 32 + col];
    const at = vram[nt + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
    const p = (at >> (((row >> 1) & 1) * 4 + ((col >> 1) & 1) * 2)) & 3;
    const lo = pt[t * 16 + (y & 7)], hi = pt[t * 16 + 8 + (y & 7)], b = 7 - (wx & 7);
    const c = ((lo >> b) & 1) | (((hi >> b) & 1) << 1);
    px[y * W + x] = NES_RGB[(c ? pal[p * 4 + c] : pal[0]) & 0x3f];
  }
  // The hero: a cross at ($30, $32 − 48).
  const hx = ram[0x30], hy = ram[0x32] - 48;
  for (let d = -6; d <= 6; d++) for (const [x, y] of [[hx + d, hy], [hx, hy + d]]) if (x >= 0 && x < W && y >= 0 && y < H) px[y * W + x] = 0xff00ff;
  return { px, ram, cam };
}

const s = dec(rows[0].ram)[0xee];
const secs = sections(1), st = stairs(1);
void secs; void st; void s;
let n = 0;
for (let i = 1; i < rows.length; i++) {
  const a = dec(rows[i - 1].ram), b = dec(rows[i].ram);
  if (a[0xee] !== b[0xee] || a[0x2d] === b[0x2d]) continue;
  // The last snapshot on the old section and the first one settled on the new (a few after).
  const before = screen(rows[i - 1]);
  const j = Math.min(rows.length - 1, i + 2);
  const after = screen(rows[j]);
  const W = 256, H = 192, pic = new Uint32Array(W * 2 * H + W * 2 * 8);
  for (let y = 0; y < H; y++) {
    pic.set(before.px.subarray(y * W, y * W + W), y * W * 2);
    pic.set(after.px.subarray(y * W, y * W + W), y * W * 2 + W);
  }
  const name = `${String(++n).padStart(2, '0')}-sec${a[0x2d]}-to-${b[0x2d]}-f${rows[i - 1].frame}`;
  writeFileSync(`${outDir}/${name}.png`, encodePng(pic.subarray(0, W * 2 * H), W * 2, H, 2));
  console.log(`${name}: before cam ${before.cam} hero (${before.ram[0x30]},${before.ram[0x32]}) world x ${before.cam + before.ram[0x30]}; after (f${rows[j].frame}) cam ${after.cam} hero (${after.ram[0x30]},${after.ram[0x32]}) world x ${after.cam + after.ram[0x30]}`);
}
