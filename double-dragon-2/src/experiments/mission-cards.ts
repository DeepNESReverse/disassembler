/**
 * The story cards the run shows, read off the nametable: every 8th frame, any nametable row holding
 * "MISSION" (tiles DC D8 E2 E2 D8 DE DD: the card font has A = $D0 … Z = $E9, 0 = $EA … 9 = $F3,
 * read on the mission 2 card, `nt-text.ts 4987`) is printed once with the area cell $0422.
 *   node --experimental-strip-types --no-warnings src/experiments/mission-cards.ts [to frame]
 */
import { Run } from '../run.ts';

const run = new Run();
const end = Number(process.argv[2] ?? 40200);
const MISSION = [0xdc, 0xd8, 0xe2, 0xe2, 0xd8, 0xde, 0xdd];
const ppu = run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array } };
const letter = (c: number) =>
  c >= 0xd0 && c <= 0xe9 ? String.fromCharCode(65 + c - 0xd0) : c >= 0xea && c <= 0xf3 ? String(c - 0xea) : c === 0xf4 ? '-' : c === 0xf6 ? '.' : ' ';
const seen = new Set<string>();
for (let f = 8; f <= end; f += 8) {
  run.to(f);
  const nt = ppu.snapshot().nametables;
  for (let r = 0; r < 60; r++) {
    const row = nt.subarray((r >> 5) * 0x800 + (r & 31) * 32, (r >> 5) * 0x800 + (r & 31) * 32 + 32);
    for (let x = 0; x + 7 <= 32; x++) {
      if (MISSION.every((t, k) => row[x + k] === t)) {
        const text = [...row].map(letter).join('').trim();
        if (!seen.has(text)) {
          seen.add(text);
          console.log(`frame ${f}: area $0422=${run.m.ram[0x422]}  "${text}"`);
        }
      }
    }
  }
}
