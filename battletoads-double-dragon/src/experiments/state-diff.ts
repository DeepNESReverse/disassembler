/**
 * Why a loaded state (src/state-cache.ts) parts from the run: run A to frame f, save, load into a
 * fresh run B; compare the two saves field by field, then step both a frame and compare the RAM.
 *   node --experimental-strip-types --no-warnings src/experiments/state-diff.ts [f 3000]
 */
import { gunzipSync } from 'node:zlib';
import { Run } from '../run.ts';
import { loadRun, saveRun } from '../state-cache.ts';

const f = Number(process.argv[2] ?? 3000);
const a = new Run();
a.to(f);
const sa = saveRun(a);
const b = new Run();
loadRun(b, sa);
const sb = saveRun(b);
const pa = JSON.parse(gunzipSync(sa).toString());
const pb = JSON.parse(gunzipSync(sb).toString());
const names = ['machine', 'nes', 'cpu', 'mapper', 'ppu', 'dmc'];
for (const [i, rec] of (pa.parts as Record<string, unknown>[]).entries())
  for (const k of new Set([...Object.keys(rec), ...Object.keys(pb.parts[i])]))
    if (JSON.stringify(rec[k]) !== JSON.stringify(pb.parts[i][k])) console.log(`${names[i]}.${k} differs after the load`);
for (let g = f + 1; g <= f + 3; g++) {
  a.to(g);
  b.to(g);
  const diff: string[] = [];
  for (let x = 0; x < 0x800; x++) if (a.m.ram[x] !== b.m.ram[x]) diff.push(`$${x.toString(16)} ${a.m.ram[x].toString(16)}/${b.m.ram[x].toString(16)}`);
  console.log(`frame ${g}: ${diff.length} cells apart ${diff.slice(0, 10).join(' ')}; cycles ${a.m.cpu.cycles}/${b.m.cpu.cycles}`);
}
