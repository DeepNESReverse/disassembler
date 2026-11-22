/**
 * Every kind of object of the game, one picture a kind, with how many the levels' lists place and in
 * which levels, for xrom's Objects chapter (STATUS §8): out/levels/kinds-raw.json and
 * out/levels/kinds/<id>.png (names and groups: src/kinds.ts with src/kind-names.ts).
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * Slots (16, src/objects.ts): `$03FE,X` the kind (0 none). Whatever fills a slot goes through
 * `$F348` with the kind in Y — the spawner's list entries and what objects send (shots, sparks,
 * treasure from a chest) alike — so every object has a kind byte, the table's id.
 *
 * The pictures are read off the game with no guessing by place: the object loop `$F259-$F298`
 * keeps the slot in `$B1` and runs the slot's handler, which calls the drawer (entries `$D0C8`,
 * `$D0D3`, `$D0DE`, all through `$D0E6`; the sprites written at `$D180-$D199`). So a sprite belongs
 * to the slot in `$B1` when the drawer was entered from inside the loop; Scrooge is drawn by `$E8B5`
 * before it (src/experiments/draw-calls.ts 751). The page is taken as the NMI sends it (`$4014` = 2)
 * and drawn with the next frame's sprite pattern table (CHR-RAM, PPUCTRL bit 3) and sprite colours.
 *
 * Kinds the run never shows are drawn by a second pass: a frame of the run in their level, the kind
 * put in a free slot in the middle of the screen as `$F348` does it, and the game left to draw it
 * for a few frames (the frame's state kept in runs/states/, src/state-cache.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { handlerOf, spawns, type Spawn } from './objects.ts';
import { Run } from './run.ts';
import { runAt } from './state-cache.ts';
import { LEVELS, inPlay } from './level.ts';

const LISTS: Spawn[][] = Array.from({ length: LEVELS }, (_, l) => spawns(l).filter((e) => e.kind < 0x99));

/** What the lists place: per kind the count and the levels (page levels, 1-7). */
const placed = new Map<number, { n: number; levels: Set<number> }>();
LISTS.forEach((list, l) => {
  for (const e of list) {
    const w = placed.get(e.kind) ?? { n: 0, levels: new Set<number>() };
    w.n++;
    w.levels.add(l + 1);
    placed.set(e.kind, w);
  }
});

type Sprite = [number, number, number, number];
interface Look { sprites: Sprite[]; palette: number[]; chr: Uint8Array; n: number; frame: number; level: number; ox: number; oy: number }
interface Snap { oam: Uint8Array; owner: Int16Array; keys: (string | null)[]; level: number; xs: number[]; ys: number[] }
const HERO = 16;
const hx2 = (v: number) => v.toString(16).padStart(2, '0');

/** Hooks on a Run that tell, for each sprite of the page sent, whose drawer wrote it. */
function watch(run: Run) {
  const m = run.m;
  const cpu = m.nes.cpu as unknown as { s: number };
  const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; mask: number; palette: Uint8Array; pattern(a: number): number };
  const owner = new Int16Array(64).fill(-2);
  let inLoop = false;
  let cur = -2;
  const w = { pending: null as Snap | null, current: null as Snap | null, sprPal: [] as number[], chr: new Uint8Array(0x1000), ctrl: 0, mask: 0 };
  const exec = m.hooks.exec;
  m.hooks.exec = (p) => {
    exec?.(p);
    if (p === 0xf259) inLoop = true;
    else if (p === 0xf29a) inLoop = false;
    else if (p === 0xd0e6) {
      if (inLoop) cur = m.ram[0xb1];
      else {
        const sp = cpu.s;
        const ret = (m.ram[0x100 + ((sp + 1) & 255)] | (m.ram[0x100 + ((sp + 2) & 255)] << 8)) + 1;
        cur = ret === 0xe8b5 ? HERO : -2;
      }
    }
  };
  const write = m.hooks.write;
  m.hooks.write = (a, v) => {
    write?.(a, v);
    if (a >= 0x200 && a < 0x300 && (a & 3) === 1) {
      owner[(a - 0x200) >> 2] = cur;
    } else if (a === 0x4014 && v === 2) {
      const r = m.ram;
      const camX = r[0x18] * 256 + r[0x17];
      const camY = r[0x1b] * 256 + r[0x1a] - (r[0xc5] ? 8 : 0);
      w.pending = {
        oam: r.slice(0x200, 0x300),
        owner: owner.slice(),
        keys: [...Array(17)].map((_, s) => (s === HERO ? 'hero' : r[0x3fe + s] ? hx2(r[0x3fe + s]) : null)),
        level: inPlay(r) ? r[0xc8] + 1 : 0,
        // The slot's place on the screen (the drawer's own sum, `$D0EA-$D10D`): the picture's offset.
        xs: [...Array(17)].map((_, s) => (s === HERO ? r[0x97] * 256 + r[0x96] : r[0x4be + s] * 256 + r[0x4ae + s]) - camX),
        ys: [...Array(17)].map((_, s) => (s === HERO ? r[0x9a] * 256 + r[0x99] : r[0x4ee + s] * 256 + r[0x4de + s]) - camY),
      };
      owner.fill(-2);
      cur = -2;
    }
  };
  const scanline = ppu.scanline.bind(ppu);
  ppu.scanline = (line) => {
    if (line === 0) w.current = w.pending;
    scanline(line);
    if (line === 140) {
      w.sprPal = [...ppu.palette.subarray(16, 32)];
      w.ctrl = ppu.ctrl;
      w.mask = ppu.mask;
      const table = ppu.ctrl & 0x08 ? 0x1000 : 0;
      for (let i = 0; i < 0x1000; i++) w.chr[i] = ppu.pattern(table + i);
    }
  };
  return w;
}

const seen = new Map<string, Map<string, Look>>();
const levelsSeen = new Map<string, Set<number>>();
const dark = (c: number) => (c & 0x0f) >= 0x0e || c === 0x0d;
function take(w: ReturnType<typeof watch>, f: number, only?: string) {
  const s = w.current;
  if (!s || !s.level || !(w.mask & 0x10)) return;
  const per = new Map<number, Sprite[]>();
  for (let i = 0; i < 64; i++) {
    const o = s.owner[i];
    if (o < 0 || s.oam[i * 4] >= 0xef) continue;
    (per.get(o) ?? per.set(o, []).get(o)!).push([s.oam[i * 4 + 3], s.oam[i * 4] + 1, s.oam[i * 4 + 1], s.oam[i * 4 + 2]]);
  }
  for (const [o, sprites] of per) {
    const key = s.keys[o];
    if (!key || (only && key !== only)) continue;
    (levelsSeen.get(key) ?? levelsSeen.set(key, new Set()).get(key)!).add(s.level);
    if (sprites.some((p) => p[0] < 8 || p[0] > 248 || p[1] < 52 || p[1] + 8 > 240)) continue;
    if (sprites.every((p) => [1, 2, 3].every((c) => dark(w.sprPal[(p[3] & 3) * 4 + c])))) continue;
    const ax = Math.min(...sprites.map((p) => p[0]));
    const ay = Math.min(...sprites.map((p) => p[1]));
    const rel = sprites.map(([x, y, t, a]) => [x - ax, y - ay, t, a] as Sprite).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const tiles = rel.map((p) => [...w.chr.subarray(p[2] * 16, p[2] * 16 + 16)].join('.')).join('|');
    const k = JSON.stringify(rel.map((p) => [p[0], p[1], p[3]])) + tiles + rel.map((p) => w.sprPal.slice((p[3] & 3) * 4, (p[3] & 3) * 4 + 4).join('.')).join('|');
    if (!seen.has(key)) seen.set(key, new Map());
    const v = seen.get(key)!.get(k) ?? { sprites: rel, palette: w.sprPal, chr: w.chr.slice(), n: 0, frame: f, level: s.level, ox: ax - s.xs[o], oy: ay - s.ys[o] };
    v.n++;
    seen.get(key)!.set(k, v);
  }
}

// 1. The run.
const firstIn = new Map<number, number>();
{
  const run = new Run();
  const w = watch(run);
  const end = Number(process.env.END ?? run.pads.length - 1);
  for (let f = 100; f <= end; f++) {
    run.to(f);
    take(w, f);
    const l = w.current?.level ?? 0;
    if (l && !firstIn.has(l)) firstIn.set(l, f);
    if (f % 5000 === 0) console.log(`frame ${f}`);
  }
}

// 2. The kinds the run never drew: each put in a slot of its level, from a frame of the run there.
const injected = new Set<string>();
const SLOT = 15;
LISTS.forEach((list, l) => {
  const kinds = [...new Set(list.map((e) => e.kind))].filter((k) => !seen.has(hx2(k)));
  for (const kind of kinds) {
    const key = hx2(kind);
    const start = (firstIn.get(l + 1) ?? 0) + 400;
    const run = runAt(start);
    const w = watch(run);
    const r = run.m.ram;
    for (let s = 0; s < 16; s++) r[0x3fe + s] = 0;
    // As `$F348` fills a slot: the entry mark `$FF`, the kind, the slot's arrays cleared, the place.
    const s = SLOT;
    r[0x41e + s] = 0xff;
    r[0x3fe + s] = kind;
    for (const a of [0x40e, 0x42e, 0x44e, 0x48e, 0x49e, 0x4ce, 0x43e, 0x46e, 0x47e]) r[a + s] = 0;
    const wx = r[0x18] * 256 + r[0x17] + 128;
    const wy = r[0x1b] * 256 + r[0x1a] + 140;
    r[0x4ae + s] = r[0x4fe + s] = wx & 255;
    r[0x4be + s] = r[0x50e + s] = wx >> 8;
    r[0x4de + s] = r[0x51e + s] = wy & 255;
    r[0x4ee + s] = wy >> 8;
    for (let f = start + 1; f <= start + 90; f++) {
      run.to(f);
      take(w, f, key);
    }
    if (seen.has(key)) injected.add(key);
  }
});

mkdirSync('out/levels/kinds', { recursive: true });
function draw(look: Look, file: string) {
  const w = Math.max(...look.sprites.map((p) => p[0])) + 8;
  const h = Math.max(...look.sprites.map((p) => p[1])) + 8;
  const px = new Array(w * h).fill(-1);
  for (const [dx, dy, tile, attr] of [...look.sprites].reverse()) {
    for (let r = 0; r < 8; r++) {
      const row = attr & 0x80 ? 7 - r : r;
      const lo = look.chr[tile * 16 + row];
      const hi = look.chr[tile * 16 + row + 8];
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

/** Per kind the commonest look, among the common ones (a fifth of the commonest) the fullest. */
function best(looks: Map<string, Look>): Look {
  const all = [...looks.values()];
  const top = Math.max(...all.map((l) => l.n));
  return all.filter((l) => l.n * 5 >= top).sort((a, b) => b.sprites.length - a.sprites.length || b.n - a.n)[0];
}

const rows: { key: string; kind: number | null; handler: number | null; count: number | null; levels: number[]; img: string; w: number; h: number; frame: number | null; looks: number; ox: number; oy: number }[] = [];
const dump: string[] = [];
for (const [key, looks] of [...seen].sort()) {
  const look = best(looks);
  const file = `kinds/${key}.png`;
  const size = draw(look, `out/levels/${file}`);
  if (!size) continue;
  const kind = key === 'hero' ? null : parseInt(key, 16);
  const p = kind !== null ? placed.get(kind) : undefined;
  rows.push({
    key,
    kind,
    handler: kind !== null ? handlerOf(kind) : null,
    count: p?.n ?? null,
    levels: [...(p?.levels ?? levelsSeen.get(key) ?? [])].sort((a, b) => a - b),
    img: file,
    w: size.w,
    h: size.h,
    frame: injected.has(key) ? null : look.frame,
    looks: looks.size,
    ox: look.ox,
    oy: look.oy,
  });
  dump.push(`${key}: ${looks.size} looks, frame ${injected.has(key) ? 'injected' : look.frame}, levels ${[...(levelsSeen.get(key) ?? [])].join(',')}, ${size.w}×${size.h}${p ? `, ${p.n} placed` : ', sent'}${kind !== null ? `, handler ${handlerOf(kind).toString(16)}` : ''}`);
}
writeFileSync('out/levels/kinds-raw.json', JSON.stringify(rows, null, 1) + '\n');
console.log(dump.join('\n'));
const never = [...placed.keys()].filter((k) => !seen.has(hx2(k)));
console.log(`placed but never drawn: ${never.map((k) => '$' + hx2(k)).join(' ') || '-'}`);
