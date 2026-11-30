/**
 * Every object the game makes in every area, as it makes them (STATUS §7): the area entered as
 * check.ts enters it, the hero kept alive and left where he stands, the camera driven right from
 * RAM (`camera.ts`) to the list's end, the objects alive. On every frame, each slot 1-15:
 *
 * - its kind `$04D0,X` ($FF free) — given by the script that makes it (`$D8AC LDA $2A / STA
 *   $04D0,X`): there is no table of where things stand, the scripts place them;
 * - its place: the drawer is called with the slot's screen x and y (`$D6D5`: `$0570,X` → X,
 *   `$0580,X` → Y, `JSR $8886`); on the map, x = the camera + screen x, y = screen y − 40 (the
 *   playfield's first line, `line-scroll.ts`);
 * - its sprites: the sprite-page bytes written while the drawer runs for it (`$8886` entered with
 *   `$10` = the slot, left at `$D6E2`).
 *
 * A slot whose kind changes from $FF (or to another kind) is an object made: its kind, the frame,
 * its first place. For each area and kind, the picture of the first frame it stands wholly in view
 * is kept (`out/levels/kinds-raw/<area>-<kind>.png`, its sprites as the PPU would draw them).
 * Out: `out/levels/objects.json`.
 *   node --experimental-strip-types --no-warnings src/objects.ts [areas] [speed hex, fe]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Camera } from './camera.ts';
import { chr } from './level.ts';
import { loadState, saveState } from './machine.ts';
import { WORLDS } from './maps.ts';
import { Run } from './run.ts';

export const KIND = 0x4d0;
export const SCREEN_X = 0x570;
export const SCREEN_Y = 0x580;
/** The playfield's first screen line (its plane y 240, `line-scroll.ts 700`). */
export const PLAYFIELD_TOP = 38;

export interface Made {
  area: number;
  kind: number;
  slot: number;
  frame: number;
  /** On the area's map, from the drawer's place (the camera + screen x; screen y − the top). */
  x: number;
  y: number;
}

const [areasText, speedText = 'fe'] = process.argv.slice(2);
const areas = areasText ? areasText.split(',').map(Number) : WORLDS.filter((w) => w.name.startsWith('World')).map((w) => w.area);
const OUT = 'out/levels';
mkdirSync(join(OUT, 'kinds-raw'), { recursive: true });

const run = new Run();
const m = run.m;

/** The sprite-page entry (0-63) each slot wrote this frame, by the drawer's calls. */
let owner = new Int8Array(64).fill(-1);
let drawing = -1;
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  exec?.(pc);
  if (pc === 0x8886) drawing = m.ram[0x10];
  else if (pc === 0xd6e2) drawing = -1;
};
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (drawing >= 0 && a >= 0x200 && a < 0x300) owner[(a - 0x200) >> 2] = drawing;
};

/** A slot's sprites drawn alone, cropped to them: null if none or not wholly in view. */
function picture(slot: number): { pixels: Uint32Array; w: number; h: number } | null {
  const ppu = m.ppu as unknown as { palette: Uint8Array; ctrl: number };
  const tall = (ppu.ctrl & 0x20) !== 0;
  const height = tall ? 16 : 8;
  const sprites: number[] = [];
  for (let k = 0; k < 64; k++) if (owner[k] === slot && m.ram[0x200 + k * 4] < 0xef) sprites.push(k);
  if (!sprites.length) return null;
  const xs = sprites.map((k) => m.ram[0x203 + k * 4]);
  const ys = sprites.map((k) => m.ram[0x200 + k * 4] + 1);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const x1 = Math.max(...xs) + 8, y1 = Math.max(...ys) + height;
  if (x0 < 8 || x1 > 248 || y0 < PLAYFIELD_TOP || y1 > 232) return null;
  const w = x1 - x0, h = y1 - y0;
  const pixels = new Uint32Array(w * h).fill(0xff000000);
  const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
  const ppuLines = m.ppu as unknown as { chrLines?: number[][] };
  for (const k of [...sprites].reverse()) {
    const tile = m.ram[0x201 + k * 4], attr = m.ram[0x202 + k * 4];
    const sx = m.ram[0x203 + k * 4] - x0, sy = m.ram[0x200 + k * 4] + 1 - y0;
    for (let r = 0; r < height; r++) {
      const row = attr & 0x80 ? height - 1 - r : r;
      let address: number;
      if (tall) address = ((tile & 1) << 12) | ((tile & 0xfe) << 4) | (row >= 8 ? 16 : 0) | (row & 7);
      else address = ((ppu.ctrl & 0x08) << 9) | (tile << 4) | row;
      // Through the CHR banks of the line the sprite row is drawn on: the status bar above the
      // split has its own (`chrLines`, eight 1 KB slots a line).
      const line = Math.min(239, m.ram[0x200 + k * 4] + 1 + r);
      const slots = ppuLines.chrLines?.[line];
      const at = (a: number) => (slots ? slots[a >> 10] + (a & 0x3ff) : mapper.chrAt(a));
      const lo = chr[at(address)], hi = chr[at(address + 8)];
      for (let j = 0; j < 8; j++) {
        const bit = attr & 0x40 ? j : 7 - j;
        const c = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (c) pixels[(sy + r) * w + sx + j] = NES_RGB[ppu.palette[16 + (attr & 3) * 4 + c] & 0x3f] & 0xffffff;
      }
    }
  }
  return { pixels, w, h };
}

/**
 * `--tas a:b`: the TAS itself (worlds 1-3), movie frames a to b, as it plays — the objects the hero
 * fights, which the sweep leaves standing off to the side: a picture of each kind not yet pictured
 * (`out/levels/kinds-raw/tas-<kind>.png`, the world from `$0044`), and nothing else.
 */
if (process.argv.includes('--tas')) {
  const [a, b] = process.argv[process.argv.indexOf('--tas') + 1].split(':').map(Number);
  run.to(a);
  const pictured = new Set<number>();
  while (run.frame < b) {
    owner = new Int8Array(64).fill(-1);
    run.to(run.frame + 1);
    for (let s = 0; s < 16; s++) {
      const kind = m.ram[KIND + s];
      if (kind === 0xff || pictured.has(kind)) continue;
      const p = picture(s);
      if (!p) continue;
      pictured.add(kind);
      writeFileSync(join(OUT, 'kinds-raw', `tas-${kind.toString(16).padStart(2, '0')}.png`), encodePng(p.pixels, p.w, p.h, 1));
      console.log(`kind $${kind.toString(16)}: frame ${run.frame}, slot ${s}, world ${m.ram[0x44] + 1}`);
    }
  }
  process.exit(0);
}

run.to(2200);
const base = saveState(m);
const cam = new Camera(m);
const made: Made[] = [];
for (const area of areas) {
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
  cam.speed = parseInt(speedText, 16);
  const last = new Int16Array(16).fill(0xff);
  const pictured = new Set<number>();
  let still = 0;
  let lastCamera = -1;
  for (let f = 0; f < 6000; f++) {
    owner = new Int8Array(64).fill(-1);
    run.pads[run.frame + 1] = 0;
    run.to(run.frame + 1);
    const camera = cam.x;
    still = camera === lastCamera ? still + 1 : 0;
    lastCamera = camera;
    if (still > 120) break;
    for (let s = 1; s < 16; s++) {
      const kind = m.ram[KIND + s];
      if (kind !== 0xff && kind !== last[s]) {
        made.push({ area, kind, slot: s, frame: run.frame, x: camera + m.ram[SCREEN_X + s], y: m.ram[SCREEN_Y + s] - PLAYFIELD_TOP });
      }
      last[s] = kind;
      if (kind !== 0xff && !pictured.has(kind)) {
        const p = picture(s);
        if (p) {
          pictured.add(kind);
          const name = `${String(area).padStart(2, '0')}-${kind.toString(16).padStart(2, '0')}.png`;
          writeFileSync(join(OUT, 'kinds-raw', name), encodePng(p.pixels, p.w, p.h, 1));
        }
      }
    }
  }
  const kinds = [...new Set(made.filter((o) => o.area === area).map((o) => o.kind))];
  console.log(`area ${area}: camera ${cam.x}, ${made.filter((o) => o.area === area).length} made, kinds ${kinds.map((k) => k.toString(16)).join(' ')}; pictured ${pictured.size}`);
}
writeFileSync(join(OUT, 'objects.json'), JSON.stringify(made));
