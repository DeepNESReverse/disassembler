/**
 * Every kind of object and item box of the game, one picture a kind, as the game draws it on the run
 * (as Terminator 2's): out/levels/kinds.json + out/levels/kinds/<o|i><kind hex>.png (STATUS §9).
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * The kinds are the column records' (src/objects.ts): objects `$D0 + kind` in the eight slots at
 * `$05E4` (kind `$05E7 + 12 × slot`), item boxes `$C0 + kind` in the four at `$0100` (kind `$0103 + 8
 * × slot`). The sprites are given to slots by the drawers' own state, not by place: the object
 * drawer in the fixed bank (`$E5A3`-`$E6FF`) lays a slot's sprites with `$0646` = 12 × slot (STATUS
 * §9), the item drawer (`$CA30`-`$CA8E`) with Y = 8 × slot. The page is shown from the next `$4014`;
 * each sprite is drawn from the CHR the mapper maps at line 100 and that frame's sprite colours. Per
 * kind the commonest set of sprites wholly on the field, not faded.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { romFile } from './rom.ts';
import { Run } from './run.ts';
import { placeOf } from './maps.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; palette: Uint8Array };

/** A kind's key: 'o' + hex for an object, 'i' + hex for an item box. */
const key = (cls: 'o' | 'i', kind: number) => cls + kind.toString(16).padStart(2, '0');
let building = new Map<number, string>(), shown = new Map<number, string>();
m.hooks.write = (a) => {
  if (a === 0x4014) {
    shown = building;
    building = new Map();
    return;
  }
  if (a < 0x200 || a >= 0x300 || (a & 3) !== 0) return;
  const pc = m.cpu.pc;
  if (m.prgOffset(pc) < 0x1c000) return;
  if (pc >= 0xe5a3 && pc < 0xe700) {
    const slot = m.ram[0x646] / 12;
    if (Number.isInteger(slot) && slot < 8) building.set(a & 0xff, key('o', m.ram[0x5e7 + 12 * slot]));
  } else if (pc >= 0xca30 && pc < 0xca8f) {
    const slot = m.cpu.y / 8;
    if (Number.isInteger(slot) && slot < 4) building.set(a & 0xff, key('i', m.ram[0x103 + 8 * slot]));
  }
};
let sprPal: number[] = [], ctrl = 0, base0 = 0, base1 = 0;
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 100) {
    sprPal = [...ppu.palette.subarray(16, 32)];
    ctrl = ppu.ctrl;
    base0 = mapper.chrAt(0);
    base1 = mapper.chrAt(0x1000);
  }
  scanline(line);
};

/** A sprite relative to the set's top left: x, y, tile, attributes. */
type Sprite = [number, number, number, number];
interface Look { sprites: Sprite[]; palette: number[]; tall: boolean; low: boolean; banks: [number, number]; n: number; frame: number; stage: number }
const seen = new Map<string, Map<string, Look>>();
const stagesOf = new Map<string, Set<number>>();
const dark = (c: number) => (c & 0x0f) >= 0x0e || c === 0x0d || c === 0x1d;
const end = run.pads.length - 1;
for (let f = 150; f <= end; f++) {
  run.to(f);
  const r = m.ram;
  if (r[0x511] !== 2 || r[0x0d] & 0x80 || !placeOf(r[0x0d])) continue;
  const oam = nes.oam;
  const per = new Map<string, Sprite[]>();
  for (const [i, k] of shown) {
    if (oam[i] >= 0xef) continue;
    (per.get(k) ?? per.set(k, []).get(k)!).push([oam[i + 3], oam[i] + 1, oam[i + 1], oam[i + 2]]);
  }
  for (const [k, sprites] of per) {
    (stagesOf.get(k) ?? stagesOf.set(k, new Set()).get(k)!).add(r[0x0d] + 1);
    if (sprites.some((p) => p[0] < 8 || p[0] > 247 || p[1] < 40 || p[1] > 222)) continue;
    if (sprites.every((p) => [1, 2, 3].every((c) => dark(sprPal[(p[3] & 3) * 4 + c])))) continue;
    // Two of the same kind on screen at once: only the first's sprites (the drawer lays a slot at a time).
    const ax = Math.min(...sprites.map((p) => p[0])), ay = Math.min(...sprites.map((p) => p[1]));
    const rel = sprites.map(([x, y, t, a]) => [x - ax, y - ay, t, a] as Sprite).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    if (Math.max(...rel.map((p) => p[0])) > 64 || Math.max(...rel.map((p) => p[1])) > 64) continue;
    const id = JSON.stringify(rel) + rel.map((p) => sprPal.slice((p[3] & 3) * 4, (p[3] & 3) * 4 + 4).join('.')).join('|');
    if (!seen.has(k)) seen.set(k, new Map());
    const v = seen.get(k)!.get(id) ?? { sprites: rel, palette: sprPal, tall: (ctrl & 0x20) !== 0, low: (ctrl & 0x08) === 0, banks: [base0, base1] as [number, number], n: 0, frame: f, stage: r[0x0d] + 1 };
    v.n++;
    seen.get(k)!.set(id, v);
  }
}

const rom = romFile();
const chr = rom.subarray(16 + rom[4] * 0x4000);
mkdirSync('out/levels/kinds', { recursive: true });
function draw(look: Look, file: string) {
  const height = look.tall ? 16 : 8;
  const w = Math.max(...look.sprites.map((p) => p[0])) + 8, h = Math.max(...look.sprites.map((p) => p[1])) + height;
  const px = new Array(w * h).fill(-1);
  const at = (a: number) => chr[(a < 0x1000 ? look.banks[0] : look.banks[1]) + (a & 0xfff)];
  for (const [dx, dy, tile, attr] of [...look.sprites].reverse()) {
    for (let r = 0; r < height; r++) {
      let row = attr & 0x80 ? height - 1 - r : r;
      let base: number;
      if (look.tall) {
        base = ((tile & 1) << 12) | ((tile & 0xfe) << 4);
        if (row >= 8) (base += 16), (row -= 8);
      } else base = (look.low ? 0 : 0x1000) | (tile << 4);
      const lo = at(base + row), hi = at(base + row + 8);
      for (let j = 0; j < 8; j++) {
        const bit = attr & 0x40 ? j : 7 - j;
        const c = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (c && dy + r < h) px[(dy + r) * w + dx + j] = NES_RGB[look.palette[(attr & 3) * 4 + c] & 0x3f];
      }
    }
  }
  if (px.every((c) => c === -1)) return null;
  writeFileSync(file, encodePng(px, w, h, 1));
  return { w, h };
}

const out: Record<string, unknown>[] = [];
for (const [k, looks] of [...seen].sort((a, b) => a[0].localeCompare(b[0]))) {
  const best = [...looks.values()].sort((a, b) => b.n - a.n)[0];
  const size = draw(best, `out/levels/kinds/${k}.png`);
  out.push({ id: k, class: k[0] === 'o' ? 'object' : 'item', kind: parseInt(k.slice(1), 16), picture: size ? `kinds/${k}.png` : null, ...size, frame: best.frame, stage: best.stage, looks: looks.size, stages: [...(stagesOf.get(k) ?? [])].sort((a, b) => a - b) });
}
const unseen = [...stagesOf.keys()].filter((k) => !seen.has(k));
writeFileSync('out/levels/kinds.json', JSON.stringify({ kinds: out, drawnButNeverWhole: unseen }, null, 1) + '\n');
for (const o of out) console.log(`${o.id}: frame ${o.frame} stage ${o.stage}, ${o.looks} looks, ${o.w}×${o.h}, stages ${(o.stages as number[]).join(' ')}`);
console.log(`${out.length} kinds pictured; drawn but never whole: ${unseen.join(' ') || 'none'}`);
