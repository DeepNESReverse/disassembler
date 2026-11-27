/**
 * The page's 32 maps, one a level in the game's order, each laid from the areas the level goes
 * through (STATUS §10):
 *   - the level's own area (`$9CBC[$9CB4[world] + $0760]`) at 0, 0;
 *   - its intro (area `$29`, the walk into the pipe before x-2) to the left of it;
 *   - every area its pointers lead to for this world (enemies.ts): an underground or water area
 *     the level's area leads back up from to a ground area (the exit, `$25` from page 11 after
 *     1-2, 2-2, 4-2 and 7-2) to the right; a bonus room (`$42`, one page) or a water part below the
 *     page its pointer stands on; a cloud area (coin heaven, the header's cloud bit) or the vine's
 *     warp zone (`$2F`) above it. A pointer back to the level's own area (8-4's pipes) is not a piece.
 * An area is cut from the page it is entered at to one screen past its end mark (`$FD`), or to
 * where the run's camera went if that is further; a bonus room and the intro are one screen.
 *
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps/*.png + maps.json
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { area, worldAreas, type Area } from './level.ts';
import { enemies, type Pointer } from './enemies.ts';
import { drawArea } from './render.ts';
import type { Visit } from './area-visits.ts';

export const INTRO = 0x29;
export const ROOMS = 0x42;
const GAP = 32;

export interface Piece {
  area: number;
  /** Where the piece starts in its area (px) and how wide it is. */
  from: number;
  w: number;
  /** Its top-left on the level's map. */
  x: number;
  y: number;
  role: 'level' | 'intro' | 'exit' | 'below' | 'above';
  src: string;
}
export interface LevelMap {
  n: number;
  world: number;
  level: number;
  label: string;
  w: number;
  h: number;
  pieces: Piece[];
}

/** The level's areas in play order: [intro?, its own]. */
export function levelAreas(world: number, level: number): { intro: number | null; main: number } {
  const list = worldAreas(world);
  let l = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === INTRO) {
      if (l === level) return { intro: INTRO, main: list[i + 1] & 0x7f };
      continue;
    }
    if (l === level) return { intro: null, main: list[i] & 0x7f };
    l++;
  }
  throw new Error(`no level ${world + 1}-${level + 1}`);
}

const visits: Visit[] = JSON.parse(readFileSync(new URL('../out/levels/visits.json', import.meta.url), 'utf8'));
const built = new Map<string, Area>();
function build(byte: number, world: number) {
  const k = `${byte}:${world}`;
  if (!built.has(k)) built.set(k, area(byte, { world }));
  return built.get(k)!;
}

/** How far into the area its piece reaches (px): a screen past the end mark, or the run's camera. */
function reach(byte: number, world: number) {
  const a = build(byte, world);
  const cam = Math.max(-Infinity, ...visits.filter((v) => v.area === byte && v.world === world).map((v) => v.camMax));
  return Math.max(a.endColumn * 16 + 256, cam + 256);
}

const isCloud = (byte: number, world: number) => build(byte, world).header.cloud === 3;

export function levelMap(world: number, level: number): LevelMap {
  const { intro, main } = levelAreas(world, level);
  const pieces: Piece[] = [];
  const name = (byte: number, from: number) => `${world + 1}-${level + 1}-${byte.toString(16).padStart(2, '0')}-${from}`;
  const mainW = reach(main, world);
  pieces.push({ area: main, from: 0, w: mainW, x: 0, y: 0, role: 'level', src: name(main, 0) });
  if (intro !== null) pieces.push({ area: intro, from: 0, w: 256, x: -256 - GAP, y: 0, role: 'intro', src: name(intro, 0) });
  // The areas reached from the level's own and from those (one step further: a bonus room's way back
  // to the exit area is not followed again).
  const seen = new Set([main, ...(intro !== null ? [intro] : [])]);
  const queue: { from: number; p: Pointer }[] = enemies(main)
    .filter((e): e is Pointer => e.kind === 'pointer' && e.world === world)
    .map((p) => ({ from: main, p }));
  let below = 0;
  let above = 0;
  while (queue.length) {
    const { from: src, p } = queue.shift()!;
    const to = p.to;
    const start = p.toPage * 256;
    if (to === main) continue;
    const key = `${to}:${start}`;
    if (seen.has(key as unknown as number)) continue;
    seen.add(key as unknown as number);
    const mainType = (main >> 5) & 3;
    const toType = (to >> 5) & 3;
    const room = to === ROOMS;
    const w = room ? 256 : reach(to, world) - start;
    let piece: Piece;
    if (toType === 1 && (isCloud(to, world) || to === 0x2f)) {
      piece = { area: to, from: start, w, x: Math.max(p.x - 256, above), y: -240 - GAP, role: 'above', src: name(to, start) };
      above = piece.x + w + GAP;
    } else if (toType === 1 && mainType !== 1 && src === main) {
      // The way out of an underground or water level, into a ground area (the exit).
      piece = { area: to, from: start, w, x: mainW + GAP, y: 0, role: 'exit', src: name(to, start) };
    } else if (toType === 1 && src !== main) {
      continue; // back up to a ground area from a room: the level's own or its exit, already laid
    } else {
      piece = { area: to, from: start, w, x: Math.max(p.x - 256, below), y: 240 + GAP, role: 'below', src: name(to, start) };
      below = piece.x + w + GAP;
    }
    pieces.push(piece);
    if (!room) {
      for (const e of enemies(to)) {
        if (e.kind === 'pointer' && e.world === world && e.page * 256 >= start) queue.push({ from: to, p: e });
      }
    }
  }
  // Shift so that the top-left piece starts at 0, 0.
  const minX = Math.min(...pieces.map((p) => p.x));
  const minY = Math.min(...pieces.map((p) => p.y));
  for (const p of pieces) {
    p.x -= minX;
    p.y -= minY;
  }
  return {
    n: world * 4 + level + 1,
    world,
    level,
    label: `World ${world + 1}-${level + 1}`,
    w: Math.max(...pieces.map((p) => p.x + p.w)),
    h: Math.max(...pieces.map((p) => p.y + 240)),
    pieces,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels/maps', { recursive: true });
  const maps: LevelMap[] = [];
  const drawn = new Set<string>();
  for (let w = 0; w < 8; w++) {
    for (let l = 0; l < 4; l++) {
      const map = levelMap(w, l);
      maps.push(map);
      for (const p of map.pieces) {
        if (drawn.has(p.src)) continue;
        drawn.add(p.src);
        const whole = drawArea(build(p.area, w));
        const pixels = new Uint32Array(p.w * 240);
        for (let y = 0; y < 240; y++) {
          for (let x = 0; x < p.w; x++) pixels[y * p.w + x] = whole.pixels[y * whole.width + p.from + x] ?? 0;
        }
        writeFileSync(`out/levels/maps/${p.src}.png`, encodePng(pixels, p.w, 240, 1));
      }
      console.log(
        `${map.label}: ${map.w}×${map.h}  ${map.pieces.map((p) => `${p.role} $${p.area.toString(16)}@${p.from} ${p.w}px at ${p.x},${p.y}`).join(' | ')}`,
      );
    }
  }
  writeFileSync('out/levels/maps.json', JSON.stringify(maps, null, 1));
}
