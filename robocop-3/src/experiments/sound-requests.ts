/**
 * The sound requests of the run (STATUS §7): `$F790` takes the request `$47` (bit 7: none) and
 * starts, from its 8 bytes at `$F7CD + 8 × $47`, up to four (channel, stream) pairs through the
 * driver's `$8000` (bank 6, `$8006`: X the channel 0-3, A the stream). Per request: its pairs, and
 * the frames the run asks for it.
 *   node --experimental-strip-types --no-warnings src/experiments/sound-requests.ts
 */
import { prg } from '../level.ts';
import { Run } from '../run.ts';

const TABLE = 0x1f7cd; // PRG offset of $F7CD in the fixed bank
const pairs = (id: number) => {
  const out: [number, number][] = [];
  for (let k = 0; k < 8; k += 2) {
    const ch = prg[TABLE + id * 8 + k];
    if (ch & 0x80) break;
    out.push([ch, prg[TABLE + id * 8 + k + 1]]);
  }
  return out;
};
const run = new Run();
const m = run.m;
const seen = new Map<number, number[]>();
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc === 0xf794) {
    const id = m.ram[0x47];
    if (!seen.has(id)) seen.set(id, []);
    seen.get(id)!.push(run.frame + 1);
  }
};
run.to(run.pads.length - 1);
const h = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
for (const [id, frames] of [...seen].sort((a, b) => a[0] - b[0])) {
  const p = pairs(id).map(([c, s]) => `${c}:${h(s)}`).join(' ');
  const shown = frames.length > 6 ? `${frames.slice(0, 6).join(' ')} … (${frames.length})` : frames.join(' ');
  console.log(`$${h(id)} [${p}] frames ${shown}`);
}
