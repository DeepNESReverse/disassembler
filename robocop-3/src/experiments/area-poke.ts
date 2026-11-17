/**
 * Each level's three header entries (`$1B`, STATUS §4): at the run's level loads (`$C359`) the area
 * cell is set to 0, 1 or 2 and the run's pads play on for a while; a picture of each to
 * `runs/area/`, with the screen pointer `$DA/$DB` and the camera.
 *   node --experimental-strip-types --no-warnings src/experiments/area-poke.ts [frames after, 90]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';

const after = Number(process.argv[2] ?? 90);
// The frames the run's level loads ($C359) start in: `run.to(f)` ends past line 240 of f, so the
// load runs inside `to(load - 1)`; the state is kept at `load - 2`.
const LOADS = (process.env.LOADS ?? '796,3795,8202,12225,16752').split(',').map(Number);
mkdirSync('runs/area', { recursive: true });
const run = new Run();
let area = -1;
const exec = run.m.hooks.exec;
run.m.hooks.exec = (pc) => {
  if (pc === 0xc359 && area >= 0) run.m.ram[0x1b] = area;
  exec?.(pc);
};
const h = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
for (const [i, load] of LOADS.entries()) {
  area = -1;
  run.to(load - 2);
  const s = saveState(run.m);
  for (let k = 0; k < 3; k++) {
    loadState(run.m, s);
    run.frame = load - 2;
    area = k;
    run.to(load + after);
    const r = run.m.ram;
    writeFileSync(`runs/area/level${i + 1}-area${k}.png`, encodePng(run.m.ppu.pixels, WIDTH, HEIGHT, 1));
    console.log(`level ${i + 1} area ${k}: $DA/$DB ${h(r[0xdb])}${h(r[0xda])}, screen ${r[0x639]}, camera ${h(r[0x14])}:${h(r[0x12])}, $2C-$2E ${h(r[0x2c])} ${h(r[0x2d])} ${h(r[0x2e])}`);
  }
  loadState(run.m, s);
  run.frame = load - 2;
  area = -1;
}
