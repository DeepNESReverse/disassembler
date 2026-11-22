/**
 * Every kind of object of the game, one picture a kind, with its group, how many the zones' lists
 * place and in which zones, for xrom's Objects chapter (STATUS §8): out/levels/kinds.json and
 * out/levels/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * Slots (16, arrays at `$0400 + slot`): 0 is Chip, 1 Dale (never in this one-player run), 2-5 what
 * the heroes carry or throw, 6-15 what the zones' lists place (src/objects.ts: `$0590` is the entry
 * a slot came from) and what those send. A kind is the list entry's kind byte; a slot that came
 * from no entry is named by its handler `$04E0` (`h` + hex).
 *
 * The pictures are read off the game with no guessing by place: the drawer `$8100` (PRG bank 5) is
 * called with the slot in X and writes the slot's sprites to the page `$0200` (`$819A-$81BE`), so a
 * sprite belongs to the slot whose drawer last wrote it. The page is taken as the NMI sends it
 * (`$4014` = 2) and drawn with the next frame's CHR banks and its sprite colours.
 *
 * Kinds the run never shows (zones A, C and E, and things it never meets) are drawn by a second
 * pass: the zone started from the title (src/experiments/zone-start.ts), the kind's record put in
 * slot 15 in the middle of the screen, and the game left to draw it for a few frames.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { spawns, kindRecord, type Spawn } from './objects.ts';
import { LEVELS, pageOf } from './maps.ts';
import { Run } from './run.ts';
import { inPlay, ZONES, ZONE_NAMES } from './level.ts';
import { gameGenie } from './game-genie.ts';
import { GROUPS, NAMES } from './kind-names.ts';

const LISTS: Spawn[][] = Array.from({ length: ZONES }, (_, z) => spawns(z));

/** What the lists place: per kind the count and the zones (page levels). */
const placed = new Map<number, { n: number; levels: Set<number> }>();
LISTS.forEach((list, z) => {
  for (const e of list) {
    const w = placed.get(e.kind) ?? { n: 0, levels: new Set<number>() };
    w.n++;
    w.levels.add(pageOf(z));
    placed.set(e.kind, w);
  }
});

type Sprite = [number, number, number, number, number[]];
interface Look { sprites: Sprite[]; palette: number[]; tall: boolean; table: number; n: number; frame: number; level: number; ox: number; oy: number }

/** Hooks on a Run that tell, for each sprite of the page sent, whose drawer wrote it. */
function watch(run: Run) {
  const m = run.m;
  const cpu = m.nes.cpu as unknown as { x: number };
  const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
  const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; mask: number; palette: Uint8Array };
  let drawing = -2;
  // A zone's frames count once its start has loaded the palette (`$E0F8`): before it the map's
  // Zipper is in slot 0.
  let ready = -1;
  const owner = new Int8Array(64).fill(-2);
  const w = {
    pending: null as null | { oam: Uint8Array; owner: Int8Array; keys: (string | null)[]; level: number; xs: number[]; ys: number[] },
    current: null as null | { oam: Uint8Array; owner: Int8Array; keys: (string | null)[]; level: number; xs: number[]; ys: number[] },
    lineBanks: [] as number[][],
    sprPal: [] as number[],
    ctrl: 0,
    mask: 0,
  };
  const exec = m.hooks.exec;
  m.hooks.exec = (p) => {
    exec?.(p);
    if (p === 0xe0f8) ready = m.ram[0x31];
    if (p === 0x8100 && m.prgOffset(p) === 0x14100) drawing = cpu.x;
    else if ((p === 0x8135 || p === 0x81d7) && m.prgOffset(p) >> 14 === 5) drawing = -2;
  };
  const write = m.hooks.write;
  m.hooks.write = (a, v) => {
    write?.(a, v);
    if (a >= 0x200 && a < 0x300 && (a & 3) === 1) owner[(a - 0x200) >> 2] = drawing;
    else if (a === 0x4014 && v === 2) {
      const r = m.ram;
      const z = r[0x31];
      w.pending = {
        oam: r.slice(0x200, 0x300),
        owner: owner.slice(),
        keys: [...Array(16)].map((_, s) => {
          if (s === 0) return 'hero';
          if (s === 1 || !(r[0x400 + s] & 0x80)) return null;
          const e = r[0x590 + s];
          if (s >= 6 && e !== 0xff && z < ZONES && LISTS[z][e]) return LISTS[z][e].kind.toString(16).padStart(2, '0');
          return 'h' + r[0x4e0 + s].toString(16).padStart(2, '0');
        }),
        level: z < ZONES && inPlay(r) && ready === z ? pageOf(z) : 0,
        // The slot's place on the screen (`$0450` x, `$0440` y): the picture's offset from it.
        xs: [...Array(16)].map((_, s) => r[0x450 + s]),
        ys: [...Array(16)].map((_, s) => r[0x440 + s]),
      };
      owner.fill(-2);
    }
  };
  const scanline = ppu.scanline.bind(ppu);
  ppu.scanline = (line) => {
    if (line === 0) w.current = w.pending;
    scanline(line);
    if (line < 240) w.lineBanks[line] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (mapper.chrAt(i * 0x400) >> 10) & 0xff);
    if (line === 140) {
      w.sprPal = [...ppu.palette.subarray(16, 32)];
      w.ctrl = ppu.ctrl;
      w.mask = ppu.mask;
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
    const y = s.oam[i * 4] + 1;
    if (o < 0 || s.oam[i * 4] >= 0xef) continue;
    (per.get(o) ?? per.set(o, []).get(o)!).push([s.oam[i * 4 + 3], y, s.oam[i * 4 + 1], s.oam[i * 4 + 2], w.lineBanks[Math.min(y, 239)]]);
  }
  for (const [o, sprites] of per) {
    const key = s.keys[o];
    if (!key || (only && key !== only)) continue;
    (levelsSeen.get(key) ?? levelsSeen.set(key, new Set()).get(key)!).add(s.level);
    const tall = (w.ctrl & 0x20) !== 0;
    const height = tall ? 16 : 8;
    if (sprites.some((p) => p[0] < 8 || p[0] > 248 || p[1] < 0 || p[1] + height > 240)) continue;
    if (sprites.every((p) => [1, 2, 3].every((c) => dark(w.sprPal[(p[3] & 3) * 4 + c])))) continue;
    const ax = Math.min(...sprites.map((p) => p[0]));
    const ay = Math.min(...sprites.map((p) => p[1]));
    const rel = sprites.map(([x, y, t, a, b]) => [x - ax, y - ay, t, a, b] as Sprite).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const k = JSON.stringify(rel) + rel.map((p) => w.sprPal.slice((p[3] & 3) * 4, (p[3] & 3) * 4 + 4).join('.')).join('|');
    if (!seen.has(key)) seen.set(key, new Map());
    const v = seen.get(key)!.get(k) ?? { sprites: rel, palette: w.sprPal, tall, table: w.ctrl & 0x08 ? 0x1000 : 0, n: 0, frame: f, level: s.level, ox: ax - s.xs[o], oy: ay - s.ys[o] };
    v.n++;
    seen.get(key)!.set(k, v);
  }
}

// 1. The run.
{
  const run = new Run();
  const w = watch(run);
  const end = Number(process.env.END ?? run.pads.length - 1);
  for (let f = 100; f <= end; f++) {
    run.to(f);
    take(w, f);
    if (f % 10000 === 0) console.log(`frame ${f}`);
  }
}

// 2. The kinds the run never drew: each in slot 15 of its zone, started from the title.
const missing = new Map<number, number[]>();
LISTS.forEach((list, z) => {
  for (const e of list) {
    const key = e.kind.toString(16).padStart(2, '0');
    if (seen.has(key)) continue;
    const ks = missing.get(z) ?? [];
    if (!ks.includes(e.kind)) ks.push(e.kind);
    missing.set(z, ks);
  }
});
const injected = new Set<string>();
for (const [z, kinds] of missing) {
  for (const kind of kinds) {
    const key = kind.toString(16).padStart(2, '0');
    if (seen.has(key)) continue;
    const run = new Run();
    gameGenie(run.m, [{ address: 0xc60b, value: z, compare: 0 }]);
    for (let f = 85; f < run.pads.length; f++) run.pads[f] = 0;
    const w = watch(run);
    run.to(84 + 160);
    const r = run.m.ram;
    for (let s = 6; s < 16; s++) r[0x400 + s] = 0;
    const [flags, handler, picture, extra] = kindRecord(kind);
    const s = 15;
    r[0x400 + s] = flags & 0xbf;
    r[0x4d0 + s] = (flags & 0x40) | 0x80;
    r[0x4e0 + s] = handler;
    r[0x420 + s] = picture;
    r[0x570 + s] = extra;
    for (const a of [0x430, 0x410, 0x460, 0x470, 0x480, 0x490, 0x4a0, 0x4b0, 0x4c0]) r[a + s] = 0;
    // In the middle of the camera's screen.
    const camX = r[0xfd] * 256 + r[0xfc] + 128;
    const camY = r[0xfb] * 240 + r[0xfa] + 120;
    r[0x4f0 + s] = camX & 255;
    r[0x500 + s] = camX >> 8;
    r[0x510 + s] = camY % 240;
    r[0x520 + s] = Math.floor(camY / 240);
    r[0x590 + s] = LISTS[z].findIndex((e) => e.kind === kind);
    for (let f = 84 + 161; f <= 84 + 200; f++) {
      run.to(f);
      take(w, f, key);
    }
    if (seen.has(key)) injected.add(key);
  }
}

mkdirSync('out/levels/kinds', { recursive: true });
const chr = new Run().m.cart.chr;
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

/** Per kind the commonest look, among the common ones (a fifth of the commonest) the fullest. */
function best(looks: Map<string, Look>): Look {
  const all = [...looks.values()];
  const top = Math.max(...all.map((l) => l.n));
  return all.filter((l) => l.n * 5 >= top).sort((a, b) => b.sprites.length - a.sprites.length || b.n - a.n)[0];
}

const rows: object[] = [];
const dump: string[] = [];
for (const [key, looks] of [...seen].sort()) {
  const look = best(looks);
  const file = `kinds/${key}.png`;
  const size = draw(look, `out/levels/${file}`);
  if (!size) continue;
  const kind = key === 'hero' || key.startsWith('h') ? null : parseInt(key, 16);
  const p = kind !== null ? placed.get(kind) : undefined;
  const rec = kind !== null ? kindRecord(kind) : null;
  rows.push({
    key,
    kind,
    handler: rec ? rec[1] : key.startsWith('h') ? parseInt(key.slice(1), 16) : null,
    count: p?.n ?? null,
    levels: [...(p?.levels ?? levelsSeen.get(key) ?? [])].sort((a, b) => a - b),
    img: file,
    w: size.w,
    h: size.h,
    frame: injected.has(key) ? null : look.frame,
    ox: look.ox,
    oy: look.oy,
  });
  dump.push(`${key}: ${looks.size} looks, frame ${injected.has(key) ? 'injected' : look.frame}, levels ${[...(levelsSeen.get(key) ?? [])].join(',')}, ${size.w}×${size.h}${p ? `, ${p.n} placed` : ''}`);
}
writeFileSync('out/levels/kinds-raw.json', JSON.stringify(rows, null, 1) + '\n');
console.log(dump.join('\n'));
const never = [...placed.keys()].filter((k) => !seen.has(k.toString(16).padStart(2, '0')));
console.log(`placed but never drawn: ${never.map((k) => '$' + k.toString(16)).join(' ') || '-'}`);
void LEVELS;
void ZONE_NAMES;

const objects = (rows as { key: string; kind: number | null; handler: number | null; count: number | null; levels: number[]; img: string; w: number; h: number }[]).map((r) => {
  const [name, group, note] = NAMES[r.key] ?? [`kind ${r.key}`, 'other'];
  const hx = (v: number) => v.toString(16).toUpperCase().padStart(2, '0');
  return {
    kind: r.kind ?? (r.key === 'hero' ? -1 : -2 - (r.handler ?? 0)),
    id: r.kind !== null ? '$' + r.key.toUpperCase() : r.key === 'hero' ? 'hero' : 'handler $' + r.key.slice(1).toUpperCase(),
    name,
    group,
    item: group === 'gear',
    worth: null,
    count: r.count,
    sections: r.levels,
    note: note ?? (r.kind !== null ? `handler $${hx(r.handler ?? 0)}` : 'sent by another object'),
    img: r.img,
    w: r.w,
    h: r.h,
  };
});
writeFileSync(
  'out/levels/kinds.json',
  JSON.stringify(
    {
      words: {
        intro:
          'Everything the zones place, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind byte of the zone’s list (PRG bank 4): each entry puts one in a free slot when the camera comes near, with its handler, picture and flags from the kind’s record. Things sent by other things have no kind of their own and are named by their handler. The zones are counted in the game’s order: 1 is zone 0, 2 zone A, 3 zone B … 11 zone J.',
        place: 'in the lists',
        where: 'zone',
        groups: GROUPS,
      },
      objects,
    },
    null,
    1,
  ) + '\n',
);
console.log(`out/levels/kinds.json: ${objects.length} kinds`);
