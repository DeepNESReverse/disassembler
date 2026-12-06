/**
 * Which RAM cells tell the screens apart (title, story, briefing, field)? Plays a pad script from
 * power-on and prints the cells that hold one value over each named stretch but differ between them.
 *   phase-cells.ts "<script>" name:from-to …
 */
import { newMachine, padScript } from './pad.ts';

const [script, ...spans] = process.argv.slice(2);
const pads = padScript(script);
const want = spans.map((s) => { const [name, r] = s.split(':'); const [a, b] = r.split('-').map(Number); return { name, a, b }; });
const end = Math.max(...want.map((w) => w.b));
const m = newMachine();
const vals = want.map(() => new Map<number, Set<number>>());
for (let f = 0; f <= end; f++) {
  m.frame(pads[f] ?? 0);
  want.forEach((w, i) => {
    if (f < w.a || f > w.b) return;
    for (let c = 0; c < 0x800; c++) { let s = vals[i].get(c); if (!s) vals[i].set(c, (s = new Set())); s.add(m.ram[c]); }
  });
}
const rows: string[] = [];
for (let c = 0; c < 0x800; c++) {
  const per = vals.map((v) => v.get(c)!);
  if (per.some((s) => s.size !== 1)) continue;
  const vs = per.map((s) => [...s][0]);
  if (new Set(vs).size < Math.min(3, vs.length)) continue;
  rows.push(`$${c.toString(16).padStart(4, '0')}: ` + vs.map((v, i) => `${want[i].name}=${v.toString(16)}`).join(' '));
}
console.log(rows.slice(0, 40).join('\n'), `\n(${rows.length} cells)`);
