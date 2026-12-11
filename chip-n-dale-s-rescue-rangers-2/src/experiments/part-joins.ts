/**
 * Where Chip comes into each part of the run and where he goes out of it, on its grid, and where the
 * camera jumps inside a part (not a scroll) — from the FCEUX capture, while the game plays (`$40` =
 * 4), the part being the last header `$D903` loaded and the stage `$72` then. Chip's place on the
 * grid = the camera + his slot's screen place (`$0320:$0314` across, `$0308:$02FC` down, both
 * signed; STATUS §6); a slot let go reads 0, 0, so the last place before that is where he went out.
 *   node --experimental-strip-types --no-warnings src/experiments/part-joins.ts
 *   → runs/part-joins.txt (printed) and out/levels/exits.json (src/compose.ts lays the parts by it)
 */
import { writeFileSync } from 'node:fs';
import { readCapture } from '../capture.ts';
import { headerLoads, isPlayArea } from '../looks.ts';

const loads = headerLoads();
const hex = (n: number) => '$' + n.toString(16);
const s16 = (v: number) => (v << 16) >> 16;
interface Part { header: number; stage: number; frame: number; first?: number[]; last?: number[]; jumps: string[] }
const parts: Part[] = [];
let li = -1;
let prev: { x: number; y: number } | null = null;
for (const c of readCapture()) {
  while (li + 1 < loads.length && loads[li + 1].frame <= c.frame) {
    li++;
    prev = null;
    if (isPlayArea(loads[li].header)) parts.push({ header: loads[li].header, stage: -1, frame: loads[li].frame, jumps: [] });
  }
  if (li < 0 || c.ram[0x40] !== 4 || !isPlayArea(loads[li].header)) continue;
  const p = parts[parts.length - 1];
  const r = c.ram;
  if (p.stage < 0) p.stage = r[0x72];
  const cx = r[0x13] * 256 + r[0x10];
  const cy = r[0x19] * 240 + r[0x16];
  const sx = s16((r[0x320] << 8) | r[0x314]);
  const sy = s16((r[0x308] << 8) | r[0x2fc]);
  if (sx || sy) {
    if (!p.first) p.first = [c.frame, cx + sx, cy + sy];
    p.last = [c.frame, cx + sx, cy + sy];
  }
  if (prev && (Math.abs(cx - prev.x) > 48 || Math.abs(cy - prev.y) > 48)) p.jumps.push(`f${c.frame} cam ${prev.x},${prev.y} → ${cx},${cy} chip ${cx + sx},${cy + sy}`);
  prev = { x: cx, y: cy };
}
const cell = (x: number, y: number) => `${Math.floor(x / 256)},${Math.floor(y / 240)}`;
const exits: Record<string, { in: number[]; out: number[]; frames: number[] }> = {};
for (const p of parts) {
  const [f0, x0, y0] = p.first!;
  const [f1, x1, y1] = p.last!;
  console.log(`stage ${p.stage + 1} ${hex(p.header)} @${p.frame}: in f${f0} chip ${x0},${y0} (cell ${cell(x0, y0)}) — out f${f1} chip ${x1},${y1} (cell ${cell(x1, y1)}, ${x1 - Math.floor(x1 / 256) * 256},${y1 - Math.floor(y1 / 240) * 240} in it)`);
  for (const j of p.jumps) console.log('   jump ' + j);
  exits[`${p.stage + 1}:${p.header.toString(16)}`] = { in: [x0, y0], out: [x1, y1], frames: [f0, f1] };
}
writeFileSync('out/levels/exits.json', JSON.stringify(exits, null, 1) + '\n');
