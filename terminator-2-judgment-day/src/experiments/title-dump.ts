// The title screen (the head, frame ~1020 of the TAS, still black there): the palette copy $0100-$013F (and
// the fade's source $0120-), the nametable with its attributes, which BG tiles each 16x16 zone uses, the
// sprites (OAM), the CHR banks. Writes runs/title.json. node --experimental-strip-types --no-warnings src/experiments/title-dump.ts [frame]
import { writeFileSync } from 'node:fs';
import { Run } from '../run.ts';
const f = Number(process.argv[2] ?? 1020);
const run = new Run(); run.to(f);
const r = run.m.ram;
const s = (run.m.ppu as unknown as { snapshot(): { nametables: Uint8Array; palette: Uint8Array; oam: Uint8Array; ctrl: number } }).snapshot();
const hex = (a: Uint8Array) => Array.from(a, (v) => v.toString(16).padStart(2, '0')).join(' ');
console.log('RAM $0100-$011F', hex(r.subarray(0x100, 0x120)));
console.log('RAM $0120-$013F', hex(r.subarray(0x120, 0x140)));
console.log('PPU palette     ', hex(s.palette));
console.log('banks B1-B6', hex(r.subarray(0xb1, 0xb7)), 'ctrl', s.ctrl.toString(16));
const nt = s.nametables.subarray(0, 1024);
const count = new Map<number, number>();
for (let i = 0; i < 960; i++) count.set(nt[i], (count.get(nt[i]) ?? 0) + 1);
console.log('tiles used once', [...count.values()].filter((n) => n === 1).length, 'of', count.size, '; most repeated', [...count].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, n]) => `${t.toString(16)}x${n}`).join(' '));
writeFileSync('runs/title.json', JSON.stringify({ frame: f, nametable: Array.from(nt), palette: Array.from(s.palette), ram100: Array.from(r.subarray(0x100, 0x140)), oam: Array.from(s.oam), banks: Array.from(r.subarray(0xb1, 0xb7)), ctrl: s.ctrl }));
