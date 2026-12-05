/**
 * The hero's sprite box against his cells: the OAM sprites within 24 px of the hero's screen x
 * (`$0640:$0620` − camera `$14:$13`), their top and bottom lines, beside `$06A0` — which line is
 * `$06A0` (his feet, his middle)? On frames of both streets of the run. Found: `$06A0` stays `$78`
 * while his sprites' bottom moves 158-184, so it is not his y; place.ts takes his y from OAM.
 *   node --experimental-strip-types --no-warnings src/experiments/hero-box.ts 1500 3000 17000 29000 33000
 */
import { Run } from '../../libs/kit/src/run.ts';
const run = new Run();
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const r = run.m.ram;
  const oam = (run.m.ppu as unknown as { oam: Uint8Array }).oam;
  const sx = (r[0x620] | (r[0x640] << 8)) - (r[0x13] | (r[0x14] << 8));
  const ys: number[] = [];
  for (let i = 0; i < 64; i++) {
    const y = oam[i * 4] + 1, x = oam[i * 4 + 3];
    if (y < 240 && Math.abs(x + 4 - sx) <= 24) ys.push(y);
  }
  const top = Math.min(...ys), bottom = Math.max(...ys) + 8;
  console.log(`f ${f}: hero screen x ${sx}, $06A0 ${r[0x6a0]}, sprites ${ys.length} lines ${top}-${bottom} (middle ${(top + bottom) >> 1})`);
}

