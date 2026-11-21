// §40 more tiles for the title: how the title screen is drawn line by line — $2000 (which table the background
// takes), the 8 CHR slots per scanline (where they change), the raster event list ($03D7 line, $03E7 type, $03F7
// flags), the MMC3 bank-select shadow, and the writes to $8000/$8001/$C000-$E001 over one frame.
//   node --experimental-strip-types --no-warnings src/experiments/title-banks.ts [frame]
import { SCREENS, screenRun } from '../screen/t2-screens.ts';

const s = SCREENS.title;
const frame = Number(process.argv[2] ?? s.frame);
const run = screenRun({ ...s, frame: frame - 1 });
const m = run.m, ram = m.ram;
const writes: string[] = [];
let pc = 0;
m.hooks.exec = (p) => { pc = p; };
m.hooks.write = (a, v) => {
  if (a >= 0x8000 || a === 0x2000 || a === 0x2001) writes.push(`${a.toString(16)}=${v.toString(16).padStart(2, '0')} @${pc.toString(16)}`);
};
run.to(frame);
const snap = (m.ppu as unknown as { snapshot(): { ctrl: number; chrLines?: number[][] } }).snapshot();
console.log(`frame ${frame}: $2000 = ${snap.ctrl.toString(16)} (bg table ${snap.ctrl & 0x10 ? '$1000' : '$0000'}, sprites ${snap.ctrl & 0x20 ? '8x16' : '8x8'})`);
let prev = '';
for (let l = 0; l < 240; l++) {
  const k = (snap.chrLines?.[l] ?? []).map((o) => (o >> 10).toString(16).padStart(2, '0')).join(' ');
  if (k !== prev) { console.log(`line ${String(l).padStart(3)}: 1KB banks ${k}`); prev = k; }
}
const ev: string[] = [];
for (let k = 0; k < 16; k++) if (ram[0x3f7 + k]) ev.push(`#${k} line ${ram[0x3d7 + k]} type ${ram[0x3e7 + k].toString(16)} flags ${ram[0x3f7 + k].toString(16)}`);
console.log('raster events:', ev.length ? ev.join('; ') : 'none');
console.log('writes this frame:', writes.join('  '));
