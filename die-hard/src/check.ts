/**
 * The decoded floors against the game, tile by tile, frame by frame (STATUS §6).
 *   node --experimental-strip-types --no-warnings src/check.ts [step]      the TAS's frames
 *   EXAMPLES=1: a few mismatches per floor; FROM= / TO=: the frames.
 *
 * In play on a floor (`$0497` = the floor; the background on), each line that starts a tile row is
 * looked up in the nametable the PPU drew it from (machine.ts lineX/lineY) at two points near the
 * tile's corners and compared with the decoded floor (level.ts). The world position: the camera is
 * found from John (`$A1/$A2`, `$A3/$A4`, 240 px a screen), who is always on the screen, and the
 * line's scroll (the nametable plane is 512 × 240, vertical mirroring): camera x = his x less
 * (his x − line x) mod 256, camera y the same mod 240.
 * A tile the PPU shows as `$FF` where the floor has another is one the game hides (a room John does
 * not see; `$E0B2`): counted apart as hidden, with its palette not compared.
 */
import type { Machine } from './machine.ts';
import { blockAt, blockFlags, blockPalette, blockTiles, floor, FLOORS, type Floor } from './level.ts';

export interface Stat {
  frames: number;
  tiles: number;
  hidden: number;
  bad: number;
  /** Tiles of a block with a handler drawn in another of its states. */
  states: number;
  /** Mismatches by the block's handler (`$E4B6`: 0 none; 4 the doors). */
  byHandler: Map<number, number>;
  badFrames: number;
  examples: string[];
  /** World tiles (tx + ty × w × 2) the frames showed as the floor has them. */
  seen: Set<number>;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

export class Checker {
  readonly floors: Floor[] = Array.from({ length: FLOORS }, (_, k) => floor(k));
  readonly stats = new Map<number, Stat>();
  private readonly nt = new Uint8Array(0x1000);
  private readonly ppu: { scanline(l: number): void; vram: Uint8Array; bank(n: number): number };

  readonly m: Machine;

  constructor(m: Machine) {
    this.m = m;
    this.ppu = m.ppu as unknown as Checker['ppu'];
    const scanline = this.ppu.scanline.bind(this.ppu);
    this.ppu.scanline = (line) => {
      scanline(line);
      if (line === 120) for (let n = 0; n < 4; n++) this.nt.set(this.ppu.vram.subarray(this.ppu.bank(n), this.ppu.bank(n) + 0x400), n * 0x400);
    };
  }

  private shownAt(sx: number, line: number) {
    const px = mod(this.m.lineX[line] + sx, 512);
    const py = mod(this.m.lineY[line], 240);
    const n = px >> 8;
    const col = (px & 255) >> 3;
    const row = py >> 3;
    const tile = this.nt[n * 0x400 + row * 32 + col];
    const attr = this.nt[n * 0x400 + 0x3c0 + (row >> 2) * 8 + (col >> 2)];
    const palette = (attr >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
    return { tile, palette };
  }

  /** Compare the frame just drawn; `tag` names it in the examples. */
  frame(tag: string | number) {
    const m = this.m;
    const k = m.ram[0x497];
    if (k >= FLOORS || (m.lineMask[120] & 0x08) === 0) return;
    const f = this.floors[k];
    // The floor's record loaded (`$D630`: the block map's pointer in `$0485/$0486`, the floor's
    // index in `$048F`): not the title, nor the frames between `$0497` moving and the new floor.
    // And the floor's CHR bank in (`$65`: other screens, such as the one on frames 3680-3685 with
    // `$13`, switch it while the floor stays loaded).
    if (m.ram[0x65] !== f.chrBank || m.ram[0x48f] !== k || (m.ram[0x485] | (m.ram[0x486] << 8)) !== (f.record[0] | (f.record[1] << 8))) return;
    let s = this.stats.get(k);
    if (!s) this.stats.set(k, (s = { frames: 0, tiles: 0, hidden: 0, states: 0, bad: 0, byHandler: new Map(), badFrames: 0, examples: [], seen: new Set() }));
    s.frames++;
    const jx = m.ram[0xa1] + 256 * m.ram[0xa2];
    const jy = m.ram[0xa3] + 240 * m.ram[0xa4];
    let badHere = 0;
    for (let line = 0; line + 8 <= 240; line++) {
      if (mod(m.lineY[line], 240) % 8) continue;
      let same = true;
      for (let d = 1; d < 8 && same; d++) same = m.lineX[line + d] === m.lineX[line] && mod(m.lineY[line + d], 240) === mod(m.lineY[line] + d, 240);
      if (!same) continue;
      const camX = jx - mod(jx - m.lineX[line], 256);
      // The camera's top: congruent to the line's scroll less the line, John below it on the screen.
      const camY = jy - mod(jy - (m.lineY[line] - line), 240);
      const lineWy = camY + line;
      if (lineWy < 0 || lineWy % 8) continue;
      const ty = lineWy / 8;
      if (ty >= f.h * 2) continue;
      for (let tx = Math.ceil(camX / 8); tx * 8 - camX + 8 <= 256; tx++) {
        const sx = tx * 8 - camX;
        if (sx < 8 && (m.lineMask[line] & 0x02) === 0) continue;
        if (tx < 0 || tx >= f.w * 2) continue;
        const b = blockAt(f, tx >> 1, ty >> 1);
        const want = blockTiles(f, b)[(tx & 1) | ((ty & 1) << 1)];
        const group = blockPalette(f, tx >> 1, ty >> 1);
        s.tiles++;
        const a = this.shownAt(sx, line);
        const c = this.shownAt(sx + 7, line + 7);
        if (a.tile === 0xff && c.tile === 0xff && want !== 0xff) {
          s.hidden++;
          continue;
        }
        // A blank tile ($FF, all colour 0) shows no palette.
        const samePal = a.palette === group || (want === 0xff && a.tile === 0xff);
        if (a.tile === want && samePal && c.tile === a.tile && c.palette === a.palette) {
          s.seen.add(tx + ty * f.w * 2);
          continue;
        }
        const h = blockFlags(f, b)[0];
        // A block with a handler (`$E500` table) is drawn in another state: the block + $21
        // (handlers 1-3: a timer `$0727`/`$0728` or a door's bit `$0741`) or + $41 (handler 1-2's
        // second step), from the same tiles table.
        const q = (tx & 1) | ((ty & 1) << 1);
        if (h && samePal && c.tile === a.tile && [0x21, 0x41, 0x20].some((d) => blockTiles(f, b + d)[q] === a.tile)) {
          s.states++;
          continue;
        }
        s.bad++;
        badHere++;
        s.byHandler.set(h, (s.byHandler.get(h) ?? 0) + 1);
        if (s.examples.length < 8) s.examples.push(`${tag} (${tx},${ty}) at ${sx},${line} shows ${a.tile.toString(16)}/${a.palette} floor ${want.toString(16)}/${group} (block ${b.toString(16)}, handler ${h})`);
      }
    }
    if (badHere) s.badFrames++;
  }

  report() {
    for (const [k, s] of [...this.stats].sort((p, q) => p[0] - q[0])) {
      const f = this.floors[k];
      const all = f.w * 2 * f.h * 2;
      console.log(
        `floor ${k}: ${s.frames} frames; ${s.badFrames} differ, ${s.bad} of ${s.tiles} tiles [by handler ${[...s.byHandler].map(([h, n]) => `${h}: ${n}`).join(', ')}] (${s.hidden} hidden by the game, ${s.states} blocks in another state); ${s.seen.size} of ${all} tiles seen as decoded (${((100 * s.seen.size) / all).toFixed(1)}%)`,
      );
      if (process.env.EXAMPLES) for (const e of s.examples) console.log(`   ${e}`);
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { Run } = await import('./run.ts');
  const step = Number(process.argv[2] || 1);
  const run = new Run();
  const c = new Checker(run.m);
  const from = Number(process.env.FROM ?? 1);
  for (let f = from; f < Number(process.env.TO ?? run.pads.length); f += step) {
    run.to(f);
    c.frame(f);
  }
  c.report();
  const { writeFileSync } = await import('node:fs');
  for (const [k, s] of c.stats) writeFileSync(`out/levels/seen-run-${k}.json`, JSON.stringify([...s.seen].sort((a, b) => a - b)));
}
