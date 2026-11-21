/**
 * §39: which sprite CHR registers each object uses, per scene (the banks R3-R5 = $B4-$B6) — the tile each lay
 * routine writes to OAM (STA $0201,X: list tile + base) tells it: 00-3F R2, 40-7F R3, 80-BF R4, C0-FF R5.
 * Also which raster events run ($C417: R5 = 5 under $CF bit 4). Unskinned TAS.
 *   node --experimental-strip-types --no-warnings src/experiments/skin-regs.ts [from] [to]
 */
import { Run } from '../run.ts';

const [a, b] = [Number(process.argv[2] ?? 1529), Number(process.argv[3] ?? 9000)];
const run = new Run();
const m = run.m;
const r = m.ram;
const TILE = new Set([0x81b9, 0x81f7, 0x8259, 0x82a7, 0x831f, 0x835d, 0x83bf, 0x840e, 0x8470, 0x84da, 0x855d, 0x85ac].map((x) => x + 9));
let slot = 0;
const use = new Map<string, Set<number>>();
const events = new Map<string, number>();
m.hooks.exec = (pc) => {
  if (run.frame < a) return;
  if (pc === 0x80c6 && m.peek(0x80c6) === 0xa0) slot = m.cpu.x;
  else if (TILE.has(pc) && m.peek(0x80c6) === 0xa0) {
    const scene = process.env.BY_LEVEL ? `D1=${r[0xd1]}` : [0xb4, 0xb5, 0xb6].map((x) => r[x].toString(16)).join(' ');
    const key = `${scene} | kind ${r[0x547 + slot].toString(16).padStart(2, '0')}${slot === 0 ? ' (slot 0)' : ''}`;
    let s = use.get(key); if (!s) use.set(key, (s = new Set()));
    s.add(m.cpu.a >> 6);
  } else if (pc === 0xc41d || pc === 0xc441 || pc === 0xc451 || pc === 0xc461 || pc === 0xc47a) {
    const scene = [0xb4, 0xb5, 0xb6].map((x) => r[x].toString(16)).join(' ');
    const k = `${scene} | event ${pc.toString(16)}`;
    events.set(k, (events.get(k) ?? 0) + 1);
  }
};
run.to(b);
for (const [k, s] of [...use].sort()) console.log(k, '->', [...s].sort().map((x) => `R${x + 2}`).join(' '));
for (const [k, n] of [...events].sort()) console.log(k, 'x', n);
