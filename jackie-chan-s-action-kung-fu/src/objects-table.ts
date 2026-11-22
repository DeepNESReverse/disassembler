/**
 * Every kind of object the run meets, one picture a kind, with how many the run meets and in which
 * areas (STATUS §8): out/levels/kinds-raw.json (then kind-names.ts → kinds.json) and
 * out/levels/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts [step]
 *
 * Slots: 16, arrays at `$05B0 + $10·field + slot` (`$0600` flags, `$0610` x, `$0620` y, `$0630` the
 * frame, `$0640` the sprite set, `$0650` the kind, `$05B0` what it carries). The spawner (`$F4C9`)
 * sets the kind (`$F5CE`, from `$11`, which also picks its record at bank 8's `$8003 + 2k`); a
 * beaten enemy's drop is a new slot (`$B7F5`). Slot 0 is Jackie. A slot is live while `$0600,X` ≠ 0.
 *
 * The pictures are read off the game: the drawer (`$C353`, X = the slot) writes its sprites to the
 * page `$0200` (`$C3F3`-`$C449`); the page is taken as the NMI sends it (`$4014`), with the PPU's
 * sprite colours and the play's CHR banks from their shadows `$07E0-$07E5` (8 × 16 sprites, PPUCTRL
 * `$A0`: a tile's bit 0 picks `$0000`, R0-R1, or `$1000`, R2-R5).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr } from './level.ts';
import { Run } from './run.ts';

const step = Number(process.argv[2] ?? 1);

type Sprite = [number, number, number, number];
interface Look {
  sprites: Sprite[];
  palette: number[];
  banks: number[];
  frame: number;
  slot: number;
  pic: number;
}
interface Kind {
  kind: number;
  n: number;
  parts: Set<number>;
  sections: Set<number>;
  carries: Set<number>;
  first: number;
  look: Look | null;
  /** The best look per set of tiles: the puff is one set shared by many kinds. */
  looks: Map<string, Look>;
  slots: Set<number>;
}

const run = new Run();
const m = run.m;
const ram = m.ram;
const ppu = m.ppu as unknown as { palette: Uint8Array };
const owner = new Int8Array(64).fill(-1);
let pc = 0;
let slot = -1;
m.hooks.exec = (p) => {
  pc = p;
  if (p === 0xc353) slot = m.cpu.x;
};
const kinds = new Map<number, Kind>();
/** Jackie's row (slot 0). */
export const HERO = 0x100;
const slotKind = new Int16Array(16).fill(-1);
m.hooks.write = (a, v) => {
  if (a >= 0x200 && a < 0x300 && (a & 3) === 0) owner[(a - 0x200) >> 2] = pc >= 0xc353 && pc < 0xc460 ? slot : -1;
  if (a === 0x4014 && v === 2) snap();
};

const inPlay = () => ram[0x71] === 2 && ram[0x72] === 3;

function snap() {
  if (!inPlay()) return;
  for (let x = 0; x < 16; x++) {
    if (ram[0x600 + x] === 0) {
      slotKind[x] = -1;
      continue;
    }
    const k = x === 0 ? HERO : ram[0x650 + x];
    let e = kinds.get(k);
    if (!e) kinds.set(k, (e = { kind: k, n: 0, parts: new Set(), sections: new Set(), carries: new Set(), first: run.frame, look: null, looks: new Map(), slots: new Set() }));
    if (slotKind[x] !== k) e.n++;
    slotKind[x] = k;
    e.parts.add(ram[0xc5]);
    e.carries.add(ram[0x5b0 + x]);
    e.slots.add(x);
    const sprites: Sprite[] = [];
    for (let s = 0; s < 64; s++) {
      if (owner[s] !== x) continue;
      const o = 0x200 + s * 4;
      if (ram[o] >= 0xef) continue;
      if (Math.abs(ram[o + 3] - ram[0x610 + x]) > 48 || Math.abs(ram[o] - ram[0x620 + x]) > 64) continue;
      sprites.push([ram[o], ram[o + 1], ram[o + 2], ram[o + 3]]);
    }
    const pic = ram[0x630 + x];
    const key = sprites.map((s) => s[1]).sort((a, b) => a - b).join(',');
    const was = e.looks.get(key);
    if (sprites.length && sprites.length <= 24 && (!was || sprites.length > was.sprites.length)) {
      const r = ram.subarray(0x7e0, 0x7e6);
      const banks = [r[0] & 0xfe, r[0] | 1, r[1] & 0xfe, r[1] | 1, r[2], r[3], r[4], r[5]];
      e.looks.set(key, { sprites, palette: [...ppu.palette.slice(16, 32)], banks, frame: run.frame, slot: x, pic });
    }
  }
}

for (let f = 1; f < run.pads.length; f += step) {
  run.to(f);
  if (f % 10000 === 0) console.log(`frame ${f}: ${kinds.size} kinds`);
}

// Each kind's look: its biggest whose tiles no 4 kinds share (the puff of appearing and dying), else
// its biggest.
const kindsOfKey = new Map<string, number>();
for (const e of kinds.values()) for (const k of e.looks.keys()) kindsOfKey.set(k, (kindsOfKey.get(k) ?? 0) + 1);
for (const e of kinds.values()) {
  const all = [...e.looks].filter(([k]) => e.kind >= HERO || (kindsOfKey.get(k) ?? 0) < 4).map(([, l]) => l);
  const pool = all.length ? all : [...e.looks.values()];
  e.look = pool.reduce<Look | null>((b, l) => (!b || l.sprites.length > b.sprites.length ? l : b), null);
}

/** A look as a picture: the sprites' box, 8 × 16 each. */
export function picture(look: Look): { w: number; h: number; px: Int32Array } {
  const xs = look.sprites.map((s) => s[3]);
  const ys = look.sprites.map((s) => s[0] + 1);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) + 8 - x0, h = Math.max(...ys) + 16 - y0;
  const px = new Int32Array(w * h).fill(-1);
  for (const [y, tile, attr, x] of [...look.sprites].reverse()) {
    for (let r = 0; r < 16; r++) {
      const row = attr & 0x80 ? 15 - r : r;
      const t = (tile & 0xfe) + (row >> 3);
      const a = ((tile & 1) << 12) | (t << 4) | (row & 7);
      const base = look.banks[a >> 10] * 0x400 + (a & 0x3ff);
      const lo = chr[base], hi = chr[base + 8];
      for (let c = 0; c < 8; c++) {
        const bit = attr & 0x40 ? c : 7 - c;
        const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (!v) continue;
        px[(y + 1 - y0 + r) * w + x - x0 + c] = NES_RGB[look.palette[(attr & 3) * 4 + v] & 0x3f];
      }
    }
  }
  return { w, h, px };
}

mkdirSync('out/levels/kinds', { recursive: true });
const h = (v: number) => (v >= HERO ? 'hero' : v.toString(16).toUpperCase().padStart(2, '0'));
const out = [...kinds.values()]
  .sort((a, b) => a.kind - b.kind)
  .map((e) => {
    let size = null;
    if (e.look) {
      const p = picture(e.look);
      writeFileSync(`out/levels/kinds/${h(e.kind).toLowerCase()}.png`, encodePng(p.px, p.w, p.h, 1));
      size = { w: p.w, h: p.h };
    }
    return {
      kind: e.kind,
      id: h(e.kind),
      seen: e.n,
      parts: [...e.parts].sort((a, b) => a - b),
      carries: [...e.carries].sort((a, b) => a - b),
      slots: [...e.slots].sort((a, b) => a - b),
      first: e.first,
      look: e.look ? { frame: e.look.frame, slot: e.look.slot, sprites: e.look.sprites.length, picture: e.look.pic } : null,
      img: e.look ? `kinds/${h(e.kind).toLowerCase()}.png` : null,
      ...size,
    };
  });
writeFileSync('out/levels/kinds-raw.json', JSON.stringify({ kinds: out }, null, 1) + '\n');
for (const k of out) console.log(`$${k.id}: seen ${k.seen}, areas ${k.parts.map((p) => p.toString(16)).join(',')}, carries ${k.carries.map((p) => p.toString(16)).join(',')}, slots ${k.slots.join(',')}, first ${k.first}, ${k.look ? `${k.look.sprites} sprites (frame ${k.look.frame})` : 'never drawn'}`);
