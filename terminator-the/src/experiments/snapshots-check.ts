/**
 * Screens recorded by hand in the workshop's player ("Record screens", ~/.cache/xrom-player/snapshots/
 * <cartridge id>/<session>.jsonl: every 8th frame's RAM, nametables, pages, palette) against the
 * decoded maps: for each snapshot, the record `$0537`, the camera `$0738/$0739`, and how many of the
 * 32 columns at the camera stand whole in the nametables (at any x of either page). Optionally the
 * screen a snapshot shows drawn to a PNG.
 *   node --experimental-strip-types --no-warnings src/experiments/snapshots-check.ts <file.jsonl> [--png frame file]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { decodeColumn, record } from '../level.ts';
import { draw } from '../render.ts';
import { encodePng } from '../../libs/nes/src/png.ts';

const [file] = process.argv.slice(2);
const rows = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const pngAt = process.argv.includes('--png') ? [Number(process.argv[process.argv.indexOf('--png') + 1]), process.argv[process.argv.indexOf('--png') + 2]] : null;
const b = (s: string) => Uint8Array.from(Buffer.from(s, 'base64'));
let last = '';
for (const r of rows) {
  const ram = b(r.ram);
  const vram = b(r.vram);
  const pages: number[] = r.pages;
  const rec = ram[0x537];
  if (rec >= 17) continue;
  const R = record(rec);
  const cam = ram[0x738] | (ram[0x739] << 8);
  const k0 = cam >> 3;
  let whole = 0;
  for (let k = k0; k < k0 + 32; k++) {
    const c = decodeColumn(R, k);
    let found = false;
    for (const base of new Set(pages)) for (let x = 0; x < 32 && !found; x++) if (c.every((t, y) => vram[base + (y + 4) * 32 + x] === t)) found = true;
    if (found) whole++;
  }
  const line = `record ${rec} page ${ram[0x64d]} camera ${cam}: ${whole} of 32 columns whole`;
  if (line !== last) console.log(`frame ${r.frame}: ${line}`), (last = line);
  if (pngAt && r.frame === pngAt[0]) {
    // The nametable holding the most of the camera's columns, drawn with the record's tiles.
    const base = (((k0 >> 5) + 1) & 1 ? pages[1] : pages[0]) ?? 0;
    const tiles = new Uint8Array(32 * 26);
    const group = new Uint8Array(32 * 26);
    for (let y = 0; y < 26; y++)
      for (let x = 0; x < 32; x++) {
        const ny = y + 4;
        tiles[y * 32 + x] = vram[base + ny * 32 + x];
        group[y * 32 + x] = (vram[base + 0x3c0 + (ny >> 2) * 8 + (x >> 2)] >> (((ny >> 1) & 1) * 4 + ((x >> 1) & 1) * 2)) & 3;
      }
    const p = draw(R, { w: 32, h: 26, tiles, group });
    writeFileSync(pngAt[1] as string, encodePng(p.px, p.w, p.h, 1));
  }
}
