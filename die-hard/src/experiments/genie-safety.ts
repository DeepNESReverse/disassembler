/**
 * Is a Genie code's compare byte its own bank's alone? The run is played to its end (and on with the
 * pads let go to the ending) with every CPU read of the codes' addresses logged with the PRG offset
 * it came from; a code is safe when every read there that sees its compare value is from the offset
 * it was made for.
 *   node --experimental-strip-types --no-warnings src/experiments/genie-safety.ts CODE …
 */
import { Run } from '../run.ts';
import { decode } from '../game-genie.ts';

const codes = process.argv.slice(2).map((c) => ({ code: c, ...decode(c) }));
const run = new Run();
const m = run.m;
const want = new Map(codes.map((c) => [c.address, c]));
const seen = new Map<string, number>();
m.hooks.read = (a, v) => {
  const c = want.get(a);
  if (!c) return;
  const key = `${c.code} prg ${m.prgOffset(a).toString(16)} = ${v.toString(16).padStart(2, '0')}`;
  seen.set(key, (seen.get(key) ?? 0) + 1);
};
run.to(run.pads.length + 400);
for (const c of codes) {
  const rows = [...seen].filter(([k]) => k.startsWith(c.code + ' '));
  const hits = rows.filter(([k]) => k.endsWith(`= ${c.compare?.toString(16).padStart(2, '0')}`));
  const offsets = new Set(hits.map(([k]) => k.split(' ')[2]));
  const verdict = c.compare === undefined ? 'no compare' : offsets.size <= 1 ? 'safe' : 'COLLIDES';
  console.log(`${c.code} $${c.address.toString(16)}: ${verdict}; reads ${rows.map(([k, n]) => `${k.slice(c.code.length + 1)} ×${n}`).join(', ') || 'none'}`);
}
