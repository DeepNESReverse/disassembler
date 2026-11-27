// For a few frames: each nametable row against the field rows of the pages of its parity (odd
// pages in $2000, even in $2800), the columns as check.ts maps them — which page each row holds.
//   node --experimental-strip-types --no-warnings src/experiments/align.ts
import { Run } from '../run.ts';
import { COLS, field, PAGES, ROWS } from '../level.ts';
const { tiles } = field();
const run = new Run();
for (const f of [1000, 3000, 6000]) {
  run.to(f);
  const s = run.m.ppu.snapshot();
  const m = run.m;
  const left = m.ram[0x17];
  console.log('frame', f, '$16', m.ram[0x16], 'lineY0', m.lineY[0], 'lineY239', m.lineY[239]);
  for (const [nt, parity] of [[0, 1], [0x800, 0]]) {
    const holds: string[] = [];
    for (let r = 0; r < 30; r++) {
      const ok: number[] = [];
      for (let p = parity; p < PAGES; p += 2) {
        const y = (PAGES - 1 - p) * ROWS + r;
        let same = 0;
        for (let n = 0; n < 32; n++) if (s.nametables[nt + r * 32 + n] === tiles[y * COLS + ((n + 16 - left) & 31) + left]) same++;
        if (same === 32) ok.push(p);
      }
      holds.push(ok.join('/') || '-');
    }
    console.log(`  ${nt ? '$2800' : '$2000'}: ${holds.join(' ')}`);
  }
}
