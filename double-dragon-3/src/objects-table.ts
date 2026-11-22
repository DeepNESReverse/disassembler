/**
 * Every kind of object the run meets, one picture a kind, with its group, how many times the run sends
 * it and in which missions, for xrom's Objects chapter (STATUS §7): out/levels/kinds.json and
 * out/levels/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * Slots (ten, arrays at `$3C + slot` flags — bit 7 alive —, `$74 + slot` kind, `$B7/$C1 + slot` x,
 * `$CB/$D5 + slot` depth, `$DF/$E9 + slot` height, `$045D + slot` energy, STATUS §7): 0 the player (the
 * kind is the character: 0 Billy, 2 Ranzou, 3 Chin), 1 the second player (never in this one-player run),
 * 2-3 the enemies a script's wave sends (the kind is the record's byte 1, `$8C99`/`$97BE`), 4-7 and 9
 * what they carry, throw or set going, 8 the player's blow (kind 0, never drawn: left out).
 *
 * The picture is read off the game with no guessing by place: the sprite drawer (`$DD16`-`$DEF7`)
 * draws the slot in `$1A` (`$DE68`: `LDY $1A; ADC $00B7,Y`), so each sprite of the page `$0200` belongs
 * to the slot `$1A` named when the drawer wrote it. The page is taken when the NMI sends it (`$4014`)
 * and the slot's sprites drawn with line 140's sprite CHR banks and palette; the frame with the most
 * of the slot's sprites on screen is kept.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { missionOf } from './maps.ts';
import { GROUPS, NAMES } from './kind-names.ts';

interface Best {
  frame: number;
  score: number;
  pixels: Uint32Array;
  w: number;
  h: number;
}
type Slots = 'hero' | 'enemy' | 'thing';
interface Kind {
  key: string;
  slots: Slots;
  kind: number;
  count: number;
  missions: Set<number>;
  first: number;
  best: Best | null;
}

const run = new Run();
const m = run.m;
const end = run.pads.length - 1;
const kinds = new Map<string, Kind>();
const alive = new Array(10).fill(false);
const lastKind = new Array(10).fill(-1);
const owner = new Int8Array(64).fill(-1);
const page = new Uint8Array(256);
const sent = new Int8Array(64);
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const CHR = (m.cart as unknown as { chr: Uint8Array }).chr;
/** A sprite pattern byte at PPU `a` ($1000-$1FFF) through line 140's banks. */
const chr = (a: number) => CHR[chrBanks[(a - 0x1000) >> 10] + (a & 0x3ff)];
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300) owner[(a - 0x200) >> 2] = m.ram[0x1a];
  if (a === 0x4014 && v === 2) {
    page.set(m.ram.subarray(0x200, 0x300));
    sent.set(owner);
  }
};
let pal = new Uint8Array(32);
let chrBanks: number[] = [0, 0, 0, 0];
const ppu = m.ppu as unknown as { scanline(l: number): void; palette: Uint8Array };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 140) {
    pal = ppu.palette.slice();
    chrBanks = [4, 5, 6, 7].map((i) => mapper.chrAt(i * 0x400));
  }
};

/** The slot's sprites of the page sent, drawn: 8 × 8 sprites at $1000 (PPUCTRL $08). */
function draw(s: number): Best | null {
  const list = [];
  for (let i = 0; i < 64; i++) if (sent[i] === s && page[i * 4] < 0xef) list.push(i);
  if (!list.length) return null;
  const xs = list.map((i) => page[i * 4 + 3]);
  const ys = list.map((i) => page[i * 4] + 1);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) + 8 - x0, h = Math.max(...ys) + 8 - y0;
  if (w > 112 || h > 128) return null;
  const px = new Uint32Array(w * h).fill(TRANSPARENT);
  for (const i of [...list].reverse()) {
    const [y, tile, attr, x] = [page[i * 4] + 1, page[i * 4 + 1], page[i * 4 + 2], page[i * 4 + 3]];
    for (let r = 0; r < 8; r++) {
      const row = attr & 0x80 ? 7 - r : r;
      const lo = chr(0x1000 + tile * 16 + row), hi = chr(0x1000 + tile * 16 + row + 8);
      for (let c = 0; c < 8; c++) {
        const bit = attr & 0x40 ? c : 7 - c;
        const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (v) px[(y - y0 + r) * w + x - x0 + c] = NES_RGB[pal[0x10 + (attr & 3) * 4 + v] & 0x3f];
      }
    }
  }
  // A standing pose is preferred: a cut taller than wide counts double.
  return { frame: 0, score: list.length * (h >= w ? 2 : 1), pixels: px, w, h };
}

const slotsOf = (s: number): Slots => (s <= 1 ? 'hero' : s <= 3 ? 'enemy' : 'thing');
const prefix: Record<Slots, string> = { hero: 'h', enemy: 'e', thing: 't' };

for (let f = 1060; f <= end; f++) {
  run.to(f);
  const r = m.ram;
  for (let s = 0; s <= 9; s++) {
    if (s === 8) continue;
    const now = (r[0x3c + s] & 0x80) !== 0;
    // The player's slot stays alive through a character switch: a new kind there counts as a birth.
    const born = now && (!alive[s] || (s === 0 && r[0x74] !== lastKind[0]));
    alive[s] = now;
    lastKind[s] = r[0x74 + s];
    if (!now) continue;
    const group = slotsOf(s);
    // Kind $15 in an enemy slot is a different thing in each area (Brett on the dojo's floor, the
    // spikes of area 6, …: STATUS §7): keyed by kind and area.
    const kindByte = r[0x74 + s];
    const key = `${prefix[group]}${kindByte.toString(16).padStart(2, '0')}${group === 'enemy' && kindByte === 0x15 ? `-a${r[0xf3]}` : ''}`;
    let k = kinds.get(key);
    if (!k) kinds.set(key, (k = { key, slots: group, kind: r[0x74 + s], count: 0, missions: new Set(), first: f, best: null }));
    if (born) k.count++;
    k.missions.add(missionOf(r[0xf3]).n);
    if (!(m.lineMask[100] & 0x10)) continue;
    const b = draw(s);
    if (b && (!k.best || b.score > k.best.score)) k.best = { ...b, frame: f };
  }
}

mkdirSync('out/levels/kinds', { recursive: true });
const objects = [];
for (const k of [...kinds.values()].sort((a, b) => a.key.localeCompare(b.key))) {
  const id = k.key;
  let img = null;
  let w = 0;
  let h = 0;
  if (k.best) {
    w = k.best.w;
    h = k.best.h;
    writeFileSync(`out/levels/kinds/${id}.png`, encodePng(k.best.pixels, w, h, 1));
    img = `kinds/${id}.png`;
  }
  if (!img) {
    console.log(`${id}: sent ${k.count}, never drawn in the run — left out of kinds.json`);
    continue;
  }
  const name = NAMES[id] ?? `${k.slots} $${k.kind.toString(16).padStart(2, '0')}`;
  objects.push({
    kind: k.kind,
    id: `$${k.kind.toString(16).toUpperCase().padStart(2, '0')}`,
    name,
    group: GROUPS[id] ?? (k.slots === 'enemy' ? 'enemy' : k.slots === 'hero' ? 'hero' : 'other'),
    item: false,
    worth: null,
    count: k.count,
    sections: [...k.missions].sort((a, b) => a - b),
    note: `${k.slots === 'hero' ? 'the player’s slot' : k.slots === 'enemy' ? 'enemy slots 2-3' : 'slots 4-7, 9'}; first on frame ${k.first}, drawn from frame ${k.best!.frame}`,
    img,
    w,
    h,
  });
  console.log(`${id} ${name}: ${k.count} sent, missions ${[...k.missions].join(',')}, picture frame ${k.best!.frame} ${w}×${h}`);
}
const words = {
  intro:
    'Everything the run meets, kind by kind, read from the cartridge and drawn as the game draws it. Each area runs a script (PRG bank 13, a list of steps per area): a wave step sends enemies into the two enemy slots with the kind its record names, and a weapon for them to carry into the next slot; the bosses come by the same steps. The id is the kind byte the slot holds; the player’s own slot holds the character.',
  place: 'sent in the run',
  where: 'mission',
  groups: {
    hero: 'The players: Billy, and the two who join him.',
    boss: 'The missions’ bosses.',
    enemy: 'The enemies.',
    gear: 'What the enemies carry and throw.',
    hazard: 'Traps and things in the way.',
    other: 'The rest.',
  },
};
writeFileSync('out/levels/kinds.json', JSON.stringify({ words, objects }, null, 1) + '\n');
