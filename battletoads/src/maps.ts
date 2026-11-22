/**
 * The page's levels in the game's order, and their maps: the workshop's own (not redrawn here) —
 * `battletoads-tools-next/public/levels-v2/<dir>/map*.png`, drawn by the explorer from the
 * cartridge's layout, blocks and attributes in world pixels (the camera's coordinates: `$87/$88`
 * x, `$89/$8A` y), a long level in parts of up to 8 192 px along its long side. Read in place
 * (`BATTLETOADS_LEVELS=` to change the folder).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readPng, type Picture } from './png-read.ts';

export const LEVELS_DIR =
  process.env.BATTLETOADS_LEVELS ?? `${process.env.HOME}/battletoads_mega_hack copy/battletoads-tools-next/public/levels-v2`;

/** The levels in play order: the level id `$0010` (STATUS §2), the name, the workshop's folder. */
export const LEVELS: { id: number; label: string; dir: string; rooms?: number }[] = [
  { id: 0x01, label: 'Level 1 — Ragnarok’s Canyon', dir: 'level01' },
  { id: 0x02, label: 'Level 2 — Wookie Hole', dir: 'level02' },
  { id: 0x03, label: 'Level 3 — Turbo Tunnel', dir: 'level03' },
  { id: 0x04, label: 'Level 4 — Arctic Caverns', dir: 'level04' },
  { id: 0x0c, label: 'Level 5 — Surf City', dir: 'level05' },
  { id: 0x08, label: 'Level 6 — Karnath’s Lair', dir: 'level06', rooms: 4 },
  { id: 0x06, label: 'Level 7 — Volkmire’s Inferno', dir: 'level07' },
  { id: 0x07, label: 'Level 8 — Intruder Excluder', dir: 'level08' },
  { id: 0x0b, label: 'Level 9 — Terra Tubes', dir: 'level09' },
  { id: 0x09, label: 'Level 10 — Rat Race', dir: 'level10' },
  { id: 0x0a, label: 'Level 11 — Clinger Winger', dir: 'level11' },
  { id: 0x05, label: 'Level 12 — The Revolution', dir: 'level12' },
];

/** The page level (1-based) of a level id, or 0. */
export const pageOf = (id: number) => LEVELS.findIndex((l) => l.id === id) + 1;

interface Entry {
  id: number;
  room: number | null;
  dir: string;
  width: number;
  height: number;
  parts: string[];
}

export function index(): Entry[] {
  return JSON.parse(readFileSync(`${LEVELS_DIR}/index.json`, 'utf8')).levels;
}

/** The parts of a map (file names) and where each lies, in world pixels. */
export function partsOf(e: Entry): { file: string; x: number; y: number; w: number; h: number }[] {
  const wide = e.width >= e.height;
  let at = 0;
  return e.parts.map((p) => {
    const file = `${e.dir}/map${p}.png`;
    const pic = readPng(`${LEVELS_DIR}/${file}`);
    const part = { file, x: wide ? at : 0, y: wide ? 0 : at, w: pic.width, h: pic.height };
    at += wide ? pic.width : pic.height;
    return part;
  });
}

export interface LevelMap {
  width: number;
  height: number;
  /** The map's colour at a world pixel, 0xRRGGBB, or -1 off the map. */
  at(x: number, y: number): number;
}

const cache = new Map<string, LevelMap>();

export function mapOf(id: number, room: number | null = null): LevelMap {
  const key = `${id}/${room}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const e = index().find((l) => l.id === id && (room === null || l.room === room));
  if (!e) throw new Error(`no map for level ${id.toString(16)} room ${room}`);
  const pics: { x: number; y: number; p: Picture }[] = [];
  const wide = e.width >= e.height;
  let at = 0;
  for (const part of e.parts) {
    const p = readPng(`${LEVELS_DIR}/${e.dir}/map${part}.png`);
    pics.push({ x: wide ? at : 0, y: wide ? 0 : at, p });
    at += wide ? p.width : p.height;
  }
  const map: LevelMap = {
    width: e.width,
    height: e.height,
    at(x, y) {
      for (const { x: px, y: py, p } of pics) {
        const lx = x - px;
        const ly = y - py;
        if (lx >= 0 && ly >= 0 && lx < p.width && ly < p.height) return p.rgb[ly * p.width + lx];
      }
      return -1;
    },
  };
  cache.set(key, map);
  return map;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  const all = index();
  // One page level a map: Karnath's Lair's four rooms are four (`$F0` + 1 is the room, STATUS §4).
  const levels = LEVELS.flatMap((l, i) =>
    all
      .filter((e) => e.id === l.id)
      .map((e) => ({ level: i + 1, id: l.id, room: e.room, label: l.label + (e.room ? `, room ${e.room}` : ''), w: e.width, h: e.height, pieces: partsOf(e) })),
  ).map((l, k) => ({ n: k + 1, ...l }));
  writeFileSync('out/levels/maps.json', JSON.stringify({ source: LEVELS_DIR, levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} part(s)`);
  void existsSync;
}
