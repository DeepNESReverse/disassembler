// Where the player is (STATUS §11): the candidate cells against the sprites on screen, and the
// scroll each line was drawn with (the status bar's split).
//   node --experimental-strip-types --no-warnings src/experiments/hero-cells.ts 1000 5000 20000
import { Run } from '../run.ts';

const run = new Run();
for (const f of process.argv.slice(2).map(Number).sort((a, b) => a - b)) {
  run.to(f);
  const m = run.m;
  const r = m.ram;
  const cam = r[0x71a] * 256 + r[0x71c];
  const x = r[0x6d] * 256 + r[0x86];
  const oam = [...Array(64).keys()]
    .map((k) => [m.ppu.oam?.[k * 4] ?? r[0x200 + k * 4], r[0x200 + k * 4 + 1], r[0x200 + k * 4 + 3]])
    .filter(([y]) => y < 0xef);
  const lines = [0, 16, 28, 30, 31, 32, 33, 34, 40, 120].map((l) => `${l}:${m.lineX[l]}`).join(' ');
  console.log(`frame ${f}: camera ${cam}  $6D:$86 ${x} (screen ${x - cam})  $CE ${r[0xce]} $B5 ${r[0xb5]}  $3AD ${r[0x3ad]} $3B8 ${r[0x3b8]}`);
  console.log(`  lines ${lines}`);
  console.log(`  sprites ${oam.slice(0, 8).map(([y, t, sx]) => `${sx},${y}:${t.toString(16)}`).join(' ')}`);
}
