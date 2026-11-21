// Which tile-flag table entries are the steel mill's molten metal: every read of `LDA ($AF),Y`
// (the flags' table, $DB4E/$DB7E/$DB90 in the fixed bank) whose byte has bit 6, over a stretch of
// the mill from a saved frame — the table's address, the entry, its bank.
//   PAD=128 node --experimental-strip-types --no-warnings src/experiments/lava-tiles.ts <saved frame> <to>
import { runAt } from './lava-states.ts';
const [from, to] = process.argv.slice(2).map(Number);
const run = runAt(from); const m = run.m; const r = m.ram;
const pad = process.env.PAD ?? '128';
if (pad !== 'movie') for (let f = from; f <= to + 1; f++) run.pads[f] = Number(pad);
const hits = new Map<string, number>(); const tables = new Map<string, number>();
m.hooks.exec = (pc) => {
  if (pc !== 0xdb4e && pc !== 0xdb7e && pc !== 0xdb90) return;
  const base = r[0xaf] | (r[0xb0] << 8); const at = base + m.cpu.y; const v = m.peek(at);
  const tk = `table ${base.toString(16)} bank ${m.bankAt(base)}`; tables.set(tk, (tables.get(tk) ?? 0) + 1);
  if (v & 0x40) { const k = `${at.toString(16)} (tile ${m.cpu.y.toString(16)}) = ${v.toString(16)} bank ${m.bankAt(at)} prg ${m.prgOffset(at).toString(16)}`; hits.set(k, (hits.get(k) ?? 0) + 1); }
};
run.to(to);
console.log([...tables].map(([k, n]) => `${k}: ${n} reads`).join('\n'));
console.log([...hits].map(([k, n]) => `${k}: ${n}`).join('\n'));
