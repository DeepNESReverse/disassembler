/**
 * The Technodrome's escalator laid out (scene 10; STATUS §11). The camera stands at x 2 304 while
 * the turtles ride down a diagonal shaft: nothing scrolls; the walls are redrawn piece by piece by
 * the effect `$C8` (`$882C`, PRG bank $20000), one piece a frame from its script at `$890A`
 * (`$87` the place in it, `$88` the wait after a piece). A group of pieces ends with a wait; after it
 * the picture stands, the walls slid up-left along the diagonal.
 *
 * From the run: per group, the shift s (tiles, -s, -s) that best carries the picture before onto
 * the picture after, over the field's cells that ever change in the ride → the way t (px, down and
 * right) per frame -> out/levels/escalator.json { page, scene, x0, from, to, t, d }. And the scene's
 * map with the shaft laid out -> out/levels/10-unrolled.png: the map left of x0 as it is; each
 * group's picture (the field's background as the PPU drew it) at (x0 + t, t) — the first and last
 * whole, the ones between their moving cells only; and the map from x0 on d px right and d px down.
 *   node --experimental-strip-types --no-warnings src/escalator.ts
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { runAt } from './state-cache.ts';
import { scene } from './level.ts';
import { drawScene, readLooks, readSeen } from './render.ts';
import { pageOf } from './maps.ts';
import { FIELD, FIELD_TOP } from './take-pack-layout.ts';

const SCENE = 10;
const X0 = 2304;
const START = 84900;
const END = 86400;
const run = runAt(START);
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number; background: Uint32Array; palette: Uint8Array };
/** The field's background, the backdrop's colour where the PPU left it clear. */
const fieldBg = () => {
  const bg = ppu.background.slice(FIELD_TOP * 256, (FIELD_TOP + FIELD) * 256);
  const backdrop = NES_RGB[ppu.palette[0] & 0x3f];
  for (let i = 0; i < bg.length; i++) if (bg[i] === TRANSPARENT) bg[i] = backdrop;
  return bg;
};

/** Per frame: the escalator script's state and the field's picture (background) and nametable. */
interface Shot { f: number; place: number; wait: number; bg: Uint32Array; nt: Uint8Array; drew: boolean }
const shots: Shot[] = [];
let drew = false;
m.hooks.exec = (pc) => {
  // `$8894`: JSR $8675, a piece of the script drawn.
  if (pc === 0x8894 && m.prgOffset(pc) === 0x20894) drew = true;
};
for (let f = START + 1; f <= END; f++) {
  drew = false;
  run.to(f);
  shots.push({
    f,
    place: m.ram[0x87],
    wait: m.ram[0x88],
    bg: fieldBg(),
    nt: ppu.vram.slice(ppu.bank(1), ppu.bank(1) + 0x3c0),
    drew,
  });
}
// The ride: from the first piece drawn to the last.
const drawn = shots.filter((s) => s.drew);
const from = drawn[0].f;
const to = drawn[drawn.length - 1].f + 1;
// Stable pictures: the frame after a piece that ends a group (its wait set), and the ride's first
// and last frames. The NMI writes a piece the frame after it is queued.
const stable: Shot[] = [shots.find((s) => s.f === from - 1)!];
for (const s of shots) if (s.drew && s.wait > 0 && s.f + 1 <= to) stable.push(shots.find((q) => q.f === s.f + 1)!);
stable.push(shots.find((s) => s.f === to + 1)!);
const moving: number[] = [];
const first = stable[0].nt;
for (let i = 6 * 32; i < 30 * 32; i++) if (shots.some((s) => s.f >= from && s.f <= to && s.nt[i] !== first[i])) moving.push(i);
/** Of the cells a group changed, how many show the cell s down-right of them in the picture before:
 *  the walls slid up-left by s. */
const fit = (a: Uint8Array, b: Uint8Array, s: number) => {
  let ok = 0;
  let all = 0;
  for (const i of moving) {
    if (a[i] === b[i]) continue;
    const r = (i >> 5) + s;
    const c = (i & 31) + s;
    if (r > 29 || c > 31) continue;
    all++;
    if (a[r * 32 + c] === b[i]) ok++;
  }
  return all ? ok / all : 0;
};
let way = 0;
const at = new Map<number, number>([[stable[0].f, 0]]);
const fits: string[] = [];
for (let k = 1; k < stable.length; k++) {
  let best = { s: 0, q: -1 };
  for (let s = 1; s <= 4; s++) {
    const q = fit(stable[k - 1].nt, stable[k].nt, s);
    if (q > best.q) best = { s, q };
  }
  // The ride's first and last groups (the shaft's top and bottom drawn in) carry nothing over.
  if (best.q === 0) best.s = 0;
  way += best.s * 8;
  at.set(stable[k].f, way);
  fits.push(`${best.s}:${best.q.toFixed(2)}`);
}
const d = way;
const t: number[] = [];
let cur = 0;
for (let f = from; f <= to; f++) {
  if (at.has(f)) cur = at.get(f)!;
  t.push(cur);
}
console.log(`the ride: frames ${from}-${to}, ${stable.length - 1} groups, ${moving.length} moving cells; the walls slide ${d} px (${d / 8} tiles) along the diagonal`);
console.log(`per group, shift:fit — ${fits.join(' ')}`);
writeFileSync('out/levels/escalator.json', JSON.stringify({ page: pageOf(SCENE), scene: SCENE, x0: X0, from, to, t, d }) + '\n');

// The map unrolled.
const base = drawScene(scene(SCENE), readLooks()[SCENE], m.cart.chr, readSeen()[SCENE]);
const W = base.width + d;
const H = base.height + d;
const out = new Uint32Array(W * H).fill(0x1000000);
const put = (x: number, y: number, c: number) => {
  if (x >= 0 && x < W && y >= 0 && y < H) out[y * W + x] = c;
};
for (let y = 0; y < base.height; y++)
  for (let x = 0; x < base.width; x++) {
    const c = base.pixels[y * base.width + x];
    if (x < X0) put(x, y, c);
    else put(x + d, y + d, c);
  }
const isMoving = new Set(moving.map((i) => i - 6 * 32));
// The ride's first and last pictures whole (the shaft's top and bottom, the platform where the
// turtles step on and off), over the map.
for (const s of [stable[0], stable[stable.length - 1]]) {
  const o = at.get(s.f)!;
  for (let y = 0; y < FIELD; y++) for (let x = 0; x < 256; x++) put(X0 + o + x, o + y, s.bg[y * 256 + x]);
}
// The walls between: each point of the shaft in the colour the groups' pictures showed there most
// often. What slides with the walls agrees picture after picture; what stands in the field (the
// platform, the shaft's shading, which go along with the turtles) falls apart and is outvoted.
// The band the field sweeps: X - X0 - Y is a picture's x - y, -191 … 255.
const BAND = 256 + FIELD;
const SAMPLES = 40;
const rows = d + FIELD;
const seenColours = new Uint32Array(rows * BAND * SAMPLES);
const seenCount = new Uint8Array(rows * BAND);
for (const s of stable.slice(1, -1)) {
  const o = at.get(s.f)!;
  for (let y = 0; y < FIELD; y++)
    for (let x = 0; x < 256; x++) {
      if (!isMoving.has((y >> 3) * 32 + (x >> 3))) continue;
      const i = (o + y) * BAND + (x - y + FIELD - 1);
      if (seenCount[i] < SAMPLES) seenColours[i * SAMPLES + seenCount[i]++] = s.bg[y * 256 + x];
    }
}
for (let Y = 0; Y < rows; Y++)
  for (let b = 0; b < BAND; b++) {
    const i = Y * BAND + b;
    const n = seenCount[i];
    if (!n) continue;
    const tally = new Map<number, number>();
    for (let k = 0; k < n; k++) {
      const c = seenColours[i * SAMPLES + k];
      tally.set(c, (tally.get(c) ?? 0) + 1);
    }
    let best = 0;
    let bestN = 0;
    for (const [c, k] of tally) if (k > bestN) (best = c), (bestN = k);
    put(X0 + Y + b - (FIELD - 1), Y, best);
  }
// The first and last pictures again over the shaft's ends, so the platform stands where the turtles
// step on and off.
for (const s of [stable[0], stable[stable.length - 1]]) {
  const o = at.get(s.f)!;
  for (let y = 0; y < FIELD; y++) for (let x = 0; x < 256; x++) put(X0 + o + x, o + y, s.bg[y * 256 + x]);
}
writeFileSync(`out/levels/${SCENE}-unrolled.png`, encodePng(out, W, H, 1));
if (process.env.STEP) {
  const s = stable[Number(process.env.STEP)];
  writeFileSync(`runs/escalator-step-${process.env.STEP}.png`, encodePng(s.bg, 256, FIELD, 2));
  console.log(`runs/escalator-step-${process.env.STEP}.png: frame ${s.f}, way ${at.get(s.f)}`);
}
console.log(`out/levels/${SCENE}-unrolled.png: ${W} × ${H}`);

// The walls against the laid-out map: on frames through the ride, the field's background pixels in
// the moving cells against the map's at the field's place (x0 + t, t).
let ok = 0;
let all = 0;
for (const s of shots) {
  if (s.f < from || s.f > to || (s.f - from) % 25) continue;
  const o = t[s.f - from];
  for (const i of isMoving) {
    const x = (i & 31) * 8 + 4;
    const y = (i >> 5) * 8 + 4;
    all++;
    if (out[(o + y) * W + X0 + o + x] === s.bg[y * 256 + x]) ok++;
  }
}
console.log(`the walls through the ride against the laid-out map: ${ok} of ${all} pixels agree`);
