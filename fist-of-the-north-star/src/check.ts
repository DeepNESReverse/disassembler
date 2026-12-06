/**
 * The maps against the game, every frame of the run: the field's tiles in the PPU's nametables
 * (where line `FIELD_TOP` was scrolled to) against the stage's decoded map at the camera.
 *
 * The camera: half `i` of the route is written at nametable x = i × 128 mod 512 (`$D640`: the column
 * is `$26` / 8 in the nametable `$1A`), so the field's left edge in the world is the x ≡ the line's
 * scroll (mod 512) nearest (`$28` − 2) × 128 — `$28` is the half being drawn at the right edge.
 * Each frame: two points per tile (near its top-left and bottom-right corners) on the 24 field rows.
 *   node --experimental-strip-types --no-warnings src/check.ts [--from F] [--to T] [--json out/check.json]
 */
import { writeFileSync } from 'node:fs';
import { Run } from '../libs/kit/src/run.ts';
import { near } from '../libs/kit/maps/place.ts';
import { Taint } from '../libs/kit/src/taint.ts';
import { decodeMap, stage, type MapData } from './level.ts';

export const FIELD_TOP = 48;

const maps = new Map<number, MapData>();
export const mapOf = (s: number) => {
  if (!maps.has(s)) maps.set(s, decodeMap(stage(s)));
  return maps.get(s)!;
};

/** The field's left edge on the stage's map (pixels), from the scroll of line FIELD_TOP and `$28`. */
export function cameraX(lineX: number, r28: number): number {
  const guess = (r28 - 2) * 128;
  return guess + near(lineX - guess, 512);
}

type Ppu = { vram: Uint8Array; bank(n: number): number };
/** Tiles of the field that differ from the map with the field's left edge at x: [checked, bad, first bad]. */
export function compare(map: MapData, ppu: Ppu, lineX: Int16Array, x: number, changed?: Map<number, string>, lineMask?: Uint8Array): [number, number, string | null, number] {
  let all = 0, bad = 0, explained = 0;
  let first: string | null = null;
  for (let ty = 0; ty < 24; ty++) {
    for (const dy of [1, 6]) {
      const sy = FIELD_TOP + ty * 8 + dy;
      for (let sx = 0; sx < 256; sx += 8) {
        for (const dx of [1, 6]) {
          const wx = x + sx + dx + (lineX[sy] - lineX[FIELD_TOP]);
          const tx = wx >> 3;
          if (tx < 0 || tx >= map.w) continue;
          // The left 8 pixels hidden ($2001 bit 1 clear): not seen, not checked.
          if (lineMask && sx + dx < 8 && !(lineMask[sy] & 0x02)) continue;
          const px = (lineX[sy] + sx + dx) & 511;
          const nt = ppu.bank(px >> 8);
          const cell = (6 + ty) * 32 + ((px & 255) >> 3);
          const got = ppu.vram[nt + cell];
          const want = map.tiles[ty * map.w + tx];
          all++;
          if (got !== want && changed?.has(0x2000 + (px >> 8) * 0x400 + cell)) explained++;
          else if (got !== want) {
            bad++;
            if (!first) first = `tile (${tx},${ty}) nt ${got.toString(16)} map ${want.toString(16)}`;
          }
        }
      }
    }
  }
  return [all, bad, first, explained];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (k: string, d: number) => (process.argv.includes(k) ? Number(process.argv[process.argv.indexOf(k) + 1]) : d);
  const from = arg('--from', 1), to = arg('--to', Infinity);
  const run = new Run();
  const m = run.m;
  const ppu = m.ppu as unknown as Ppu;
  const per = new Map<number, { shown: number; clean: number; bad: number[]; broken: number; minX: number; maxX: number; notes: string[] }>();
  run.to(from);
  // The game's own changes to the field, until the column writer ($D665, or $DA1E at a redraw)
  // draws the map there again:
  // - a block the hero breaks: the NMI's $DBC0 writes a 2×2 of tile `$4C` over it ($DBD1/$DBD4/
  //   $DBE7/$DBEA) and $FF into the block cache $0500;
  // - a bar a boss draws into the background: $DFF6, 18 tiles down a column of the nametable $2400
  //   ($2000 = $0C), blanks ($E011) and then tiles from $E07B ($E039).
  const KIND = new Map([[0xdbd1, 'broken'], [0xdbd4, 'broken'], [0xdbe7, 'broken'], [0xdbea, 'broken'], [0xe011, 'boss bar'], [0xe039, 'boss bar']]);
  const changed = new Map<number, string>();
  const taint = new Taint(m);
  let seen = 0;
  const end = Math.min(to, run.pads.length - 1);
  for (let f = from; f <= end; f++) {
    run.to(f);
    for (; seen < taint.vramWrites.length; seen++) {
      const w = taint.vramWrites[seen];
      const a = 0x2000 + ((w.address & 0x400) ? 0x400 : 0) + (w.address & 0x3ff);
      const kind = KIND.get(w.pc);
      if (kind) changed.set(a, kind);
      else if (w.pc === 0xd665 || w.pc === 0xda1e) changed.delete(a);
    }
    taint.vramWrites.length = 0;
    seen = 0;
    const r = m.ram;
    const s = r[0xee];
    if (s > 7 || !(m.lineMask[120] & 0x08)) continue;
    const map = mapOf(s);
    const x = cameraX(m.lineX[FIELD_TOP], r[0x28]);
    const [all, bad, first, explained] = compare(map, ppu, m.lineX, x, changed, m.lineMask);
    if (!all || bad / all > 0.5) continue; // not the stage's field (the card, a fade)
    const p = per.get(s) ?? { shown: 0, clean: 0, bad: [], broken: 0, minX: Infinity, maxX: -Infinity, notes: [] };
    per.set(s, p);
    p.shown++;
    p.minX = Math.min(p.minX, x);
    p.maxX = Math.max(p.maxX, x + 256);
    if (explained) p.broken++;
    if (bad === 0) p.clean++;
    else {
      p.bad.push(f);
      if (p.notes.length < 6) p.notes.push(`f${f} x${x}: ${bad}/${all} ${first}`);
    }
  }
  const out: Record<string, unknown> = {};
  for (const [s, p] of [...per].sort((a, b) => a[0] - b[0])) {
    const map = mapOf(s);
    console.log(`stage ${s + 1}: ${p.shown} frames shown, ${p.clean} clean, ${p.bad.length} with mismatches, ${p.broken} with the game's own changes (broken blocks, boss bars: not counted); field seen x ${p.minX}-${p.maxX} of ${map.w * 8}`);
    for (const n of p.notes) console.log(`   ${n}`);
    out[s + 1] = { shown: p.shown, clean: p.clean, brokenFrames: p.broken, badFrames: p.bad, seen: [p.minX, p.maxX], width: map.w * 8 };
  }
  if (process.argv.includes('--json')) writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify(out) + '\n');
}
