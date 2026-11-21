// §39: level 4's carry limit — the bomb pickup ($F56F: LDA $073E / CMP #$03 / BCS) holds at most 3; the code
// CMP #$0A lets all ten be carried. Plays the TAS from `from` with the code on (CODE=0 off) and prints $073E
// (held) and $0736 (taken) when they change. node --experimental-strip-types --no-warnings src/experiments/bombs-carry.ts from to
import { Run } from '../run.ts';
import { encode, gameGenie } from '../game-genie.ts';
const [a, b] = process.argv.slice(2).map(Number);
const run = new Run();
const code = { address: 0xf573, value: 0x0a, compare: 0x03 };
console.log('code', encode(code));
if (process.env.CODE !== '0') gameGenie(run.m, [code]);
const r = run.m.ram; let last = '';
// HELD=n at the start: as if n were carried already (the TAS never holds 3 before a pickup).
for (let f = a; f <= b; f++) { run.to(f); if (f === a && process.env.HELD) r[0x73e] = Number(process.env.HELD); const k = `held ${r[0x73e]} taken ${r[0x736]} deposit ${r[0x73f]}`; if (k !== last) { console.log(f, k); last = k; } }
