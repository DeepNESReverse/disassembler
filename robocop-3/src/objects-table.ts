/**
 * Every kind of object of the game, one picture a kind, with its group, how many the lists place
 * and on which maps, for xrom's Objects chapter (STATUS §9): out/levels/kinds.json and
 * out/levels/kinds/<id>.png; and each kind's picture's place from its slot (out/levels/kind-boxes.json,
 * for the page's objects layer).
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * A kind is the slot's `$B8,X` — byte 1 of a list entry (src/objects.ts); slot 0 is the hero.
 *
 * The pictures are read off the run, slot by slot, with no guessing by place: the frame's sprite
 * loop (`$F32D`) calls the drawer `$F3D8` with Y = the slot (in the flicker order of `$F398`), and
 * the drawer lays the slot's sprites at `$F49E` or `$F518` (mirrored); `$F386` clears the rest of
 * the page. So a sprite of the page `$0200` belongs to the slot whose drawer last wrote it. The page
 * is taken as `$C494` sends it (`$4014`), and drawn with the next frame's CHR banks line by line and
 * its sprite colours. A sprite's top is the slot's `$91` + `$31` - 9 + 1 (`$F429`; `$31` is the
 * header's `$8039`), its left the slot's x less the camera.
 *
 * Per kind the commonest set of sprites, among the common ones (a fifth of the commonest) the
 * fullest, wholly on the field and not faded. Named by NAMES; `$28` left out (LEFT_OUT: sprite 0).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { chr } from './level.ts';
import { objectsOf } from './objects.ts';
import { LEVELS } from './maps.ts';
import { Run } from './run.ts';
import { FIELD, FIELD_TOP } from './take-pack-layout.ts';

export const HERO = -1;

/** The maps (src/maps.ts) and what their lists place: per kind its count and maps. */
const placed = new Map<number, { n: number; maps: Set<string> }>();
for (const l of LEVELS) {
  for (const p of objectsOf(Number(l.id[1]), Number(l.id[3]))) {
    if (p.kind < 0) continue;
    const w = placed.get(p.kind) ?? { n: 0, maps: new Set<string>() };
    w.n++;
    w.maps.add(l.id);
    placed.set(p.kind, w);
  }
}

const run = new Run();
const m = run.m;
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; mask: number; palette: Uint8Array };

/** The slot the drawer is laying, and which slot laid each sprite of the page (-1: the clearing). */
let slot = -1;
const owner = new Int8Array(64).fill(-1);
interface Sent { oam: Uint8Array; owner: Int8Array; kinds: number[]; xs: number[]; ys: number[]; camera: number; map: string }
let pending: Sent | null = null;
let current: Sent | null = null;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  if (p === 0xf3d8) slot = m.cpu.y;
  else if (p === 0xf386) slot = -1;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300 && (a & 3) === 1) {
    const pc = m.cpu.pc;
    owner[(a - 0x200) >> 2] = pc === 0xf4a1 || pc === 0xf51b ? slot : -1;
  } else if (a === 0x4014) {
    const r = m.ram;
    const camera = ((r[0x84] << 8) | r[0x77]) - r[0x15];
    pending = {
      oam: r.slice(0x200, 0x300),
      owner: owner.slice(),
      kinds: [...Array(13)].map((_, s) => (s === 0 ? HERO : r[0x50 + s] ? r[0xb8 + s] : -2)),
      xs: [...Array(13)].map((_, s) => (r[0x84 + s] << 8) | r[0x77 + s]),
      ys: [...Array(13)].map((_, s) => r[0x91 + s] + r[0x31] - 9 + 1),
      camera,
      map: `l${r[0x03] + 1}a${r[0x1b]}`,
    };
  }
};
const lineBanks: number[][] = [];
let sprPal: number[] = [];
let ctrl = 0;
let mask = 0;
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 0) current = pending;
  scanline(line);
  if (line < 240) lineBanks[line] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (mapper.chrAt(i * 0x400) >> 10) & 0xff);
  if (line === 100) {
    sprPal = [...ppu.palette.subarray(16, 32)];
    ctrl = ppu.ctrl;
    mask = ppu.mask;
  }
};

/** A sprite: x, y (from the picture's top-left), tile, attributes, the 8 CHR banks of its line. */
type Sprite = [number, number, number, number, number[]];
interface Look { sprites: Sprite[]; palette: number[]; tall: boolean; table: number; n: number; frame: number; map: string; ox: number; oy: number; sx: number; sy: number; slotKind: number[] }
const seen = new Map<number, Map<string, Look>>();
const mapsSeen = new Map<number, Set<string>>();
const inSlot = new Map<number, number>();
const drawn = new Map<number, number>();
const dark = (c: number) => (c & 0x0f) >= 0x0e || c === 0x0d;
const known = new Set(LEVELS.map((l) => l.id));
const end = Number(process.env.END ?? run.pads.length);
for (let f = Number(process.env.FROM ?? 800); f <= end; f++) {
  run.to(f);
  const s = current;
  if (!s || !known.has(s.map) || !(mask & 0x10)) continue;
  for (let k = 1; k < 13; k++) if (s.kinds[k] >= 0) inSlot.set(s.kinds[k], (inSlot.get(s.kinds[k]) ?? 0) + 1);
  const per = new Map<number, Sprite[]>();
  for (let i = 0; i < 64; i++) {
    const o = s.owner[i];
    const y = s.oam[i * 4] + 1;
    if (o < 0 || s.oam[i * 4] >= 0xef) continue;
    (per.get(o) ?? per.set(o, []).get(o)!).push([s.oam[i * 4 + 3], y, s.oam[i * 4 + 1], s.oam[i * 4 + 2], lineBanks[Math.min(y, 239)]]);
  }
  for (const [o, sprites] of per) {
    const kind = s.kinds[o];
    if (kind === -2) continue;
    (mapsSeen.get(kind) ?? mapsSeen.set(kind, new Set()).get(kind)!).add(s.map);
    drawn.set(kind, (drawn.get(kind) ?? 0) + 1);
    const tall = (ctrl & 0x20) !== 0;
    const height = tall ? 16 : 8;
    if (sprites.some((p) => p[0] < 8 || p[0] > 248 || p[1] < FIELD_TOP || p[1] + height > FIELD_TOP + FIELD)) continue;
    if (sprites.every((p) => [1, 2, 3].every((c) => dark(sprPal[(p[3] & 3) * 4 + c])))) continue;
    const ax = Math.min(...sprites.map((p) => p[0]));
    const ay = Math.min(...sprites.map((p) => p[1]));
    const rel = sprites.map(([x, y, t, a, b]) => [x - ax, y - ay, t, a, b] as Sprite).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const key = `${s.map}:` + JSON.stringify(rel) + rel.map((p) => sprPal.slice((p[3] & 3) * 4, (p[3] & 3) * 4 + 4).join('.')).join('|');
    if (!seen.has(kind)) seen.set(kind, new Map());
    const v = seen.get(kind)!.get(key) ?? { sprites: rel, palette: sprPal, tall, table: ctrl & 0x08 ? 0x1000 : 0, n: 0, frame: f, map: s.map, ox: ax - (s.xs[o] - s.camera), oy: ay - s.ys[o], sx: ax, sy: ay, slotKind: [o, s.xs[o], s.ys[o]] };
    v.n++;
    seen.get(kind)!.set(key, v);
  }
}

mkdirSync('out/levels/kinds', { recursive: true });
function draw(look: Look, file: string) {
  const height = look.tall ? 16 : 8;
  const w = Math.max(...look.sprites.map((p) => p[0])) + 8;
  const h = Math.max(...look.sprites.map((p) => p[1])) + height;
  const px = new Array(w * h).fill(-1);
  for (const [dx, dy, tile, attr, banks] of [...look.sprites].reverse()) {
    const at = (a: number) => chr[banks[(a >> 10) & 7] * 0x400 + (a & 0x3ff)];
    for (let r = 0; r < height; r++) {
      let row = attr & 0x80 ? height - 1 - r : r;
      let base: number;
      if (look.tall) {
        base = ((tile & 1) << 12) | ((tile & 0xfe) << 4);
        if (row >= 8) (base += 16), (row -= 8);
      } else base = look.table | (tile << 4);
      const lo = at(base + row);
      const hi = at(base + row + 8);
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

/**
 * The names, read off the pictures in place (src/experiments/kind-frames.ts) and, for the pickups,
 * the status bar's message when the run takes one (src/items.ts). [name, group, note].
 */
export const NAMES: Record<number, [string, string, string?]> = {
  [HERO]: ['RoboCop', 'hero', 'the player — slot 0, not in the lists'],
  0x00: ['thug in blue', 'enemy'],
  0x01: ['crouching thug in red', 'enemy'],
  0x02: ['trash-can lid', 'other', 'on a trash can of the background; what it does is not seen in the run'],
  0x03: ['punk with a club', 'enemy'],
  0x04: ['thug at a window', 'enemy'],
  0x05: ['gunman in purple', 'enemy'],
  0x06: ['small grey thing on a ledge', 'other', 'stays where it is put; what it does is not seen in the run'],
  0x07: ['thrown shot', 'shot', 'an enemy’s; the lists place it twice, the game’s code the rest'],
  0x08: ['punk in purple with a club', 'enemy'],
  0x09: ['gunman at a window', 'enemy'],
  0x0a: ['ninja android with a sword', 'boss', 'twice in the factory and twice in the computer room'],
  0x0b: ['small red thing on the floor', 'other', 'stays where it is put; what it does is not seen in the run'],
  0x0d: ['gunman in teal', 'enemy'],
  0x0e: ['masked man in teal', 'enemy'],
  0x0f: ['brawler in red', 'enemy'],
  0x10: ['thug in grey with a red cap', 'enemy', 'the same picture as $12 and $13'],
  0x12: ['thug in grey with a red cap', 'enemy', 'the same picture as $10 and $13'],
  0x13: ['thug in grey with a red cap', 'enemy', 'the same picture as $10 and $12'],
  0x14: ['thug in grey', 'enemy'],
  0x15: ['giant robot', 'boss', 'level 4'],
  0x16: ['small gold ball', 'other', 'stays where it is put; what it does is not seen in the run'],
  0x17: ['thug in a purple coat', 'enemy'],
  0x18: ['thug in a purple coat, armed', 'enemy'],
  0x19: ['red thing on the pavement', 'other', 'stays where it is put; what it does is not seen in the run'],
  0x1a: ['small gold ball', 'other', 'the same picture as $16'],
  0x21: ['fuel', 'gear', 'MAXIMUM FUEL: the jetpack’s'],
  0x22: ['smart bomb', 'gear', 'SMART BOMB INITIATED (`$0646`): the picture of $25; taken only by experiment (src/experiments/pickup-try.ts)'],
  0x23: ['repair', 'gear', 'REPAIR ITEM OBTAINED (`$06A4`): the picture of $26; on ledges our walks cannot reach'],
  0x24: ['floating platform', 'other', 'over the factory’s green pool'],
  0x25: ['fire power', 'gear', 'FIRE POWER UPGRADED: the gun'],
  0x26: ['efficiency', 'gear', 'EFFICIENCY INCREASED: the repair'],
  0x27: ['missiles', 'gear', 'MISSILES UPGRADED'],
  0xff: ['jetpack flame', 'other', 'under RoboCop while he flies; slot 10, set by the game’s code'],
};
/**
 * Left out: `$28` is not an object but the place of sprite 0. Slot 12 is drawn first every frame
 * (the flicker orders at `$F398` all start with $0C), so its one sprite (tile 1, behind the
 * background) is sprite 0, and the main loop waits for its hit (`$D1C4`). The lists move it ahead
 * every two screens or so, to a place of opaque background (src/objects.ts; its start is the
 * header's `$803F/$8042/$8045`, `$F313`); nothing else reads the slot (src/experiments/ram-readers.ts).
 */
const LEFT_OUT = new Set([0x28]);

const all = new Set([...placed.keys(), ...seen.keys()].filter((k) => !LEFT_OUT.has(k)));
const raw: Record<string, unknown>[] = [];
const missing: string[] = [];
const hex = (k: number) => k.toString(16).toUpperCase().padStart(2, '0');
for (const kind of [...all].sort((a, b) => a - b)) {
  const ways = [...(seen.get(kind)?.values() ?? [])].sort((a, b) => b.n - a.n);
  const id = kind === HERO ? 'slot 0' : `$${hex(kind)}`;
  const where = placed.get(kind);
  const maps = [...new Set([...(where?.maps ?? []), ...(mapsSeen.get(kind) ?? [])])].sort();
  if (!ways.length) {
    missing.push(`${id} (${inSlot.get(kind) ?? 0} frames in a slot, ${drawn.get(kind) ?? 0} drawn, placed ${where?.n ?? 0})`);
    continue;
  }
  const best = ways.filter((w) => w.n >= ways[0].n * 0.2).sort((a, b) => b.sprites.length - a.sprites.length || b.n - a.n);
  const file = `kinds/${kind === HERO ? 'hero' : hex(kind).toLowerCase()}.png`;
  let look = best[0];
  let size = null;
  for (const v of [...best, ...ways]) if ((size = draw((look = v), `out/levels/${file}`))) break;
  if (!size) {
    missing.push(`${id} (draws empty)`);
    continue;
  }
  raw.push({ kind, id, count: where?.n ?? null, inSlot: inSlot.get(kind) ?? 0, drawn: drawn.get(kind) ?? 0, maps, img: file, ...size, frame: look.frame, map: look.map, ox: look.ox, oy: look.oy, sx: look.sx, sy: look.sy, slot: look.slotKind, looks: ways.length, sprites: look.sprites.length });
  console.log(`${id}: ${look.sprites.length} sprites, ${look.n} of ${ways.reduce((t, v) => t + v.n, 0)} frames (frame ${look.frame}, ${look.map}), ${size.w} × ${size.h} at ${look.ox},${look.oy}, placed ${where?.n ?? '-'}, ${maps.join(' ')}`);
}
mkdirSync('runs', { recursive: true });
writeFileSync('runs/kinds-raw.json', JSON.stringify(raw, null, 1) + '\n');
/** What xrom's Objects chapter shows (Cliffhanger's and T2's kinds.json). */
const WORDS = {
  intro:
    'Everything the game puts on its maps, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind in the object’s slot ($B8 in the RAM): the maps’ lists name it, and so does the game’s own code for what no list places (the shots, the jetpack’s flame). The lists also move sprite 0 along each level — the sprite the game times its frame by — which is not an object and is left out.',
  place: 'on the maps',
  where: 'level',
  groups: {
    hero: 'Not one of the lists: he has slot 0.',
    boss: 'The ninja androids and the giant robot.',
    enemy: 'The punks and gunmen of the streets and the factory.',
    shot: 'Thrown at RoboCop.',
    gear: 'What RoboCop picks up: fuel, fire power, missiles, efficiency.',
    other: 'Things that stay where they are put, the platform, the flame.',
  },
};
const KEEP = ['kind', 'id', 'name', 'group', 'item', 'worth', 'count', 'sections', 'note', 'img', 'w', 'h'];
const levelsOf = (maps: string[]) => [...new Set(maps.map((m) => Number(m[1])))].sort((a, b) => a - b);
const rows = raw.map((r) => {
  const [name, group, note] = NAMES[r.kind as number] ?? [`object ${r.id}`, 'other'];
  return { ...r, name, group, item: group === 'gear', worth: null, ...(note ? { note } : {}), sections: levelsOf(r.maps as string[]) };
});
const order = ['hero', 'boss', 'enemy', 'shot', 'gear', 'other'];
rows.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (a.kind as number) - (b.kind as number));
writeFileSync('out/levels/kinds.json', JSON.stringify({ words: WORDS, objects: rows.map((o) => Object.fromEntries(KEEP.filter((k) => k in o).map((k) => [k, (o as Record<string, unknown>)[k]]))) }) + '\n');
/** Each kind's picture against its slot (the page's pickups): left = x + ox, top = the slot's top + oy. */
writeFileSync('out/levels/kind-boxes.json', JSON.stringify(Object.fromEntries(raw.map((r) => [r.kind, { img: r.img, w: r.w, h: r.h, ox: r.ox, oy: r.oy }]))) + '\n');

console.log(`${raw.length} kinds drawn${missing.length ? `; never drawn whole:\n  ${missing.join('\n  ')}` : ''}`);
