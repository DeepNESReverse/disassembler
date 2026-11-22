/**
 * Where the field below the status bar shows the level: on frames of the run, the world (x, y)
 * whose decoded tiles match the nametable the PPU drew a field line from (lineX/lineY), found by a
 * search over every world row, beside the RAM cells that look like a camera.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-probe.ts <frame> …
 */
import { Run } from '../run.ts';
import { level, tileAt, COLS, ROWS } from '../level.ts';

const frames = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
const h = (n: number) => n.toString(16).padStart(2, '0');
for (const f of frames) {
  run.to(f);
  const lv = level(m.ram[0xc8]);
  const cells = [0x17, 0x18, 0x19, 0x1a, 0x1b, 0x1c, 0x1d, 0x1e, 0x1f, 0x96, 0x97, 0x99, 0x9a].map((a) => `$${h(a)}=${h(m.ram[a])}`);
  console.log(`frame ${f} level ${lv.l}: ${cells.join(' ')}`);
  for (const line of [60, 120, 200]) {
    const lx = m.lineX[line];
    const ly = m.lineY[line];
    // The nametable row of this line, 32 tiles across from lineX.
    const row: number[] = [];
    for (let sx = 0; sx < 256; sx += 8) {
      const px = (lx + sx) & 511;
      const py = ly % 240;
      row.push(ppu.vram[ppu.bank(px >> 8) + ((py >> 3) << 5) + ((px & 255) >> 3)]);
    }
    let best = { score: -1, x: 0, y: 0 };
    for (let wy = 0; wy < ROWS * 256; wy += 8)
      for (let wx = 0; wx < COLS * 256 - 256; wx += 8) {
        let s = 0;
        for (let i = 0; i < 32; i++) if (tileAt(lv, (wx >> 3) + i, wy >> 3)?.tile === row[i]) s++;
        if (s > best.score) best = { score: s, x: wx, y: wy };
      }
    console.log(`  line ${line}: lineX ${lx} lineY ${ly}  best world x ${best.x} y ${best.y} (${best.score}/32)`);
  }
}
