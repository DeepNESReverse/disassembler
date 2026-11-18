/**
 * How each scene looks in the game (STATUS §6) → out/levels/looks.json: per scene, per screen
 * column k, the 16 background palette bytes and, per tile row of the map, the background's four
 * 1 KB CHR slots — as the lines showing that row were drawn on the frames whose view's middle is
 * in screen column k. The banks change along a scene (its camera events, src/experiments/scene-events.ts)
 * and, on some, down the screen (an IRQ turns the burning floor's banks: an animation), so both
 * are taken per place; for each the one seen most, on the frames whose field (check.ts) is drawn
 * with the camera's own scroll.
 * Also out/levels/seen.json: the grid's screens the field ever showed (the others are drawn by
 * nobody: the lists run on past the camera's end).
 *   node --experimental-strip-types --no-warnings src/looks.ts [step 2]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { SCENES, TOP, scene, tileAt, type Scene } from './level.ts';

const step = Number(process.argv[2] ?? 2);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number };
const lineSlots: string[] = new Array(240).fill('');
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (l) => {
  scanline(l);
  if (l < 240) {
    const base = ppu.ctrl & 0x10 ? 0x1000 : 0;
    lineSlots[l] = [0, 1, 2, 3].map((k) => (m.nes.mapper.chrAt!(base + k * 0x400) >> 10).toString(16)).join('.');
  }
};
const rel = (l: number) => {
  const y = m.lineY[l] % 240;
  return y < TOP ? -1 : y - TOP;
};

/** The lines drawn with line 140's scroll (check.ts' field). */
function field(): [number, number] {
  const fx = m.lineX[140];
  const r = rel(140);
  const same = (l: number) => m.lineX[l] === fx && rel(l) >= 0 && (((rel(l) - r - (l - 140)) % 192) + 192) % 192 === 0;
  let a = 140;
  let b = 140;
  while (a > TOP && same(a - 1)) a--;
  while (b < 239 && same(b + 1)) b++;
  return [a, b];
}

const vram = (m.ppu as unknown as { vram: Uint8Array; bank(n: number): number });
/** How many of the field's tiles (every other one) are the map's: the frame shows the scene. */
function matching(sc: Scene, x: number, y: number, top: number, bottom: number): number {
  let ok = 0;
  let all = 0;
  for (let sy = top + 4; sy <= bottom - 4; sy += 16) {
    for (let sx = 4; sx < 256; sx += 16) {
      const t = tileAt(sc, (x + sx) >> 3, (y + sy - 140) >> 3);
      if (!t) continue;
      const px = (m.lineX[sy] + sx) & 511;
      const py = m.lineY[sy] % 480;
      const nt = (px >> 8) | (py >= 240 ? 2 : 0);
      all++;
      if (vram.vram[vram.bank(nt) + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)] === t.tile) ok++;
    }
  }
  return all ? ok / all : 0;
}

type Tally = Map<string, number>;
const add = (t: Tally, k: string) => t.set(k, (t.get(k) ?? 0) + 1);
// scene → k → { palette tally, ty → slots tally }
const tallies = new Map<number, Map<number, { pal: Tally; rows: Map<number, Tally> }>>();
/** The screens of each scene's grid the field ever showed (index j × cols + k). */
const seen = new Map<number, Set<number>>();
const scenes = new Map<number, Scene>();
const end = run.pads.length - 1;
for (let f = 282; f <= end; f += step) {
  run.to(f);
  const n = m.ram[0x42];
  if (n >= SCENES || (m.lineMask[140] & 0x08) === 0 || rel(140) < 0) continue;
  const base = (m.ram[0xb4] << 8) | m.ram[0xb1];
  const x = base + ((((m.lineX[140] - base) % 512) + 768) % 512) - 256;
  const v = m.ram[0x82] * 192 + m.ram[0x81];
  const y = rel(140) + 192 * Math.round((v + 140 - TOP - rel(140)) / 192);
  // Not the scene's field: a text screen or a fade drawn with a scroll of its own.
  if (Math.abs(x - base) > 8) continue;
  const [top, bottom] = field();
  if (bottom - top < 64) continue;
  if (!scenes.has(n)) scenes.set(n, scene(n));
  const sc = scenes.get(n)!;
  // Not the map: the scene's end, a picture of its own drawn in the same nametables (the car park's).
  if (matching(sc, x, y, top, bottom) < 0.75) continue;
  if (!seen.has(n)) seen.set(n, new Set());
  for (let j = Math.floor((y + top - 140) / 192); j <= Math.floor((y + bottom - 140) / 192); j++) {
    for (let k = x >> 8; k <= (x + 255) >> 8; k++) if (j >= 0 && k >= 0 && k < sc.cols && j < sc.rows) seen.get(n)!.add(j * sc.cols + k);
  }
  const k = (x + 128) >> 8;
  if (!tallies.has(n)) tallies.set(n, new Map());
  const byK = tallies.get(n)!;
  if (!byK.has(k)) byK.set(k, { pal: new Map(), rows: new Map() });
  const t = byK.get(k)!;
  add(t.pal, [...m.ppu.palette.subarray(0, 16)].map((p) => (p & 0x3f).toString(16).padStart(2, '0')).join(''));
  // The field's first lines are drawn before its IRQ has set the field's banks (the street's top
  // lines show `$7E` banks, `$FB9E`): the banks are taken from the ninth line down.
  for (let l = top + 8; l <= bottom; l++) {
    const ty = (y + l - 140) >> 3;
    if (ty < 0) continue;
    if (!t.rows.has(ty)) t.rows.set(ty, new Map());
    add(t.rows.get(ty)!, lineSlots[l]);
  }
}

const most = (t: Tally) => [...t].sort((a, b) => b[1] - a[1])[0][0];
/**
 * A row's banks: the ones seen most — but where a row's banks turn (the burning floor's IRQ turns
 * its third and fourth slots 2-3, 4-5, 6-7 frame after frame), the animation's first picture,
 * the lowest, so that every column shows the same one.
 */
const rowSlots = (t: Tally) => {
  const top = most(t);
  const turning = [...t.keys()].filter((k) => k.split('.')[0] === top.split('.')[0] && k.split('.')[1] === top.split('.')[1]);
  return turning.length > 1 ? turning.sort((a, b) => parseInt(a.split('.')[2], 16) - parseInt(b.split('.')[2], 16))[0] : top;
};
const out: Record<number, Record<number, { palette: number[]; rows: Record<number, number[]> }>> = {};
for (let n = 0; n < SCENES; n++) {
  const s = scene(n);
  const byK = tallies.get(n);
  if (!byK) continue;
  out[n] = {};
  const ks = [...byK.keys()].sort((a, b) => a - b);
  for (let k = 0; k < s.cols; k++) {
    // A column the view's middle never reaches (the last ones, past the camera's end): its neighbour's.
    const near = ks.reduce((a, b) => (Math.abs(b - k) < Math.abs(a - k) ? b : a));
    const t = byK.get(near)!;
    const rows: Record<number, number[]> = {};
    for (const [ty, tally] of [...t.rows].sort((a, b) => a[0] - b[0])) rows[ty] = rowSlots(tally).split('.').map((v) => parseInt(v, 16) << 10);
    out[n][k] = { palette: most(t.pal).match(/../g)!.map((v) => parseInt(v, 16)), rows };
    const slots = new Set(Object.values(rows).map((r) => r.map((v) => (v >> 10).toString(16)).join('.')));
    console.log(`scene ${n} column ${k}${near !== k ? ` (as ${near})` : ''}: palette ${most(t.pal)}; slots ${[...slots].join(' / ')}`);
  }
}
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/looks.json', JSON.stringify(out));
const seenOut: Record<number, number[]> = {};
for (const [n, set] of [...seen].sort((a, b) => a[0] - b[0])) {
  seenOut[n] = [...set].sort((a, b) => a - b);
  const sc = scene(n);
  console.log(`scene ${n}: screens seen ${seenOut[n].map((i) => `${i % sc.cols}${sc.rows > 1 ? `,${Math.floor(i / sc.cols)}` : ''}`).join(' ')} of ${sc.cols} × ${sc.rows}`);
}
writeFileSync('out/levels/seen.json', JSON.stringify(seenOut));
