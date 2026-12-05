/**
 * Which map line the field's first line shows (STATUS §5): on frames of a stage's visit, the camera as
 * the NMI writes the field's scroll (`$DA0B`: `STA $2005` with `$25`; `$DC91` from the landing on, when the
 * player state `$067E,X` ≥ 0 sends the NMI through `$DC8A`), `$25`/`$26` then, the plane y the
 * PPU drew line 0 from (machine.ts `lineY`), and the offset k for which the nametable's tiles on the
 * field equal the decoded map at line (camera & $7FFF) + k + field line (the most matching k, of 0-47).
 *
 *   node --experimental-strip-types --no-warnings src/experiments/field-line.ts <stage> [--from 340] [--to 400] [--show 12]
 */
import { intoStage } from '../visit.ts';
import { decodeMap } from '../level.ts';
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';

const n = Number(positional()[0] ?? 1);
const from = Number(opt('from') ?? 340);
const to = Number(opt('to') ?? 400);
const map = decodeMap();
const run = intoStage(n);
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
let camScroll = 0, y25 = 0, n26 = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  if (p === 0xda0b || p === 0xdc91) {
    camScroll = (m.ram[0x28] << 8) | m.ram[0x27];
    y25 = m.ram[0x25];
    n26 = m.ram[0x26];
  }
};
const nt = new Uint8Array(0x1000);
let at100 = { cam: 0, y25: 0, n26: 0 };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line !== 100) return;
  for (let k = 0; k < 4; k++) nt.set(ppu.vram.subarray(ppu.bank(k), ppu.bank(k) + 0x400), k * 0x400);
  at100 = { cam: camScroll, y25, n26 };
};
const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
const ks = new Map<string, number>();
for (let f = from; f <= to; f++) {
  run.to(f);
  const c = at100.cam & 0x7fff;
  let best = -1, bestBad = Infinity;
  for (let k = 0; k < 48; k++) {
    let bad = 0;
    for (let L = 0; L < 194; L += 3) {
      const py = m.lineY[L] % 480;
      const nb = py >= 240 ? 0x800 : 0;
      const line = c + k + L;
      for (let x = 0; x < 256; x += 8) if (nt[nb + ((py % 240) >> 3) * 32 + (x >> 3)] !== map.tiles[(line >> 3) * 32 + (x >> 3)]) bad++;
    }
    if (bad < bestBad) { bestBad = bad; best = k; }
  }
  const key = `k ${best} (${bestBad} off), camera parity ${at100.cam & 1}, $1F ${m.ram[0x1f] & 1}`;
  ks.set(key, (ks.get(key) ?? 0) + 1);
  if (f < from + Number(opt('show') ?? 12)) console.log(`frame ${f}: camera $${h(at100.cam, 4)} $25 ${h(at100.y25)} $26 ${at100.n26} line 0 plane y ${m.lineY[0]}: k ${best} (${bestBad} tiles off)`);
}
for (const [k, c] of ks) console.log(`${c} frames: ${k}`);
