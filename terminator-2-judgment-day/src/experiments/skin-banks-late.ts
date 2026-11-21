/**
 * §39 bug hunt: the skin picks the place by $B4-$B6 when slot 0 is drawn ($80C6); who writes $B3-$B6 after that
 * in the same frame (so the picture is shown with other banks)? Unskinned TAS run.
 *   node --experimental-strip-types --no-warnings src/experiments/skin-banks-late.ts [from] [to]
 */
import { Run } from '../run.ts';

const [a, b] = [Number(process.argv[2] ?? 1000), Number(process.argv[3] ?? 9000)];
const run = new Run();
const m = run.m;
const r = m.ram;
let atDraw: string | null = null;
let lastPc = 0;
const writers = new Map<string, number>();
const late: string[] = [];
m.hooks.exec = (pc) => {
  lastPc = pc;
  if (pc === 0x80c6 && m.cpu.x === 0 && m.peek(0x80c6) === 0xa0 && m.peek(0x80c8) === 0xb1) atDraw = [0xb3, 0xb4, 0xb5, 0xb6].map((x) => r[x].toString(16)).join(' ');
};
m.hooks.write = (addr, v) => {
  if (addr >= 0xb3 && addr <= 0xb6 && run.frame >= a) {
    const key = `${addr.toString(16)}@${lastPc.toString(16)}${atDraw ? ' after-draw' : ' before-draw'}`;
    writers.set(key, (writers.get(key) ?? 0) + 1);
  }
};
let prev = '';
while (run.frame < b) {
  atDraw = null;
  run.to(run.frame + 1);
  const end = [0xb3, 0xb4, 0xb5, 0xb6].map((x) => r[x].toString(16)).join(' ');
  if (run.frame >= a && atDraw && atDraw.slice(3) !== end.slice(3)) late.push(`${run.frame} draw ${atDraw} end ${end}`);
  if (run.frame >= a && end !== prev) { console.log(`${run.frame} banks ${end} (at slot 0 draw ${atDraw})`); prev = end; }
}
console.log('writers', [...writers].map(([k, n]) => `${k} x${n}`).join(', '));
console.log('late', late.length, late.slice(0, 40).join('\n'));
