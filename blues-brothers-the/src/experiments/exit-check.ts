/**
 * The chapter's exit test (`$E52E`-`$E545`, fixed bank 7): X = `$37`, the hero's `$03E6`,Y and
 * `$03E8`,Y against the tables `$B3EC`,X and `$B3F1`,X — read through the switchable window, so from
 * whatever bank is mapped then. Prints, on every frame the test passes (sets `$45` bit 4) or runs with a
 * bank other than 6, the bank, the hero's two cells and the table's bytes.
 *   node --experimental-strip-types --no-warnings src/experiments/exit-check.ts [from] [to]
 */
import { Run } from '../../libs/kit/src/run.ts';
const from = Number(process.argv[2] ?? 120);
const to = Number(process.argv[3] ?? 13208);
const run = new Run();
run.to(from);
const m = run.m;
const banks = new Map<number, number>();
m.hooks.exec = (p) => {
  if (p !== 0xe530 || m.prgOffset(p) !== 0x1e530) return;
  const x = m.cpu.x, y = m.cpu.y;
  const bank = m.prgOffset(0xb3ec) >> 14;
  banks.set(bank, (banks.get(bank) ?? 0) + 1);
  const tx = m.peek(0xb3ec + x), ty = m.peek(0xb3f1 + x);
  const hx = m.ram[0x3e6 + y], hy = m.ram[0x3e8 + y];
  if (bank !== 6 || (tx === hx && ty === hy))
    console.log(`frame ${run.frame + 1}: bank ${bank} chapter ${x} hero ${hx},${hy} table ${tx},${ty}${tx === hx && ty === hy ? '  EXIT' : ''}`);
};
run.to(to);
console.log('banks at the test:', [...banks].map(([b, n]) => `${b}×${n}`).join(' '));
