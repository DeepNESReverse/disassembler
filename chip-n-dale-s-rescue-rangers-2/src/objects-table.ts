/**
 * Every kind of object of the game, one picture a kind, with its group, how many the areas' lists
 * place and on which page levels, for xrom's Objects chapter (STATUS §8): out/levels/kinds-raw.json
 * (then src/kind-names.ts → kinds.json) and out/levels/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * Slots: 12, arrays 12 bytes apart from `$02FC` (STATUS §6). Slot 0 is Chip. A slot is keyed by the
 * kind of the list entry that filled it (`$A2EA` with `$97`, then `$F013` with the slot in X: the
 * spawner's own free-slot search `$EFEE`); one filled by another object (a shot, a thing thrown) by
 * the handler it was given (`$0290:$0284`, `h` + hex).
 *
 * The pictures are read off the game: the drawer `$F191` draws slot `$33` and writes its sprites at
 * `$F24B-$F25E`, so a sprite belongs to the slot `$33` names when it is written. The page is taken
 * as the NMI sends it (`$4014` = 6) and drawn with the next frame's CHR banks and sprite colours.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { spawns } from './objects.ts';
import { AREA_HEADERS, area } from './level.ts';
import { pageOf } from './maps.ts';
import { isPlayArea } from './looks.ts';
import { Run } from './run.ts';

/** What the lists place: per kind the count and the page levels. */
const placed = new Map<number, { n: number; levels: Set<number> }>();
for (const h of AREA_HEADERS) {
  for (const e of spawns(h)) {
    if (e.kind === 0x19 || e.kind === 0x1a) continue;
    const w = placed.get(e.kind) ?? { n: 0, levels: new Set<number>() };
    w.n++;
    w.levels.add(pageOf(area(h).grid));
    placed.set(e.kind, w);
  }
}

type Sprite = [number, number, number, number, number[]];
interface Look { sprites: Sprite[]; palette: number[]; tall: boolean; table: number; n: number; frame: number; level: number; ox: number; oy: number }

const run = new Run();
const m = run.m;
const cpu = m.nes.cpu as unknown as { x: number; a: number; y: number; p: number };
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; mask: number; palette: Uint8Array };
let header = -1;
let curPc = 0;
let spawning = -1;
const keyOf: (string | null)[] = Array(12).fill(null);
keyOf[0] = 'hero';
const owner = new Int8Array(64).fill(-2);
type Sent = { oam: Uint8Array; owner: Int8Array; keys: (string | null)[]; level: number; xs: number[]; ys: number[] };
let pending: Sent | null = null;
let current: Sent | null = null;
const lineBanks: number[][] = [];
let sprPal: number[] = [];
let ctrl = 0;
let mask = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  curPc = p;
  const r = m.ram;
  if (p === 0xd903) header = cpu.a | (cpu.y << 8);
  else if (p === 0xa2ea && m.prgOffset(p) >> 14 === 3) spawning = r[0x97];
  else if (p === 0xf013 && !(cpu.p & 1)) {
    // A slot is taken (`$F010`): by a list entry (`$A2EA` before it) or by another object.
    const handler = r[0x00] | (r[0x01] << 8);
    keyOf[cpu.x] = spawning >= 0 ? spawning.toString(16).padStart(2, '0') : 'h' + handler.toString(16).padStart(4, '0');
    spawning = -1;
  } else if (p === 0xf013) spawning = -1;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x600 && a < 0x700 && (a & 3) === 1) owner[(a - 0x600) >> 2] = curPc >= 0xf24b && curPc <= 0xf25e ? m.ram[0x33] : -2;
  else if (a === 0x4014 && v === 6) {
    const r = m.ram;
    const play = r[0x40] === 4 && isPlayArea(header);
    pending = {
      oam: r.slice(0x600, 0x700),
      owner: owner.slice(),
      keys: keyOf.map((k, s) => (k && r[0x2f0 + s] & 0x0f ? k : s === 0 ? 'hero' : null)),
      level: play ? pageOf(area(header).grid) : 0,
      xs: [...Array(12)].map((_, s) => r[0x314 + s]),
      ys: [...Array(12)].map((_, s) => r[0x2fc + s]),
    };
    owner.fill(-2);
  }
};
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 0) current = pending;
  scanline(line);
  if (line < 240) lineBanks[line] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (mapper.chrAt(i * 0x400) >> 10) & 0xff);
  if (line === 140) {
    sprPal = [...ppu.palette.subarray(16, 32)];
    ctrl = ppu.ctrl;
    mask = ppu.mask;
  }
};

const seen = new Map<string, Map<string, Look>>();
const levelsSeen = new Map<string, Set<number>>();
const dark = (c: number) => (c & 0x0f) >= 0x0e || c === 0x0d;
function take(f: number) {
  const s = current;
  if (!s || !s.level || !(mask & 0x10)) return;
  const per = new Map<number, Sprite[]>();
  for (let i = 0; i < 64; i++) {
    const o = s.owner[i];
    const y = s.oam[i * 4] + 1;
    if (o < 0 || s.oam[i * 4] >= 0xef) continue;
    (per.get(o) ?? per.set(o, []).get(o)!).push([s.oam[i * 4 + 3], y, s.oam[i * 4 + 1], s.oam[i * 4 + 2], lineBanks[Math.min(y, 239)]]);
  }
  for (const [o, sprites] of per) {
    const key = s.keys[o];
    if (!key) continue;
    (levelsSeen.get(key) ?? levelsSeen.set(key, new Set()).get(key)!).add(s.level);
    const tall = (ctrl & 0x20) !== 0;
    const height = tall ? 16 : 8;
    if (sprites.some((p) => p[0] < 8 || p[0] > 248 || p[1] < 0 || p[1] + height > 240)) continue;
    if (sprites.every((p) => [1, 2, 3].every((c) => dark(sprPal[(p[3] & 3) * 4 + c])))) continue;
    const ax = Math.min(...sprites.map((p) => p[0]));
    const ay = Math.min(...sprites.map((p) => p[1]));
    const rel = sprites.map(([x, y, t, a, b]) => [x - ax, y - ay, t, a, b] as Sprite).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const k = JSON.stringify(rel) + rel.map((p) => sprPal.slice((p[3] & 3) * 4, (p[3] & 3) * 4 + 4).join('.')).join('|');
    if (!seen.has(key)) seen.set(key, new Map());
    const v = seen.get(key)!.get(k) ?? { sprites: rel, palette: sprPal, tall, table: ctrl & 0x08 ? 0x1000 : 0, n: 0, frame: f, level: s.level, ox: ax - s.xs[o], oy: ay - s.ys[o] };
    v.n++;
    seen.get(key)!.set(k, v);
  }
}

const end = Number(process.env.END ?? run.pads.length - 1);
for (let f = 100; f <= end; f++) {
  run.to(f);
  take(f);
  if (f % 10000 === 0) console.log(`frame ${f}`);
}

mkdirSync('out/levels/kinds', { recursive: true });
const chr = m.cart.chr;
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
  rows.push({
    key,
    kind,
    handler: key.startsWith('h') ? parseInt(key.slice(1), 16) : null,
    count: p?.n ?? null,
    levels: [...(p?.levels ?? levelsSeen.get(key) ?? [])].sort((a, b) => a - b),
    img: file,
    w: size.w,
    h: size.h,
    frame: look.frame,
    ox: look.ox,
    oy: look.oy,
    looks: looks.size,
  });
  dump.push(`${key}: ${looks.size} looks, frame ${look.frame}, levels ${[...(levelsSeen.get(key) ?? [])].join(',')}, ${size.w}×${size.h}${p ? `, ${p.n} placed` : ''}`);
}
writeFileSync('out/levels/kinds-raw.json', JSON.stringify(rows, null, 1) + '\n');
console.log(dump.join('\n'));
const never = [...placed.keys()].filter((k) => !seen.has(k.toString(16).padStart(2, '0')));
console.log(`placed but never drawn: ${never.map((k) => '$' + k.toString(16)).join(' ') || '-'}`);
