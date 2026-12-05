/**
 * Alfred Chicken reads its pad in the main loop (strobes anywhere in the frame, often two a frame):
 * which bk2 row a strobe gets depends on where the emulator's frame begins. Here the pad changes at
 * the start of line X (NesHawk's boundary, unknown) instead of FCEUX's, to row frame + d of the bk2
 * (`runs/lead0.fm2`: the bk2 rows as they are). Played until `until`; the deaths ($00C0 → 0F).
 *   node --experimental-strip-types --no-warnings src/experiments/line-boundary.ts <X> <d> <until> [stills f,f,…] [outdir]
 */
import { mkdirSync } from 'node:fs';
import { player, still } from './movie-play.ts';

const [xS, dS, untilS, stillsS = '', out = 'runs/try/lb'] = process.argv.slice(2);
const X = Number(xS);
const d = Number(dS);
const stills = new Set(stillsS.split(',').filter(Boolean).map(Number));
if (stills.size) mkdirSync(out, { recursive: true });
const p = player('runs/lead0.fm2');
const rows = p.pads.slice();
const m = p.m;
m.nes.beforeVblank = () => {
  p.st.frame++;
};
const ppu = m.ppu as unknown as { scanline(l: number): void };
const scan = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  // the movie frame whose line 241 comes next is st.frame + 1 (lines 241-261) or st.frame (0-240)
  if (line === X) {
    const f = line >= 241 ? p.st.frame + 1 : p.st.frame;
    m.nes.buttons = rows[f + d] ?? 0;
  }
  scan(line);
};
let c0 = 0;
const deaths: number[] = [];
const step = () => m.nes.runFrame();
while (p.st.frame < Number(untilS)) {
  step();
  const f = p.st.frame;
  const v = m.ram[0xc0];
  if (v === 0x0f && c0 !== 0x0f) deaths.push(f);
  c0 = v;
  if (stills.has(f)) still(m, `${out}/f-${String(f).padStart(5, '0')}.png`);
}
console.log(`X ${X} d ${d}: deaths ${deaths.join(' ')}  $a8=${m.ram[0xa8]} $a2=${m.ram[0xa2].toString(16)}`);
