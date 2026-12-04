/**
 * Draw each stage's field whole (`level.ts`), each screen with the background CHR bank and palette
 * the game draws it with (`lookOf`). → `out/levels/stage-<n>.png`
 *   node --experimental-strip-types --no-warnings src/render.ts [stage,…]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { CHR, STAGES, decode, type Field } from './level.ts';
import { STARTS, looksOf } from './events.ts';

type Look = { chr: number; palette: number[] };
const fromEvents = new Map<number, Record<string, Look>>();
/**
 * Each screen's CHR bank and palette: as the runs saw it (looks.ts), else from the stage's event
 * list (events.ts; the two agree on every screen both have), else the stage's start look.
 */
export function lookOf(f: Field, looks: Record<string, Record<string, Look>> | null, col: number, row: number): Look {
  const key = `${col},${row}`;
  if (!fromEvents.has(f.stage.n)) fromEvents.set(f.stage.n, looksOf(f.stage, STARTS[f.stage.n]));
  return looks?.[f.stage.n]?.[key] ?? fromEvents.get(f.stage.n)![key] ?? { chr: f.stage.chr, palette: f.stage.palette };
}

/** The field's pixels, 0xRRGGBB. */
export function draw(f: Field, looks: Record<string, Record<string, Look>> | null = null): Uint32Array {
  const W = f.width * 8;
  const px = new Uint32Array(W * f.height * 8);
  for (let ty = 0; ty < f.height; ty++)
    for (let tx = 0; tx < f.width; tx++) {
      const i = ty * f.width + tx;
      const { chr, palette } = lookOf(f, looks, tx >> 5, Math.floor(ty / 30));
      const base = chr + f.tiles[i] * 16;
      const pal = f.pals[i] * 4;
      for (let y = 0; y < 8; y++) {
        const lo = CHR[base + y];
        const hi = CHR[base + y + 8];
        for (let x = 0; x < 8; x++) {
          const c = ((lo >> (7 - x)) & 1) | (((hi >> (7 - x)) & 1) << 1);
          px[(ty * 8 + y) * W + tx * 8 + x] = NES_RGB[palette[c ? pal + c : 0] & 0x3f];
        }
      }
    }
  return px;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = (process.argv[2] ?? '1,2,3,4,5,6').split(',').map(Number);
  mkdirSync('out/levels', { recursive: true });
  const looks = existsSync('out/levels/looks.json') ? JSON.parse(readFileSync('out/levels/looks.json', 'utf8')) : null;
  for (const s of STAGES.filter((s) => want.includes(s.n))) {
    const f = decode(s);
    writeFileSync(`out/levels/stage-${s.n}.png`, encodePng(draw(f, looks), f.width * 8, f.height * 8, 1));
    console.log(`stage ${s.n}: ${f.width * 8} × ${f.height * 8}`);
  }
}
