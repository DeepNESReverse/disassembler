/** RAM cells and PPU state at a frame of the run: node … look.ts <frame> */
import { Run } from '../run.ts';
const run = new Run(); run.to(Number(process.argv[2]));
const m = run.m; const s = m.ppu.snapshot();
const h = (n: number) => n.toString(16).padStart(2, '0');
console.log('72', h(m.ram[0x72]), '77-7a', [0x77, 0x78, 0x79, 0x7a].map((a) => h(m.ram[a])).join(' '), '3c/3d', h(m.ram[0x3c]), h(m.ram[0x3d]), '46', h(m.ram[0x46]));
console.log('pal', [...s.palette].map(h).join(' '));
for (const nt of [0, 1, 2, 3]) console.log('attr', nt, [...s.nametables.subarray(nt * 1024 + 960, nt * 1024 + 1024)].map(h).join(''));
console.log('ctrl', h(s.ctrl), 'mirroring', m.cart.mirroring ?? '?');
