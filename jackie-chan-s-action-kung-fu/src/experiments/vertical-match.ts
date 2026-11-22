/**
 * The vertical areas against the game (STATUS §5): on every `step`-th frame of the run in one, the
 * picture's 20 tile rows (lines 0-159) are searched for in the decoded map (level.ts, row by row,
 * 8 blocks a row): the best world y and how many of the 640 tiles match there. The camera (`$7B:$63`)
 * is printed beside it: the best y is `$7B·256 + scroll y`, + 16 when the scroll is in the page's
 * lower part (the 256-px page folded into the 240-row nametable).
 *   node --experimental-strip-types --no-warnings src/experiments/vertical-match.ts [step]
 */
import { decodeMap, header, ENTRIES, type Header } from '../level.ts';
import { runNear } from '../state-cache.ts';

const step = Number(process.argv[2] ?? 4);
const heads: Header[] = [];
for (let e = 0; e < ENTRIES; e++) {
  const h = header(e);
  if (h.at >= 0x8000 && h.vertical) heads.push(h);
}
const run = runNear(40);
const m = run.m;
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
const stats = new Map<number, { frames: number; full: number; over90: number; worst: number }>();
for (let f = 41; f < run.pads.length; f += step) {
  run.to(f);
  const at = m.ram[0x75] | (m.ram[0x76] << 8);
  const h = heads.find((x) => x.bank === m.ram[0x87] && x.at === at);
  if (!h || (m.lineMask[100] & 0x08) === 0) continue;
  const map = decodeMap(h, h.lastPage + 1, true);
  const shown = (line: number) => {
    const py = m.lineY[line] % 480;
    const b = ppu.bank(py >= 240 ? 2 : 0);
    const row = (py % 240) >> 3;
    return ppu.vram.subarray(b + row * 32, b + row * 32 + 32);
  };
  const first = (8 - (m.lineY[0] & 7)) % 8;
  const rows = Array.from({ length: 20 }, (_, k) => shown(first + k * 8));
  let best = 0;
  for (let ty = 0; ty + 20 <= map.h; ty++) {
    let ok = 0;
    for (let k = 0; k < 20; k++) for (let x = 0; x < 32; x++) if (rows[k][x] === map.tiles[(ty + k) * 32 + x]) ok++;
    best = Math.max(best, ok);
  }
  const s = stats.get(h.entry) ?? { frames: 0, full: 0, over90: 0, worst: 640 };
  s.frames++;
  if (best === 640) s.full++;
  if (best >= 576) s.over90++;
  s.worst = Math.min(s.worst, best);
  stats.set(h.entry, s);
}
for (const [e, s] of [...stats].sort((a, b) => a[0] - b[0]))
  console.log(`entry ${e.toString(16)}: ${s.frames} frames, ${s.full} with all 640 tiles found in the map, ${s.over90} with ≥ 90 %, worst ${s.worst}`);
