/**
 * The decoded map against the PPU: for each frame, the field's visible background (lines 0-189,
 * 24 tile rows × 33 columns) as the PPU's nametables hold it at the scroll line 100 was drawn with
 * (`lineX`), against level.ts's map of area `$80` at the camera `$14` × 256 + `$13`: tile numbers,
 * the attribute palette of each tile, and the two CHR halves and palette the PPU drew with.
 *   field-check.ts <frame> …
 */
import { Run } from '../../libs/kit/src/run.ts';
import { areaAt, decodeMap } from '../level.ts';

type M = Run['m'];
const h = (n: number) => n.toString(16).padStart(2, '0');

/**
 * Play the run's frame f with the background's CHR halves (PPU $1000, $1800) noted on line 100 —
 * the field's, not the status bar's (the raster split at line 190 changes them).
 */
export function toWithChr(run: Run, f: number): number[] {
  const m = run.m;
  run.to(f - 1);
  const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
  const ppu = m.ppu as unknown as { scanline(l: number): void };
  const own = Object.prototype.hasOwnProperty.call(ppu, 'scanline');
  const orig = ppu.scanline;
  let seen = [0, 0];
  ppu.scanline = function (l: number) {
    if (l === 100) seen = [0, 0x800].map((o) => mapper.chrAt(0x1000 + o) >> 10);
    orig.call(this, l);
  };
  run.to(f);
  if (own) ppu.scanline = orig;
  else delete (ppu as { scanline?: unknown }).scanline;
  return seen;
}

/** The field the PPU shows now against the map of area `$80` at the camera `$14:$13`. */
export function compareField(m: M, id = m.ram[0x80], chrAt100?: number[]) {
  const ppu = m.ppu as unknown as { vram: Uint8Array; bank(n: number): number; palette: Uint8Array };
  const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
  const r = m.ram;
  const a = areaAt(id);
  const map = decodeMap(a);
  const cam = r[0x14] * 256 + r[0x13];
  const sx = m.lineX[100];
  // The world x the field shows: the camera moved to the scroll the PPU drew with (place.ts' rule) —
  // the camera runs ahead of the scroll on some frames (check.ts: 1 152 single frames ~250 tiles off).
  const d = ((((sx - cam) % 512) + 512 + 256) % 512) - 256;
  const wx = cam + d;
  let tiles = 0, pals = 0, n = 0, overlay = 0;
  const bad: string[] = [];
  for (let k = 0; k < (wx & 7 ? 33 : 32); k++) {
    const mc = (wx >> 3) + k;
    if (mc < 0 || mc >= map.w) continue;
    const pc = ((sx >> 3) + k) & 63;
    const nt = ppu.bank((pc >> 5) & 1);
    for (let row = 0; row < 24; row++) {
      const col = pc & 31;
      const t = ppu.vram[nt + row * 32 + col];
      const at = ppu.vram[nt + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
      const p = (at >> (((row >> 1) & 1) * 4 + ((col >> 1) & 1) * 2)) & 3;
      n++;
      if (t === map.tiles[row * map.w + mc]) tiles++;
      // `$CC94`'s overlay: tiles 5A 71 4F 06 put on rows 16-19 outside the map (level.ts).
      else if (row >= 16 && row <= 19 && [0x5a, 0x71, 0x4f, 0x06].includes(t)) overlay++;
      else if (bad.length < 6) bad.push(`(${mc},${row}) ppu ${h(t)} map ${h(map.tiles[row * map.w + mc])}`);
      if (p === map.pal[row * map.w + mc]) pals++;
    }
  }
  const chrNow = (chrAt100 ?? [0, 0x800].map((o) => mapper.chrAt(0x1000 + o) >> 10)).map(h);
  const chrOk = chrNow[0] === h(a.chr[0]) && chrNow[1] === h(a.chr[1]);
  const palOk = a.palette.every((c, i) => c === ppu.palette[i] || i % 4 === 0);
  const line =
    `area ${id} cam ${cam} (scroll x ${sx}, cam mod 512 ${cam & 511})  tiles ${tiles}/${n}  palettes ${pals}/${n}` +
    `  chr ppu ${chrNow.join('/')} map ${h(a.chr[0])}/${h(a.chr[1])}  palette ${palOk ? 'same' : 'differs: ppu ' + [...ppu.palette.subarray(0, 16)].map(h).join(' ')}` +
    (bad.length ? `\n   first misses: ${bad.join('; ')}` : '');
  return { tiles, pals, n, chrOk, palOk, line, ahead: -d, overlay };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  for (const f of process.argv.slice(2).map(Number)) {
    const chr = toWithChr(run, f);
    console.log(`frame ${f}: ${compareField(run.m, undefined, chr).line}`);
  }
}
