/**
 * The run packed for the maps' page — every frame's PPU state and sound-chip writes, from this NES's
 * replay of the TAS (in step with FCEUX). The game gives only where a frame is (`place`); the rest is
 * the same for every game (Predator's take-pack.ts made generic, 2026-12-05).
 *
 *   node --experimental-strip-types --no-warnings libs/kit/maps/take-pack.ts [--out out/levels]
 *
 * game.json `maps`: `place` (the module, default src/place.ts), `fieldTop` (the field's first line,
 * under a status bar), `source` (tas.json's words), `chrRam` (true: the cart's tiles are in CHR RAM —
 * the frame's 8 KB of it goes into the state, layout.ts `SIZE_CHR`, and no CHR banks). The place module exports
 *
 *   export function createPlace(ctx: PlaceContext): (f: number) => Place
 *
 * called once; its function is called after every frame f (0 … the movie's end) with the machine
 * at FCEUX's frame f. `Place`:
 *   n        the page level the frame belongs to (1…; 0 none) — also on the level's card and loads,
 *            so the run shows them where the level begins (the spans start at the first such frame)
 *   shown    the frame is the level's field at (x, y) on its map (the camera; `fieldMatch` helps)
 *   x, y     where the field's top-left lies on the page level's map
 *   hero     [x, y] on the map, for the route (tas.json), or null
 *   section  a part of the level (Predator's floors), for the slider's marks, or undefined
 *
 * Out (in --out): take.bin.gz (layout.ts), tas.json (the route per level, cut where it jumps),
 * run-marks.json (each level's span and its sections' first frames).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { Run } from '../src/run.ts';
import { game, inGame, isMain } from '../src/game.ts';
import { BANKS, CHR, MAP, NT, OAM, PAL, RUNS, SCROLL, SIZE, SIZE_CHR, SNAP_LINE } from './layout.ts';
import type { Place, PlaceContext, PpuView } from './place.ts';
export type { Place, PlaceContext, PpuView };

export interface PackOptions {
  out?: string;
  place?: (ctx: PlaceContext) => (f: number) => Place;
  fieldTop?: number;
  source?: string;
  /** Stop after this movie frame (a quick look; the default is the movie's end). */
  until?: number;
}

export async function packTake(opts: PackOptions = {}) {
  const g = game();
  const cfg = (g.maps ?? {}) as { place?: string; fieldTop?: number; source?: string; chrRam?: boolean; spansPerVisit?: boolean };
  const out = resolve(opts.out ?? inGame('out/levels'));
  const FIELD_TOP = opts.fieldTop ?? cfg.fieldTop ?? 0;
  const run = new Run();
  const m = run.m;
  const nes = m.nes as unknown as { oam: Uint8Array };
  const ppu = m.ppu as unknown as PpuView;
  const mapper = m.nes.mapper as unknown as { chrAt?(a: number): number };
  // The CHR RAM (game.json maps.chrRam): the PPU's own 8 KB, carried in the state, no banks.
  const chrRam = cfg.chrRam === true;
  const ppuChr = m.ppu as unknown as { chrRam: boolean; chr: Uint8Array };
  if (chrRam && !ppuChr.chrRam) throw new Error('game.json maps.chrRam: the cartridge has CHR ROM');
  if (!chrRam && !mapper.chrAt)
    throw new Error(ppuChr.chrRam ? 'the cartridge has CHR RAM: set game.json maps.chrRam true' : 'the mapper has no chrAt');
  const STATE = chrRam ? SIZE_CHR : SIZE;

  const state = new Uint8Array(STATE);
  const writes: number[] = [];
  const write = m.hooks.write;
  m.hooks.write = (a, v) => {
    write?.(a, v);
    if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
    writes.push(a - 0x4000, v);
  };
  let runs = 0;
  let lastBanks = '';
  const scanline = ppu.scanline.bind(ppu);
  ppu.scanline = (line) => {
    if (line === 0) {
      runs = 0;
      lastBanks = '';
    }
    scanline(line);
    if (line < 240 && !chrRam) {
      const banks = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (mapper.chrAt!(i * 0x400) >> 10) & 0xff);
      const k = banks.join(',');
      if (k !== lastBanks && runs < 8) {
        lastBanks = k;
        state[BANKS + 9 * runs] = line;
        state.set(banks, BANKS + 9 * runs + 1);
        runs++;
      }
    }
    if (line === SNAP_LINE) {
      state[6] = ppu.ctrl;
      state[7] = ppu.mask;
      state.set(nes.oam, OAM);
      state.set(ppu.palette, PAL);
      for (let n = 0; n < 4; n++) state.set(ppu.vram.subarray(ppu.bank(n), ppu.bank(n) + 0x400), NT + n * 0x400);
      if (chrRam) state.set(ppuChr.chr, CHR);
    }
  };

  /** The scroll runs: where line l's nametable x or (y − l) changes. */
  function bands() {
    const fy = (y: number, l: number) => (((y - l) % 480) + 480) % 480;
    let n = 0;
    for (let l = 0; l < 240; l++) {
      const x = m.lineX[l] & 511;
      const y = fy(m.lineY[l], l);
      const b = SCROLL + 1 + 5 * (n - 1);
      if (n === 0 || state[b + 1] !== (x & 255) || state[b + 2] !== x >> 8 || state[b + 3] !== (y & 255) || state[b + 4] !== y >> 8) {
        if (n === RUNS) break;
        state.set([l, x & 255, x >> 8, y & 255, y >> 8], SCROLL + 1 + 5 * n++);
      }
    }
    state[SCROLL] = n;
  }

  function fieldMatch(zn: { w: number; h: number; tiles: ArrayLike<number> }, x: number, y: number): number {
    let ok = 0;
    let all = 0;
    for (let sy = FIELD_TOP + 4; sy < 240; sy += 16) {
      for (let sx = 4; sx < 256; sx += 16) {
        const tx = (x + sx) >> 3, ty = (y + sy - FIELD_TOP) >> 3;
        if (tx < 0 || ty < 0 || tx >= zn.w || ty >= zn.h) continue;
        const want = zn.tiles[ty * zn.w + tx];
        const px = (m.lineX[sy] + sx) & 511;
        const py = m.lineY[sy] % 480;
        const nt = (px >> 8) | (py >= 240 ? 2 : 0);
        all++;
        if (ppu.vram[ppu.bank(nt) + ((py % 240) >> 3) * 32 + ((px & 255) >> 3)] === want) ok++;
      }
    }
    return all ? ok / all : 0;
  }

  const create = opts.place ?? (await import(pathToFileURL(inGame(cfg.place ?? 'src/place.ts')).href)).createPlace;
  const placeOf = create({ run, m, ppu, fieldTop: FIELD_TOP, fieldMatch });

  const total = Math.min(run.pads.length, opts.until ?? Infinity);
  const chunks: Buffer[] = [];
  let chunk = Buffer.alloc(1 << 20);
  let used = 0;
  const push = (...bytes: number[]) => {
    if (used + bytes.length > chunk.length) {
      chunks.push(chunk.subarray(0, used));
      chunk = Buffer.alloc(1 << 20);
      used = 0;
    }
    for (const v of bytes) chunk[used++] = v;
  };
  const u16 = (v: number) => push(v & 255, (v >> 8) & 255);
  for (const ch of 'T2TK') push(ch.charCodeAt(0));
  push(total & 255, (total >> 8) & 255, (total >> 16) & 255, 0);
  u16(STATE);
  const cur = new Uint8Array(STATE);
  const prev = new Uint8Array(STATE);
  const shownCount = new Map<number, number>();
  const trails = new Map<number, [number, number, number][][]>();
  let lastPt: [number, number, number] | null = null;
  let lastN = 0;
  let shownFrames = 0;
  const spanOf = new Map<number, [number, number]>();
  // game.json `maps.spansPerVisit` (Defenders of Dynatron City, 2026-12-05): a span for each visit
  // of a level (the run back on a street it left), not one from its first frame to its last shown
  // one — run-page.js finds the level of a frame by the span holding it, so one span over several
  // visits covers the levels between them. A visit opens where `n` turns to another level; it ends
  // at its last shown frame; visits with no shown frame are left out. Off: as before.
  const perVisit = cfg.spansPerVisit === true;
  const visits: [number, number, number, boolean][] = [];
  const sectionStarts = new Map<number, Map<number, number>>();
  const put16 = (i: number, v: number) => ((cur[i] = v & 255), (cur[i + 1] = (v >> 8) & 255));
  const started = Date.now();
  for (let f = 0; f <= total; f++) {
    writes.length = 0;
    if (f > 0) run.to(f);
    const p = placeOf(f);
    const n = p.n;
    state[0] = n;
    if (n && !spanOf.has(n)) spanOf.set(n, [f, f]);
    if (perVisit && n && (!visits.length || visits[visits.length - 1][0] !== n)) visits.push([n, f, f, false]);
    state[12] = runs;
    const planeX = m.lineX[SNAP_LINE];
    const planeY = (((m.lineY[SNAP_LINE] - SNAP_LINE) % 480) + 480) % 480;
    (state[8] = planeX & 255), (state[9] = planeX >> 8), (state[10] = planeY & 255), (state[11] = planeY >> 8);
    bands();
    state[13] = FIELD_TOP;
    cur.set(state);
    p.patch?.(cur, NT);
    const shown = p.shown ? 1 : 0;
    const at = shown ? { x: p.x, y: p.y } : { x: 0, y: 0 };
    cur[1] = shown;
    put16(2, at.x), put16(4, at.y), put16(MAP, at.x), put16(MAP + 2, at.y);
    const diff: number[] = [];
    for (let i = 0; i < STATE; i++) if (cur[i] !== prev[i]) diff.push(i);
    prev.set(cur);
    u16(diff.length);
    for (const i of diff) u16(i), push(cur[i]);
    u16(writes.length / 2);
    for (const v of writes) push(v);
    if (!shown) {
      lastPt = null;
    } else {
      shownFrames++;
      spanOf.set(n, [spanOf.get(n)![0], f]);
      if (perVisit && visits.length) (visits[visits.length - 1][2] = f), (visits[visits.length - 1][3] = true);
      if (p.section !== undefined) {
        if (!sectionStarts.has(n)) sectionStarts.set(n, new Map());
        const starts = sectionStarts.get(n)!;
        if (!starts.has(p.section)) starts.set(p.section, f);
      }
      shownCount.set(n, (shownCount.get(n) ?? 0) + 1);
      if (p.hero) {
        const pt: [number, number, number] = [p.hero[0], p.hero[1], f];
        if (!trails.has(n)) trails.set(n, []);
        const segs = trails.get(n)!;
        if (!lastPt || n !== lastN || f - lastPt[2] > 2 || Math.abs(pt[0] - lastPt[0]) > 24 || Math.abs(pt[1] - lastPt[1]) > 24) segs.push([]);
        segs[segs.length - 1].push(pt);
        lastPt = pt;
        lastN = n;
      } else lastPt = null;
    }
    if (f % 5000 === 0) console.log(`frame ${f} (${((Date.now() - started) / 1000) | 0} s)`);
  }

  chunks.push(chunk.subarray(0, used));
  const raw = Buffer.concat(chunks);
  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, 'take.bin.gz'), gzipSync(raw, { level: 9 }));
  const paths: Record<number, { segments: [number, number, number][][]; frames: number }> = {};
  for (const [n, segs] of trails) paths[n] = { segments: segs.filter((s) => s.length > 1), frames: shownCount.get(n) ?? 0 };
  const source = opts.source ?? cfg.source ?? `${g.tas?.author ?? 'The'}'s TAS (TASVideos ${g.tas?.id ?? '?'}, ${g.fm2}), replayed on the headless NES in step with FCEUX`;
  writeFileSync(resolve(out, 'tas.json'), JSON.stringify({ source, levels: paths }) + '\n');
  writeFileSync(
    resolve(out, 'run-marks.json'),
    JSON.stringify({
      spans: perVisit
        ? visits.filter((v) => v[3]).map(([n, a, b]) => [n, a, b])
        : [...spanOf].map(([n, [a, b]]) => [n, a, b]).sort((p, q) => p[1] - q[1]),
      sections: Object.fromEntries([...sectionStarts].map(([n, s]) => [n, [...s].sort((p, q) => p[1] - q[1])])),
    }) + '\n',
  );
  console.log(`${total} frames, ${shownFrames} shown on the maps${chrRam ? ', CHR RAM carried' : ''}; ${(raw.length / 1e6).toFixed(1)} MB raw → ${resolve(out, 'take.bin.gz')}`);
  for (const [n, k] of [...shownCount].sort((p, q) => p[0] - q[0])) console.log(`   page level ${n}: ${k} frames shown`);
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const arg = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  await packTake({ out: arg('--out'), until: arg('--until') ? Number(arg('--until')) : undefined });
}
