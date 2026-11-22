/**
 * Every gang, boss and thing the run meets, one picture each, for xrom's Objects chapter (STATUS §7):
 * out/levels/kinds.json and out/levels/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * Slots (objects.ts): 2-3 the enemies (`$04F1 + slot` bit 7 alive, `$04F5 + slot` gang 0-8 or boss ≥ 9,
 * `$04F9 + slot` member), 4-8 the things (alive while `$D3 + slot` has bit 7, the look `$CB + slot`).
 *
 * The picture is read off the game: the sprite drawer (`$EE94`-`$EF64`) places each sprite at the
 * object's origin, screen x `$0E:$0F` and depth `$10:$11` (`$EF44`-`$EF56`), so each sprite of the page
 * `$0200` belongs to the slot whose x − camera and depth are that origin when the drawer wrote it. The
 * page is taken when the NMI sends it (`$4014`), the slot's sprites drawn with line 100's sprite CHR
 * banks and palette; a standing pose with the most sprites is kept.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { characterName, gangName } from './objects.ts';
import { placeName } from './world.ts';
import { THING_NAMES, BOSS_NOTES } from './kind-names.ts';
import { PRG } from './level.ts';

/** What beating gang or boss n pays (STATUS §8: `$EB9D` adds the BCD cents, dollars at `$EC2A + 2 n`). */
const bcd = (v: number) => (v >> 4) * 10 + (v & 15);
export const pays = (n: number) => (bcd(PRG[0x1ec2a + 2 * n]) + 100 * bcd(PRG[0x1ec2b + 2 * n])) / 100;

interface Best { frame: number; score: number; pixels: Uint32Array; w: number; h: number }
interface Kind {
  /** Drawn with another object at hand (a weapon never seen alone: in its carrier's hand). */
  loose: Best | null;
  key: string;
  group: 'boss' | 'enemy' | 'gear' | 'other';
  id: number;
  name: string;
  members: Set<number>;
  count: number;
  areas: Set<number>;
  first: number;
  best: Best | null;
}

const run = new Run();
const m = run.m;
const end = run.pads.length - 1;
const kinds = new Map<string, Kind>();
const owner = new Int32Array(64).fill(-99999);
const page = new Uint8Array(256);
const sent = new Int32Array(64);
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const CHR = (m.cart as unknown as { chr: Uint8Array }).chr;
let chrBanks = [0, 0, 0, 0, 0, 0, 0, 0];
let pal = new Uint8Array(32);
let ctrl = 0;
const chr = (a: number) => CHR[chrBanks[a >> 10] + (a & 0x3ff)];
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  // The origin as a key: x (16 bit, signed) × 256 + depth.
  if (a >= 0x200 && a < 0x300) owner[(a - 0x200) >> 2] = (((m.ram[0x0e] | (m.ram[0x0f] << 8)) << 16) >> 16) * 256 + m.ram[0x10];
  if (a === 0x4014 && v === 2) {
    page.set(m.ram.subarray(0x200, 0x300));
    sent.set(owner);
  }
};
const ppu = m.ppu as unknown as { scanline(l: number): void; palette: Uint8Array; ctrl: number };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 100) {
    pal = ppu.palette.slice();
    ctrl = ppu.ctrl;
    chrBanks = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => mapper.chrAt(i * 0x400));
  }
};

/** The sprites whose origin is (sx, depth), drawn (8 × 8 sprites, the table PPUCTRL bit 3 names). */
function draw(sx: number, depth: number): Best | null {
  const list = [];
  for (let i = 0; i < 64; i++) {
    const ox = Math.floor(sent[i] / 256), od = sent[i] - ox * 256;
    if (Math.abs(ox - sx) <= 2 && od === depth && page[i * 4] < 0xef) list.push(i);
  }
  if (!list.length) return null;
  const xs = list.map((i) => page[i * 4 + 3]);
  const ys = list.map((i) => page[i * 4] + 1);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) + 8 - x0, h = Math.max(...ys) + 8 - y0;
  if (w > 96 || h > 112) return null;
  // A fade (the sprites' colours all black, $0F) is no picture.
  if (list.every((i) => [1, 2, 3].every((c) => (pal[0x10 + (page[i * 4 + 2] & 3) * 4 + c] & 0x3f) === 0x0f))) return null;
  const base = (ctrl & 0x08) << 9;
  const px = new Uint32Array(w * h).fill(TRANSPARENT);
  for (const i of [...list].reverse()) {
    const [y, tile, attr, x] = [page[i * 4] + 1, page[i * 4 + 1], page[i * 4 + 2], page[i * 4 + 3]];
    for (let r = 0; r < 8; r++) {
      const row = attr & 0x80 ? 7 - r : r;
      const lo = chr(base + tile * 16 + row), hi = chr(base + tile * 16 + row + 8);
      for (let c = 0; c < 8; c++) {
        const bit = attr & 0x40 ? c : 7 - c;
        const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (v) px[(y - y0 + r) * w + x - x0 + c] = NES_RGB[pal[0x10 + (attr & 3) * 4 + v] & 0x3f];
      }
    }
  }
  // A standing pose is preferred: about 32 px tall and no wider than 24 (not lying, kicking, thrown).
  return { frame: 0, score: list.length + (h >= 30 && h <= 34 ? 100 : 0) + (w <= 24 ? 50 : 0), pixels: px, w, h };
}

const alive = new Array(9).fill(false);
for (let f = 461; f <= end; f++) {
  run.to(f);
  const r = m.ram;
  if (r[0x42] >= 0x23) continue;
  const cam = r[0xdc] | (r[0xdd] << 8);
  const drawn = (m.lineMask[100] & 0x10) !== 0;
  for (let s = 2; s <= 8; s++) {
    let key: string, group: Kind['group'], id: number, name: string, member = -1;
    let now: boolean;
    if (s <= 3) {
      now = (r[0x4f1 + s] & 0x80) !== 0;
      const g = r[0x4f5 + s];
      if (g >= 9) {
        key = `b${g.toString(16).padStart(2, '0')}`;
        group = g - 9 + 0x53 <= 0x61 ? 'boss' : 'other';
        id = g;
        name = g - 9 + 0x53 <= 0x61 ? characterName(0x53 + g - 9) : `character $${g.toString(16).toUpperCase()}`;
      } else {
        key = `g${g}`;
        group = 'enemy';
        id = g;
        name = `the ${gangName(g)}`;
        member = r[0x4f9 + s];
      }
    } else {
      now = (r[0xd3 + s] & 0x80) !== 0 && (r[0x83 + s] | r[0x8c + s]) !== 0;
      const look = r[0xcb + s];
      key = `t${look.toString(16).padStart(2, '0')}`;
      group = 'gear';
      id = look;
      name = THING_NAMES[key] ?? `thing $${look.toString(16).toUpperCase()}`;
    }
    const born = now && !alive[s];
    alive[s] = now;
    if (!now) continue;
    let k = kinds.get(key);
    if (!k) kinds.set(key, (k = { key, group, id, name, members: new Set(), count: 0, areas: new Set(), first: f, best: null, loose: null }));
    if (born) k.count++;
    if (member >= 0) k.members.add(member);
    k.areas.add(r[0x42]);
    if (!drawn) continue;
    const sx = (r[0x83 + s] | (r[0x8c + s] << 8)) - cam;
    // Not while another object is at hand (frame 3 822: a thing held over a head is drawn with its
    // carrier's body at the thing's origin, 4 px from the carrier's): nothing within 12 px and 6 of depth.
    let shared = false;
    for (let o = 0; o <= 8; o++) {
      if (o === s || !(r[0x83 + o] | r[0x8c + o])) continue;
      if (o >= 4 && !(r[0xd3 + o] & 0x80)) continue;
      if (Math.abs((r[0x83 + o] | (r[0x8c + o] << 8)) - cam - sx) <= 12 && Math.abs(r[0x9e + o] - r[0x9e + s]) <= 6) shared = true;
    }
    const b = draw(sx, r[0x9e + s]);
    if (shared) {
      if (b && (!k.loose || b.score > k.loose.score)) k.loose = { ...b, frame: f };
      continue;
    }
    if (b && (!k.best || b.score > k.best.score)) k.best = { ...b, frame: f };
  }
}

mkdirSync('out/levels/kinds', { recursive: true });
const order = { boss: 0, enemy: 1, gear: 2, other: 3 };
const objects = [];
for (const k of [...kinds.values()].sort((a, b) => order[a.group] - order[b.group] || a.first - b.first)) {
  let inHand = false;
  if (!k.best && k.loose && k.group === 'gear') {
    k.best = k.loose;
    inHand = true;
  }
  if (!k.best) {
    console.log(`${k.key} ${k.name}: never drawn in the run — left out`);
    continue;
  }
  writeFileSync(`out/levels/kinds/${k.key}.png`, encodePng(k.best.pixels, k.best.w, k.best.h, 1));
  const members = [...k.members].sort((a, b) => a - b).map((mm) => characterName(9 * k.id + mm + 2));
  const areas = [...k.areas];
  const places = [...new Set(areas.map((a) => placeName(a)).filter(Boolean))];
  objects.push({
    kind: k.id,
    id: `$${k.id.toString(16).toUpperCase().padStart(2, '0')}`,
    name: k.name,
    group: k.group,
    item: false,
    worth: (k.group === 'enemy' || k.group === 'boss') && k.id <= 0x16 ? pays(k.id) : null,
    count: k.count,
    sections: areas.sort((a, b) => a - b),
    note:
      (k.group === 'enemy' ? `members met: ${members.join(', ')}; ` : '') +
      (BOSS_NOTES[k.key] ? `${BOSS_NOTES[k.key]}; ` : '') +
      (inHand ? 'never alone on a frame of the run: drawn in a hand; ' : '') +
      `${places.join(', ')}; first on frame ${k.first}, drawn from frame ${k.best.frame}`,
    img: `kinds/${k.key}.png`,
    w: k.best.w,
    h: k.best.h,
  });
  console.log(`${k.key} ${k.name}: ${k.count} in, areas ${areas.map((a) => a.toString(16)).join(',')}, frame ${k.best.frame} ${k.best.w}×${k.best.h}`);
}
const words = {
  intro:
    'Everyone and everything the run meets, read from the cartridge and drawn as the game draws it, and every shop of the town with its goods. Two enemy slots: each enemy is a gang (nine, each with nine names, the table at $BD20) and a member, or a boss (from 9 on: the boss names after the gangs’ in the same table). The id is the gang or boss byte ($04F5 + slot); for the things lying in the street, the look ($CB + slot); for a shop, its number. Worth is what beating one pays (the table at $EC2A, checked on all 27 beatings of the speedrun); a shop’s goods list each price and what it raises (the item records at $A4F9).',
  place: 'in the run',
  where: 'area',
  groups: {
    boss: 'The bosses, by the names the game gives them.',
    enemy: 'The gangs: one picture a gang (its members look alike), the members the run fights named.',
    gear: 'The street’s weapons: what lies about, is picked up and thrown.',
    item: 'The shops: each name as the game writes it, its goods with their prices and what each raises.',
    other: 'Other characters in the enemy slots.',
  },
};
writeFileSync('out/levels/kinds.json', JSON.stringify({ words, objects }, null, 1) + '\n');
