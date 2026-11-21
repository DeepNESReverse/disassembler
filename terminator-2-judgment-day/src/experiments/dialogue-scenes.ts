// §42: the dialogue after level 2 as the game shows it — every change of what is on the screen: the background's
// banks ($B1/$B2), the nametable shown ($78 & 3), the rectangle drawn last into that nametable ($C967: $89/$8A the
// rectangle, $8C the PPU address's high byte) and the banks the PPU used on lines 40, 150 and 200 (R0/R1 → 1 KB
// bank numbers). Left alone from `from`, or with Start pressed every `start` frames (the dialogue skipped); TAS=1: the
// TAS's own pads.
//   node --experimental-strip-types --no-warnings src/experiments/dialogue-scenes.ts [from] [to] [start]
import { Run } from '../run.ts';

const [from, to, start] = [Number(process.argv[2] ?? 12440), Number(process.argv[3] ?? 20000), Number(process.argv[4] ?? 0)];
const run = new Run(), m = run.m;
if (!process.env.TAS) for (let f = from; f < Math.max(to + 10, run.pads.length); f++) run.pads[f] = start && (f - from) % start < 2 && f > from + 30 ? 0x08 : 0;
const rectAt: (number | undefined)[] = [];
m.hooks.exec = (pc) => {
  if (pc === 0xc967 && m.peek(0xc967) === 0xa0) rectAt[(m.ram[0x8c] >> 2) & 3] = m.ram[0x89] | (m.ram[0x8a] << 8);
};
run.to(from - 1);
const size = m.cart.chr.length, h = (v: number | undefined) => (v === undefined ? '-' : v.toString(16));
let last = '';
for (let f = from; f <= to; f++) {
  run.to(f);
  const nt = m.ram[0x78] & 3;
  const key = `banks ${h(m.ram[0xb1])} ${h(m.ram[0xb2])}  nt ${nt}  rect ${h(rectAt[nt])}`;
  if (key === last) continue;
  last = key;
  const lines = (m.ppu as unknown as { snapshot(): { chrLines?: number[][] } }).snapshot().chrLines ?? [];
  const at = (l: number) => (lines[l] ? `${h(lines[l][0] / 0x400)}/${h(lines[l][2] / 0x400)}` : '?');
  console.log(`${f}: ${key}  (lines 40 ${at(40)}, 150 ${at(150)}, 200 ${at(200)}; rects ${rectAt.map(h).join(' ')})`);
}
