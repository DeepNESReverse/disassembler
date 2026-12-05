/**
 * Let the game itself draw a room the TAS never sees drawn: play the TAS up to a room change of a
 * record shown a room at a time (record 11: $E966 reloads the record, $E99E stores the room's page
 * in $064D), give the loader another page, and compare the nametable the game draws with the
 * cartridge's decoded columns (level.ts). The TAS's pads stop at the change (the hero stands still).
 *   node --experimental-strip-types --no-warnings src/experiments/room-redraw.ts <frame> <page> [after] [--png file]
 * e.g. 11784 1: the change into room 3 (page 2) made into room 2 (page 1).
 */
import { writeFileSync } from 'node:fs';
import { Run } from '../../libs/kit/src/run.ts';
import { columnCount, decodeColumn, record } from '../level.ts';
import { draw } from '../render.ts';
import { encodePng } from '../../libs/nes/src/png.ts';

const args = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--png');
const from = Number(args[0]);
const page = Number(args[1]);
const after = Number(args[2] ?? 60);
const pngAt = process.argv.includes('--png') ? process.argv[process.argv.indexOf('--png') + 1] : null;
const run = new Run();
run.to(from);
const m = run.m as unknown as {
  ram: Uint8Array;
  cpu: { a: number };
  hooks: { exec?: (pc: number) => void };
  ppu: { vram: Uint8Array };
  lineX: Int16Array;
  pad?: number;
  frame(buttons?: number): void;
};
let done = false;
m.hooks.exec = (pc) => {
  if (pc === 0xe99e && !done) {
    console.log(`$E99E: page ${m.cpu.a} → ${page}`);
    m.cpu.a = page;
    done = true;
  }
};
// The movie's next frames, then no buttons (the hero waits in the room).
const pads = (run as unknown as { pads: number[] }).pads;
for (let f = from + 5; f <= from + 5 + after; f++) pads[f] = 0;
run.to(from + 5 + after, { replay: true });
m.hooks.exec = undefined;
const rec = record(m.ram[0x537]);
const cam = m.ram[0x738] | (m.ram[0x739] << 8);
console.log(`record ${m.ram[0x537]}, page $064D ${m.ram[0x64d]}, camera ${cam}, scroll ${m.lineX[40]}`);
const v = m.ppu.vram;
const want = cam >> 3;
// The room's 32 columns against the page the field scrolls to, column for column.
const shown = (m.lineX[40] >> 8) & 1 ? 0x400 : 0;
let whole = 0;
const rows: number[] = [];
for (let x = 0; x < 32; x++) {
  const c = decodeColumn(rec, want + x);
  let h = 0;
  for (let y = 0; y < 26; y++) if (v[shown + (y + 4) * 32 + x] === c[y]) h++;
  rows.push(h);
  if (h === 26) whole++;
}
console.log(`${whole} of the room's 32 columns (${want}-${want + 31}) stand whole on the page shown; rows matching per column: ${rows.join(' ')}`);
// Anywhere in the nametables: each of the room's columns whole at some x of either page?
let anywhere = 0;
for (let x = 0; x < 32; x++) {
  const c = decodeColumn(rec, want + x);
  let found = false;
  for (const pg of [0, 0x400]) for (let nx = 0; nx < 32 && !found; nx++) if (c.every((t, y) => v[pg + (y + 4) * 32 + nx] === t)) found = true;
  if (found) anywhere++;
}
console.log(`${anywhere} of the room's 32 columns whole anywhere in the nametables`);
void columnCount;
if (pngAt) {
  // The screen the game shows (the page the field scrolls to), drawn with the record's tiles.
  const pg = (m.lineX[40] >> 8) & 1 ? 0x400 : 0;
  const tiles = new Uint8Array(32 * 26);
  const group = new Uint8Array(32 * 26);
  for (let y = 0; y < 26; y++)
    for (let x = 0; x < 32; x++) {
      const ny = y + 4;
      tiles[y * 32 + x] = v[pg + ny * 32 + x];
      group[y * 32 + x] = (v[pg + 0x3c0 + (ny >> 2) * 8 + (x >> 2)] >> (((ny >> 1) & 1) * 4 + ((x >> 1) & 1) * 2)) & 3;
    }
  const p = draw(rec, { w: 32, h: 26, tiles, group });
  writeFileSync(pngAt, encodePng(p.px, p.w, p.h, 1));
}
