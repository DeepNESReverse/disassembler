/**
 * Which row of a screen's row table is which tile row on the screen: the nametable on a frame of the
 * run against the decoded area (level.ts) under two orders — row table index r (top down) and 29 − r
 * (bottom up) — over the field the camera shows (24 tile rows above the status bar, the columns but
 * the edge ones).
 *   node --experimental-strip-types --no-warnings src/experiments/row-order.ts <frame> …
 */
import { Run } from '../run.ts';
import { areaPages, screen, tileOf } from '../level.ts';

const frames = process.argv.slice(2).map(Number);
const run = new Run();
const ppu = run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array } };
for (const f of frames) {
  run.to(f);
  const ram = run.m.ram;
  const area = ram[0x422];
  const cx = ram[0xd0] | (ram[0xd1] << 8);
  const cy = ram[0xd2] | (ram[0xd3] << 8);
  const nt = ppu.snapshot().nametables;
  const pages = areaPages(area, 16);
  const orders = { down: (r: number) => r, up: (r: number) => 29 - r };
  const result: string[] = [];
  for (const [name, order] of Object.entries(orders)) {
    let same = 0;
    let all = 0;
    for (let sy = 0; sy < 24; sy++) {
      for (let sx = 1; sx < 31; sx++) {
        const tx = (cx >> 3) + sx;
        const ty = (cy >> 3) + sy;
        const page = pages[Math.floor(ty / 30) * 4 + (tx >> 5)];
        const mine = tileOf(screen(page), tx & 31, ty % 30, order);
        const ntRow = (ty + 30) % 60; // camera y 0 is the $2800 page (STATUS §4)
        const theirs = nt[(ntRow >= 30 ? 0x800 : 0) + (ntRow % 30) * 32 + (tx & 31)];
        all++;
        if (mine === theirs) same++;
      }
    }
    result.push(`${name} ${same}/${all}`);
  }
  console.log(`frame ${f}: area ${area} camera ${cx},${cy}: ${result.join('  ')}`);
}
