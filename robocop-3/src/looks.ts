/**
 * How each map looks in the game (STATUS §6) → out/levels/looks.json: per map, per screen of the
 * camera's page, the background's CHR (where in CHR ROM pattern table `PPUCTRL` bit 4 is, through
 * the MMC1) and the 16 background palette bytes, as line 120 is drawn on the frames whose scroll is
 * the map's camera (machine.ts lineX against level.ts ntX).
 * The maps the run enters are seen on every frame of it; the others (entries 1 and 2) by setting
 * `$1B` at the run's level loads (experiments/area-poke.ts) and playing the run's pads on.
 *   node --experimental-strip-types --no-warnings src/looks.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { hasEntry, mapData, ntX, type MapData } from './level.ts';
import { loadState, saveState } from './machine.ts';
import { Run } from './run.ts';

const LOADS = [796, 3795, 8202, 12225, 16752];
const FRAMES = 240;

const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { scanline(l: number): void; palette: Uint8Array; ctrl: number };
let look = '';
const scanline = ppu.scanline.bind(ppu);
ppu.scanline = (line) => {
  scanline(line);
  if (line === 120) {
    const chr = m.nes.mapper.chrAt!(ppu.ctrl & 0x10 ? 0x1000 : 0);
    look = `${chr.toString(16)}:${[...ppu.palette.subarray(0, 16)].map((v) => (v & 0x3f).toString(16).padStart(2, '0')).join('')}`;
  }
};

type Counts = Map<string, Map<number, Map<string, number>>>;
const counts: Counts = new Map();
const maps = new Map<string, MapData>();
function note() {
  const level = m.ram[0x03] + 1;
  const entry = m.ram[0x1b];
  if (level > 5 || !hasEntry(level, entry) || (m.lineMask[120] & 0x08) === 0) return;
  const id = `l${level}a${entry}`;
  if (!maps.has(id)) maps.set(id, mapData(level, entry));
  const d = maps.get(id)!;
  const camera = ((m.ram[0x84] << 8) | m.ram[0x77]) - m.ram[0x15];
  // Not a frame of the map (the screen between two levels, with the level cell already moved on).
  // (The RAM's camera is the frame's end, a pixel or two past the scroll line 120 was drawn with.)
  const dx = (ntX(d, camera) - m.lineX[120] + 512) % 512;
  if (dx > 8 && dx < 504) return;
  const page = camera >> 8;
  if (page < 0 || page >= d.width) return;
  if (!counts.has(id)) counts.set(id, new Map());
  const byPage = counts.get(id)!;
  if (!byPage.has(page)) byPage.set(page, new Map());
  const c = byPage.get(page)!;
  c.set(look, (c.get(look) ?? 0) + 1);
}

// The run's own maps, from its first level load on.
let area = -1;
const exec = m.hooks.exec;
m.hooks.exec = (pc) => {
  if (pc === 0xc359 && area >= 0) m.ram[0x1b] = area;
  exec?.(pc);
};
const states = new Map<number, ReturnType<typeof saveState>>();
run.to(LOADS[0] - 2);
for (let f = LOADS[0] - 1; f < run.pads.length; f++) {
  const i = LOADS.indexOf(f + 1); // the machine is past frame f - 1 = load - 2
  if (i >= 0) states.set(i, saveState(m));
  run.to(f);
  if (f > LOADS[0] + 4) note(); // the title screens are level 1, entry 0, camera 0 too
}
// The entries the run never takes.
for (const [i, s] of states) {
  for (const entry of [1, 2]) {
    if (!hasEntry(i + 1, entry)) continue;
    loadState(m, s);
    run.frame = LOADS[i] - 2;
    area = entry;
    for (let k = 0; k < FRAMES; k++) {
      run.to(run.frame + 1);
      if (k > 60) note();
    }
    area = -1;
  }
}

const out: Record<string, Record<number, { chr: number; palette: number[]; frames: number }>> = {};
for (const [id, byPage] of [...counts].sort()) {
  out[id] = {};
  for (const [page, c] of [...byPage].sort((a, b) => a[0] - b[0])) {
    // The palette seen most; with it, the CHR seen most — but where the level's `$2C-$2E` differ
    // (level 2: the background's CHR turns 4, 5, 6 over and over, an animation), `$2C`'s.
    const d = maps.get(id)!;
    const byPal = new Map<string, number>();
    for (const [k, n] of c) byPal.set(k.split(':')[1], (byPal.get(k.split(':')[1]) ?? 0) + n);
    const pal = [...byPal].sort((a, b) => b[1] - a[1])[0][0];
    const withPal = [...c].filter(([k]) => k.endsWith(pal)).sort((a, b) => b[1] - a[1]);
    const animated = new Set(d.cells2c).size > 1;
    const first = (d.cells2c[0] * 0x1000).toString(16);
    const [key, n] = (animated && withPal.find(([k]) => k.startsWith(`${first}:`))) || withPal[0];
    const chr = key.split(':')[0];
    out[id][page] = { chr: parseInt(chr, 16), palette: pal.match(/../g)!.map((x) => parseInt(x, 16)), frames: n };
    console.log(`${id} page ${page}: chr ${chr} palette ${pal} (${n} of ${[...c.values()].reduce((a, b) => a + b)} frames${c.size > 1 ? `, ${c.size} looks` : ''})`);
  }
}
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/looks.json', JSON.stringify(out, null, 1));
