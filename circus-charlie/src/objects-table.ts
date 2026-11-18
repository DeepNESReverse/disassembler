/**
 * Every kind of object of the game, one picture a kind, with its group, how many the run brought in
 * and on which stages, for xrom's Objects chapter (STATUS §9): out/objects/kinds.json and
 * out/objects/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts [--list]
 *
 * An object is a 16-byte record from `$0070`, seven of them (slot i at `$70 + 16·i`, i 0-6: the drawer visits no more): +0 in use, +1 the kind, +2 its
 * first sprite in the page (0: not drawn), +3 Y, +4 X, +5 X's page, +6 the look (the metasprite,
 * `$D158` + 2·look). The drawer `$D001` walks the records — `STX $78` at `$D041` names the record it
 * is laying — and writes the record's sprites at `$D0BB`/`$D0C2`/`$D0DA`/`$D0EB` (`$D0FF` lifts one
 * 16 px; `$D12A` hides the rest with Y $F4). So a sprite of the page `$0200` belongs to the record
 * whose drawer last wrote it, and a kind's picture is read off the run with no guessing by place.
 * Sprite 0 (`$CFD3`, the status bar's split) is no object and is left out.
 *
 * Per kind the commonest set of sprites; among the common ones (a fifth of the commonest) the
 * fullest, wholly on the field (below line 44). Drawn with the frame's sprite colours, 8×8 or 8×16 as
 * PPUCTRL has it.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Core, parseRom } from '../libs/nes-explorer/src/core/core.ts';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { readMovie } from './movie.ts';
import { romFile } from './rom.ts';
import { FIELD_TOP } from './replay.ts';

const LIST = process.argv.includes('--list');
const core = new Core(parseRom(romFile()));
const c = core as unknown as { onWrite: (a: number, v: number, pc: number) => void; ctrl: number };

/** The record the drawer is laying (its offset from `$70`), and which record laid each sprite. */
let laying = -1;
let owner = new Int16Array(64).fill(-1);
const DRAW = new Set([0xd0bb, 0xd0c2, 0xd0da, 0xd0eb, 0xd0ff]);
c.onWrite = (a, v, pc) => {
  if (a === 0x78 && pc === 0xd041) laying = v;
  else if (a >= 0x200 && a < 0x300) {
    const i = (a - 0x200) >> 2;
    if (DRAW.has(pc)) owner[i] = laying;
    else owner[i] = -1;
  }
};

interface Spr { dx: number; dy: number; tile: number; attr: number }
interface Look { sprites: Spr[]; w: number; h: number; tall: boolean; palette: number[]; seen: number; key: string }
interface Kind { kind: number; stage: number; count: number; looks: Map<string, Look>; slots: Set<number> }
/** Per kind and stage (a kind may look otherwise on another stage): `${kind}:${stage}`. */
const kinds = new Map<string, Kind>();
/**
 * Kinds drawn by two records side by side (records 2+3, 4+5: the partner is record ^ 1): the fire
 * ring's halves (both `$FF`), the trapeze's rope (`$FE`) and its bar (`$01`). Their picture is the
 * pair's, read on the first record of the pair.
 */
const PAIRED = new Set([0xff, 0xfe]);
const last = new Map<number, number>(); // record offset -> kind it held on the last frame (-1: free)

/** The score after each frame: BCD, `$5F` the first two digits, `$5D` the last two (explorer/STATUS.md). */
const bcd = (v: number) => (v >> 4) * 10 + (v & 15);
const scores: number[] = [];
/** The frames a record holding a stage-1 `$04` (the money bag) was freed: taken, or left behind. */
const bagGone: number[] = [];

const movie = readMovie();
for (const [idx, f] of movie.entries()) {
  owner = new Int16Array(64).fill(-1);
  laying = -1;
  core.buttons = f.buttons;
  core.runFrame();
  scores.push(bcd(core.ram[0x5f]) * 10000 + bcd(core.ram[0x5e]) * 100 + bcd(core.ram[0x5d]));
  const phase = core.ram[0x00];
  const stage = core.ram[0x63];
  if ((phase !== 5 && phase !== 8) || stage < 1 || stage > 5) {
    last.clear();
    continue;
  }
  const tall = (c.ctrl & 0x20) !== 0;
  const by = new Map<number, Spr[]>();
  for (let i = 1; i < 64; i++) {
    const o = owner[i];
    const y = core.ram[0x200 + i * 4];
    if (o < 0 || y >= 0xef) continue;
    const list = by.get(o) ?? [];
    list.push({ dy: y + 1, tile: core.ram[0x201 + i * 4], attr: core.ram[0x202 + i * 4], dx: core.ram[0x203 + i * 4] });
    by.set(o, list);
  }
  for (let o = 0; o < 0x70; o += 0x10) {
    const used = core.ram[0x70 + o] !== 0;
    const kind = core.ram[0x71 + o];
    const was = last.get(o) ?? -1;
    if (!used) {
      if (was === 4 && stage === 1) bagGone.push(idx);
      last.set(o, -1);
      continue;
    }
    // The pair's second record is the first's other half: neither counted nor drawn on its own.
    if (PAIRED.has(core.ram[0x71 + (o & ~0x10)]) && o >= 0x30 && o <= 0x50 && o & 0x10) {
      last.set(o, kind);
      continue;
    }
    const id = `${kind}:${stage}`;
    const k = kinds.get(id) ?? { kind, stage, count: 0, looks: new Map<string, Look>(), slots: new Set<number>() };
    kinds.set(id, k);
    if (was !== kind) k.count++;
    last.set(o, kind);
    k.slots.add(o >> 4);
    let sp = by.get(o);
    if (PAIRED.has(kind) && o >= 0x20 && o <= 0x50 && core.ram[0x70 + (o | 0x10)]) sp = [...(sp ?? []), ...(by.get(o | 0x10) ?? [])];
    if (!sp?.length) continue;
    const x0 = Math.min(...sp.map((s) => s.dx)), y0 = Math.min(...sp.map((s) => s.dy));
    const x1 = Math.max(...sp.map((s) => s.dx + 8)), y1 = Math.max(...sp.map((s) => s.dy + (tall ? 16 : 8)));
    const onField = y0 >= FIELD_TOP && x1 - x0 < 128 && x0 >= 0 && x1 <= 256;
    const rel = sp.map((s) => ({ ...s, dx: s.dx - x0, dy: s.dy - y0 })).sort((p, q) => p.dy - q.dy || p.dx - q.dx);
    const key = rel.map((s) => `${s.dx},${s.dy},${s.tile},${s.attr}`).join(';');
    const look = k.looks.get(key);
    if (look) look.seen++;
    else if (onField)
      k.looks.set(key, { sprites: rel, w: x1 - x0, h: y1 - y0, tall, palette: [...core.palette.subarray(16, 32)], seen: 1, key });
  }
}

/** A look drawn as the PPU draws sprites (the pattern table of PPUCTRL bit 3; 8×16 by the tile's bit 0). */
function draw(l: Look, ctrl: number): Int32Array {
  const px = new Int32Array(l.w * l.h).fill(-1); // -1: clear (encodePng's transparent)
  const chr = core.chr;
  // Draw back to front so the first sprite (the PPU's highest priority) ends on top.
  for (const s of [...l.sprites].reverse()) {
    const pal = (s.attr & 3) * 4;
    const hf = s.attr & 0x40, vf = s.attr & 0x80;
    const rows = l.tall ? 16 : 8;
    for (let r = 0; r < rows; r++) {
      const rr = vf ? rows - 1 - r : r;
      let tile: number, row: number;
      if (l.tall) {
        const base = (s.tile & 1) * 0x1000;
        tile = base + ((s.tile & 0xfe) + (rr >> 3)) * 16;
        row = rr & 7;
      } else {
        tile = ((ctrl & 0x08) ? 0x1000 : 0) + s.tile * 16;
        row = rr;
      }
      const lo = chr[tile + row], hi = chr[tile + row + 8];
      for (let b = 0; b < 8; b++) {
        const bit = hf ? b : 7 - b;
        const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (!v) continue;
        const x = s.dx + b, y = s.dy + r;
        if (x < l.w && y < l.h) px[y * l.w + x] = NES_RGB[l.palette[pal + v] & 0x3f];
      }
    }
  }
  return px;
}

/** Per kind: the commonest look, and among the common ones (a fifth of it) the fullest. */
function pick(k: Kind): Look | undefined {
  const looks = [...k.looks.values()];
  if (!looks.length) return undefined;
  const top = Math.max(...looks.map((l) => l.seen));
  return looks.filter((l) => l.seen * 5 >= top).sort((p, q) => q.sprites.length - p.sprites.length || q.seen - p.seen)[0];
}

if (LIST) {
  // Every kind on every stage, its picture in out/objects/looks/<kind>-<stage>.png, to name them by.
  mkdirSync('out/objects/looks', { recursive: true });
  for (const k of [...kinds.values()].sort((p, q) => p.kind - q.kind || p.stage - q.stage)) {
    const l = pick(k);
    if (l) writeFileSync(`out/objects/looks/${k.kind.toString(16).padStart(2, '0')}-${k.stage}.png`, encodePng(draw(l, c.ctrl), l.w, l.h, 1));
    console.log(
      `kind ${k.kind} ($${k.kind.toString(16).padStart(2, '0')}) stage ${k.stage}: ${k.count} in, records ${[...k.slots].join(',')}, ${k.looks.size} looks, picked ${l ? `${l.sprites.length} sprites ${l.w}×${l.h} seen ${l.seen}` : 'none'}`,
    );
  }
  process.exit(0);
}

export { kinds, pick, draw };

// --- the table ----------------------------------------------------------------------------------
interface Named { name: string; group: string; note: string }
/**
 * The names, by kind and stage (one kind byte is two things on two stages: `$04` is the money bag on
 * stage 1 and a monkey on stage 2; `$FE` the small fire ring on stage 1 and the trapeze on stage 5).
 * Each named by its picture off this run (`--list`), after explorer/STATUS.md "The objects, named".
 * `*` is any stage. A kind with no sprites in the run (`$00`, `$10`, `$20`, `$12` on stage 5) has no
 * row: the words below say what they are.
 */
const NAMES: Record<string, Named> = {
  '6:*': { name: 'Charlie', group: 'hero', note: 'the clown — record 0 on every stage' },
  '8:1': { name: 'the lion', group: 'platform', note: 'record 1: Charlie rides it through the fire rings' },
  '9:3': { name: 'the ball', group: 'platform', note: 'the ball under Charlie, a new record each time he hops to the next one; the balls ahead are drawn into the background' },
  '19:4': { name: 'the horse', group: 'platform', note: 'record 1' },
  '255:1': { name: 'fire ring', group: 'hazard', note: 'two records a ring, its left and right halves' },
  '254:1': { name: 'small fire ring', group: 'hazard', note: 'two records a ring; a money bag hangs in it' },
  '4:2': { name: 'monkey', group: 'hazard', note: 'walking along the rope towards Charlie' },
  '4:1': { name: 'money bag', group: 'money', note: '' }, // note: bagNote, measured below
  '254:5': { name: 'trapeze', group: 'platform', note: 'two records: the rope and its bar, swinging' },
  '18:2': { name: 'the tower', group: 'other', note: 'the rope’s far end: the goal' },
};

/**
 * What taking a bag adds: it is counted in steps of 500 a frame, the record freed on the last step
 * (src/experiments/score-steps.ts), so the score's change over the 4 frames up to the freeing. Not
 * one value: the run's five bags gave 500, 1 000 and 1 500.
 */
const bagValues = bagGone.map((i) => scores[i] - scores[i - 4]);
console.log(`money bag: ${bagGone.length} taken, worth ${bagValues.join(', ')}`);
const bagNote = `hangs in a small fire ring: Charlie takes it as he jumps through — worth ${[...new Set(bagValues)].sort((p, q) => p - q).join(', ')} in the run, counted 500 at a time`;

const OUT = 'out/objects';
mkdirSync(`${OUT}/kinds`, { recursive: true });
/** One row a name: a kind on every stage it is that thing. */
const rows = new Map<string, { n: Named; ks: Kind[] }>();
for (const k of kinds.values()) {
  const key = NAMES[`${k.kind}:${k.stage}`] ? `${k.kind}:${k.stage}` : NAMES[`${k.kind}:*`] ? `${k.kind}:*` : null;
  if (!key) {
    if (k.looks.size) throw new Error(`kind ${k.kind} on stage ${k.stage} is drawn but has no name`);
    continue;
  }
  const r = rows.get(key) ?? { n: NAMES[key], ks: [] };
  r.ks.push(k);
  rows.set(key, r);
}
const objects: Record<string, unknown>[] = [];
const ORDER = ['hero', 'platform', 'hazard', 'money', 'other'];
for (const [key, { n, ks }] of rows) {
  const k0 = ks[0];
  // The picture: the row's commonest look over all its stages.
  const merged: Kind = { ...k0, looks: new Map(ks.flatMap((k) => [...k.looks])) };
  const l = pick(merged)!;
  const hex = k0.kind.toString(16).toUpperCase().padStart(2, '0');
  const file = `kinds/${key.replace(':', '-').replace('*', 'all').toLowerCase()}.png`;
  writeFileSync(`${OUT}/${file}`, encodePng(draw(l, c.ctrl), l.w, l.h, 1));
  objects.push({
    kind: k0.kind,
    id: `$${hex}`,
    name: n.name,
    group: n.group,
    item: n.group === 'money',
    worth: null,
    count: n.group === 'hero' ? null : ks.reduce((s, k) => s + k.count, 0),
    sections: ks.map((k) => k.stage).sort(),
    note: n.group === 'money' ? bagNote : n.note,
    img: file,
    w: l.w,
    h: l.h,
  });
}
objects.sort((p, q) => ORDER.indexOf(String(p.group)) - ORDER.indexOf(String(q.group)) || Number(p.kind) - Number(q.kind));
const words = {
  intro:
    'Everything that moves in the five stages, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind in the object’s record ($0071 + 16·n in the RAM; seven records, Charlie in the first); the same id can be two things on two stages — $04 is the money bag on stage 1 and a monkey on stage 2. The count is how many came on in the speedrun. Much of the circus is not an object at all but tiles of the background the game rewrites as it goes: the fire pots, the balls ahead on stage 3, the springboards and obstacles on stage 4, the distance boards and the podiums. Three kinds the game keeps in a record but never draws are left out: $10 and $20, the pressed springboard under Charlie for three frames, and $00, held in a record on stages 4 and 5 with no picture.',
  place: 'in the run',
  where: 'stage',
  groups: {
    hero: 'The player: record 0.',
    platform: 'What Charlie rides or swings from.',
    hazard: 'What costs Charlie a life when he touches it.',
    money: 'What Charlie takes on the way.',
    other: 'The rest.',
  },
  titles: { platform: 'Rides', money: 'Bonus' },
};
writeFileSync(`${OUT}/kinds.json`, JSON.stringify({ words, objects }, null, 1) + '\n');
console.log(`${OUT}/kinds.json: ${objects.length} kinds`);
