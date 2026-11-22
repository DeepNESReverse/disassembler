/**
 * Every kind of object of the game, one picture a kind, with how many the stages' lists place and in
 * which stages, for xrom's Objects chapter (STATUS §8): out/levels/kinds-raw.json and
 * out/levels/kinds/<id>.png (src/kinds.ts adds the names → kinds.json).
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * Slots (16, arrays at `$0400 + slot` … `$05A0 + slot`, `$04D0` bit 7 live): 0 is Darkwing, the others
 * what the lists place (src/objects.ts: the spawner writes the list entry to `$0590,X`, `$8134` bank
 * 4) and what those send or leave (`$0590` = `$FF`). A slot is keyed by its list entry's kind while it
 * holds one; otherwise by its picture `$0420,X` and the stage (`a` + hex + `-` + stage): a shot, what an
 * enemy leaves, the heart and gas letters at the top left.
 *
 * The pictures are read off the game: the drawer (`$8000-$802E`, PRG bank 5) keeps the slot in `$96`
 * and writes its sprites to the page `$0200` (`$81B2-$81D6`); in a boss room its copy in PRG bank 4
 * does (`$9800-$982E`, `$99A3-$99C7`). A sprite belongs to the slot in `$96` when it was written. The page is taken as the NMI sends it (`$4014` = 2) and drawn with the next
 * frame's sprite pattern table and sprite colours.
 *
 * Kinds the run never shows are drawn by a second pass: a frame of the run in their stage, the kind
 * put in slot 15 in the middle of the screen as the spawner puts it, and the game left to draw it for
 * a few frames (the frame's state kept in runs/states/, src/state-cache.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { spawns, kindBytes, type Spawn } from './objects.ts';
import { Run } from './run.ts';
import { runAt } from './state-cache.ts';
import { banked, stageInPlay, STAGES } from './level.ts';
import { pageOf } from './maps.ts';

const LISTS: Spawn[][] = Array.from({ length: STAGES }, (_, a) => spawns(a));

/** What the lists place: per kind the count and the page levels (1-7). */
const placed = new Map<number, { n: number; levels: Set<number> }>();
LISTS.forEach((list, a) => {
  for (const e of list) {
    if (e.kind === 0xff) continue;
    const w = placed.get(e.kind) ?? { n: 0, levels: new Set<number>() };
    w.n++;
    w.levels.add(pageOf(a));
    placed.set(e.kind, w);
  }
});

const hx2 = (v: number) => v.toString(16).padStart(2, '0');
type Sprite = [number, number, number, number];
interface Look { sprites: Sprite[]; palette: number[]; chr: Uint8Array; n: number; frame: number; level: number; ox: number; oy: number }
interface Snap { oam: Uint8Array; owner: Int8Array; keys: (string | null)[]; level: number; xs: number[]; ys: number[] }

/**
 * The key of slot `s` now: its list entry's kind while it holds one (`$0590,X`), whatever picture it
 * shows (a boss changes it through its fight); else its picture and the stage (`a` + picture + `-` +
 * stage: the sprite CHR differs by stage, `$1A`).
 */
function keyOf(r: Uint8Array, s: number): string | null {
  if (!(r[0x4d0 + s] & 0x80)) return null;
  if (s === 0) return 'hero';
  const a = stageInPlay(r);
  const e = r[0x590 + s] !== 0xff && a >= 0 ? LISTS[a][r[0x590 + s]] : undefined;
  if (e) return hx2(e.kind);
  return `a${hx2(r[0x420 + s])}-${a}`;
}

/** Hooks on a Run that tell, for each sprite of the page sent, whose drawing wrote it. */
function watch(run: Run) {
  const m = run.m;
  const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; mask: number; palette: Uint8Array; pattern(a: number): number };
  const owner = new Int8Array(64).fill(-2);
  let pc = 0;
  const w = {
    pending: null as Snap | null,
    current: null as Snap | null,
    sprPal: [] as number[],
    chr: new Uint8Array(0x1000),
    ctrl: 0,
    mask: 0,
  };
  const exec = m.hooks.exec;
  m.hooks.exec = (p) => {
    exec?.(p);
    pc = p;
  };
  const write = m.hooks.write;
  m.hooks.write = (a, v) => {
    write?.(a, v);
    if (a >= 0x200 && a < 0x300 && (a & 3) === 1) {
      const o = m.prgOffset(pc);
      owner[(a - 0x200) >> 2] = (o >= 0x14100 && o < 0x14200) || (o >= 0x11900 && o < 0x11a00) ? m.ram[0x96] : -2;
    } else if (a === 0x4014 && v === 2) {
      const r = m.ram;
      const st = stageInPlay(r);
      w.pending = {
        oam: r.slice(0x200, 0x300),
        owner: owner.slice(),
        keys: [...Array(16)].map((_, s) => keyOf(r, s)),
        level: st >= 0 ? pageOf(st) : 0,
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
    if (sprites.some((p) => p[0] < 8 || p[0] > 248 || p[1] < 8 || p[1] + 8 > 232)) continue;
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
    const st = stageInPlay(run.m.ram);
    if (st >= 0 && !firstIn.has(st)) firstIn.set(st, f);
    if (f % 5000 === 0) console.log(`frame ${f}`);
  }
}

// 2. The kinds the run never drew: each in slot 15 of its stage, from a frame of the run there.
const injected = new Set<string>();
for (let a = 0; a < STAGES; a++) {
  const list = LISTS[a];
  const kinds = [...new Set(list.map((e) => e.kind))].filter((k) => k !== 0xff && !seen.has(hx2(k)));
  for (const kind of kinds) {
    const key = hx2(kind);
    if (seen.has(key)) continue;
    const start = (firstIn.get(a) ?? 0) + 300;
    const run = await runAt(start);
    const w = watch(run);
    const r = run.m.ram;
    for (let s = 1; s < 16; s++) (r[0x4d0 + s] = 0), (r[0x590 + s] = 0xff);
    const s = 15;
    const kb = kindBytes(kind);
    const e = list.find((x) => x.kind === kind)!;
    r[0x590 + s] = e.entry;
    const cx = r[0xfd] * 256 + r[0xfc] + 128;
    r[0x4f0 + s] = cx & 255;
    r[0x500 + s] = cx >> 8;
    r[0x510 + s] = (r[0xfa] + 120) % 240;
    r[0x520 + s] = r[0xfb] + (r[0xfa] + 120 >= 240 ? 1 : 0);
    r[0x400 + s] = kb[0];
    r[0x4e0 + s] = kb[1];
    r[0x420 + s] = kb[2];
    r[0x570 + s] = kb[3];
    r[0x5a0 + s] = banked(4, 0x8c57 + 4 * kind);
    for (const b of [0x410, 0x430, 0x4c0]) r[b + s] = 0;
    r[0x4d0 + s] = 0x80;
    for (let f = start + 1; f <= start + 90; f++) {
      run.to(f);
      take(w, f, key);
    }
    if (seen.has(key)) injected.add(key);
  }
}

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

const rows: { key: string; kind: number | null; picture: number | null; count: number | null; levels: number[]; img: string; w: number; h: number; frame: number | null; looks: number; ox: number; oy: number }[] = [];
const dump: string[] = [];
for (const [key, looks] of [...seen].sort()) {
  const look = best(looks);
  const file = `kinds/${key}.png`;
  const size = draw(look, `out/levels/${file}`);
  if (!size) continue;
  const kind = key === 'hero' || key.startsWith('a') ? null : parseInt(key, 16);
  const p = kind !== null ? placed.get(kind) : undefined;
  const picture = kind !== null ? kindBytes(kind)[2] : key.startsWith('a') ? parseInt(key.slice(1, 3), 16) : null;
  rows.push({
    key,
    kind,
    picture,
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
  dump.push(`${key}: ${looks.size} looks, frame ${injected.has(key) ? 'injected' : look.frame}, levels ${[...(levelsSeen.get(key) ?? [])].join(',')}, ${size.w}×${size.h}${p ? `, ${p.n} placed` : ''}${picture !== null ? `, picture ${picture.toString(16)}` : ''}`);
}
writeFileSync('out/levels/kinds-raw.json', JSON.stringify(rows, null, 1) + '\n');
console.log(dump.join('\n'));
const never = [...placed.keys()].filter((k) => !seen.has(hx2(k)));
console.log(`placed but never drawn: ${never.map((k) => '$' + k.toString(16)).join(' ') || '-'}`);
