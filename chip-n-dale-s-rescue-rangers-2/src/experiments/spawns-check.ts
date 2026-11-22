/**
 * The areas' spawn lists (src/objects.ts) against the run: every call of `$A2EA` (an entry handed to
 * the spawner) with its column `$95`, row `$96`, kind `$97` must be an entry of the list of the area
 * last loaded (`$D903`), and the slot the handler takes (`$F013`, `$EFEE` found it, X) is noted.
 *   node --experimental-strip-types --no-warnings src/experiments/spawns-check.ts [to]
 */
import { writeFileSync } from 'node:fs';
import { Run } from '../run.ts';
import { spawns, type Spawn } from '../objects.ts';

const run = new Run();
const to = Number(process.argv[2] ?? run.pads.length - 1);
const cpu = run.m.nes.cpu as unknown as { a: number; x: number; y: number; p: number };
let header = 0;
const lists = new Map<number, Spawn[]>();
let calls = 0;
let found = 0;
const missing: string[] = [];
const kinds = new Map<number, number>();
let pending: { kind: number; entry: number } | null = null;
const log: { frame: number; header: number; entry: number; kind: number; slot: number }[] = [];
const exec = run.m.hooks.exec;
run.m.hooks.exec = (pc) => {
  exec?.(pc);
  const r = run.m.ram;
  if (pc === 0xd903) header = cpu.a | (cpu.y << 8);
  else if (pc === 0xa2ea && run.m.prgOffset(pc) >> 14 === 3) {
    calls++;
    if (!lists.has(header)) lists.set(header, spawns(header));
    const e = lists.get(header)!.find((s) => s.col === r[0x95] && s.row === r[0x96] && s.kind === r[0x97]);
    if (e) found++;
    else if (missing.length < 20) missing.push(`frame ${run.frame + 1} header $${header.toString(16)} col ${r[0x95]} row ${r[0x96]} kind $${r[0x97].toString(16)}`);
    kinds.set(r[0x97], (kinds.get(r[0x97]) ?? 0) + 1);
    pending = { kind: r[0x97], entry: e ? e.entry : -1 };
  } else if (pc === 0xf013 && pending) {
    log.push({ frame: run.frame + 1, header, entry: pending.entry, kind: pending.kind, slot: cpu.p & 1 ? -1 : cpu.x });
    pending = null;
  } else if (pc === 0xa2ea + 0x79) pending = null;
};
run.to(to);
console.log(`$A2EA called ${calls} times; ${found} are entries of the area's list`);
for (const m of missing) console.log(`   not in the list: ${m}`);
console.log(`kinds: ${[...kinds].sort((a, b) => a[0] - b[0]).map(([k, n]) => `$${k.toString(16)}×${n}`).join(' ')}`);
writeFileSync('runs/spawns.json', JSON.stringify(log) + '\n');
