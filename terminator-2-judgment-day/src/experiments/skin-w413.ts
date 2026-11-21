import { disassemble } from '@xromdev/cpu6502';
import { Run } from '../run.ts';
const run = new Run(); const m = run.m; const r = m.ram;
let pc0 = 0, line = -1, done = 0, drawLine = -1;
const ppu = m.ppu as any; const sl = ppu.scanline.bind(ppu); ppu.scanline = (l: number) => { line = l; sl(l); };
const f0 = Number(process.argv[2]);
m.hooks.exec = (pc) => { pc0 = pc; if (run.frame === f0 && pc === 0x80c6 && m.cpu.x === 0 && m.peek(0x80c6) === 0xa0) drawLine = line; };
m.hooks.write = (ad, v) => {
  if (run.frame !== f0 || (ad !== 0x413 && ad !== 0x412) || done > 2) return;
  done++;
  const b = new Uint8Array(0x30); for (let i = 0; i < 0x30; i++) b[i] = m.peek(pc0 - 0x24 + i);
  console.log(`write ${ad.toString(16)}=${v.toString(16)} at ${pc0.toString(16)} line ${line} (slot 0 drawn at line ${drawLine})`);
  console.log(disassemble(b, pc0 - 0x24).join('\n'));
};
run.to(f0 + 1);
const o: string[] = [];
for (let i = 0; i < 256; i += 4) if (r[0x200 + i] < 0xef) o.push(`${r[0x203 + i]},${r[0x200 + i]}:${r[0x201 + i].toString(16)}/${r[0x202 + i].toString(16)}`);
console.log('407+b', r[0x412].toString(16), r[0x413].toString(16), 'OAM', o.slice(0, 30).join(' '));
