/**
 * Which RAM cells hold the hero's place: over a stretch of the run, cells whose value minus the
 * camera (x: `& 255`, y: mod 240) stays on the screen and moves least (the hero stays near the
 * screen's middle while the camera follows him).
 *   node --experimental-strip-types --no-warnings src/experiments/hero-cells.ts <from> <to>
 */
import { Run } from '../../libs/kit/src/run.ts';
import { camera } from '../camera.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
const xs: number[][] = Array.from({ length: 0x800 }, () => []);
const cams: { x: number; y: number }[] = [];
for (let f = from; f <= to; f += 2) {
  run.to(f);
  cams.push(camera(run.m));
  for (let a = 0; a < 0x800; a++) xs[a].push(run.m.ram[a]);
}
const wrap = (v: number, n: number) => ((v % n) + n) % n;
const score = (axis: 'x' | 'y') => {
  const out: [number, number, number][] = [];
  for (let a = 0x10; a < 0x800; a++) {
    if (a >= 0x100 && a < 0x200) continue;
    if (new Set(xs[a]).size < 20) continue;
    const d = xs[a].map((v, i) => (axis === 'x' ? wrap(v - cams[i].x, 256) : wrap(v - cams[i].y, 240)));
    const mean = d.reduce((s, v) => s + v, 0) / d.length;
    const sd = Math.sqrt(d.reduce((s, v) => s + (v - mean) ** 2, 0) / d.length);
    out.push([a, sd, mean]);
  }
  return out
    .sort((p, q) => p[1] - q[1])
    .slice(0, 6)
    .map(([a, sd, mean]) => `$${a.toString(16)} sd ${sd.toFixed(1)} on-screen ${mean.toFixed(0)}`);
};
console.log('x:', score('x').join(' | '));
console.log('y:', score('y').join(' | '));
