/**
 * The decoded stage lists (src/objects.ts) against what the run made from them
 * (runs/spawns-lists.txt from `ONLY=C460,C966 src/experiments/spawns.ts 1 318499`): each object made
 * from a list entry (`$C460`) must be that entry's — the entry at the PRG offset the game read, its
 * template's type, its x (column × 16 + the template's x) and y; each one a generator made (`$C966`)
 * must be one of that generator's templates, of its type.
 *   node --experimental-strip-types --no-warnings src/experiments/check-spawns.ts
 */
import { readFileSync } from 'node:fs';
import { generator, listOf, template } from '../objects.ts';
import { PLAYED } from '../stages.ts';

// The spawner has bank 7 at $A000 by the time it writes (`$80CE`), so the logged entry offset is
// the list's place in bank 7: the entry is known by the stage and its offset in the bank.
const byAt = new Map<string, { stage: number; e: ReturnType<typeof listOf>[number] }>();
for (const p of [...new Set(PLAYED.map((q) => q.stage))]) for (const e of listOf(p)) byAt.set(`${p}:${e.at & 0x1fff}`, { stage: p, e });
const tplAt = new Map<number, number>();
for (let t = 0; t < 154; t++) tplAt.set(template(t).at, t);

let list = 0;
let listOk = 0;
let gen = 0;
let genOk = 0;
const used = new Set<number>();
const bad: string[] = [];
for (const line of readFileSync('runs/spawns-lists.txt', 'utf8').split('\n')) {
  const m = line.match(/^f(\d+) .* in x (\d+) y (\d+) type (\w+) entry (\w+) template (\w+) gen (\w+) stage (\d+) by .* < (C460|C966) </);
  if (!m) continue;
  const [, f, x, y, type, entry, tpl, g, stage, by] = m;
  if (by === 'C460') {
    list++;
    const hit = byAt.get(`${stage}:${parseInt(entry, 16) & 0x1fff}`);
    const t = tplAt.get(parseInt(tpl, 16));
    if (hit && t !== undefined && hit.e.t === t && template(t).type === parseInt(type, 16) && hit.e.x === Number(x) && hit.e.y === Number(y)) {
      listOk++;
      used.add(hit.e.at);
    } else if (bad.length < 12) bad.push(`f${f} list: ${line.slice(0, 160)} — decoded ${hit ? `#${hit.e.n} t ${hit.e.t} x ${hit.e.x} y ${hit.e.y}` : 'no entry there'}`);
  } else {
    gen++;
    const t = tplAt.get(parseInt(tpl, 16));
    const makes = generator(parseInt(g, 16) & 0x7f).map((s) => s.t);
    if (t !== undefined && makes.includes(t) && template(t).type === parseInt(type, 16)) genOk++;
    else if (bad.length < 12) bad.push(`f${f} generator ${g}: template ${tpl} (t ${t}) not among ${makes.join(',')}`);
  }
}
const all = [...byAt.values()].length;
console.log(`list: ${listOk} of ${list} made objects are their entry, byte for byte; ${used.size} of the ${all} entries of the run's stages were sent`);
console.log(`generators: ${genOk} of ${gen} made objects are one of their generator's templates`);
for (const b of bad) console.log(`  ${b}`);
