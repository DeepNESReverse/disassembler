/**
 * Every CPU read of the given cartridge addresses over the whole run (the movie's own pads), with the
 * instruction that read and the value — what a Game Genie code there would change. The cartridge is
 * NROM-128: one bank, seen at $8000 and $C000, so a code's compare can only miss a mirror, and this
 * lists the mirror's reads too (STATUS §8).
 *   node --experimental-strip-types --no-warnings src/experiments/addr-reads.ts FFF6,FFF9,C29F
 */
import { Core, parseRom } from '../../libs/nes-explorer/src/core/core.ts';
import { readMovie } from '../movie.ts';
import { romFile } from '../rom.ts';

const want = new Set(process.argv[2].split(',').flatMap((c) => { const a = parseInt(c, 16); return [a, a ^ 0x4000]; }));
const h = (v: number, n = 2) => v.toString(16).toUpperCase().padStart(n, '0');
const core = new Core(parseRom(romFile()));
const seen = new Map<string, number>();
(core as unknown as { onRead: (a: number, v: number, pc: number) => void }).onRead = (a, v, pc) => {
  if (!want.has(a)) return;
  const k = `$${h(a, 4)} (${h(v)}) read by $${h(pc, 4)}`;
  seen.set(k, (seen.get(k) ?? 0) + 1);
};
const movie = readMovie();
for (const f of movie) {
  core.buttons = f.buttons;
  core.runFrame();
}
for (const [k, n] of [...seen].sort()) console.log(`${k} ×${n}`);
console.log(`${movie.length} frames`);
