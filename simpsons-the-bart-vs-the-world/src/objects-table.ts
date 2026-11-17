/**
 * Every kind of thing the game puts in its maps, one picture a kind, for xrom.dev's Objects chapter
 * (as Terminator 2's): out/levels/kinds.json and out/levels/kinds/<id>.png (STATUS §9).
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * Three sources:
 *   - Bart (the player: his own cells `$057B`, `$057D`, not a slot).
 *   - The objects of the 15 slots, made by the spawner `$E76F` (src/experiments/object-census.ts →
 *     runs/census.json): the slot's kind `$83,X` is a handler shared by the worlds, each drawing its own
 *     picture — so a row is a kind with its picture in a world (the spawn's look byte, `$060E,X`).
 *     Pictured on a frame the object is well inside the camera, as the items are: the frame played
 *     twice from the state before it, as it is and with `$83,X` cleared (the drawer skips a free slot,
 *     `$E354`), the sprites of the page `$0300` only the first has being the object's.
 *   - The items of the maps' lists (src/items.ts → out/levels/items.json), one row a picture.
 * Rows with the same picture are one.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { loadState, saveState } from './machine.ts';
import { LEVELS, placeOf } from './maps.ts';

type Spawn = { frame: number; slot: number; kind: number; site: number; args: number[]; map: number; x: number; y: number; end: number };
const census: Spawn[] = JSON.parse(readFileSync('runs/census.json', 'utf8'));
const hx = (v: number, w = 2) => v.toString(16).padStart(w, '0');
/** The worlds, by their maps (the order the run goes through them). */
const WORLD: Record<number, string> = {
  0x0d: 'China', 0x0e: 'China', 0x0f: 'China', 0x15: 'China',
  0x0c: 'North Pole', 0x0b: 'North Pole',
  0x00: 'Egypt', 0x01: 'Egypt', 0x02: 'Egypt', 0x12: 'Egypt',
  0x04: 'Hollywood', 0x03: 'Hollywood', 0x05: 'Hollywood', 0x06: 'Hollywood', 0x07: 'Hollywood', 0x08: 'Hollywood', 0x09: 'Hollywood',
};
const levelOf = (map: number) => placeOf(map)?.n ?? 0;
const keyOf = (s: Spawn) => `${hx(s.kind)}-${hx(s.args[4])}-${(WORLD[s.map] ?? 'x').replace(' ', '')}`;

// Pass 1: a frame for each key (and Bart) where the thing is well inside the camera, nothing near.
const pick = new Map<string, { frame: number; slot: number }>();
let bartAt = -1;
{
  const run = new Run();
  const m = run.m;
  const bySlotStart = new Map<number, Spawn[]>();
  for (const s of census) bySlotStart.set(s.frame, [...(bySlotStart.get(s.frame) ?? []), s]);
  const live = new Map<number, Spawn>();
  for (let f = 101; f < run.pads.length; f++) {
    run.to(f);
    for (const s of bySlotStart.get(f) ?? []) live.set(s.slot, s);
    const r = m.ram;
    const cx = (r[0x57] << 8) | r[0x56];
    const cy = (r[0x59] << 8) | r[0x58];
    const bx = r[0x57b] | (r[0x57c] << 8);
    const by = r[0x57d] | (r[0x57e] << 8);
    if (!(m.lineMask[120] & 0x10)) continue;
    const sxB = bx - cx;
    const syB = by - cy;
    const others = [...live.values()].filter((s) => s.end > f && r[0x83 + s.slot]);
    if (bartAt < 0 && f > 1200 && sxB > 64 && sxB < 192 && syB > 64 && syB < 200 && others.every((s) => {
      const ox = (r[0x61d + s.slot] | (r[0x62c + s.slot] << 8)) - bx;
      const oy = (r[0x63b + s.slot] | (r[0x64a + s.slot] << 8)) - by;
      return Math.hypot(ox, oy) > 64;
    })) bartAt = f;
    for (const s of others) {
      const k = keyOf(s);
      if (pick.has(k) || f < s.frame + 8) continue;
      const x = r[0x61d + s.slot] | (r[0x62c + s.slot] << 8);
      const y = r[0x63b + s.slot] | (r[0x64a + s.slot] << 8);
      const sx = x - cx;
      const sy = y - cy;
      const near = Math.hypot(x - bx, y - by) < 48 || others.some((o) => o !== s && Math.hypot((r[0x61d + o.slot] | (r[0x62c + o.slot] << 8)) - x, (r[0x63b + o.slot] | (r[0x64a + o.slot] << 8)) - y) < 40);
      if (sx >= 32 && sx <= 224 && sy >= 40 && sy <= 216 && !near) pick.set(k, { frame: f, slot: s.slot });
    }
  }
}

// Pass 2: the pictures.
type Pic = { w: number; h: number; pixels: Int32Array; frame: number };
const pictures = new Map<string, Pic>();
{
  const run = new Run();
  const m = run.m;
  const ppu = m.ppu as unknown as { spriteRow(tile: number, row: number, tall: boolean, sprite: boolean): [number, number]; ctrl: number; palette: Uint8Array };
  type Sprite = { y: number; tile: number; attr: number; x: number; rows: number[][] };
  const page = (): Sprite[] => {
    const tall = (ppu.ctrl & 0x20) !== 0;
    const h = tall ? 16 : 8;
    const out: Sprite[] = [];
    for (let o = 0; o < 256; o += 4) {
      const y = m.ram[0x300 + o];
      if (y >= 0xef) continue;
      const tile = m.ram[0x301 + o];
      const attr = m.ram[0x302 + o];
      const rows: number[][] = [];
      for (let row = 0; row < h; row++) {
        const [lo, hi] = ppu.spriteRow(tile, attr & 0x80 ? h - 1 - row : row, tall, true);
        const line: number[] = [];
        for (let col = 0; col < 8; col++) {
          const bit = attr & 0x40 ? col : 7 - col;
          const c = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
          line.push(c ? NES_RGB[ppu.palette[0x10 + (attr & 3) * 4 + c] & 0x3f] : -1);
        }
        rows.push(line);
      }
      out.push({ y: y + 1, tile, attr, x: m.ram[0x303 + o], rows });
    }
    return out;
  };
  const sig = (s: Sprite) => `${s.x},${s.y},${s.tile},${s.attr}`;
  const draw = (mine: Sprite[], frame: number): Pic => {
    const x0 = Math.min(...mine.map((p) => p.x));
    const y0 = Math.min(...mine.map((p) => p.y));
    const w = Math.max(...mine.map((p) => p.x + 8)) - x0;
    const h = Math.max(...mine.map((p) => p.y + p.rows.length)) - y0;
    const pixels = new Int32Array(w * h).fill(-1);
    for (const sp of [...mine].reverse()) sp.rows.forEach((line, row) => line.forEach((c, col) => {
      if (c >= 0) pixels[(sp.y - y0 + row) * w + sp.x - x0 + col] = c;
    }));
    return { w, h, pixels, frame };
  };
  const jobs: [string, number, number][] = [...pick].map(([k, v]) => [k, v.frame, v.slot]);
  if (bartAt > 0) jobs.push(['bart', bartAt, -1]);
  for (const [key, frame, slot] of jobs.sort((p, q) => p[1] - q[1])) {
    run.to(frame - 1);
    const s = saveState(m);
    const before = run.frame;
    run.to(frame);
    const a = page();
    const r = m.ram;
    let mine: Sprite[];
    if (slot < 0) {
      // Bart: his sprites are those within his box (he is the only thing near, pass 1).
      const bx = (r[0x57b] | (r[0x57c] << 8)) - ((r[0x57] << 8) | r[0x56]);
      const by = (r[0x57d] | (r[0x57e] << 8)) - ((r[0x59] << 8) | r[0x58]);
      mine = a.filter((p) => p.x >= bx - 24 && p.x <= bx + 24 && p.y >= by - 48 && p.y <= by + 8);
    } else {
      loadState(m, s);
      run.frame = before;
      const kind = m.ram[0x83 + slot];
      m.ram[0x83 + slot] = 0;
      run.to(frame);
      const b = new Map<string, number>();
      for (const sp of page()) b.set(sig(sp), (b.get(sig(sp)) ?? 0) + 1);
      mine = [];
      for (const sp of a) {
        const k = sig(sp);
        if (b.get(k)) b.set(k, b.get(k)! - 1);
        else mine.push(sp);
      }
      void kind;
    }
    loadState(m, s);
    run.frame = before;
    if (mine.length) pictures.set(key, draw(mine, frame));
  }
}

/**
 * The names, by the pictures seen in place in the run (the key: kind - look - world). Groups: boss,
 * enemy, family (the Simpsons who help), hazard, shot, platform, effect, other.
 */
const NAMES: Record<string, [string, string, string?]> = {
  '00-00-Hollywood': ['cannonball', 'hazard'],
  '00-2e-Hollywood': ['spark', 'effect'],
  '01-00-Egypt': ['falling block', 'hazard'],
  '01-2a-Egypt': ['boulder', 'hazard'],
  '01-4a-China': ['hanging lantern', 'other'],
  '04-07-China': ['sparkle', 'effect', 'where a thing is hit or taken'],
  '04-07-Egypt': ['sparkle', 'effect', 'where a thing is hit or taken'],
  '04-07-Hollywood': ['sparkle', 'effect', 'where a thing is hit or taken'],
  '07-00-Hollywood': ['film reel', 'hazard'],
  '07-2a-Egypt': ['fakir on his carpet', 'boss', 'Egypt’s boss'],
  '07-2b-Hollywood': ['rat', 'enemy'],
  '07-ff-NorthPole': ['icicle', 'hazard'],
  '08-00-Hollywood': ['fireball', 'hazard'],
  '08-2a-Hollywood': ['open door', 'other'],
  '08-2a-NorthPole': ['dripping icicle', 'hazard'],
  '08-35-Egypt': ['rolling stone', 'hazard'],
  '08-54-China': ['dragon head', 'enemy'],
  '09-06-Hollywood': ['bottle rocket', 'shot', 'Bart’s'],
  '09-2f-NorthPole': ['bone', 'shot'],
  '09-3c-Egypt': ['Egyptian guard', 'enemy'],
  '09-55-China': ['gong', 'other'],
  '0a-2e-Hollywood': ['moving plank', 'platform'],
  '0a-39-Egypt': ['Egyptian spearman', 'enemy'],
  '0a-ff-Egypt': ['fakir’s fire', 'shot'],
  '0b-00-Hollywood': ['drop', 'shot'],
  '0b-2e-NorthPole': ['abominable snowman', 'boss', 'the North Pole’s boss'],
  '0b-3a-Egypt': ['spear', 'shot'],
  '0b-62-China': ['Lisa', 'family'],
  '0c-00-Hollywood': ['drawing compass', 'hazard'],
  '0d-00-Hollywood': ['fountain pen', 'hazard'],
  '0d-53-China': ['golden idol', 'other'],
  '0d-53-Egypt': ['fish skeleton', 'enemy'],
  '0e-00-Hollywood': ['parrot', 'enemy'],
  '0e-5e-China': ['Chinese soldier', 'enemy'],
  '0f-10-Egypt': ['cobra', 'enemy'],
  '0f-28-NorthPole': ['seagull', 'enemy'],
  '0f-3b-Hollywood': ['green gremlin', 'enemy'],
  '10-3a-Hollywood': ['gold bar', 'other'],
  '10-4a-Egypt': ['whirlwind', 'hazard'],
  '11-3b-Hollywood': ['green gremlin, jumping', 'enemy'],
  '11-3f-China': ['running man', 'enemy'],
  '11-68-Hollywood': ['blue monster', 'enemy'],
  '12-1f-Hollywood': ['potted plant', 'hazard'],
  '12-3f-NorthPole': ['green bottle', 'other'],
  '13-02-Hollywood': ['spider', 'enemy'],
  '13-36-NorthPole': ['ring', 'shot'],
  '13-3f-China': ['running man', 'enemy'],
  '13-4f-Egypt': ['mummy', 'enemy'],
  '14-00-Hollywood': ['bat', 'enemy'],
  '14-45-NorthPole': ['ice floe', 'platform'],
  '14-6c-Hollywood': ['ramp', 'platform'],
  '15-33-China': ['bat', 'enemy'],
  '15-4c-Egypt': ['scarab', 'enemy'],
  '16-00-Hollywood': ['Homer', 'family'],
  '16-43-NorthPole': ['snow statue', 'other'],
  '16-4b-Egypt': ['Homer, hanging on', 'family'],
  '17-39-China': ['Maggie', 'family'],
  '17-42-Hollywood': ['anvil', 'hazard'],
  '18-35-Egypt': ['falling rock', 'hazard'],
  '18-44-NorthPole': ['snowball', 'shot'],
  '19-36-Egypt': ['scorpion', 'enemy'],
  '1a-32-China': ['junk and dragon', 'other'],
  '1a-4b-NorthPole': ['fish', 'enemy'],
  '1c-3e-China': ['cherry bomb', 'shot', 'Bart’s'],
};

// The rows.
type Row = { kind: number; id: string; name: string; group: string; item: boolean; worth: null; count: number | null; sections: number[]; note: string; img: string; w: number; h: number };
const rows: Row[] = [];
const seenPic = new Map<string, Row>();
mkdirSync('out/levels/kinds', { recursive: true });
function add(key: string, pic: Pic | undefined, row: Omit<Row, 'img' | 'w' | 'h'>) {
  if (!pic) return;
  const hash = createHash('sha1').update(Buffer.from(pic.pixels.buffer)).update(`${pic.w}x${pic.h}`).digest('hex');
  const same = seenPic.get(hash);
  if (same) {
    same.count = (same.count ?? 0) + (row.count ?? 0);
    same.sections = [...new Set([...same.sections, ...row.sections])].sort((p, q) => p - q);
    return;
  }
  const img = `kinds/${key}.png`;
  writeFileSync(`out/levels/${img}`, encodePng(pic.pixels, pic.w, pic.h, 1));
  const r = { ...row, img, w: pic.w, h: pic.h };
  seenPic.set(hash, r);
  rows.push(r);
}
add('bart', pictures.get('bart'), { kind: -1, id: 'Bart', name: 'Bart', group: 'hero', item: false, worth: null, count: null, sections: LEVELS.filter((l) => l.run).map((_, i) => i + 1), note: 'the player — his own cells, not a slot' });
const keys = new Map<string, Spawn[]>();
for (const s of census) keys.set(keyOf(s), [...(keys.get(keyOf(s)) ?? []), s]);
for (const [key, list] of [...keys].sort()) {
  const s = list[0];
  const [name, group, note] = NAMES[key] ?? [`kind $${hx(s.kind)}`, 'other'];
  add(key, pictures.get(key), {
    kind: s.kind, id: `$${hx(s.kind)}`, name, group, item: false, worth: null, count: list.length,
    sections: [...new Set(list.map((q) => levelOf(q.map)).filter((n) => n > 0))].sort((p, q) => p - q),
    note: `${note ? note + '; ' : ''}${WORLD[s.map] ?? '?'}; made by PRG $${hx(s.site, 5)}`,
  });
}
type It = { map: number; look: number; key: string; pic: string | null; name: string; group: string };
const { items } = JSON.parse(readFileSync('out/levels/items.json', 'utf8')) as { items: It[] };
const itemPics = new Map<string, It[]>();
for (const i of items) if (i.pic && i.map >= 0) itemPics.set(i.pic, [...(itemPics.get(i.pic) ?? []), i]);
for (const [pic, list] of itemPics) {
  const [w, h] = (() => {
    const png = readFileSync(`out/levels/items/${pic}.png`);
    return [png.readUInt32BE(16), png.readUInt32BE(20)];
  })();
  // The item pictures are files already: copied in as rows (their pixels hashed from the file).
  const buf = readFileSync(`out/levels/items/${pic}.png`);
  const hash = createHash('sha1').update(buf).digest('hex');
  const same = seenPic.get(hash);
  if (same) {
    same.count = (same.count ?? 0) + list.length;
    same.sections = [...new Set([...same.sections, ...list.map((q) => levelOf(q.map)).filter((n) => n > 0)])].sort((p, q) => p - q);
    continue;
  }
  const i = list[0];
  const img = `items/${pic}.png`;
  const row: Row = {
    kind: 0x100 + i.look, id: `item $${hx(i.look)}`, name: i.name, group: i.group === 'collectible' || i.group === 'points' || i.group === 'power' ? 'item' : i.group, item: true, worth: null,
    count: list.length, sections: [...new Set(list.map((q) => levelOf(q.map)).filter((n) => n > 0))].sort((p, q) => p - q),
    note: `${i.group}; ${WORLD[i.map] ?? '?'}`, img, w, h,
  };
  seenPic.set(hash, row);
  rows.push(row);
}
const order = ['hero', 'boss', 'enemy', 'hazard', 'shot', 'family', 'item', 'sign', 'platform', 'effect', 'other'];
rows.sort((p, q) => order.indexOf(p.group) - order.indexOf(q.group) || p.kind - q.kind);
const words = {
  intro:
    'Everything the game puts in its maps, kind by kind, read from the cartridge and drawn as the game draws it. Two kinds of things: the objects of the game’s fifteen slots — the id is the handler the slot runs ($83 in the RAM), one handler being another picture in each world — and the items each level lays out in a list of its own for Bart to take (the id is the picture’s number in that list). Kinds the run never shows are left out.',
  place: 'in the game',
  where: 'level',
  groups: {
    hero: 'Bart: not in a slot, he has cells of his own.',
    boss: 'The fakir in Egypt and the abominable snowman at the North Pole.',
    enemy: 'They come at Bart: soldiers, guards, the mummy, animals of every world.',
    hazard: 'Things that fall, roll or burn.',
    shot: 'Bart’s cherry bombs and bottle rockets, and what the others throw.',
    family: 'The Simpsons who help Bart along: Homer, Lisa, Maggie.',
    item: 'What Bart takes: Krusty heads (Krusty’s card counts them at a level’s end), Krusty faces, cups and busts for points, Bartman, extra lives and rocket packs.',
    sign: 'The MAP signs and the studio’s EXIT.',
    platform: 'Planks, floes and ramps that move under Bart.',
    effect: 'The sparkle where a thing is hit or taken.',
    other: 'The rest: doors, lanterns, statues.',
  },
  // The site's heading for shots speaks of Cliffhanger's knives.
  titles: { shot: 'Shots and things thrown' },
};
writeFileSync('out/levels/kinds.json', JSON.stringify({ words, objects: rows }, null, 1) + '\n');
console.log(`${rows.length} rows (${pictures.size} pictured of ${keys.size} object keys + Bart; ${itemPics.size} item pictures)`);
for (const r of rows) console.log(`${r.img} ${r.id} ${r.name} ×${r.count} levels ${r.sections.join(',')} ${r.w}x${r.h} — ${r.note}`);
