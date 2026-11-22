/**
 * Where the workshop's maps disagree with the game, frame by frame (STATUS §4): on every other
 * frame of the run where the field lies on a map (take-pack.ts' place: the camera the frame before
 * left), every 4th background pixel of the field the PPU drew (sprites left out) against the map's
 * pixel there. Counted per 8×8 cell of the map (seen, differed) and per screen line (a band that
 * scrolls apart from the camera — a parallax layer — differs on every frame wherever it is).
 *   node --experimental-strip-types --no-warnings src/map-diff.ts [--every 2]
 *     → out/levels/diff/<n>.png (the map, dimmed, a cell red where it differed on more than half
 *       the frames it was seen, yellow on 10-50 %), out/levels/diff.json
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';
import { mapOf } from './maps.ts';

const args = process.argv.slice(2);
const every = args.includes('--every') ? Number(args[args.indexOf('--every') + 1]) : 2;
const MAPS: { n: number; id: number; room: number | null; w: number; h: number; label: string }[] = JSON.parse(
  readFileSync('out/levels/maps.json', 'utf8'),
).levels;
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { pixels: Uint32Array; sprites: Uint32Array };
const cells = new Map<number, { seen: Uint32Array; differed: Uint32Array; cw: number }>();
const lines = new Map<number, { seen: Float64Array; differed: Float64Array }>();
let camX = 0;
let camY = 0;
const end = run.pads.length - 1;
for (let f = 0; f <= end; f++) {
  const px = camX;
  const py = camY;
  run.to(f);
  const r = m.ram;
  camX = r[0x87] | (r[0x88] << 8);
  camY = ((r[0x89] | (r[0x8a] << 8)) << 16) >> 16;
  const id = r[0x10];
  const room = id === 0x08 ? r[0xf0] + 1 : null;
  const e = MAPS.find((l) => l.id === id && (room === null || l.room === room));
  if (e && e.w < 0x8000) camX = (camX << 16) >> 16;
  if (!e || f % every || !(m.lineMask[120] & 0x08)) continue;
  let top = 0;
  for (let l = 16; l < 120; l++)
    if ((m.lineY[l] !== m.lineY[l - 1] + 1 || m.lineX[l] !== m.lineX[l - 1]) && m.lineMask[l] & 0x08) {
      top = l;
      break;
    }
  const map = mapOf(id, room);
  const cw = Math.ceil(e.w / 8);
  let c = cells.get(e.n);
  if (!c) cells.set(e.n, (c = { seen: new Uint32Array(cw * Math.ceil(e.h / 8)), differed: new Uint32Array(cw * Math.ceil(e.h / 8)), cw }));
  let ln = lines.get(e.n);
  if (!ln) lines.set(e.n, (ln = { seen: new Float64Array(240), differed: new Float64Array(240) }));
  let n = 0;
  let same = 0;
  for (let y = Math.max(top, 8); y < 240; y += 4)
    for (let x = 8; x < 256; x += 4) {
      if (ppu.sprites[y * 256 + x] !== TRANSPARENT) continue;
      const wx = px + x;
      const wy = py + y;
      const col = map.at(wx, wy);
      if (col < 0) continue;
      const k = (wy >> 3) * cw + (wx >> 3);
      const ok = (ppu.pixels[y * 256 + x] & 0xffffff) === col;
      c.seen[k]++;
      ln.seen[y]++;
      n++;
      if (ok) same++;
      else {
        c.differed[k]++;
        ln.differed[y]++;
      }
    }
  void n;
  void same;
  if (f % 10000 === 0) console.log(`frame ${f}`);
}

mkdirSync('out/levels/diff', { recursive: true });
const report: Record<string, unknown>[] = [];
for (const e of MAPS) {
  const c = cells.get(e.n);
  const ln = lines.get(e.n);
  if (!c || !ln) continue;
  const map = mapOf(e.id, e.room);
  // The picture at half size when it is long (the longest side at most 8 192 px).
  const s = Math.max(e.w, e.h) > 8192 ? Math.ceil(Math.max(e.w, e.h) / 8192) : 1;
  const W = Math.ceil(e.w / s);
  const H = Math.ceil(e.h / s);
  const pic = new Uint32Array(W * H);
  let seenCells = 0;
  let red = 0;
  let yellow = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const wx = x * s;
      const wy = y * s;
      const col = map.at(wx, wy);
      const k = (wy >> 3) * c.cw + (wx >> 3);
      const seen = c.seen[k];
      const share = seen ? c.differed[k] / seen : 0;
      const base = col < 0 ? 0 : col;
      const dim = ((((base >> 16) & 255) >> 2) << 16) | ((((base >> 8) & 255) >> 2) << 8) | ((base & 255) >> 2);
      pic[y * W + x] = !seen ? dim : share > 0.5 ? 0xff3030 : share > 0.1 ? 0xffd040 : base;
    }
  for (let k = 0; k < c.seen.length; k++) {
    if (!c.seen[k]) continue;
    seenCells++;
    const share = c.differed[k] / c.seen[k];
    if (share > 0.5) red++;
    else if (share > 0.1) yellow++;
  }
  writeFileSync(`out/levels/diff/${e.n}.png`, encodePng(pic, W, H, 1));
  // Screen lines that differ on more than half their samples: a band the map cannot hold.
  const bands: string[] = [];
  let from = -1;
  for (let y = 0; y <= 240; y++) {
    const bad = y < 240 && ln.seen[y] > 50 && ln.differed[y] / ln.seen[y] > 0.5;
    if (bad && from < 0) from = y;
    if (!bad && from >= 0) {
      bands.push(`${from}-${y - 1}`);
      from = -1;
    }
  }
  const lineShare = Array.from({ length: 60 }, (_, i) => {
    const y = i * 4;
    return ln.seen[y] ? Math.round((100 * ln.differed[y]) / ln.seen[y]) : null;
  });
  report.push({ n: e.n, map: e.label, cellsSeen: seenCells, cellsMostlyDiffering: red, cellsSometimesDiffering: yellow, linesMostlyDiffering: bands, differPercentByLine: lineShare, picture: `diff/${e.n}.png`, scale: s });
}
writeFileSync('out/levels/diff.json', JSON.stringify(report, null, 1) + '\n');
for (const r of report) console.log(`${r.n} ${r.map}: ${r.cellsSeen} cells seen, ${r.cellsMostlyDiffering} mostly differ, ${r.cellsSometimesDiffering} sometimes; lines ${(r.linesMostlyDiffering as string[]).join(' ') || '—'}`);
