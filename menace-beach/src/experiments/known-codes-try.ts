/**
 * The known codes (fceux/KNOWN-CODES.md) on our cartridge, headless, from frames of the run:
 *
 * - health: the TAS's world 3, movie frames 4 650-5 400, where the hero loses his health and a life
 *   (STATUS §3) — the hero's health `$0510` (slot 0) at its lowest, the lives `$0176`, the frames he
 *   was hit (health down), and how many objects' health went to 0;
 * - level skip: world 1 from frame 300, B + Select held for 60 frames, then nothing — the area
 *   `$0001` after;
 * - jump in midair: world 1 from frame 300, right held, A pressed 8 frames in every 16 — the hero's
 *   highest screen y (`$0580`, slot 0) and how long he stays off his starting line.
 *   node --experimental-strip-types --no-warnings src/experiments/known-codes-try.ts
 */
import { decode, gameGenie } from '../game-genie.ts';
import { Run } from '../run.ts';

const SETS: { name: string; codes: string[]; ram?: [number, number][] }[] = [
  { name: 'none', codes: [] },
  { name: 'Infinite Health AAVVZPST', codes: ['AAVVZPST'] },
  { name: 'Infinite Health (level 10) PAVVZPST', codes: ['PAVVZPST'] },
  { name: 'Infinite Health And One Hit Kill', codes: ['ETVVPOAL', 'EYVVLPPP', 'TAVVGPEL', 'XTVVIPZE'] },
  // "This must be enabled": with AAVVZPST, `$E169` reads CPX #$00 / BEQ $E173 / NOP / LDA #$00.
  { name: 'the same with AAVVZPST', codes: ['AAVVZPST', 'ETVVPOAL', 'EYVVLPPP', 'TAVVGPEL', 'XTVVIPZE'] },
  { name: 'AR Infinite Health 0510:1F', codes: [], ram: [[0x510, 0x1f]] },
  { name: 'AR Infinite Energy 0510:13', codes: [], ram: [[0x510, 0x13]] },
  { name: 'AR Infinite Lives 0176:09', codes: [], ram: [[0x176, 0x09]] },
  { name: 'AR Less Down Time After Hit 0520:00', codes: [], ram: [[0x520, 0x00]] },
];

/** The stretch of the run the health codes are tried on (`HEALTH=from:to`), world 3 by default. */
const [FROM, TO] = (process.env.HEALTH ?? "4650:5400").split(":").map(Number);

function health(set: (typeof SETS)[number]) {
  const run = new Run();
  run.to(FROM);
  const m = run.m;
  gameGenie(m, set.codes.map(decode));
  for (const [a, v] of set.ram ?? []) m.pins.set(a, v);
  let low = 255;
  const hits: number[] = [];
  const lives: string[] = [];
  let last = m.ram[0x510];
  let lastLives = m.ram[0x176];
  let zeroed = 0;
  let wounded = 0;
  const before = new Uint8Array(16);
  while (run.frame < TO) {
    for (let s = 1; s < 16; s++) before[s] = m.ram[0x510 + s];
    run.to(run.frame + 1);
    const h = m.ram[0x510];
    low = Math.min(low, h);
    if (h < last) hits.push(run.frame);
    last = h;
    if (m.ram[0x176] !== lastLives) lives.push(`${run.frame}:${m.ram[0x176]}`), (lastLives = m.ram[0x176]);
    for (let s = 1; s < 16; s++) {
      if (m.ram[0x4d0 + s] === 0xff) continue;
      if (before[s] && !m.ram[0x510 + s]) zeroed++;
      else if (m.ram[0x510 + s] && m.ram[0x510 + s] < before[s]) wounded++;
    }
  }
  return `health low ${low}, hit on ${hits.length} frames (${hits.slice(0, 6).join(' ')}${hits.length > 6 ? ' …' : ''}), lives ${lives.join(' ') || 'kept'}, objects' health to 0: ${zeroed}, hit and left standing: ${wounded}`;
}

function skip(codes: string[]) {
  const run = new Run();
  run.to(300);
  const m = run.m;
  gameGenie(m, codes.map(decode));
  const area = m.ram[0x01];
  for (let i = 0; i < 300; i++) {
    run.pads[run.frame + 1] = i < 60 ? 2 | 4 : 0;
    run.to(run.frame + 1);
  }
  return `area $0001 ${area} → ${m.ram[0x01]}`;
}

function midair(codes: string[]) {
  const run = new Run();
  run.to(300);
  const m = run.m;
  gameGenie(m, codes.map(decode));
  const ground = m.ram[0x580];
  let top = ground;
  let off = 0;
  for (let i = 0; i < 240; i++) {
    run.pads[run.frame + 1] = 128 | (i % 16 < 8 ? 1 : 0);
    run.to(run.frame + 1);
    top = Math.min(top, m.ram[0x580]);
    if (m.ram[0x580] < ground - 2) off++;
  }
  return `screen y ${ground} at the start, highest ${top}, ${off} of 240 frames off the ground`;
}

for (const set of SETS) console.log(`${set.name.padEnd(40)} ${health(set)}`);
console.log(`level skip, none         ${skip([])}`);
console.log(`level skip, EIKNOGEY     ${skip(['EIKNOGEY'])}`);
console.log(`jump in midair, none     ${midair([])}`);
console.log(`jump in midair, OZKYPGSX XAKYZGZT ${midair(['OZKYPGSX', 'XAKYZGZT'])}`);
