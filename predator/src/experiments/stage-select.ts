/**
 * Our stage select (STATUS §10), after Ramdemann's "Start on the final stage" (GZVGGOGN VYVKAOXN):
 * `$C163 LDA #$7C` / `$C167 LDA #$FA` load the first stage record's address into `$4B/$4C` for a new
 * game; the Genie puts any stage's record there instead (level.ts walk()). Each of the thirty from
 * power-on with the run's pads: the stage `$000D` on the first frame of play. And the weapon a life
 * starts with: Galoob's "Start every life with the laser" (`$8859` `LDA #$0B` → `#$03`, `$885B` `STA
 * $07AE` → `STA $07BA`) with 1 (MC.GUN) and 2 (PINE): `$07BA` at stage 2's start.
 *   node --experimental-strip-types --no-warnings src/experiments/stage-select.ts
 */
import { Run } from '../run.ts';
import { saveState, loadState } from '../machine.ts';
import { encode, type Code } from '../game-genie.ts';
import { walk } from '../level.ts';

const run = new Run();
const m = run.m;
const nes = m.nes as unknown as { read(a: number): number };
const read = nes.read.bind(nes);
let genie = new Map<number, Code>();
nes.read = (a: number) => {
  const v = read(a);
  const c = a >= 0x8000 ? genie.get(a) : undefined;
  return c && (c.compare === undefined || c.compare === v) ? c.value : v;
};
// A new game's state: the run up to its title (frame 100), before the Start that begins the game.
run.to(100);
const zero = saveState(m);
const codesFor = (record: number) => {
  const c: Code[] = [{ address: 0xc164, value: record & 255, compare: 0x7c }];
  if (record >> 8 !== 0xfa) c.push({ address: 0xc168, value: record >> 8, compare: 0xfa });
  return c;
};
let ok = 0;
const stages = walk().stages.sort((a, b) => a.number - b.number);
for (const s of stages) {
  loadState(m, zero);
  run.frame = 100;
  genie = new Map(codesFor(s.record).map((c) => [c.address, c]));
  let got = -1;
  for (let f = 101; f <= 800 && got < 0; f++) {
    run.to(f);
    if (m.ram[0x511] === 2) got = m.ram[0x0d];
  }
  if (got === s.number) ok++;
  console.log(`stage ${s.number + 1}: ${codesFor(s.record).map(encode).join(' ')} → play starts on stage ${got + 1}${got === s.number ? '' : '  ← WRONG'}`);
}
console.log(`${ok} of ${stages.length} stages start as asked`);
genie = new Map();
loadState(m, zero);
run.frame = 100;
run.to(1900);
const at1900 = saveState(m);
for (const [w, name] of [[0x0b, 'without'], [1, 'MC.GUN'], [2, 'PINE'], [3, 'LASER']] as const) {
  loadState(m, at1900);
  run.frame = 1900;
  genie = w === 0x0b ? new Map() : new Map([[0x8859, { address: 0x8859, value: w, compare: 0x0b }], [0x885b, { address: 0x885b, value: 0xba, compare: 0xae }]]);
  run.to(2100);
  console.log(`${name}: $07BA at stage 2 ${m.ram[0x7ba]}`);
}
