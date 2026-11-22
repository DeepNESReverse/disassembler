/**
 * Every kind of object the run meets, one picture a kind, with its group, how many times the run sends
 * it and in which rounds, for xrom's Objects chapter (STATUS §6): out/levels/kinds.json and
 * out/levels/kinds/<id>.png.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * Slots: sixteen, each field 16 bytes (`$0300 + slot` state — bit 7 alive —, `$0320` the animation set
 * the slot is drawn from, `$0330` its copy, `$0360/$0380` x, `$03C0` y, `$0480` the list entry, `$0490`
 * energy, `$0560` flags, `$0580` the animation). Slot 0 is the hero; 3-13 are the enemies and things
 * (`$80E4` takes the free one from 13 down).
 *
 * The kind is the type an object is born as (`src/experiments/birth-types.ts`): a birth is a write to
 * `$0300 + slot` that sets bit 7 while it was clear, and the type is the last value written to `$0320 +
 * slot` before it — the spawner writes its record's byte 1 there (`$813A`), the type's own start then
 * puts the animation set it is drawn with. A birth as type 0 is an object starting again (the enemy up
 * after a fall, from a dozen places): it goes on the slot's life. The hero's slot is keyed by the
 * character (`h` + `$34`); the rest `t` + the type.
 *
 * The picture is read off the game: the sprite drawer `$EA58`-`$EB8A` draws slot X (`$EA6F`: `LDY
 * $0320,X` → the bank pair at `$EB93 + set`), so each sprite of the page `$0200` belongs to the slot the
 * drawer was last entered for. The page is taken when the NMI sends it (`$4014`), drawn with line 140's
 * sprite CHR banks (the ones set after the frame) and palette, on frames of play (camera.ts `inField`); the frame with the most of the
 * slot's sprites on screen is kept (`PICK=<id>:<frame>,…` puts a frame of one's own choosing instead).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { roundOf } from './maps.ts';
import { inField } from './camera.ts';
import { GROUPS, NAMES, PICKS, WORDS } from './kind-names.ts';

interface Best {
  frame: number;
  score: number;
  pixels: Uint32Array;
  w: number;
  h: number;
}
interface Kind {
  key: string;
  type: number;
  hero: boolean;
  count: number;
  rounds: Set<number>;
  slots: Set<number>;
  sets: Set<number>;
  first: number;
  best: Best | null;
}

const run = new Run();
const m = run.m;
const end = Number(process.env.END ?? run.pads.length - 1);
const kinds = new Map<string, Kind>();
const owner = new Int8Array(64).fill(-1);
const page = new Uint8Array(256);
const sent = new Int8Array(64);
let drawing = -1;
const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
const CHR = (m.cart as unknown as { chr: Uint8Array }).chr;
const hex = (v: number) => v.toString(16).padStart(2, '0');
/** Per slot: the key of the life it holds. */
const life = new Array<string>(16).fill('');
const last320 = new Array(16).fill(-1);
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc === 0xeb18) drawing = m.nes.cpu.x; // X is the slot here, after the bank switch (`$EB11`-`$EB16` keep it)
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a >= 0x200 && a < 0x300) owner[(a - 0x200) >> 2] = drawing;
  if (a === 0x4014 && v === 2) {
    page.set(m.ram.subarray(0x200, 0x300));
    sent.set(owner);
    owner.fill(-1);
    drawing = -1;
  }
  if (a >= 0x320 && a < 0x330) {
    const s = a - 0x320;
    last320[s] = v;
    // A wave's enemy is born as type 0 and given its set after: keyed by that set (`w` + the set).
    if (pending[s] && v) {
      pending[s] = false;
      born(s, `w${hex(v)}`, v);
    }
  }
  if (a > 0x302 && a < 0x30e && v & 0x80 && !(m.ram[a] & 0x80)) {
    const s = a - 0x300;
    const t = last320[s];
    if (t === 0 && life[s]) return; // up again
    if (t === 0) {
      pending[s] = true;
      return;
    }
    born(s, `t${hex(t)}`, t);
  }
};
const pending = new Array(16).fill(false);
function born(s: number, key: string, t: number) {
  life[s] = key;
  let k = kinds.get(key);
  if (!k) kinds.set(key, (k = { key, type: t, hero: false, count: 0, rounds: new Set(), slots: new Set(), sets: new Set(), first: run.frame + 1, best: null }));
  k.count++;
}
let pal = new Uint8Array(32);
let chrBanks: number[] = [0, 0, 0, 0];
/** A sprite pattern byte at PPU `a` ($1000-$1FFF) through the banks set with the page (below). */
const chr = (a: number) => CHR[chrBanks[(a - 0x1000) >> 10] + (a & 0x3ff)];
const ppu = m.ppu as unknown as { palette: Uint8Array };
/** The sprite banks that go with the page last sent are the mapper's after the frame, not line 140's
 *  (`src/experiments/slot-picture.ts 4624 12`: round 1's boss whole with those, torn with line 140's). */
const takeBanks = () => {
  pal = ppu.palette.slice();
  chrBanks = [4, 5, 6, 7].map((i) => mapper.chrAt(i * 0x400));
};

/** The slot's sprites of the page sent, drawn: 8 × 8 sprites at $1000 (PPUCTRL $88). */
function drawSlot(s: number): Best | null {
  const list = [];
  for (let i = 0; i < 64; i++) if (sent[i] === s && page[i * 4] < 0xef) list.push(i);
  if (!list.length) return null;
  const xs = list.map((i) => page[i * 4 + 3]);
  const ys = list.map((i) => page[i * 4] + 1);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) + 8 - x0, h = Math.max(...ys) + 8 - y0;
  if (w > 128 || h > 128) return null;
  const px = new Uint32Array(w * h).fill(TRANSPARENT);
  for (const i of [...list].reverse()) {
    const [y, tile, attr, x] = [page[i * 4] + 1, page[i * 4 + 1], page[i * 4 + 2], page[i * 4 + 3]];
    for (let r = 0; r < 8; r++) {
      const row = attr & 0x80 ? 7 - r : r;
      const lo = chr(0x1000 + tile * 16 + row), hi = chr(0x1000 + tile * 16 + row + 8);
      for (let c = 0; c < 8; c++) {
        const bit = attr & 0x40 ? c : 7 - c;
        const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (v) px[(y - y0 + r) * w + x - x0 + c] = NES_RGB[pal[0x10 + (attr & 3) * 4 + v] & 0x3f];
      }
    }
  }
  // A standing pose is preferred: a cut taller than wide counts double.
  return { frame: 0, score: list.length * (h >= w ? 2 : 1), pixels: px, w, h };
}

const picks = new Map((process.env.PICK ?? '').split(',').filter(Boolean).map((p) => [p.split(':')[0], Number(p.split(':')[1])]));
for (const [id, f] of Object.entries(PICKS)) if (!picks.has(id)) picks.set(id, f);
let hero = '';
for (let f = 480; f <= end; f++) {
  run.to(f);
  takeBanks();
  const r = m.ram;
  if (r[0x67] > 14) continue;
  for (let s = 0; s < 14; s++) {
    if (s === 1 || s === 2) continue; // the select screen's and the cards' own figures
    if (!(r[0x300 + s] & 0x80)) {
      if (s > 2) (life[s] = ""), (pending[s] = false);
      continue;
    }
    if (s === 0) {
      const key = `h${hex(r[0x34])}`;
      if (key !== hero) {
        hero = key;
        if (!kinds.has(key)) kinds.set(key, { key, type: r[0x34], hero: true, count: 0, rounds: new Set(), slots: new Set(), sets: new Set(), first: f, best: null });
        kinds.get(key)!.count++;
      }
      life[0] = key;
    }
    // Things to pick up (sets $10-$13 and $69, the ones `$9E9F` counts) are told apart by their
    // animation `$0580`: it picks what eating them gives (`$8B7D`: `$FCC0 + anim & $0F`, STATUS §7).
    const set = r[0x320 + s];
    if (s > 2 && life[s] && ((set >= 0x10 && set <= 0x13) || set === 0x69)) {
      const ikey = `i${hex(r[0x580 + s])}`;
      if (life[s] !== ikey) {
        if (!kinds.has(ikey)) kinds.set(ikey, { key: ikey, type: set, hero: false, count: 0, rounds: new Set(), slots: new Set(), sets: new Set(), first: f, best: null });
        kinds.get(ikey)!.count++;
        const old = kinds.get(life[s]);
        if (old && !old.best) old.count--;
        life[s] = ikey;
      }
    }
    const k = kinds.get(life[s]);
    if (!k) continue;
    k.rounds.add(roundOf(r[0x67]).n);
    k.slots.add(s);
    k.sets.add(r[0x320 + s]);
    if (!(m.lineMask[100] & 0x10) || !inField(m)) continue;
    const pick = picks.get(k.key);
    if (pick !== undefined && pick !== f) continue;
    const b = drawSlot(s);
    if (b && (pick === f || !k.best || b.score > k.best.score)) k.best = { ...b, score: pick === f ? 1e9 : b.score, frame: f };
  }
  if (f % 5000 === 0) console.error(`frame ${f}`);
}

mkdirSync('out/levels/kinds', { recursive: true });
const objects = [];
for (const k of [...kinds.values()].sort((a, b) => a.key.localeCompare(b.key))) {
  const id = k.key;
  const sets = [...k.sets].map(hex).join(' ');
  if (!k.best) {
    console.log(`${id}: sent ${k.count}, slots ${[...k.slots].join(',')}, sets ${sets}, never drawn in the run — left out of kinds.json`);
    continue;
  }
  const { w, h } = k.best;
  // A kind drawn as next to nothing (the boss fight's lock, `$6E`: a lone dot) is left out of the table.
  if (k.best.pixels.filter((p) => p !== TRANSPARENT).length < 8) {
    console.log(`${id}: sent ${k.count}, drawn as ${k.best.pixels.filter((p) => p !== TRANSPARENT).length} pixels — left out of kinds.json`);
    continue;
  }
  writeFileSync(`out/levels/kinds/${id}.png`, encodePng(k.best.pixels, w, h, 1));
  const name = NAMES[id] ?? id;
  objects.push({
    kind: k.type,
    id: k.hero ? `hero ${Number(id.slice(1))}` : `$${id.slice(1).toUpperCase()}`,
    name,
    group: GROUPS[id] ?? 'other',
    item: (GROUPS[id] ?? '') === 'food',
    worth: null,
    count: k.count,
    sections: [...k.rounds].sort((a, b) => a - b),
    note: `${k.hero ? 'the hero’s slot' : `slots ${[...k.slots].sort((a, b) => a - b).join(', ')}`}; first on frame ${k.first}, drawn from frame ${k.best.frame}`,
    img: `kinds/${id}.png`,
    w,
    h,
  });
  console.log(`${id} ${name}: ${k.count} sent, rounds ${[...k.rounds].join(',')}, slots ${[...k.slots].join(',')}, sets ${sets}, picture frame ${k.best.frame} ${w}×${h}`);
}
writeFileSync('out/levels/kinds.json', JSON.stringify({ words: WORDS, objects }, null, 1) + '\n');
