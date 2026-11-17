/**
 * Every list entry the spawner (`$DF45`-`$E09A`) takes over the run, against src/objects.ts: the
 * frame, the entry (`($0C)` at `$DFC7`), the slot X it fills (`$E02C`) or none (`$E08F` with no
 * slot: all of its slots busy), and the slot's kind, x and y (`$E077`) against the decoded ones.
 *   node --experimental-strip-types --no-warnings src/experiments/spawns.ts [from] [to] [-v]
 */
import { Run } from '../run.ts';
import { objectsOf, type Placed } from '../objects.ts';

const from = Number(process.argv[2] ?? 790);
const to = Number(process.argv[3] ?? 18589);
const verbose = process.argv.includes('-v');
const byAt = new Map<number, Placed & { level: number }>();
for (const [level, entry] of [[1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2], [3, 0], [4, 0], [4, 1], [5, 0]])
  for (const p of objectsOf(level, entry)) if (!byAt.has(p.at)) byAt.set(p.at, { ...p, level });

const run = new Run();
run.to(from);
const m = run.m;
const h = (n: number, w = 2) => n.toString(16).padStart(w, '0');
let at = -1;
let f = from;
let slot = -1;
const taken = new Set<number>();
const stats = { entries: 0, unknown: 0, filled: 0, passed: 0, special: 0, kindOk: 0, yOk: 0, xOk: 0, dx: new Map<number, number>() };
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  const r = m.ram;
  if (p === 0xdfc7) {
    at = m.prgOffset(r[0x0c] | (r[0x0d] << 8));
    slot = -1;
    stats.entries++;
    taken.add(at);
    if (!byAt.has(at)) stats.unknown++;
  } else if (p === 0xe02c && at >= 0) slot = m.cpu.x;
  else if (p === 0xe077 && at >= 0) {
    const x = m.cpu.x;
    const e = byAt.get(at);
    const gx = (r[0x84 + x] << 8) | r[0x77 + x];
    if (e) {
      stats.filled++;
      if (e.kind === r[0xb8 + x]) stats.kindOk++;
      if (e.y === r[0x91 + x]) stats.yOk++;
      const dx = gx - e.x;
      stats.dx.set(dx, (stats.dx.get(dx) ?? 0) + 1);
      if (dx >= 0 && dx <= 7) stats.xOk++;
    }
    if (verbose) console.log(`${f} L${r[0x03] + 1} ${h(at, 5)} slot ${x} kind ${h(r[0xb8 + x])} x ${h(gx, 4)} y ${h(r[0x91 + x])}; decoded ${e ? `${h(e.kind)} ${h(e.x, 4)} ${h(e.y)}` : '?'}`);
    at = -1;
  } else if (p === 0xe08f && at >= 0) {
    const e = byAt.get(at);
    if (e && e.kind < 0) stats.special++;
    else if (slot < 0) {
      stats.passed++;
      if (verbose) console.log(`${f} L${r[0x03] + 1} ${h(at, 5)} passed by: no free slot (kind ${e ? h(e.kind) : '?'})`);
    }
    at = -1;
  }
};
for (f = from + 1; f <= to; f++) run.to(f);
const lists = [...byAt.values()];
const never = lists.filter((p) => !taken.has(p.at));
console.log(`${stats.entries} entries taken (${stats.unknown} not in the decoded lists): ${stats.filled} filled a slot, ${stats.passed} passed by (no free slot), ${stats.special} CHR/palette`);
console.log(`filled: kind as decoded ${stats.kindOk}, y ${stats.yOk}, x within 0-7 px of the decoded ${stats.xOk}`);
console.log(`x - decoded: ${[...stats.dx].sort((a, b) => a[0] - b[0]).map(([d, n]) => `${d}:${n}`).join(' ')}`);
const byLevel = new Map<string, number>();
for (const p of never) byLevel.set(`L${p.level}`, (byLevel.get(`L${p.level}`) ?? 0) + 1);
console.log(`decoded entries the run never reached: ${never.length} (${[...byLevel].map(([l, n]) => `${l} ${n}`).join(', ')})`);
