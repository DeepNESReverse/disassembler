/**
 * A good moment for a hack's clip (STATUS §28): from each start frame in a stretch of the run, the
 * T-800 turned toward `face` and standing, B every 12 frames, the cheats of cheats.json named on
 * (the player's own Cheats) — and, over the next `len` frames: whether he stays on the ground (mode
 * `$E8` 0 or a shot's $0E, never the jump's 2), the kinds `want` that die (become `$08`), and the most
 * other enemies (kinds `others`) on the screen at once. The best first: deaths, then fewest others.
 * JUMP=1: jumps instead — A every 30 frames, B 8 frames into the jump (the jump's shot, §26) — and
 * the deaths counted are those of the shots fired in the air.
 *   node --experimental-strip-types --no-warnings src/experiments/clip-search.ts <from> <to> <step> <len> <want hex,…> <others hex,…> <cheats,…> [right|left]
 */
import { readFileSync } from 'node:fs';
import { Cheats, type CheatFile } from '../../../alien-3/src/play/cheats.ts';
import { loadState, saveState } from '../machine.ts';
import { Run } from '../run.ts';

const [from, to, step, len] = process.argv.slice(2, 6).map(Number);
const want = process.argv[6].split(',').map((h) => parseInt(h, 16));
const others = process.argv[7].split(',').map((h) => parseInt(h, 16));
const ids = process.argv[8].split(',');
const face = process.argv[9] === 'left' ? 64 : 128;
const file = JSON.parse(readFileSync('cheats.json', 'utf8')) as CheatFile;
const run = new Run();
const m = run.m;
const cheats = new Cheats(m as never);
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
const results: string[] = [];
for (let start = from; start <= to; start += step) {
  cheats.set([]);
  run.to(start);
  const st = saveState(m);
  const pads = run.pads.slice(start, start + len + 2);
  const jump = !!process.env.JUMP;
  for (let i = 0; i < len + 2; i++) run.pads[start + i] = i < 2 ? face : jump ? (i % 30 < 2 ? 1 : i % 30 === Number(process.env.JB ?? 8) ? 3 : i % 30 < 20 ? 1 : 0) : i % 12 < 2 ? 2 : 0;
  cheats.set(file.cheats.filter((c) => ids.includes(c.id)));
  let ground = true, deaths = 0, most = 0, onScreenWant = 0, airShot = -99, shots = m.ram[0xed];
  const camX = () => w(0xc4) + 16;
  for (let f = start + 1; f <= start + len; f++) {
    const before = [...Array(15)].map((_, i) => m.ram[0x547 + 2 * i + 2]);
    run.to(f);
    if (m.ram[0xe8] === 2) ground = false;
    if (m.ram[0xed] > shots && m.ram[0xe8] === 2) airShot = f;
    shots = m.ram[0xed];
    let o = 0;
    for (let i = 0; i < 15; i++) {
      const s = 2 * i + 2, k = m.ram[0x547 + s], sx = w(0x427 + s) - camX();
      if (want.includes(before[i]) && k === 0x08 && (!jump || airShot > f - 40)) deaths++;
      if (sx < 0 || sx > 256) continue;
      if (others.includes(k)) o++;
      if (want.includes(k)) onScreenWant++;
    }
    most = Math.max(most, o);
  }
  results.push(`${String(deaths).padStart(2)} deaths, others at once ≤ ${most}, ${ground ? 'on the ground' : 'jumped'}, want on screen ${onScreenWant} frames — start ${start}`);
  // Back to the run as it was.
  loadState(m, st);
  run.frame = start;
  for (let i = 0; i < pads.length; i++) run.pads[start + i] = pads[i];
}
console.log(results.sort((a, b) => parseInt(b) - parseInt(a) || a.localeCompare(b)).slice(0, 15).join('\n'));
