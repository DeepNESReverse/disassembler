/**
 * The RAM the 3D scenes read (world.json: the player's scene3d.ts), frame by frame of the TAS, for the
 * 3D chapter on xrom.dev (src/play/t2-3d.html): the take has the PPU's picture, not the RAM, and xrom
 * has no ROM to run. A cell list then, per frame, its bytes.
 *   node --experimental-strip-types --no-warnings src/ram3d.ts
 *
 * Out: out/levels/ram3d.bin.gz — "T2RM", u32 frames, u8 cells, cells × u16 address, then frames ×
 * cells bytes (frame 0 first, the take's numbering).
 */
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { Run } from './run.ts';

/** `$D1` the area, `$C4-$C7` the camera, `$0427/8` `$0447/8` the player, `$E8` his mode, `$A6` the
 * tables' page (the flood channel's $A1), `$0736` cards / bombs, `$072F` the card's place. */
export const CELLS = [0xd1, 0xc4, 0xc5, 0xc6, 0xc7, 0x427, 0x428, 0x447, 0x448, 0xe8, 0xa6, 0x736, 0x72f];

const run = new Run();
const m = run.m;
const LAST = 42824;
const out = new Uint8Array(LAST + 1).fill(0);
const bytes = new Uint8Array((LAST + 1) * CELLS.length);
for (let f = 1; f <= LAST; f++) {
  run.to(f);
  const r = m.ram;
  CELLS.forEach((a, k) => (bytes[f * CELLS.length + k] = r[a]));
  if (f % 5000 === 0) console.log(f);
}
void out;
const head = Buffer.alloc(9 + 2 * CELLS.length);
head.write('T2RM', 0, 'latin1');
head.writeUInt32LE(LAST + 1, 4);
head[8] = CELLS.length;
CELLS.forEach((a, k) => head.writeUInt16LE(a, 9 + 2 * k));
const file = resolve(import.meta.dirname, '../out/levels/ram3d.bin.gz');
writeFileSync(file, gzipSync(Buffer.concat([head, Buffer.from(bytes)]), { level: 9 }));
console.log(`${file}: ${LAST + 1} frames × ${CELLS.length} cells`);
