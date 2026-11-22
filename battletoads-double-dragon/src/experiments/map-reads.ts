/**
 * The column builder's map reads (`LDA ($21),Y` at `$A0DF`, bank 5) on some movie frames: the map
 * index read (address − the level's map start), with the camera and the builder's x `$20:$1F` and
 * y `$24:$23` as they were when the pointer was made (`$A305`).
 *   node --experimental-strip-types --no-warnings src/experiments/map-reads.ts <from> <to>
 */
import { runAt } from '../state-cache.ts';
import { camera, levelOf } from '../check.ts';
import { area, mapData } from '../level.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = runAt(from);
let pc = 0;
let at = '';
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
  const r = run.m.ram;
  if (p === 0xa305 && run.m.prgOffset(p) === 0x2a305) at = `x ${(r[0x20] << 8) | r[0x1f]} y ${(r[0x24] << 8) | r[0x23]}`;
};
const seen = new Set<string>();
run.m.hooks.read = (a) => {
  if (pc !== 0xa0df || run.m.prgOffset(pc) !== 0x2a0df) return;
  const cam = camera(run);
  const lv = levelOf(cam.map);
  if (!lv) return;
  const d = mapData(lv.map, area(lv.areas[0]).width);
  const r = run.m.ram;
  const k = `frame ${run.frame} cam ${cam.x},${cam.y} builder ${at}: map index ${a - d.mapAt} ($${a.toString(16)}, width ${r[0xbe]}, map ${r[0x10]}, ea ${r[0xea]})`;
  if (!seen.has(k)) console.log(k);
  seen.add(k);
};
run.to(to);
