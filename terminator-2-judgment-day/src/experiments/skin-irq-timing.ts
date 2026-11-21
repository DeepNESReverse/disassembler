// §39: when, by scanline, the drawer lays slot 0, the raster list is sorted ($C5DD), the IRQ chain starts ($C20F)
// and the type-0B handler runs ($C474), in one frame. node --experimental-strip-types --no-warnings src/experiments/skin-irq-timing.ts frame
import { Run } from '../run.ts';
const run = new Run(); const m = run.m;
let line = -1;
const ppu = m.ppu as any; const sl = ppu.scanline.bind(ppu); ppu.scanline = (l: number) => { line = l; sl(l); };
const f0 = Number(process.argv[2]);
const ev: string[] = [];
const NAMES: Record<number, string> = { 0xc5dd: 'sort', 0xc20f: 'chain start (NMI)', 0xc474: 'R2=$07A7 handler', 0xc45b: 'R2=0 handler', 0x80c6: 'drawer slot', 0xc639: 'alloc', 0xc47f: 'after LDA $07A7' };
m.hooks.exec = (pc) => {
  if (run.frame < f0 - 1 || run.frame > f0) return;
  const n = NAMES[pc];
  if (n && !(pc === 0x80c6 && (m.cpu.x !== 0 || m.peek(0x80c6) !== 0xa0))) ev.push(`L${line}:${n}${pc === 0xc474 ? ` X=${m.cpu.x.toString(16)}` : ''}`);
};
run.to(f0);
console.log(ev.join('  '));
