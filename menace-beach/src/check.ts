/**
 * Each area's map (`maps.ts`) against the game, frame by frame: the area is entered as the game
 * enters it (`visit-worlds.ts`: the area index set before the script moves it on), every object but
 * the hero freed, and the camera driven right from RAM (`camera.ts`) to the list's end. On every
 * frame, the background the PPU drew (`ppu.background`, no sprites) on the playfield's lines is
 * compared with the map where that line's scroll says it is: map x = the line's plane x + 512 × k,
 * k followed from the camera `$03EF:$03EE`; map y = the line's plane y − 240 (rows 0-23).
 * Two points near each 8×8 tile's corners are sampled (the nes-level-maps skill's rule).
 *   node --experimental-strip-types --no-warnings src/check.ts [areas] [speed hex, fc]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Camera } from './camera.ts';
import { listAt } from './level.ts';
import { loadState, saveState } from './machine.ts';
import { areaList, WORLDS } from './maps.ts';
import { drawList, type Look } from './render.ts';
import { Run } from './run.ts';

const [areasText, speedText = 'fc'] = process.argv.slice(2);
const areas = areasText ? areasText.split(',').map(Number) : WORLDS.map((w) => w.area);
const looks = new Map<number, Look>(
  (JSON.parse(readFileSync(join('out/levels', 'areas.json'), 'utf8')) as { area: number; look: Look }[]).map((a) => [a.area, a.look])
);
const run = new Run();
run.to(2200);
const base = saveState(run.m);
const cam = new Camera(run.m);
const m = run.m;
const ppu = m.ppu as unknown as { background: Uint32Array };
const UNDRAWN = 0xff000000;

for (const area of areas) {
  const map = drawList(listAt(areaList(area) - 2), looks.get(area)!);
  loadState(m, base);
  run.frame = 2200;
  m.ram[0x01] = area - 1;
  m.ram[0x02] = 2 * (area - 1);
  cam.speed = null;
  cam.freeze = false;
  for (let i = 0; i < 2000 && m.ram[0x01] === area - 1; i++) {
    run.pads[run.frame + 1] = i % 40 < 2 ? 1 : 0;
    run.to(run.frame + 1);
  }
  for (let i = 0; i < 120; i++) {
    run.pads[run.frame + 1] = 0;
    run.to(run.frame + 1);
  }
  cam.speed = parseInt(speedText, 16);
  cam.freeze = true;
  const backdrop = NES_RGB[looks.get(area)!.palette[0] & 0x3f];
  /** The differing points by map row (0-23). */
  const badRows = new Array(24).fill(0);
  let frames = 0;
  let badFrames = 0;
  let samples = 0;
  let bad = 0;
  let firstBad = '';
  let lastCamera = -1;
  let stopped = 0;
  // The playfield's lines: those whose plane y is in the map's 0-191 and that sit under the split.
  while (frames < 4000) {
    run.pads[run.frame + 1] = 0;
    // The PPU writes its background buffer for opaque pixels only: marked first, a pixel still
    // marked after the frame is the backdrop.
    ppu.background.fill(UNDRAWN);
    // The palette the frame starts with: the game turns the water's entries over in its NMI, after
    // the picture, so a frame is drawn with this one or (if the NMI came first) the one after it.
    const before = (m.ppu as unknown as { palette: Uint8Array }).palette.slice(0, 16);
    run.to(run.frame + 1);
    for (let i = 0; i < ppu.background.length; i++) if (ppu.background[i] === UNDRAWN) ppu.background[i] = backdrop;
    cam.afterFrame();
    frames++;
    const camera = cam.x;
    stopped = camera === lastCamera ? stopped + 1 : 0;
    lastCamera = camera;
    if (stopped > 30 || camera + 256 >= map.width) break;
    let frameBad = 0;
    const palette = (m.ppu as unknown as { palette: Uint8Array }).palette;
    for (let line = 40; line < 232; line++) {
      // The playfield is drawn from the plane's lower half (y 240-431, nametable rows 0-23 under
      // vertical mirroring); the status bar above it from the upper (`line-scroll.ts 700`).
      const py = m.lineY[line] - 240;
      if (py < 0 || py >= map.height) continue;
      const px = m.lineX[line];
      // The page the line's plane x is on: the one that puts it nearest the camera's x.
      const k = Math.round((camera - px) / 512);
      for (let sx = 8; sx < 248; sx += 8) {
        if ((line & 7) !== 1 && (line & 7) !== 6) continue;
        for (const dx of [1, 6]) {
          const x = sx + dx;
          const mx = px + 512 * k + x;
          if (mx < 0 || mx >= map.width) continue;
          samples++;
          // The map's palette entry coloured with the palette the frame was drawn with: water and lava
          // turn their entries over every few frames (`palette-cycle.ts`). RGB only: NES_RGB marks the
          // other blacks ($0D-$0F…) with bit 24.
          const entry = map.entries[py * map.width + mx];
          const game = ppu.background[line * 256 + x];
          const after = NES_RGB[palette[entry] & 0x3f];
          const start = NES_RGB[before[entry] & 0x3f];
          if (((game ^ after) & 0xffffff) !== 0 && ((game ^ start) & 0xffffff) !== 0) {
            bad++;
            frameBad++;
            badRows[py >> 3]++;
            if (!firstBad) {
              firstBad = `frame ${run.frame} line ${line} x ${x} camera ${camera} plane ${px},${py} k ${k}: game ${ppu.background[line * 256 + x].toString(16)} map ${map.pixels[py * map.width + mx].toString(16)}`;
            }
          }
        }
      }
    }
    if (frameBad) badFrames++;
    // `SHOW=<frames into the sweep>`: that frame's background, the map under it and the
    // differences, in a row, to out/levels/check-<area>.png.
    if (process.env.SHOW && frames === Number(process.env.SHOW)) {
      const out = new Uint32Array(256 * 3 * 192);
      for (let line = 40; line < 232; line++) {
        const py = m.lineY[line] - 240;
        if (py < 0 || py >= map.height) continue;
        const k = Math.round((camera - m.lineX[line]) / 512);
        for (let x = 0; x < 256; x++) {
          const mx = m.lineX[line] + 512 * k + x;
          const theirs = ppu.background[line * 256 + x];
          const ours = mx >= 0 && mx < map.width ? map.pixels[py * map.width + mx] : 0;
          out[py * 768 + x] = theirs;
          out[py * 768 + 256 + x] = ours;
          out[py * 768 + 512 + x] = theirs === ours ? 0x202020 : 0xff2020;
        }
      }
      const { encodePng } = await import('../libs/nes/src/png.ts');
      const { writeFileSync } = await import('node:fs');
      writeFileSync(`out/levels/check-${area}.png`, encodePng(out, 768, 192, 1));
    }
  }
  console.log(
    `area ${area}: ${frames} frames to camera ${cam.x} of ${map.width - 256}; ${samples} points, ${bad} differ on ${badFrames} frames${firstBad ? `; first: ${firstBad}` : ''}`
  );
  if (bad) console.log(`  by row: ${badRows.map((n, r) => (n ? `${r}:${n}` : '')).filter(Boolean).join(' ')}`);
}
