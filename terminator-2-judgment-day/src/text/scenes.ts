/**
 * When each line of the game's text first shows (STATUS §54), for the text page's order by scene: every CPU read of a
 * line's bytes (src/text/texts.json; `prgOffset` of the read) marks its first moment. Played: the attract left alone
 * from power-on, then the TAS — and wherever the TAS meets new text, a branch from there with no pad (the TAS skips
 * the dialogues with Start: the branch lets the scene play out, until no new line comes for QUIET frames), the machine
 * then put back (saveState / loadState). A line's moment is the TAS frame (or the branch's start, and the frames into
 * it); scenes split where the next new line is more than GAP frames on, each named by its level ($06F8) and its first
 * line. Lines never read go last.
 * Out: src/text/scenes.json { scenes: [{ title, frame }], lines: { "<offset>": { scene, order } } }.
 *   node --experimental-strip-types --no-warnings src/text/scenes.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';
import type { Line } from './apply.ts';

const QUIET = 900, MAX_BRANCH = 9000, GAP = 240;
const lines = JSON.parse(readFileSync('src/text/texts.json', 'utf8')) as Line[];
const byByte = new Map<number, number>();
lines.forEach((l, i) => { for (let k = 0; k < l.length; k++) byByte.set(l.offset + k, i); });

const run = new Run(), m = run.m, r = m.ram;
// first moment of each line: [TAS frame, frames into a branch], the level then, and where (attract / TAS / branch)
const first = new Map<number, { at: number; into: number; level: number; area: number; where: string }>();
let where = 'attract', base = 0, branchStart = 0, lastNew = 0, padsOff = false;
m.hooks.read = (a) => {
  if (a < 0x8000) return;
  const i = byByte.get(16 + m.prgOffset(a));
  if (i === undefined || first.has(i)) return;
  const into = where === 'branch' ? run.frame - branchStart : 0;
  first.set(i, { at: where === 'branch' ? branchStart : base + run.frame, into, level: r[0x6f8], area: r[0xd1], where });
  lastNew = run.frame;
};
// (the attract: no pad from power-on — numbered before the TAS's frames)
const pads = run.pads.slice();
run.pads.fill(0);
run.to(7000);
console.log(`attract: ${first.size} lines`);
// the TAS from power-on again: its frames after the attract's
const attract = new Map(first);
const run2 = new Run(), m2 = run2.m, r2 = m2.ram;
where = 'tas'; base = 10000;
const mark = (i: number, rec: { at: number; into: number; level: number; area: number; where: string }) => { if (!first.has(i)) first.set(i, rec); };
m2.hooks.read = (a) => {
  if (a < 0x8000) return;
  const i = byByte.get(16 + m2.prgOffset(a));
  if (i === undefined || first.has(i)) return;
  const branch = where === 'branch';
  mark(i, { at: base + (branch ? branchStart : run2.frame), into: branch ? run2.frame - branchStart : 0, level: r2[0x6f8], area: r2[0xd1], where });
  lastNew = run2.frame;
};
run2.pads.splice(0, run2.pads.length, ...pads);
const zero = run2.pads.map(() => 0);
let branches = 0, nextBranchAfter = 0;
const END = run2.pads.length + 8000; // (the whole TAS, then its ending played out with no pad)
while (run2.frame < END) {
  const before = first.size;
  run2.to(run2.frame + 1);
  if (first.size > before && run2.frame >= nextBranchAfter) {
    // new text in the TAS: let the scene play out with no pad, from the frame before
    branches++;
    const save = saveState(m2), frame = run2.frame, keep = run2.pads.slice();
    where = 'branch'; branchStart = frame; lastNew = frame;
    run2.pads.splice(0, run2.pads.length, ...zero);
    while (run2.frame - lastNew < QUIET && run2.frame - frame < MAX_BRANCH) run2.to(run2.frame + 1);
    const got = run2.frame - frame;
    loadState(m2, save); run2.frame = frame;
    run2.pads.splice(0, run2.pads.length, ...keep);
    where = 'tas';
    nextBranchAfter = frame + 120;
    if (branches % 10 === 0) console.log(`  ${frame}: ${branches} branches, ${first.size} lines (the last ${got} frames)`);
  }
}
void padsOff; void attract;
console.log(`TAS + ${branches} branches: ${first.size} of ${lines.length} lines`);

// Order and scenes: a scene starts where the next line of a script (not a loose run — the font's tables and the like,
// read along the way) comes more than GAP frames after the last one; loose runs join the scene they come in. Named by
// the level $06F8 says (between levels it is the next one already: the dialogues are filed under the level they lead
// to) and the scene's first line.
const LEVEL = ['Уровень 1 · стоянка', 'Уровень 2 · мотоцикл', 'Уровень 3 · больница', 'Уровень 4 · Cyberdyne', 'Уровень 5 · литейка', 'Уровень 1 · бар'];
const seen = [...first].sort((p, q) => p[1].at - q[1].at || p[1].into - q[1].into || lines[p[0]].offset - lines[q[0]].offset);
const scenes: { title: string; frame: number }[] = [];
const out: Record<string, { scene: number; order: number }> = {};
let prevT = -1e9;
seen.forEach(([i, rec], k) => {
  const t = rec.at + rec.into, real = lines[i].kind !== 'loose';
  if (real && (t - prevT > GAP || !scenes.length)) {
    const lv = rec.where === 'attract' ? 'Заставка' : (LEVEL[rec.level] ?? `уровень ${rec.level}`);
    const text = lines[i].text.replace(/\{..\}/g, '').trim();
    scenes.push({ title: `${lv} — «${text.slice(0, 32)}${text.length > 32 ? '…' : ''}»`, frame: rec.where === 'attract' ? rec.at : rec.at - 10000 });
  }
  if (!scenes.length) scenes.push({ title: 'Заставка', frame: 0 });
  out[String(lines[i].offset)] = { scene: scenes.length - 1, order: k };
  if (real) prevT = t;
});
const unseen = lines.filter((_, i) => !first.has(i));
if (unseen.length) {
  scenes.push({ title: 'Не встретились в прохождении (game over, продолжение, …)', frame: -1 });
  unseen.forEach((l, k) => { out[String(l.offset)] = { scene: scenes.length - 1, order: seen.length + k }; });
}
writeFileSync('src/text/scenes.json', JSON.stringify({ scenes, lines: out }, null, 1));
console.log(`src/text/scenes.json: ${scenes.length} scenes, ${unseen.length} lines never read`);
