/**
 * Every kind of object of the game, one picture a kind, with its group, how many the levels' lists
 * place and in which levels, for xrom's Objects chapter (STATUS §8): out/levels/kinds.json and
 * out/levels/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * Slots (16, arrays at `$0600 + slot`, `$0700` bit 7 live): 0 is Scrooge, the others what the lists
 * place (src/objects.ts: the spawner `$AF2B-$AFBD` writes the entry to `$07F0,X`) and what those send.
 * A kind is the list entry's kind byte; a slot whose handler `$0710,X` was written by anything but the
 * spawner is named by that handler (`h` + hex).
 *
 * The pictures are read off the game with no guessing by place: the drawer loop `$8070-$8089` (PRG
 * bank 5) keeps the slot in `$96` and its routine `$80BE` writes the slot's sprites to the page `$0200`
 * (`$81E4-$8219`), so a sprite belongs to the slot in `$96` when it was written. The page is taken as
 * the NMI sends it (`$4014` = 2) and drawn with the next frame's sprite pattern table (CHR-RAM
 * `$0000-$0FFF`) and its sprite colours.
 *
 * Kinds the run never shows are drawn by a second pass: a frame of the run in their level, the kind's
 * record put in slot 15 in the middle of the screen, and the game left to draw it for a few frames
 * (the frame's state kept in runs/states/, src/state-cache.ts), with the flags' bit 4 (hidden) cleared.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { spawns, kindRecord, type Spawn } from './objects.ts';
import { Run } from './run.ts';
import { runAt } from './state-cache.ts';
import { LEVELS, levelOf } from './level.ts';
import { GROUPS, NAMES } from './kind-names.ts';

const LISTS: Spawn[][] = Array.from({ length: LEVELS }, (_, l) => spawns(l));
const byEntry = LISTS.map((list) => new Map(list.map((s) => [s.i, s])));

/** What the lists place: per kind the count and the levels (page levels, 1-5). */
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
interface Snap { oam: Uint8Array; owner: Int8Array; keys: (string | null)[]; level: number; xs: number[]; ys: number[] }

/** Hooks on a Run that tell, for each sprite of the page sent, whose drawer wrote it. */
function watch(run: Run) {
  const m = run.m;
  const cpu = m.nes.cpu as unknown as { x: number };
  const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; mask: number; palette: Uint8Array; pattern(a: number): number };
  const owner = new Int8Array(64).fill(-2);
  const slotKey: (string | null)[] = new Array(16).fill(null);
  let pc = 0;
  let last = -1;
  const w = {
    pending: null as Snap | null,
    current: null as Snap | null,
    sprPal: [] as number[],
    chr: new Uint8Array(0x1000),
    ctrl: 0,
    mask: 0,
    slotKey,
  };
  const exec = m.hooks.exec;
  m.hooks.exec = (p) => {
    exec?.(p);
    pc = p;
    if (p === 0xafbd && m.prgOffset(p) === 0x1afbd) {
      const r = m.ram;
      const e = byEntry[r[0xf6]]?.get(r[0x7f0 + cpu.x]);
      slotKey[cpu.x] = e ? e.kind.toString(16).padStart(2, '0') : null;
    }
  };
  const write = m.hooks.write;
  m.hooks.write = (a, v) => {
    write?.(a, v);
    if (a >= 0x711 && a < 0x720 && !(pc === 0xafb5 && m.prgOffset(pc) === 0x1afb5)) slotKey[a - 0x710] = 'h' + v.toString(16).padStart(2, '0');
    if (a >= 0x200 && a < 0x300 && (a & 3) === 1) {
      const o = m.prgOffset(pc);
      owner[(a - 0x200) >> 2] = o >= 0x140be && o < 0x14300 ? m.ram[0x96] : -2;
    } else if (a === 0x4014 && v === 2) {
      const r = m.ram;
      last = levelOf(r, last);
      w.pending = {
        oam: r.slice(0x200, 0x300),
        owner: owner.slice(),
        keys: [...Array(16)].map((_, s) => {
          if (!(r[0x700 + s] & 0x80)) return null;
          if (s === 0) return 'hero';
          return slotKey[s] ?? 'h' + r[0x710 + s].toString(16).padStart(2, '0');
        }),
        level: last >= 0 ? last + 1 : 0,
        // The slot's place on the screen (`$0650` x, `$0640` y): the picture's offset from it.
        xs: [...Array(16)].map((_, s) => r[0x650 + s]),
        ys: [...Array(16)].map((_, s) => r[0x640 + s]),
      };
      owner.fill(-2);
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
    const y = s.oam[i * 4] + 1;
    if (o < 0 || s.oam[i * 4] >= 0xef) continue;
    (per.get(o) ?? per.set(o, []).get(o)!).push([s.oam[i * 4 + 3], y, s.oam[i * 4 + 1], s.oam[i * 4 + 2]]);
  }
  for (const [o, sprites] of per) {
    const key = s.keys[o];
    if (!key || (only && key !== only)) continue;
    (levelsSeen.get(key) ?? levelsSeen.set(key, new Set()).get(key)!).add(s.level);
    if (sprites.some((p) => p[0] < 8 || p[0] > 248 || p[1] < 48 || p[1] + 8 > 240)) continue;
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
    if (l && !firstIn.has(l) && run.m.ram[0xea]) firstIn.set(l, f);
    if (f % 5000 === 0) console.log(`frame ${f}`);
  }
}

// 2. The kinds the run never drew: each in slot 15 of its level, from a frame of the run there.
const injected = new Set<string>();
LISTS.forEach((list, l) => {
  const kinds = [...new Set(list.map((e) => e.kind))].filter((k) => !seen.has(k.toString(16).padStart(2, '0')));
  for (const kind of kinds) {
    const key = kind.toString(16).padStart(2, '0');
    const start = (firstIn.get(l + 1) ?? 0) + 400;
    const run = runAt(start);
    const w = watch(run);
    const r = run.m.ram;
    for (let s = 1; s < 16; s++) r[0x700 + s] = 0;
    const [flags, picture, handler, extra] = kindRecord(kind);
    const s = 15;
    // Bit 4 of the flags hides the slot from the drawer (`$810E-$8113`) until its handler shows it
    // (the diamonds that appear as Scrooge walks by): the picture is drawn with it cleared.
    r[0x700 + s] = flags & 0xe0;
    r[0x600 + s] = flags & 0xe0;
    r[0x6b0 + s] = flags & 0x0f;
    r[0x620 + s] = picture;
    r[0x710 + s] = handler;
    r[0x7d0 + s] = extra;
    for (const a of [0x610, 0x630, 0x690, 0x6c0, 0x6f0]) r[a + s] = 0;
    const wx = r[0xf3] * 256 + r[0xf2] + 128;
    r[0x720 + s] = wx & 255;
    r[0x730 + s] = wx >> 8;
    r[0x740 + s] = 140;
    r[0x640 + s] = 140;
    r[0x650 + s] = 128;
    r[0x7f0 + s] = list.find((e) => e.kind === kind)!.i;
    w.slotKey[s] = key;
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

/** A look drawn in white alone: the flash a hidden thing shows before it appears (`h14`). */
function flash(look: Look): boolean {
  return look.sprites.every((p) => [1, 2, 3].every((c) => [0x20, 0x30].includes(look.palette[(p[3] & 3) * 4 + c] & 0x3f)));
}

/**
 * Per kind the commonest look, among the common ones (a fifth of the commonest) the fullest; the
 * white flash only when there is no other.
 */
function best(looks: Map<string, Look>): Look {
  const any = [...looks.values()];
  const all = any.some((l) => !flash(l)) ? any.filter((l) => !flash(l)) : any;
  const top = Math.max(...all.map((l) => l.n));
  return all.filter((l) => l.n * 5 >= top).sort((a, b) => b.sprites.length - a.sprites.length || b.n - a.n)[0];
}

const rows: { key: string; kind: number | null; handler: number | null; count: number | null; levels: number[]; img: string; w: number; h: number; frame: number | null; ox: number; oy: number }[] = [];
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
    handler: rec ? rec[2] : key.startsWith('h') ? parseInt(key.slice(1), 16) : null,
    count: p?.n ?? null,
    levels: [...(p?.levels ?? levelsSeen.get(key) ?? [])].sort((a, b) => a - b),
    img: file,
    w: size.w,
    h: size.h,
    frame: injected.has(key) ? null : look.frame,
    ox: look.ox,
    oy: look.oy,
  });
  dump.push(`${key}: ${looks.size} looks, frame ${injected.has(key) ? 'injected' : look.frame}, levels ${[...(levelsSeen.get(key) ?? [])].join(',')}, ${size.w}×${size.h}${p ? `, ${p.n} placed` : ''}${rec ? `, handler ${rec[2].toString(16)}` : ''}`);
}
writeFileSync('out/levels/kinds-raw.json', JSON.stringify(rows, null, 1) + '\n');
console.log(dump.join('\n'));
const never = [...placed.keys()].filter((k) => !seen.has(k.toString(16).padStart(2, '0')));
console.log(`placed but never drawn: ${never.map((k) => '$' + k.toString(16)).join(' ') || '-'}`);

const hx = (v: number) => v.toString(16).toUpperCase().padStart(2, '0');
const objects = rows.map((r) => {
  const [name, group, note] = NAMES[r.key] ?? [`kind ${r.key}`, 'other'];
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
          'Everything the levels place, kind by kind, read from the cartridge and drawn as the game draws it. The id is the kind byte of the level’s list (PRG bank 6): each entry puts one in a free slot when the camera comes near, with its picture, handler and flags from the kind’s record. Things sent by other things have no kind of their own and are named by their handler. The levels are counted in the game’s order: 1 the Amazon, 2 Transylvania, 3 the African Mines, 4 the Himalayas, 5 the Moon.',
        place: 'in the lists',
        where: 'level',
        groups: GROUPS,
      },
      objects,
    },
    null,
    1,
  ) + '\n',
);
console.log(`out/levels/kinds.json: ${objects.length} kinds`);
