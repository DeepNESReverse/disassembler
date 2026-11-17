/**
 * The trucks' and the train's levels ($02C0 1 and 4): every screen the game looks up ($AD78) and
 * every column it builds (`$AE42`) with the nametable column it goes to ($09, $0B), beside the
 * camera ($0203:$0202) and the band's scroll (lineX of line 150), to find where each screen lies
 * (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/stream-screens.ts <level>   (FROM=, TO=: movie frames)
 */
import { Run } from '../run.ts';

const lv = Number(process.argv[2]);
const run = new Run();
const m = run.m;
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
const BUILDERS = new Map([
  [0xad78, 'lookup'],
  [0xae42, 'column'],
  [0xaea0, 'rows'],
  [0xb153, 'row'],
  [0xacd3, 'screen'],
]);
let last = '';
m.hooks.exec = (pc) => {
  const name = BUILDERS.get(pc);
  if (!name || run.frame < start || m.prgOffset(pc) !== pc - 0xa000 + 0xe000 || m.ram[0x2c0] !== lv) return;
  const k = `${name} $05=${m.ram[5]} $15=${h(w(0x15))} nt ${h(m.ram[9], 2)}:${m.ram[0x0b]} rows ${m.ram[0x257]}/${m.ram[0x258]}/${m.ram[0x259]} $3B=${h(m.ram[0x3b], 2)}`;
  if (k === last) return;
  last = k;
  console.log(`${run.frame} ${k} cam ${w(0x202)} band ${m.lineX[150]} a=${h(m.cpu.a, 2)}`);
};
const start = Number(process.env.FROM ?? { 1: 2515, 4: 19135 }[lv] ?? 0);
const end = Number(process.env.TO ?? { 1: 10575, 4: 33056 }[lv] ?? 0);
run.to(start);
run.to(end);
