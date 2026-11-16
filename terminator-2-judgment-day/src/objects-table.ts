/**
 * Every kind of object of the game, one picture a kind, with its group, how many the spawn lists
 * place and on which levels, for xrom.dev's Objects chapter (as Cliffhanger's): a table of id and
 * object -> out/levels/kinds.json, out/levels/kinds/<id>.png (STATUS §22).
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * A kind is the slot's handler, `$0547,X` — byte 1 of the list entry's kind (src/objects.ts), or set
 * by the game's own code for what no list places (the shots, the T-1000 on the bike level…).
 *
 * The pictures are read off the run, slot by slot, with no guessing by place: the drawing routines
 * (bank 4, `$8300`-`$85FF`) read the object's mirror byte `$0527,X` before laying its sprites, so every
 * sprite written to the page `$0200` after that read is the slot X's (src/experiments/oam-slots.ts);
 * the status bar's sprites come from `$AD49` and are left out by the writer's PC. The page is shown
 * from the next `$4014`; each sprite is drawn with the CHR banks of its own line (the scanline IRQ
 * switches the sprites' banks mid-frame, STATUS §9) and the frame's sprite colours. Per kind the
 * commonest set of sprites; among the common ones (at least a fifth of the commonest) the fullest —
 * from one area where a kind is seen in several and one is its own (PREFER: the T-800 in the hospital's
 * corridors — on the bike he is all bike, at the truck stop dark on the night; the T-1000, $02, as the
 * hospital's policeman).
 *
 * Two sets are not sprites: the bike level's obstacles are the road's own tiles (src/bg-objects.ts),
 * and the T-1000's truck there ($1C) is never wholly on the screen (EDGE). Nine kinds lay no sprite and are not in the road either —
 * triggers and the like, left out of the table and listed (NEVER_DRAWN).
 *
 * The names are by the pictures, seen in place in the run (src/experiments/kind-frames.ts,
 * unseen-kinds.ts); the T-800's shots are the kinds made as `$ED` goes up (shot-kind.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { romFile } from './rom.ts';
import { objectsOf } from './objects.ts';
import { prg } from './level.ts';
import { Run } from './run.ts';
import { roadPictures } from './bg-objects.ts';

export const NAMES: Record<number, [string, string, string?]> = {
  [-1]: ['T-800', 'hero', 'the player — slot 0, not in the spawn lists'],
  0x01: ['bullet', 'shot', 'the T-800’s, from his gun'],
  0x02: ['T-1000', 'enemy', 'a policeman in the hospital, liquid metal in the steel mill; put 23 times'],
  0x03: ['office door, open', 'other', 'the doorway’s dark, laid as sprites over the wall; enemies come out of it'],
  0x04: ['elevator car', 'other', 'the hospital’s, while it rides'],
  0x05: ['elevator car’s roof', 'other'],
  0x06: ['elevator door, open', 'other', 'one a floor in the hospital'],
  0x07: ['guard', 'enemy', 'the hospital’s and Cyberdyne’s'],
  0x08: ['dying enemy', 'other', 'what a killed enemy becomes: its last picture blinks out in 48 frames'],
  0x09: ['overpass', 'other', 'dark sprites over the bike where the channel runs under a road'],
  0x0a: ['biker on a motorbike', 'enemy', 'cannot be killed in the game: he runs the T-800 down, rides off and waits again — jump him; one of the Hacks makes a shot kill him'],
  0x0b: ['biker', 'enemy'],
  0x0c: ['fire burst', 'hazard'],
  0x0d: ['biker', 'enemy'],
  0x0f: ['flame jet', 'hazard', 'from the floor'],
  0x10: ['hook', 'hazard'],
  0x11: ['swinging hook', 'hazard', 'on its chain'],
  0x12: ['steam jet', 'hazard', 'from the pipes'],
  0x13: ['black square', 'other', 'over a hook’s chain: it hides the background there'],
  0x14: ['hanging hook', 'hazard'],
  0x15: ['flame', 'hazard'],
  0x16: ['flame column', 'hazard'],
  0x17: ['spark', 'hazard'],
  0x18: ['car', 'hazard', 'the road’s own tiles: the slot is only what the bike runs into'],
  0x19: ['robot arm', 'hazard', 'from the ceiling'],
  0x1a: ['tick', 'other'],
  0x1b: ['crate', 'hazard', 'the road’s own tiles: the slot is only what the bike runs into'],
  0x1c: ['T-1000’s truck', 'boss', 'behind the bike at the screen’s left edge, never seen whole; put again from 8 places of the list'],
  0x1d: ['SWAT officer', 'enemy', 'put by Cyberdyne’s own code'],
  0x1e: ['lab door, open', 'other'],
  0x1f: ['elevator door, open', 'other', 'one a floor at Cyberdyne'],
  0x21: ['bullet', 'shot', 'the guards’'],
  0x22: ['orderly', 'enemy', 'with a baton; put by the hospital’s own code'],
  0x23: ['arrow', 'other', 'this way'],
  0x24: ['the bar’s boss', 'boss'],
  0x26: ['oil', 'hazard', 'the road’s own tiles: the slot is only what the bike runs into'],
  0x27: ['dirt bike', 'other', 'at the channel’s end'],
  0x28: ['energy', 'gear', 'health'],
  0x2a0: ['Sarah Connor', 'other', 'at the hospital’s end'],
  0x2a2: ['Sarah Connor', 'other', 'at the steel mill’s end'],
  0x2a3: ['John Connor', 'other', 'at the steel mill’s end, beside Sarah'],
  0x2b: ['bomb', 'gear', 'to carry to the labs'],
  0x2c: ['bomb, set', 'gear', 'the ten places in the labs'],
  0x2d: ['key card', 'gear'],
  0x2f: ['shot', 'shot', 'the T-800’s, from the bike'],
  0x32: ['deposit', 'gear', 'where the bombs are taken from'],
  0x33: ['overturned car', 'hazard', 'the road’s own tiles: the slot is only what the bike runs into'],
  0x34: ['grate', 'other', 'in the channel’s wall: the bike passes behind it'],
  0x36: ['car', 'hazard', 'the road’s own tiles, the last before the channel’s end'],
};
/**
 * Kinds never wholly on the screen: the T-1000's truck keeps to the bike's left edge, and the drawer
 * clips sprites off it (`$841D`-`$8427`); the fullest part seen is its picture.
 */
const EDGE = new Set([0x1c]);
/** The area a kind's picture is taken from, where it has one of its own. */
const PREFER: Record<number, number> = { [-1]: 2, 0x02: 3 };

/**
 * `$2A` is the people the T-800 reaches: one handler, told apart by `$05A7,X`, which byte 4 of the
 * list entry's kind sets (0 at the hospital's end, 2 and 3 at the steel mill's; the two `$2A` slots of
 * frame 42 807 differ in it, src/experiments/slot-diff.ts). Each is a row of its own, keyed $2A0 + it.
 */
const PEOPLE = 0x2a;
const person = (kind: number, who: number) => (kind === PEOPLE ? (PEOPLE << 4) | (who & 15) : kind);
/** The table's order: the people where `$2A` would be. */
const order = (k: number) => (k > 0xff ? (k >> 4) + (k & 15) / 16 : k);

/** The game's level of each area `$D1` (src/maps.ts). */
export const LEVEL_OF_AREA: Record<number, number> = { 6: 1, 8: 1, 1: 2, 2: 3, 3: 3, 4: 3, 5: 4, 7: 4, 0: 5 };

// What the spawn lists place: per kind its count and areas.
const placed = new Map<number, { n: number; areas: Set<number> }>();
for (let d1 = 0; d1 < 9; d1++) {
  for (const p of objectsOf(d1)) {
    const k = person(p.kindBytes[1], prg[0xc000 + p.kind - 0x8000 + 4]);
    const w = placed.get(k) ?? { n: 0, areas: new Set<number>() };
    w.n++;
    w.areas.add(d1);
    placed.set(k, w);
  }
}

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { oam: Uint8Array };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; palette: Uint8Array };

/** The slot being drawn (its `$0527,X` read), the page's sprites per slot as they are laid. */
let slot = -1;
let building = new Map<number, number>();
let shown = new Map<number, number>();
/** Per shown page: the slots' kinds and areas, as they were while it was laid. */
let buildingKinds = new Map<number, number>(), shownKinds = new Map<number, number>();
const DRAWER = (pc: number) => pc >= 0x8300 && pc < 0x8600 && m.prgOffset(pc) === pc;
m.hooks.read = (a) => {
  if (a >= 0x527 && a < 0x547 && !((a - 0x527) & 1)) {
    slot = a - 0x527;
    buildingKinds.set(slot, slot === 0 ? HERO : person(m.ram[0x547 + slot], m.ram[0x5a7 + slot]));
  }
};
m.hooks.write = (a) => {
  if (a === 0x4014) {
    shown = building;
    shownKinds = buildingKinds;
    building = new Map();
    buildingKinds = new Map();
  } else if (a >= 0x200 && a < 0x300 && (a & 3) === 0 && slot >= 0 && DRAWER(m.cpu.pc)) building.set(a & 0xff, slot);
};
const HERO = -1;
const lineBanks: number[][] = [];
let sprPal: number[] = [], ctrl = 0;
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line < 240) lineBanks[line] = [4, 5, 6, 7, 0, 1, 2, 3].map((i) => (mapper.chrAt(i * 0x400) >> 10) & 0xff);
  if (line === 100) {
    sprPal = [...ppu.palette.subarray(16, 32)];
    ctrl = ppu.ctrl;
  }
  scanline(line);
};

/** A sprite: x, y (relative), tile, attributes, its 8 CHR banks ($1000-up first). */
type Sprite = [number, number, number, number, number[]];
interface Look { sprites: Sprite[]; palette: number[]; tall: boolean; low: boolean; n: number; frame: number; d1: number }
const seen = new Map<number, Map<string, Look>>();
const areasSeen = new Map<number, Set<number>>();
/** Per kind: frames in a slot, and frames with sprites of its own. */
const inSlot = new Map<number, number>(), drawn = new Map<number, number>();
// Black (a fade's): $xD-$xF but the greys $2D, $3D (the bike level's).
const dark = (c: number) => (c & 0x0f) >= 0x0e || c === 0x0d || c === 0x1d;
const end = Number(process.env.END ?? run.pads.length + 300);
for (let f = Number(process.env.FROM ?? 1100); f <= end; f++) {
  run.to(f);
  const d1 = m.ram[0xd1];
  if (!(d1 in LEVEL_OF_AREA)) continue;
  const oam = nes.oam;
  for (let s = 2; s < 0x20; s += 2) if (m.ram[0x547 + s] && m.ram[0x547 + s] !== 0xff) inSlot.set(m.ram[0x547 + s], (inSlot.get(m.ram[0x547 + s]) ?? 0) + 1);
  const per = new Map<number, Sprite[]>();
  for (const [i, s] of shown) {
    if (oam[i] >= 0xef) continue;
    const y = oam[i] + 1;
    (per.get(s) ?? per.set(s, []).get(s)!).push([oam[i + 3], y, oam[i + 1], oam[i + 2], lineBanks[Math.min(y, 239)]]);
  }
  for (const [s, sprites] of per) {
    const kind = shownKinds.get(s);
    if (kind === undefined || kind === 0 || kind === 0xff) continue;
    (areasSeen.get(kind) ?? areasSeen.set(kind, new Set()).get(kind)!).add(d1);
    drawn.set(kind, (drawn.get(kind) ?? 0) + 1);
    // An object across the screen's left edge may have left sprites at the right, X wrapped past 0
    // (the T-1000's truck now and then): laid back to the left.
    const xs = sprites.map((p) => p[0]);
    const wrapped = Math.max(...xs) - Math.min(...xs) > 128;
    if (wrapped) for (const p of sprites) if (p[0] >= 128) p[0] -= 256;
    // Wholly on the field (but EDGE's), not faded out.
    if (!wrapped && !EDGE.has(kind) && sprites.some((p) => p[0] < 8 || p[0] > 248 || p[1] < 8 || p[1] > 212)) continue;
    if (sprites.every((p) => [1, 2, 3].every((c) => dark(sprPal[(p[3] & 3) * 4 + c])))) continue;
    const ax = Math.min(...sprites.map((p) => p[0])), ay = Math.min(...sprites.map((p) => p[1]));
    const rel = sprites.map(([x, y, t, a, b]) => [x - ax, y - ay, t, a, b] as Sprite).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const key = `${d1}:` + JSON.stringify(rel) + rel.map((p) => sprPal.slice((p[3] & 3) * 4, (p[3] & 3) * 4 + 4).join('.')).join('|');
    if (!seen.has(kind)) seen.set(kind, new Map());
    const v = seen.get(kind)!.get(key) ?? { sprites: rel, palette: sprPal, tall: (ctrl & 0x20) !== 0, low: (ctrl & 0x08) === 0, n: 0, frame: f, d1 };
    v.n++;
    seen.get(kind)!.set(key, v);
  }
}

const rom = romFile();
const chr = rom.subarray(16 + rom[4] * 0x4000);
mkdirSync('out/levels/kinds', { recursive: true });
function draw(look: Look, file: string) {
  const height = look.tall ? 16 : 8;
  const w = Math.max(...look.sprites.map((p) => p[0])) + 8, h = Math.max(...look.sprites.map((p) => p[1])) + height;
  const px = new Array(w * h).fill(-1);
  for (const [dx, dy, tile, attr, banks] of [...look.sprites].reverse()) {
    // banks[] is the sprites' table first: $1000-$1FFF then $0000-$0FFF.
    const at = (a: number) => chr[banks[((a ^ 0x1000) >> 10) & 7] * 0x400 + (a & 0x3ff)];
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
  // A set drawn from banks that no longer hold it (the game's end, past the movie, fading) is empty.
  if (px.every((c) => c === -1)) return null;
  writeFileSync(file, encodePng(px, w, h, 1));
  return { w, h };
}

// The bike level's obstacles are the road's own tiles (src/bg-objects.ts).
const road = roadPictures(new Run());
const all = new Set([...placed.keys(), ...seen.keys()]);
const out: Record<string, unknown>[] = [];
/** A row of the table as xrom's Objects chapter reads it (Cliffhanger's kinds.json). */
const named = (kind: number, id: string) => {
  const [name, group, note] = NAMES[kind] ?? [`object ${id}`, 'other'];
  return { name, group, item: group === 'gear', worth: null, ...(note ? { note } : {}) };
};
const missing: string[] = [];
for (const kind of [...all].sort((a, b) => order(a) - order(b))) {
  let ways = [...(seen.get(kind)?.values() ?? [])].sort((a, b) => b.n - a.n);
  if (kind in PREFER && ways.some((v) => v.d1 === PREFER[kind])) ways = ways.filter((v) => v.d1 === PREFER[kind]);
  const hero = kind === HERO;
  const id = hero ? 'slot 0' : kind > 0xff ? `$${(kind >> 4).toString(16).toUpperCase()}.${kind & 15}` : `$${kind.toString(16).toUpperCase().padStart(2, '0')}`;
  const where = placed.get(kind);
  const areas = [...new Set([...(where?.areas ?? []), ...(areasSeen.get(kind) ?? [])])];
  const levels = [...new Set(areas.map((a) => LEVEL_OF_AREA[a]))].sort((a, b) => a - b);
  const onRoad = road.get(kind);
  if (onRoad) {
    const file = `kinds/${kind.toString(16).padStart(2, '0')}.png`;
    writeFileSync(`out/levels/${file}`, encodePng(onRoad.px, onRoad.w, onRoad.h, 1));
    out.push({ kind, id, ...named(kind, id), count: where?.n ?? null, inSlot: inSlot.get(kind) ?? 0, drawn: 0, areas: areas.sort((a, b) => a - b), sections: levels, img: file, w: onRoad.w, h: onRoad.h, road: true });
    console.log(`${id}: the road's own tiles round ${onRoad.at.join(',')}, ${onRoad.w} × ${onRoad.h}`);
    continue;
  }
  if (!ways.length) {
    missing.push(`${id} (${inSlot.get(kind) ?? 0} frames in a slot, ${drawn.get(kind) ?? 0} drawn)`);
    continue;
  }
  const best = hero ? ways : ways.filter((w) => w.n >= ways[0].n * 0.2).sort((a, b) => b.sprites.length - a.sprites.length || b.n - a.n);
  const file = `kinds/${hero ? 'hero' : kind.toString(16).padStart(2, '0')}.png`;
  // The first that draws (then the rest, commonest first).
  let look = best[0], size = null;
  for (const v of [...best, ...ways]) if ((size = draw((look = v), `out/levels/${file}`))) break;
  if (!size) {
    missing.push(`${id} (every set it was seen as draws empty)`);
    continue;
  }
  const { w, h } = size;
  out.push({ kind, id, ...named(kind, id), count: where?.n ?? null, inSlot: inSlot.get(kind) ?? 0, drawn: drawn.get(kind) ?? 0, areas: areas.sort((a, b) => a - b), sections: levels, img: file, w, h, frame: look.frame, looks: ways.length });
  console.log(`${id}: ${look.sprites.length} sprites, ${look.n} of ${ways.reduce((t, v) => t + v.n, 0)} frames (first ${look.frame}), ${w} × ${h}, placed ${where?.n ?? '-'}, levels ${levels.join(',')}`);
}
writeFileSync('runs/kinds-raw.json', JSON.stringify(out, null, 1) + '\n');
const KEEP = ['kind', 'id', 'name', 'group', 'item', 'worth', 'count', 'sections', 'note', 'img', 'w', 'h'];
/**
 * What the site's table says of this game (xrom's Objects chapter reads it beside the rows): the
 * page's words, the place's column, what `sections` counts, and each group's line.
 */
const WORDS = {
  intro:
    'Everything the game puts in its five levels, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind of handler the object’s slot runs ($0547 in the RAM): the spawn lists name it, and so does the game’s own code for what no list places. Sarah and John share one kind, told apart by a byte of their entry. The bike level’s cars, crate and oil are the road’s own tiles: their slot is only what the bike runs into. Eight kinds draw nothing at all — triggers and the like — and are left out.',
  place: 'in the game',
  where: 'level',
  groups: {
    hero: 'Not one of the lists: he has slot 0.',
    boss: 'The bar’s, and the T-1000’s truck behind the bike.',
    enemy: 'They come at you — the bikers and thugs, the guards, the T-1000.',
    shot: 'Yours and theirs, put in by the game’s code as they are fired.',
    hazard: 'Fire, steam, hooks and the robot arm — and the bike level’s road.',
    gear: 'Energy, the bombs and their places, the key card, the deposit.',
    other: 'Doors drawn open, the elevator, Sarah and John, signs.',
  },
};
writeFileSync('out/levels/kinds.json', JSON.stringify({ words: WORDS, objects: out.map((o) => Object.fromEntries(KEEP.filter((k) => k in o).map((k) => [k, o[k]]))) }) + '\n');
console.log(`${out.length} kinds${missing.length ? `; never drawn whole:\n  ${missing.join('\n  ')}` : ''}`);
