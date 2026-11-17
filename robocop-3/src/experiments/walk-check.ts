/**
 * The faster walk against the maps (STATUS §12): from a run frame, a walk set on (src/hack-sets.ts)
 * and Right or Left held, every frame's field compared with the decoded map tile by tile — the check
 * of src/take-pack.ts (§5, §11): the camera as the NMI writes the scroll, each tile wholly in view at
 * two points near its corners, through each line's own scroll. Does the game draw the map's new
 * columns in time when the camera goes 2 or 3 px a frame?
 *   node --experimental-strip-types --no-warnings src/experiments/walk-check.ts <frame> <frames> <set> [left]
 */
import { gameGenie } from '../game-genie.ts';
import { SETS } from '../hack-sets.ts';
import { ROWS, hasEntry, ntX, tileAt, type MapData } from '../level.ts';
import { mapOf } from '../render.ts';
import { Run } from '../run.ts';
import { FIELD_TOP } from '../take-pack-layout.ts';

const [from, n] = process.argv.slice(2, 4).map(Number);
const set = SETS[process.argv[4]] ?? {};
const pad = process.argv[5] === 'left' ? 64 : 128;
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };
const nt = new Uint8Array(0x1000);
let nmi = { x: 0, id: '' };
let scrolled = false;
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a === 0x2005 && !scrolled && m.nes.line >= 241) {
    scrolled = true;
    const r = m.ram;
    nmi = { x: ((r[0x84] << 8) | r[0x77]) - r[0x15], id: `l${r[0x03] + 1}a${r[0x1b]}` };
  }
};
let cam = { x: 0, id: '' };
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  if (line === 0) {
    cam = nmi;
    scrolled = false;
  }
  scanline(line);
  if (line === 100) for (let k = 0; k < 4; k++) nt.set(ppu.vram.subarray(ppu.bank(k), ppu.bank(k) + 0x400), k * 0x400);
};

function shownAt(sx: number, sy: number) {
  const px = (m.lineX[sy] + sx) & 511;
  const py = m.lineY[sy] % 480;
  const base = ((px >> 8) | (py >= 240 ? 2 : 0)) * 0x400;
  const col = (px & 255) >> 3;
  const row = (py % 240) >> 3;
  const attr = nt[base + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
  return { tile: nt[base + row * 32 + col], palette: (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3 };
}

run.to(from);
if (set.codes) gameGenie(m, set.codes);
const maps = new Map<string, MapData>();
let frames = 0;
let tiles = 0;
let apart = 0;
let off = 0;
let gone = 0;
/** The camera x of the frames with tiles apart, and of those with the camera off. */
const apartAt: number[] = [];
const offAt: number[] = [];
for (let f = from + 1; f <= from + n; f++) {
  for (const [a, v] of set.ram ?? []) m.ram[a] = v;
  run.pads[f] = pad;
  run.to(f);
  const id = cam.id;
  if (!id || !hasEntry(Number(id[1]), Number(id[3]))) continue;
  if (!maps.has(id)) maps.set(id, mapOf(id));
  const d = maps.get(id)!;
  if ((ntX(d, cam.x) - m.lineX[120] + 512) % 512) {
    off++;
    offAt.push(cam.x);
    continue;
  }
  frames++;
  const before = apart;
  for (let ty = 0; ty < ROWS; ty++) {
    const line = FIELD_TOP + ty * 8;
    for (let tx = Math.max(0, Math.ceil(cam.x / 8)); tx < d.width * 32 && tx * 8 - cam.x + 8 <= 256; tx++) {
      tiles++;
      const want = tileAt(d, tx, ty);
      const p = shownAt(tx * 8 - cam.x, line);
      const q = shownAt(tx * 8 - cam.x + 7, line + 7);
      if (p.tile !== want.tile || p.palette !== want.palette || q.tile !== want.tile || q.palette !== want.palette) apart++;
    }
  }
  if (apart > before) apartAt.push(cam.x);
  gone = (m.ram[0x84] << 8) | m.ram[0x77];
}
const span = (a: number[]) => (a.length ? `camera x ${Math.min(...a)}-${Math.max(...a)}` : 'none');
console.log(`${process.argv[4]} ${pad === 64 ? 'left' : 'right'} from ${from}: ${frames} frames checked (${off} with the camera off), ${apart} of ${tiles} tiles apart from the map; hero at x ${gone}; apart at ${span(apartAt)}, off at ${span(offAt)}`);
