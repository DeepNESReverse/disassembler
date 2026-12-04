/**
 * Every stage section entered as the game enters one, then checked against its map (level.ts) with
 * the camera driven right from RAM, for the stages the TAS never plays (STATUS §5).
 *
 * From movie frame 11 400 of the run (big mode 1 ending), when the game takes the next stage's
 * number (`$C1F0`) and loads it (`$E252`), the record pointer `$4B/$4C` is set to the stage's record; after the record's bytes are
 * copied (`$E255`) the section `$17` is set. In play (`$0511` = 2) the lives are held, the hero is
 * held left of the screen's middle and high (`$EE`, `$EF` = `$40`: the game's own camera stays and
 * he never falls into a pit), the column
 * builder's side is held to the way the camera goes (`$07A9`), and the camera `$16:$15` is moved
 * `STEP` px a frame (1) from the section's start left to 0, then right to its end; on each frame the field's tiles and palettes are compared with the map,
 * as check.ts does. With 2 px a frame and the hero free, the game's camera moved too and the
 * builder missed columns: stages 2 and 8, proven by the run, then differed in 2 % of tiles; as
 * here, in none.
 *   node --experimental-strip-types --no-warnings src/experiments/visit-stages.ts [stage hex …]
 */
import { Run } from '../run.ts';
import { saveState, loadState } from '../machine.ts';
import { decodeMap, walk, ROWS } from '../level.ts';

const want = new Set(process.argv.slice(2).map((h) => parseInt(h, 16)));
const run = new Run();
const m = run.m;
run.to(11400);
const base = saveState(m);
const baseFrame = run.frame;
const original = [...run.pads];
const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number };
const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);
let target = -1;
let section = 0;
m.hooks.exec = (pc) => {
  // `$C1F0` takes the stage number `$000D` from the record (byte 11), `$E252` loads the rest.
  if ((pc === 0xc1f0 || pc === 0xe252) && target >= 0) {
    m.ram[0x4b] = target & 255;
    m.ram[0x4c] = target >> 8;
  }
  if (pc === 0xe255 && target >= 0) m.ram[0x17] = section;
};
const STEP = Number(process.env.STEP ?? 1);
const hx = (n: number) => n.toString(16).toUpperCase();
for (const s of walk().stages) {
  if (want.size ? !want.has(s.number) : false) continue;
  for (let k = 0; k < s.sections.length; k++) {
    loadState(m, base);
    run.frame = baseFrame;
    (run.pads as number[]).splice(0, run.pads.length, ...original);
    target = s.record;
    section = k;
    const map = decodeMap(s, k);
    // Into the stage: until play starts on it.
    let guard = 0;
    const pads = run.pads as number[];
    while (!(m.ram[0x511] === 2 && m.ram[0x0d] === s.number) && guard++ < 3000) {
      run.to(run.frame + 1);
      if (process.env.WATCH && guard % 50 === 0) console.log(`  f${run.frame} 0511=${m.ram[0x511]} 0D=${hx(m.ram[0x0d])} 17=${m.ram[0x17]} 4B=${hx(m.ram[0x4b] | (m.ram[0x4c] << 8))} lives ${m.ram[0x504]}`);
    }
    for (let f = run.frame + 1; f < run.frame + 4100; f++) pads[f] = 0;
    if (guard >= 3000) {
      console.log(`stage ${hx(s.number)} section ${k}: never reached play`);
      continue;
    }
    // The camera from the section's start to its end, 2 px a frame, then 60 frames held there.
    let frames = 0, tiles = 0, bad = 0, firstBad = '';
    const covered = new Set<number>();
    const startX = m.ram[0x15] | (m.ram[0x16] << 8);
    const endX = s.width - 256;
    // Left from the start to 0 (the builder drawing on the left), then right to the end.
    const path: number[] = [];
    for (let x = startX; x > 0; x -= STEP) path.push(Math.max(0, x - STEP));
    for (let x = 0; x < endX; x += STEP) path.push(Math.min(endX, x + STEP));
    for (let i = 0; i < 60; i++) path.push(endX);
    for (let n = 0; n < path.length; n++) {
      const camX = path[n];
      const left = n > 0 && camX < path[n - 1];
      m.ram[0x504] = 4;
      m.ram[0x7a9] = left ? 1 : 0; // the side the column builder draws ahead on (`$C7B4`)
      m.ram[0xee] = 0x40; // the hero held left of the screen's middle: the game's own camera stays
      m.ram[0xef] = 0x40; // and high on the screen: he never falls into a pit
      m.ram[0x15] = camX & 255;
      m.ram[0x16] = camX >> 8;
      run.to(run.frame + 1);
      if (m.ram[0x511] !== 2 || m.ram[0x0d] !== s.number || m.ram[0x17] !== k || !(m.lineMask[120] & 0x08)) continue;
      if (n < 8) continue; // the camera poke shows a few frames later
      frames++;
      const cx = m.ram[0x15] | (m.ram[0x16] << 8);
      for (let line = 32; line + 8 <= 240; line += 8) {
        const row = (m.lineY[line] % 240) >> 3;
        if (m.lineY[line] % 8 || row < 4 || row >= 4 + ROWS) continue;
        const wx = cx + near(m.lineX[line] - cx, 512);
        for (let tx = Math.ceil(wx / 8); tx * 8 - wx + 8 <= 256; tx++) {
          const sx = tx * 8 - wx;
          if (sx < 8 || tx >= map.w) continue;
          const px = (m.lineX[line] + sx) & 511;
          const nt = ppu.bank(px >> 8);
          const col = (px & 255) >> 3;
          const tile = ppu.vram[nt + row * 32 + col];
          const attr = ppu.vram[nt + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
          const pal = (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
          const ty = row - 4;
          tiles++;
          covered.add(tx);
          if (tile === map.tiles[ty * map.w + tx] && pal === map.pal[(ty >> 1) * (map.w / 2) + (tx >> 1)]) continue;
          bad++;
          if (process.env.TRACE) console.log(`f${run.frame} n${n} cam ${cx} line ${line} sx ${sx} (${tx},${ty}) shows ${hx(tile)}/${pal} map ${hx(map.tiles[ty * map.w + tx])}/${map.pal[(ty >> 1) * (map.w / 2) + (tx >> 1)]}`);
          if (!firstBad) firstBad = `f${run.frame} (${tx},${ty}) shows ${hx(tile)}/${pal} map ${hx(map.tiles[ty * map.w + tx])}`;
        }
      }
    }
    const missing = Array.from({ length: map.w - 1 }, (_, i) => i + 1).filter((tx) => !covered.has(tx));
    console.log(`stage ${hx(s.number)} section ${k}: ${frames} frames, ${covered.size} of ${map.w - 1} tile columns seen (from the second)${missing.length ? ` (not ${missing.join(', ')})` : ''}; ${bad} of ${tiles} tiles differ${firstBad ? ` (${firstBad})` : ''}`);
  }
}
