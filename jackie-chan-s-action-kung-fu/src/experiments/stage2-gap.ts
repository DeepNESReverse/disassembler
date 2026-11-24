/**
 * Stage 2's 40 s the run shows on no map (frames 16 036-18 415, after area $0a part 4): what the game
 * says there — game mode `$71`, area `$C5`, the loader's header pointer `$75/$76` against the area's,
 * section `$0732`, the camera — every 120 frames.
 *
 *   node --experimental-strip-types src/experiments/stage2-gap.ts [from] [to] [step]
 */
import { Run } from '../run.ts';
import { entryOfArea, header } from '../level.ts';

const [from, to, step] = [Number(process.argv[2] ?? 15900), Number(process.argv[3] ?? 18500), Number(process.argv[4] ?? 120)];
const run = new Run();
const h2 = (n: number) => n.toString(16).padStart(2, '0');
for (let f = from; f <= to; f += step) {
  run.to(f);
  const r = run.m.ram;
  const e = entryOfArea(r[0xc5]);
  const h = header(e);
  const ptr = r[0x75] | (r[0x76] << 8);
  console.log(
    `f ${f}: $71 ${h2(r[0x71])} $C5 ${h2(r[0xc5])} entry ${h2(e)} header $${h.at.toString(16)} ptr $${ptr.toString(16)}` +
      ` $0732 ${r[0x732]} cam ${r[0x7a]}:${r[0x5f]} / ${r[0x7b]}:${r[0x63]} jackie ${r[0x610]},${r[0x620]} R0 ${h2(r[0x7e0])}`,
  );
}
