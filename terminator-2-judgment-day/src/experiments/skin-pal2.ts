/**
 * §39 colours: the sprite palettes ($3F10-$3F1F) in the bar with the boss (8 500) and at the truck stop
 * (1 607), and where in RAM the game keeps them (a 16-byte match, then 8-byte matches of palettes 0-1).
 *   node --experimental-strip-types --no-warnings src/experiments/skin-pal2.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { palette?: Uint8Array; paletteRam?: Uint8Array; pal?: Uint8Array };
const palOf = () => (ppu.palette ?? ppu.paletteRam ?? ppu.pal)!;
for (const f of [1607, 8500]) {
  run.to(f);
  const p = palOf();
  const spr = [...p.subarray(16, 32)];
  console.log(f, 'sprite palettes', spr.map((v) => v.toString(16).padStart(2, '0')).join(' '));
  const hits: string[] = [];
  for (let a = 0; a < 0x800 - 8; a++) {
    let ok = true;
    for (let k = 1; k < 8; k++) if (k % 4 && m.ram[a + k] !== spr[k]) { ok = false; break; }
    if (ok) hits.push(a.toString(16));
  }
  console.log(f, 'RAM with sprite palettes 0-1 (colours 1-3, 5-7):', hits.join(' ') || 'none');
}
