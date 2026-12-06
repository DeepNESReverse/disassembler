/**
 * The briefing's letters: the nametable rows of the MISSION BRIEFING screen (our pad script, movie
 * frame <f>) as tile numbers, to learn the game's letter code; then each text row searched in the PRG.
 *   briefing-text.ts [f 470]
 */
import { Run } from '../../libs/kit/src/run.ts';
import { romFile } from '../../libs/kit/src/rom.ts';
import { positional } from '../../libs/kit/src/experiments/args.ts';

const f = Number(positional()[0] ?? 470);
const run = new Run();
run.to(f);
const nt = run.m.ppu.snapshot().nametables;
const rom = romFile();
const prg = rom.subarray(16, 16 + 0x10000);
for (let r = 0; r < 30; r++) {
  const row = [...nt.subarray(r * 32, r * 32 + 32)];
  if (row.every((t) => t === row[0])) continue;
  console.log(`row ${r}: ${row.map((t) => t.toString(16).padStart(2, '0')).join(' ')}`);
}
// The first briefing line's tiles (row given by the dump) searched in the PRG.
const probe = (bytes: number[]) => {
  const hits: string[] = [];
  outer: for (let i = 0; i + bytes.length <= prg.length; i++) {
    for (let j = 0; j < bytes.length; j++) if (prg[i + j] !== bytes[j]) continue outer;
    hits.push(i.toString(16));
  }
  return hits;
};
for (let r = 0; r < 30; r++) {
  const row = [...nt.subarray(r * 32, r * 32 + 32)];
  const runStart = row.findIndex((t, i) => i > 12 && t !== row[31]);
  if (runStart < 0) continue;
  const seq = row.slice(runStart, runStart + 6);
  const hits = probe(seq);
  if (hits.length) console.log(`row ${r} cols ${runStart}+: ${seq.map((t) => t.toString(16)).join(' ')} at PRG ${hits.join(',')}`);
}
