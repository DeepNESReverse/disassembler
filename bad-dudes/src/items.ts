/**
 * The items of the run on the maps (STATUS §9) → out/levels/items.json.
 *   node --experimental-strip-types --no-warnings src/items.ts   (after src/take-pack.ts and src/objects-table.ts)
 *
 * An item is left by an enemy whose entry carries one (byte 0 & 7 = n, src/objects.ts): when it
 * falls, `$8700` (PRG bank $12000) turns its slot into the item, kind `$87BD` + 2 (n - 1) | $80
 * (`$873E`), where it lay. The hero takes it by touching it (`$9136`-`$915B`, bank $11000: the
 * item's n into `$02A3` bits 1-3), and `$87A6` (bank $1A000) gives what n is:
 *   1 ($1B) and 2 ($1C) the weapon (`$02A2` = n), 3 ($1A) the energy + 5 up to 10 (`$02AB`),
 *   4 ($19) the time + 5 (`$0204`).
 * Its place on the map: the field's top-left there (take.bin.gz, src/take-pack.ts) + the slot's x
 * less the camera, and its y, each with the kind's picture's offset (out/levels/kind-boxes.json).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Run } from './run.ts';
import { mapOf } from './level.ts';
import { LEVELS, pageOf } from './maps.ts';
import { MAP } from './take-pack-layout.ts';

export const GIVES: Record<number, string> = { 0x1b: 'nunchaku', 0x1c: 'knife', 0x1a: 'energy + 5', 0x19: 'time + 5' };

/** The field's place on its page level per frame, from the run's pack. */
function places() {
  const d = gunzipSync(readFileSync('out/levels/take.bin.gz'));
  const frames = (d[4] | (d[5] << 8) | (d[6] << 16)) + 1;
  const size = d[8] | (d[9] << 8);
  const s = new Uint8Array(size);
  const out: { level: number; shown: number; x: number; y: number }[] = [];
  let o = 10;
  const i16 = (lo: number, hi: number) => (((hi << 8) | lo) << 16) >> 16;
  for (let f = 0; f < frames; f++) {
    const count = d[o] | (d[o + 1] << 8);
    o += 2;
    for (let k = 0; k < count; k++, o += 3) s[d[o] | (d[o + 1] << 8)] = d[o + 2];
    o += 2 + 2 * (d[o] | (d[o + 1] << 8));
    out.push({ level: s[0], shown: s[1], x: i16(s[MAP], s[MAP + 1]), y: i16(s[MAP + 2], s[MAP + 3]) });
  }
  return out;
}

const field = places();
const boxes = JSON.parse(readFileSync('out/levels/kind-boxes.json', 'utf8')) as Record<number, { img: string; w: number; h: number; ox: number; oy: number }>;
const run = new Run();
const m = run.m;
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
const made: number[] = [];
const takes: number[] = [];
m.hooks.exec = (p) => {
  if (p === 0x873e && m.prgOffset(p) === 0x1273e) made.push(m.cpu.x);
  else if (p === 0x9153 && m.prgOffset(p) === 0x11153) takes.push(m.cpu.x);
};
interface Item { level: number; kind: number; gives: string; frame: number; x: number; y: number; img: string; w: number; h: number; taken: number | null; n: number }
const items: (Item & { slot: number; open: boolean })[] = [];
for (let f = 281; f < field.length; f++) {
  run.to(f);
  for (const x of made.splice(0)) {
    const kind = m.ram[0x327 + x] & 0x7f;
    const box = boxes[kind];
    const at = field[f];
    const page = pageOf(mapOf(m.ram));
    const cam = (m.ram[0x203] << 8) | m.ram[0x202];
    items.push({
      level: page, kind, gives: GIVES[kind], frame: f, slot: x, open: true,
      x: at.x + w(0x32a + x) - cam + box.ox, y: at.y + m.ram[0x328 + x] + box.oy,
      img: box.img, w: box.w, h: box.h, taken: null, n: 0,
    });
    if (!at.shown || at.level !== page) console.log(`item at frame ${f}: the field is not on the map there`);
  }
  for (const x of takes.splice(0)) {
    const it = items.find((i) => i.open && i.slot === x);
    if (it) (it.taken = f), (it.open = false);
  }
  for (const it of items) if (it.open && (m.ram[0x327 + it.slot] & 0x7f) !== it.kind) it.open = false;
}
let n = 0;
for (const it of [...items].filter((i) => i.taken).sort((a, b) => a.taken! - b.taken!)) it.n = ++n;
const out = items.map(({ slot: _s, open: _o, ...it }) => it);
writeFileSync('out/levels/items.json', JSON.stringify({ items: out }, null, 1) + '\n');
for (const it of out) console.log(`${LEVELS[it.level - 1]?.label}: $${it.kind.toString(16).toUpperCase()} ${it.gives} at ${it.x},${it.y} (frame ${it.frame}) ${it.taken ? `taken ${it.n}. at frame ${it.taken}` : 'left'}`);
