/**
 * Ripley on a ladder: her animation frames move her (B12:$9D4F / $9D86 add the frame record's dx at
 * ($54)+4 and dy at ($54)+6). Randil's TAS on this machine: every frame record of hers with a dy, by
 * animation ($04C0) — the bytes a "climb faster" code has to change — and how fast she climbs.
 * Run: node --experimental-strip-types --no-warnings src/experiments/climb-dy.ts [frames]
 */
import { readFileSync } from 'node:fs';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';

const pads = readFileSync('/Users/alex.m/Downloads/alien3-randil.fm2', 'utf8').split('\n').filter((l) => l.startsWith('|')).map((l) => {
  const p = l.split('|')[2] ?? '';
  let b = 0;
  'RLDUTSBA'.split('').forEach((c, i) => { if (p[i] && p[i] !== '.' && p[i] !== ' ') b |= 0x80 >> i; });
  return b;
});
const m = new Machine(romFile());
const nes = m.nes as unknown as { read(a: number): number; cpu: { x: number } };
const seen = new Map<string, number>();
m.hooks.exec = (pc) => {
  if ((pc !== 0x9d86 && pc !== 0x9d4f) || m.bankAt(pc) !== 12 || nes.cpu.x !== 0) return;
  const rec = m.ram[0x54] | (m.ram[0x55] << 8);
  const dy = ((nes.read(rec + 6) | (nes.read(rec + 7) << 8)) << 16) >> 16;
  const dx = ((nes.read(rec + 4) | (nes.read(rec + 5) << 8)) << 16) >> 16;
  if (!dy) return;
  const k = `anim ${m.ram[0x4c0].toString(16)} record $${rec.toString(16)} (bank ${m.bankAt(rec)}) dx ${dx} dy ${dy}`;
  seen.set(k, (seen.get(k) ?? 0) + 1);
};
// and every write of her Y ($0460) by the code that wrote it, with the animation then
let pc = 0;
const ys = new Map<string, number>();
const recordHook = m.hooks.exec!;
m.hooks.exec = (p) => { pc = p; recordHook(p); };
m.hooks.write = (a, v) => {
  if (a !== 0x460) return;
  const k = `Y by ${m.bankAt(pc)}:$${pc.toString(16)} anim ${m.ram[0x4c0].toString(16)} step ${v - m.ram[0x460]}`;
  ys.set(k, (ys.get(k) ?? 0) + 1);
};
const N = Math.min(Number(process.argv[2] ?? 12000), pads.length);
for (let f = 0; f < N; f++) m.frame(pads[f]);
for (const [k, n] of [...seen].sort((a, b) => b[1] - a[1])) console.log(k, '×', n);
for (const [k, n] of [...ys].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(k, '×', n);
