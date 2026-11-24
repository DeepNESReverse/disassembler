/**
 * How the game shows a vertical piece (STATUS §5, the fold's debt): a 256-px page of the layout
 * (32 tile rows) in a 240-line nametable page (30 rows). Model: the field's line l lies at world
 * y = `$7B`·240 + `$63` + 1 + l (`$63` runs 0-239), world row w = y >> 3 shows the layout's row
 * floor(w / 30)·32 + k + w mod 30 — each page shows 30 of its 32 rows from row k on, the two left
 * (k − 2, k − 1 of the next page) are never on screen. Per vertical piece, on up to 24 frames of the
 * run spread over its stays (out/levels/take-places.json), the share of the field's tiles that match
 * for each k; the best k and how well it matches.
 *
 *   node --experimental-strip-types src/experiments/vertical-fold.ts
 */
import { readFileSync } from 'node:fs';
import { Run } from '../run.ts';
import { decodeMap, pieces } from '../level.ts';

const places = JSON.parse(readFileSync('out/levels/take-places.json', 'utf8')) as { runs: [number, string | null][] };
const run = new Run();
const m = run.m as unknown as { ram: Uint8Array; lineX: number[]; lineY: number[]; ppu: { vram: Uint8Array; bank(n: number): number } };
const want = new Map<number, string>();
for (const p of pieces().filter((q) => q.h.vertical)) {
  const frames: number[] = [];
  places.runs.forEach(([f, id], i) => {
    if (id !== p.id) return;
    const end = places.runs[i + 1]?.[0] ?? f + 1;
    for (let g = f + 20; g < end - 5; g += 60) frames.push(g);
  });
  const pick = frames.filter((_, i) => i % Math.max(1, Math.ceil(frames.length / 24)) === 0);
  for (const f of pick) want.set(f, p.id);
}
const score = new Map<string, number[][]>();
const all = pieces();
for (const f of [...want.keys()].sort((a, b) => a - b)) {
  run.to(f);
  const id = want.get(f)!;
  const p = all.find((q) => q.id === id)!;
  const zn = decodeMap(p.h, p.h.lastPage + 1, true);
  const r = m.ram;
  const per = Array.from({ length: 32 }, () => [0, 0]);
  for (let l = 4; l < 192; l += 8) {
    const y = r[0x7b] * 240 + r[0x63] + 1 + l;
    const w = y >> 3;
    const py = m.lineY[l] % 480;
    const nt = py >= 240 ? 2 : 0;
    for (let k = 0; k < 32; k++) {
      const d = Math.floor(w / 30) * 32 + k + (w % 30);
      if (d < 0 || d >= zn.h) continue;
      for (let tx = 0; tx < 32; tx++) {
        per[k][1]++;
        if (m.ppu.vram[m.ppu.bank(nt) + ((py % 240) >> 3) * 32 + tx] === zn.tiles[d * 32 + tx]) per[k][0]++;
      }
    }
  }
  if (!score.has(id)) score.set(id, []);
  score.get(id)!.push(per.map(([a, b]) => (b ? a / b : 0)));
}
for (const [id, list] of score) {
  const mean = Array.from({ length: 32 }, (_, k) => list.reduce((s, v) => s + v[k], 0) / list.length);
  const best = mean.indexOf(Math.max(...mean));
  const byFrame = list.map((v) => v.indexOf(Math.max(...v)));
  console.log(`${id}: ${list.length} frames, best k ${best} (${(mean[best] * 100).toFixed(1)} %), k 0: ${(mean[0] * 100).toFixed(1)} %; per frame ${byFrame.join(' ')}`);
}
