/**
 * Every kind of object the run meets, one picture a kind, with its group, how many times the run sends
 * it and in which missions, for xrom's Objects chapter (STATUS §7): out/levels/kinds-raw.json and
 * out/levels/kinds/<id>.png (kinds.ts names them → kinds.json).
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * Slots (eight, X = 0-7; arrays at `$4A + X` the state — bit 7 alive, bits 5-6 the category —, `$9A + X`
 * the type, `$5A/$62 + X` x, `$72/$7A + X` depth, `$8A/$92 + X` height, `$A2 + X` the pose; STATUS §7):
 * 0 Billy; category 1 the enemies, 2 what lies about and is thrown, 3 the traps. A kind is the category
 * and the type: `e` + type (category 1), `w` + type (2), `h` + type (3).
 *
 * The picture is read off the game with no guessing by place: the sprite drawer (`$F8C2`-`$FA7E`) draws
 * the slot in `$49` (`$F974: LDX $49`), so each sprite of the page `$0200` belongs to the slot `$49`
 * named when the drawer wrote it. The page is taken when the NMI sends it (`$4014`), and the slot's
 * sprites drawn with line 100's sprite CHR bank (MMC1 4 KB at `$0000`) and palette; the frame with the
 * most of the slot's sprites on screen (a standing pose preferred) is kept.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { areaOf } from './level.ts';
import { missionOf } from './maps.ts';

interface Best {
  frame: number;
  score: number;
  pixels: Uint32Array;
  w: number;
  h: number;
}
interface Kind {
  key: string;
  category: number;
  type: number;
  count: number;
  missions: Set<number>;
  areas: Set<number>;
  first: number;
  best: Best | null;
}

const run = new Run();
const m = run.m;
const end = run.pads.length - 1;
const kinds = new Map<string, Kind>();
const alive = new Array(8).fill('');
const owner = new Int8Array(64).fill(-1);
const page = new Uint8Array(256);
const sent = new Int8Array(64);
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const CHR = (m.cart as unknown as { chr: Uint8Array }).chr;
let chrBanks: number[] = [0, 0, 0, 0];
/** A sprite pattern byte at PPU `a` ($0000-$0FFF) through line 100's banks. */
const chr = (a: number) => CHR[chrBanks[a >> 10] + (a & 0x3ff)];
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300) owner[(a - 0x200) >> 2] = m.ram[0x49];
  if (a === 0x4014 && v === 2) {
    page.set(m.ram.subarray(0x200, 0x300));
    sent.set(owner);
    owner.fill(-1);
  }
};
let pal = new Uint8Array(32);
const ppu = m.ppu as unknown as { scanline(l: number): void; palette: Uint8Array };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 100) {
    pal = ppu.palette.slice();
    chrBanks = [0, 1, 2, 3].map((i) => mapper.chrAt(i * 0x400));
  }
};

/** The slot's sprites of the page sent, drawn: 8 × 8 sprites at $0000 (PPUCTRL bit 3 clear). */
function draw(s: number): Best | null {
  const list = [];
  for (let i = 0; i < 64; i++) if (sent[i] === s && page[i * 4] < 0xef) list.push(i);
  if (!list.length) return null;
  const xs = list.map((i) => page[i * 4 + 3]);
  const ys = list.map((i) => page[i * 4] + 1);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) + 8 - x0, h = Math.max(...ys) + 8 - y0;
  if (w > 96 || h > 112) return null;
  const px = new Uint32Array(w * h).fill(TRANSPARENT);
  for (const i of [...list].reverse()) {
    const [y, tile, attr, x] = [page[i * 4] + 1, page[i * 4 + 1], page[i * 4 + 2], page[i * 4 + 3]];
    for (let r = 0; r < 8; r++) {
      const row = attr & 0x80 ? 7 - r : r;
      const lo = chr(tile * 16 + row), hi = chr(tile * 16 + row + 8);
      for (let c = 0; c < 8; c++) {
        const bit = attr & 0x40 ? c : 7 - c;
        const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (v) px[(y - y0 + r) * w + x - x0 + c] = NES_RGB[pal[0x10 + (attr & 3) * 4 + v] & 0x3f];
      }
    }
  }
  // A standing pose is preferred: a cut taller than wide counts double; a cut at the screen's edge less.
  const edge = x0 < 8 || x0 + w > 248 ? 0.5 : 1;
  return { frame: 0, score: list.length * (h >= w ? 2 : 1) * edge, pixels: px, w, h };
}

const ID = ['p', 'e', 'w', 'h'];
for (let f = 16; f <= end; f++) {
  run.to(f);
  const r = m.ram;
  if (r[0x3d] > 3) continue;
  const k = areaOf(r[0x3d], r[0x3e]);
  if (k < 0) continue;
  for (let s = 0; s < 8; s++) {
    const st = r[0x4a + s];
    if (!(st & 0x80)) {
      alive[s] = '';
      continue;
    }
    const category = (st >> 5) & 3;
    const type = r[0x9a + s];
    const key = `${ID[category]}${type.toString(16).padStart(2, '0')}`;
    const born = alive[s] !== key;
    alive[s] = key;
    let kd = kinds.get(key);
    if (!kd) kinds.set(key, (kd = { key, category, type, count: 0, missions: new Set(), areas: new Set(), first: f, best: null }));
    if (born) kd.count++;
    kd.missions.add(missionOf(k).n);
    kd.areas.add(k);
    if (!(m.lineMask[100] & 0x10)) continue;
    const b = draw(s);
    if (b && (!kd.best || b.score > kd.best.score)) kd.best = { ...b, frame: f };
  }
}

mkdirSync('out/levels/kinds', { recursive: true });
const raw = [];
for (const kd of [...kinds.values()].sort((a, b) => a.key.localeCompare(b.key))) {
  let img = null;
  if (kd.best) {
    writeFileSync(`out/levels/kinds/${kd.key}.png`, encodePng(kd.best.pixels, kd.best.w, kd.best.h, 1));
    img = `kinds/${kd.key}.png`;
  }
  raw.push({
    key: kd.key,
    category: kd.category,
    type: kd.type,
    count: kd.count,
    missions: [...kd.missions].sort((a, b) => a - b),
    areas: [...kd.areas].sort((a, b) => a - b),
    first: kd.first,
    drawn: kd.best?.frame ?? null,
    img,
    w: kd.best?.w ?? 0,
    h: kd.best?.h ?? 0,
  });
  console.log(`${kd.key}: ${kd.count} sent, missions ${[...kd.missions].join(',')}, areas ${[...kd.areas].join(',')}, first ${kd.first}, picture ${kd.best ? `frame ${kd.best.frame} ${kd.best.w}×${kd.best.h}` : 'none'}`);
}
writeFileSync('out/levels/kinds-raw.json', JSON.stringify(raw, null, 1) + '\n');
