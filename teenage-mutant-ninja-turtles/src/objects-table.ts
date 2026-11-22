/**
 * Every kind of object the run meets, one picture a kind, with how many the run meets and in which
 * areas (STATUS §8): out/levels/kinds-raw.json (then kind-names.ts → kinds.json) and
 * out/levels/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts [step]
 *
 * Slots: 16, arrays at `$0400 + $10·field + slot` (slot 0 the turtle). The spawner (bank 6 `$81EF`)
 * fills a slot from a 3-byte record (y, x, kind): `$0540,X` the record's kind byte, `$0440,X` the
 * kind proper (`$86E9[$0604]` by the kind byte's low 3 bits, or the byte itself below `$10`): the
 * kind is `$0440,X`, the value the game's routines go by; the turtle in slot 0 is the row `hero`. A slot is drawn when `$0450,X` bit 1 is
 * set and `$0400,X` (its sprite list) is not 0.
 *
 * The pictures are read off the game: the drawer `$C0C3` keeps the slot in `$0C` and writes its
 * sprites to the page `$0200` (`$C114-$C15C`), so a sprite belongs to the slot in `$0C` when it was
 * written. The page is taken as the NMI sends it (`$4014`), with the PPU's sprite colours and the
 * CHR banks then (8 × 16 sprites: a tile's bit 0 picks `$0000`, the 4 KB bank `$27`, or `$1000`,
 * `$28`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr, interior, overhead } from './level.ts';
import { Run } from './run.ts';

const step = Number(process.argv[2] ?? 1);

type Sprite = [number, number, number, number];
interface Look {
  sprites: Sprite[];
  palette: number[];
  banks: [number, number];
  frame: number;
  slot: number;
}
interface Kind {
  kind: number;
  /** Births seen: a slot taking this kind. */
  n: number;
  areas: Set<number>;
  maps: Set<string>;
  first: number;
  look: Look | null;
  bytes: Set<number>;
}

const run = new Run();
const m = run.m;
const ram = m.ram;
const ppu = m.ppu as unknown as { palette: Uint8Array };
const owner = new Int8Array(64).fill(-1);
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  pc = p;
  exec?.(p);
};
const kinds = new Map<number, Kind>();
export const HERO = 0x100;
const HERO_FRAME = 1200;
const slotKind = new Int16Array(16).fill(-1);
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300 && (a & 3) === 0) owner[(a - 0x200) >> 2] = pc >= 0xc0f2 && pc <= 0xc1b0 ? ram[0x0c] : -1;
  if (a === 0x4014 && v === 2) snap();
};

const chrBgOf = new Map<string, number>();
/** In play: `$34` = 6 on a map, its background CHR in (`$28`: not a scene between, STATUS §5). */
const inPlay = () => {
  if (ram[0x34] !== 6 || ram[0x48] > 5 || ram[0x5c] > 1) return false;
  const id = mapId();
  if (!chrBgOf.has(id)) chrBgOf.set(id, (ram[0x5c] ? interior(ram[0x48], ram[0x5d]) : overhead(ram[0x5d])).chrBg);
  return ram[0x28] === chrBgOf.get(id);
};
const mapId = () => (ram[0x5c] ? `in-${ram[0x48] + 1}-${ram[0x5d]}` : `top-${ram[0x5d] + 1}`);

function snap() {
  if (!inPlay()) return;
  for (let x = 0; x < 16; x++) {
    const drawn = (ram[0x450 + x] & 2) !== 0 && ram[0x400 + x] !== 0;
    if (!drawn) {
      slotKind[x] = -1;
      continue;
    }
    // The turtle (slot 0) is a row of its own: `HERO`.
    const k = x === 0 ? HERO : ram[0x440 + x];
    let e = kinds.get(k);
    if (!e) kinds.set(k, (e = { kind: k, n: 0, areas: new Set(), maps: new Set(), first: run.frame, look: null, bytes: new Set() }));
    if (slotKind[x] !== k) e.n++;
    slotKind[x] = k;
    e.areas.add(ram[0x48] + 1);
    e.maps.add(mapId());
    e.bytes.add(ram[0x540 + x]);
    const sprites: Sprite[] = [];
    for (let s = 0; s < 64; s++) {
      if (owner[s] !== x) continue;
      const o = 0x200 + s * 4;
      if (ram[o] >= 0xef) continue;
      // The status bar's icons are drawn by the same routine with `$0C` left as it was: a sprite
      // counts only near the slot's own place (x `$0480,X`, y `$0460,X`).
      if (Math.abs(ram[o + 3] - ram[0x480 + x]) > 48 || Math.abs(ram[o] - ram[0x460 + x]) > 64) continue;
      sprites.push([ram[o], ram[o + 1], ram[o + 2], ram[o + 3]]);
    }
    // The look with the most sprites (a whole pose, not one cut by the screen's edge or flicker), at
    // most 12 (more is a slot drawn with another's sprites left near it); the turtle's at HERO_FRAME,
    // walking in area 1's first sewer (its other looks: the overhead map's turtle, the Party Wagon,
    // swimming in the dam).
    const fits = k === HERO ? run.frame === HERO_FRAME : sprites.length <= 12;
    if (sprites.length && fits && (!e.look || sprites.length > e.look.sprites.length))
      e.look = { sprites, palette: [...ppu.palette.slice(16, 32)], banks: [ram[0x27], ram[0x28]], frame: run.frame, slot: x };
  }
}

for (let f = 1; f < run.pads.length; f += step) {
  run.to(f);
  if (f % 10000 === 0) console.log(`frame ${f}: ${kinds.size} kinds`);
}

/** A look as a picture: the sprites' box, 8 × 16 each. */
function picture(look: Look): { w: number; h: number; px: Int32Array } {
  const xs = look.sprites.map((s) => s[3]);
  const ys = look.sprites.map((s) => s[0] + 1);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) + 8 - x0, h = Math.max(...ys) + 16 - y0;
  const px = new Int32Array(w * h).fill(-1);
  // Earlier sprites over later ones: draw from the last.
  for (const [y, tile, attr, x] of [...look.sprites].reverse()) {
    const bank = look.banks[tile & 1];
    for (let r = 0; r < 16; r++) {
      const row = attr & 0x80 ? 15 - r : r;
      const t = (tile & 0xfe) + (row >> 3);
      const base = bank * 0x1000 + t * 16 + (row & 7);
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
const h = (v: number) => (v === HERO ? 'hero' : v.toString(16).toUpperCase().padStart(2, '0'));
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
      areas: [...e.areas].sort(),
      maps: [...e.maps].sort(),
      first: e.first,
      look: e.look ? { frame: e.look.frame, slot: e.look.slot, sprites: e.look.sprites.length } : null,
      bytes: [...e.bytes].sort((a, b) => a - b).map(h),
      img: e.look ? `kinds/${h(e.kind).toLowerCase()}.png` : null,
      ...size,
    };
  });
writeFileSync('out/levels/kinds-raw.json', JSON.stringify({ kinds: out }, null, 1) + '\n');
for (const k of out) console.log(`$${k.id}: seen ${k.seen}, areas ${k.areas.join(',')}, first frame ${k.first}, ${k.look ? `${k.look.sprites} sprites (frame ${k.look.frame})` : 'never drawn'}; kind bytes ${k.bytes.join(' ')}`);
