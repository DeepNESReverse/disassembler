// The soldier's cells against his sprites: $26/$27 (and $32/$33) beside the sprite memory's
// palette-0 entries at a few frames.
//   node --experimental-strip-types --no-warnings src/experiments/hero-cells.ts 1000 2000 5000
import { Run } from '../run.ts';
const run = new Run();
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const r = run.m.ram, s = run.m.ppu.snapshot();
  const spr: string[] = [];
  for (let k = 0; k < 64; k++) if (s.oam[k * 4] < 0xef && s.oam[k * 4 + 3] !== 248) spr.push(`${s.oam[k * 4 + 3]},${s.oam[k * 4]}:${s.oam[k * 4 + 1].toString(16)}/${s.oam[k * 4 + 2] & 3}`);
  console.log(`frame ${f}: $23/$24 ${r[0x23]},${r[0x24]}  $26/$27 ${r[0x26]},${r[0x27]}  $32/$33 ${r[0x32]},${r[0x33]}  $21 ${r[0x21]} $1f ${r[0x1f]}`);
  console.log('   ', spr.slice(0, 24).join(' '));
}
