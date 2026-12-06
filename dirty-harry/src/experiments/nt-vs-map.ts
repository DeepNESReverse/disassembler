/**
 * The nametables after frame f against the decoded map: for each nametable row, which map row
 * (and column shift) its tiles match best — the field's place in the plane.
 *   node --experimental-strip-types --no-warnings src/experiments/nt-vs-map.ts <frame>
 */
import { Run } from '../../libs/kit/src/run.ts';
import { mapPointer, stripBank } from '../level.ts';
import { tilesOf } from '../render.ts';

const f = Number(process.argv[2]);
const run = new Run();
run.to(f);
const r = run.m.ram;
const ca = r[0xca], part = r[0x526];
const t = tilesOf(mapPointer(ca, part), stripBank(ca, (r[0x61d] | r[0x61e]) !== 0), 0, 1100);
const ppu = run.m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
const cam = r[6] | (r[7] << 8);
console.log(`frame ${f}: cam ${cam} e6 ${r[0xe6]} level ${ca} part ${part}`);
for (let row = 0; row < 30; row++) {
  let best = [-1, -1, 0];
  for (let my = 0; my < 28; my++)
    for (let mx0 = 0; mx0 < 200; mx0 += 1) {
      let ok = 0;
      for (let x = 0; x < 32; x++) {
        const nt = 1;
        if (ppu.vram[ppu.bank(nt) + row * 32 + (x & 31)] === t.tiles[my * t.w + mx0 + x]) ok++;
      }
      if (ok > best[2]) best = [my, mx0, ok];
    }
  console.log(`nt row ${row}: map row ${best[0]} col ${best[1]} ${best[2]}/32`);
}
