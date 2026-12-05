/**
 * The maps against the game on every frame of the run: each frame in a place (`$80` of kind 0-2:
 * interiors, sewers and the factory, streets),
 * rendering on, the PPU's visible field (24 rows × 33 columns at the scroll line 100 was drawn with)
 * against level.ts' map of that area at the camera `$14:$13` moved to that scroll (field-check.ts'
 * compareField, place.ts' rule; the camera runs ahead of the scroll on some frames) — tile
 * numbers and their attribute palettes. Prints the frames that are not all equal, grouped in runs,
 * with the area, the camera and the counts; and the totals.
 *   node --experimental-strip-types --no-warnings src/check.ts [--from F] [--to T] [--json out/check.json]
 */
import { writeFileSync } from 'node:fs';
import { Run } from '../libs/kit/src/run.ts';
import { compareField } from './experiments/field-check.ts';
import { prg } from './level.ts';

const arg = (k: string, d: number) => (process.argv.includes(k) ? Number(process.argv[process.argv.indexOf(k) + 1]) : d);
const from = arg('--from', 0);
const run = new Run();
const to = arg('--to', run.pads.length - 1);
const kind = (a: number) => prg[0x1d609 + a] >> 4;

const perKind = [0, 0, 0];
let overlaid = 0, checked = 0, equal = 0, tilesOff = 0, palsOff = 0, ahead = 0, dark = 0, other = 0;
const others: number[] = [];
const bad: { f: number; area: number; cam: number; tiles: number; pals: number; n: number }[] = [];
for (let f = from; f <= to; f++) {
  run.to(f);
  const m = run.m;
  const area = m.ram[0x80];
  // Every place the page draws (streets 2, sewers and the factory 1, interiors 0); not the menu, the
  // city map screen or DDC HQ's messages (area 0 is kind 3).
  if (area >= 70 || kind(area) > 2 || !(m.lineMask[100] & 0x08)) continue;
  perKind[kind(area)]++;
  // A field drawn in black (every background colour $0F/$0D/$1D: the fade back from the menu, frames
  // 35097-35148 …, while the game redraws the field) is not the map's to match: counted apart.
  const pal = (m.ppu as unknown as { palette: Uint8Array }).palette;
  if ([...pal.subarray(0, 16)].every((c) => c === 0x0f || c === 0x0d || c === 0x1d)) { dark++; continue; }
  const c = compareField(m, area);
  // Half the field's tiles or fewer the map's: another picture (the menu still in the nametables as
  // `$80` turns back to the street, 35097-35104 …). place.ts does not show these on the maps either.
  if (c.tiles * 2 <= c.n) { other++; if (others.length < 40) others.push(f); continue; }
  checked++;
  if (c.ahead) ahead++;
  if (c.tiles === c.n && c.pals === c.n) { equal++; continue; }
  // Every tile off is `$CC94`'s overlay (rows 16-19, tiles 5A 71 4F 06), the map's palettes all equal.
  if (c.tiles + c.overlay === c.n && c.pals === c.n) { overlaid++; continue; }
  tilesOff += c.n - c.tiles;
  palsOff += c.n - c.pals;
  bad.push({ f, area, cam: m.ram[0x13] | (m.ram[0x14] << 8), tiles: c.n - c.tiles, pals: c.n - c.pals, n: c.n });
}
// Runs of consecutive bad frames, for reading.
const runs: { from: number; to: number; area: number; maxTiles: number; maxPals: number }[] = [];
for (const b of bad) {
  const last = runs[runs.length - 1];
  if (last && last.to === b.f - 1 && last.area === b.area) {
    last.to = b.f;
    last.maxTiles = Math.max(last.maxTiles, b.tiles);
    last.maxPals = Math.max(last.maxPals, b.pals);
  } else runs.push({ from: b.f, to: b.f, area: b.area, maxTiles: b.tiles, maxPals: b.pals });
}
for (const r of runs) console.log(`frames ${r.from}-${r.to} area ${r.area.toString(16)}: up to ${r.maxTiles} tiles, ${r.maxPals} palettes off`);
console.log(`camera ahead of the scroll on ${ahead} frames; ${dark} frames drawn all black (fades) and ${other} another picture (not shown on the maps), e.g. ${others.slice(0, 12).join(' ')}`);
console.log(`by kind (interiors, sewers/factory, streets): ${perKind.join(' / ')}`);
console.log(`${checked} frames checked, ${equal} all equal, ${overlaid} equal but for $CC94's overlay, ${bad.length} not (${runs.length} runs); ${tilesOff} tiles and ${palsOff} palettes off in all`);
const out = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
if (out) writeFileSync(out, JSON.stringify({ checked, equal, overlaid, dark, other, others, ahead, bad: bad.length, runs }, null, 1) + '\n');
