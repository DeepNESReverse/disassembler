/**
 * The sprite drawer's calls on a frame of the run: who called it (the return address on the stack),
 * the entry (`$D0C8` / `$D0D3` / `$D0DE` and the like, each with its metasprite table), the place
 * (`$0B:$0A`, `$0D:$0C`), the picture (`$03`) and the CPU's X and Y.
 *   node --experimental-strip-types --no-warnings src/experiments/draw-calls.ts <frame> [entries hex …]
 */
import { Run } from '../run.ts';

const [f, ...es] = process.argv.slice(2);
const entries = new Set((es.length ? es : ['d0c8', 'd0d3', 'd0de', 'd0e6']).map((h) => parseInt(h, 16)));
const run = new Run();
run.to(Number(f) - 1);
const m = run.m;
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const cpu = m.nes.cpu as unknown as { x: number; y: number; a: number; sp: number; s?: number };
m.hooks.exec = (pc) => {
  if (!entries.has(pc)) return;
  const sp = cpu.sp ?? cpu.s ?? 0;
  const ret = (m.ram[0x100 + ((sp + 1) & 255)] | (m.ram[0x100 + ((sp + 2) & 255)] << 8)) + 1;
  const r = m.ram;
  console.log(
    `$${h(pc, 4)} from $${h(ret, 4)} A=${h(cpu.a)} X=${h(cpu.x)} Y=${h(cpu.y)} at ${h(r[0x0b])}${h(r[0x0a])},${h(r[0x0d])}${h(r[0x0c])} $03=${h(r[3])}`,
  );
};
run.to(Number(f));
