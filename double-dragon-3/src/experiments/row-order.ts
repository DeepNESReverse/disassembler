/**
 * Which row of a screen's row table is which tile row on the screen: the nametable on a frame of the
 * run against the decoded area (level.ts) under two orders — row table index r (top down) and 29 − r
 * (bottom up) — over the field the camera shows (24 tile rows above the status bar, the columns but
 * the edge ones). The camera: x `$8B:$8C`, y `$8D:$8E` counting up; the plane's y = 240 − camera y
 * (STATUS §4), so camera y 0 shows the `$2800` page.
 *   node --experimental-strip-types --no-warnings src/experiments/row-order.ts <frame> …
 */
import { Run } from '../run.ts';
import { areaMap, screen, tileOf } from '../level.ts';

const frames = process.argv.slice(2).map(Number);
const run = new Run();
const ppu = run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array } };
for (const f of frames) {
  run.to(f);
  const ram = run.m.ram;
  const area = ram[0xf3];
  const cx = ram[0x8b] | (ram[0x8c] << 8);
  const cy = ram[0x8d] | (ram[0x8e] << 8);
  const nt = ppu.snapshot().nametables;
  const m = areaMap(area, ram[0x35]);
  const H = m.rows * 240;
  const orders = { down: (r: number) => r, up: (r: number) => 29 - r };
  const result: string[] = [];
  for (const [name, order] of Object.entries(orders)) {
    let same = 0;
    let all = 0;
    for (let sy = 0; sy < 24; sy++) {
      for (let sx = 1; sx < 31; sx++) {
        const tx = (cx >> 3) + sx;
        // map y from the top: the screen's top line is at map y = H − 240 − cy
        const my = H - 240 - cy + sy * 8 + 4;
        const ty = my >> 3;
        const pr = m.rows - 1 - Math.floor(ty / 30);
        const page = m.pages[pr * 4 + (tx >> 5)];
        if (page === undefined || page < 0) continue;
        const mine = tileOf(screen(page), tx & 31, ty % 30, order);
        // the plane y of that line
        const py = (((240 - cy + sy * 8 + 4) % 480) + 480) % 480;
        const theirs = nt[(py >= 240 ? 0x800 : 0) + ((py % 240) >> 3) * 32 + (tx & 31)];
        all++;
        if (mine === theirs) same++;
      }
    }
    result.push(`${name} ${same}/${all}`);
  }
  console.log(`frame ${f}: area ${area} camera ${cx},${cy} $35=${ram[0x35].toString(16)}: ${result.join('  ')}`);
}
