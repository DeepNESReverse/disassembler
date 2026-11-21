// §40: every still picture the game draws — its raw rectangle ($C950: $89/$8A the rectangle in bank 5, $8B/$8C
// the PPU address, read at $C967) — with the frame, the banks ($B1/$B2) and a picture of the screen some frames
// on (runs/rect-draws/<frame>.png). Left alone from `from` (the dialogue after level 2: 12 634).
//   node --experimental-strip-types --no-warnings src/experiments/rect-draws.ts [from] [to]
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from '../run.ts';
import { encodePng } from '../../libs/nes/src/png.ts';

const [from, to] = (process.argv.slice(2).length ? process.argv.slice(2) : ['12634', '17000']).map(Number);
const run = new Run(), m = run.m;
for (let f = from; f < Math.max(to, run.pads.length); f++) run.pads[f] = 0;
mkdirSync('runs/rect-draws', { recursive: true });
const draws: { f: number; rect: number; ppu: number }[] = [];
m.hooks.exec = (pc) => {
  if (pc === 0xc967 && m.peek(0xc967) === 0xa0) draws.push({ f: run.frame, rect: m.ram[0x89] | (m.ram[0x8a] << 8), ppu: m.ram[0x8b] | (m.ram[0x8c] << 8) });
};
run.to(from - 1);
let banks = '', shots = new Set<number>();
for (let f = from; f <= to; f++) {
  run.to(f);
  const b = `${m.ram[0xb1].toString(16)} ${m.ram[0xb2].toString(16)}`;
  if (b !== banks) { console.log(`${f}: banks ${b}`); banks = b; }
  for (const d of draws.splice(0)) { console.log(`${d.f}: rect $${d.rect.toString(16)} → PPU $${d.ppu.toString(16)} (banks ${b})`); shots.add(d.f + 40); }
  if (shots.has(f)) writeFileSync(`runs/rect-draws/${f}.png`, encodePng((m.ppu as unknown as { snapshot(): { pixels: Uint32Array } }).snapshot().pixels, 256, 240, 1));
}
