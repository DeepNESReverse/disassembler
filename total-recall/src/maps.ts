/**
 * The maps the page shows, in the game's order: the areas the run plays (STATUS §2, §4), each its
 * 128 columns (out/levels/a<n>.png, src/render.ts). The scenes between levels and the title are
 * left out. Page level n is the n-th of PAGE. The sewer (area 2) is there too though the run never
 * goes down it (STATUS §9): the maps cover every area a player can walk.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json, a<n>-<k>.png
 *
 * The game shows no level names or numbers on screen in the run (its words are packed like its
 * maps, STATUS §6): until they are read, a level is labelled with the game's own area number `$A6`
 * and what it shows.
 *
 * An area is laid as pieces (STATUS §7): runs of its columns, each where it stands in the world. The
 * game keeps an area's 128 columns in one row, but in two of them the player does not walk along
 * that row: the camera jumps (src/experiments/camera-jumps.ts) where the player climbs out of the
 * top of the screen or drops out of its bottom, or goes through a door. The city (area 11) is two
 * rows, its roofs (columns 63-127) over its street (0-62); the building (area 15) eight rooms of 16
 * columns, two wide and four high, each where the ladders and doors the run takes put it. Every
 * other area is one piece. Then the seams set by eye on the page (its "seams" switch, the server's
 * POST /joins): data/joins-user.json, { "<area>-<k>": { dx, dy } } — a piece moved from its place.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { BLOCKS, loadArea, usedColumns } from './level.ts';
import { renderArea } from './render.ts';

/** The areas in the run's order, with what each shows. */
export const PAGE: { area: number; label: string }[] = [
  { area: 1, label: 'Area 1 — the street' },
  // Off the speedrun's way (STATUS §9): a man on the street drags Quaid down here.
  { area: 2, label: 'Area 2 — the sewer (off the speedrun’s way)' },
  { area: 3, label: 'Area 3 — the office' },
  { area: 5, label: 'Area 5 — the security station' },
  { area: 7, label: 'Area 7 — the subway' },
  { area: 15, label: 'Area 15 — the building (eight rooms)' },
  { area: 10, label: 'Area 10 — the pipes' },
  { area: 18, label: 'Area 18 — the maze' },
  { area: 11, label: 'Area 11 — the city' },
  { area: 16, label: 'Area 16 — the caves' },
  { area: 19, label: 'Area 19 — the deep caves' },
  { area: 14, label: 'Area 14 — the reactor' },
];

/** Page level (1-based) of area `a`, 0 if the page does not show it. */
export const pageOf = (a: number) => PAGE.findIndex((p) => p.area === a) + 1;

const H = BLOCKS * 16, ROOM = 256;
/**
 * The areas laid as more than one piece: columns `from`-`to`, at (x, y) on the area's map.
 * The building's rooms, by the run's moves (camera-jumps.ts, the hero leaving at the top or the
 * bottom of the field, or at mid height through a door): 0 up 1 up 2, 2 door → 4, 4 down 5 down 6,
 * 4 up 7, 7 door ← 3. So rooms 0-3 stand in the left column (0 at the bottom, 3 at the top), 6, 5,
 * 4, 7 in the right, bottom to top. The city: the street up the ladders to the roofs and back down.
 */
const LAID: Record<number, { from: number; to: number; x: number; y: number; label: string }[]> = {
  11: [
    { from: 0, to: 62, x: 0, y: H, label: 'the street (columns 0-62)' },
    { from: 63, to: 127, x: 0, y: 0, label: 'the roofs (columns 63-127)' },
  ],
  15: [0, 1, 2, 3, 4, 5, 6, 7].map((r) => {
    const [col, row] = [[0, 3], [0, 2], [0, 1], [0, 0], [1, 1], [1, 2], [1, 3], [1, 0]][r];
    return { from: r * 16, to: r * 16 + 15, x: col * ROOM, y: row * H, label: `room ${r} (columns ${r * 16}-${r * 16 + 15})` };
  }),
};

export type Piece = {
  id: string;
  from: number;
  to: number;
  x: number;
  y: number;
  w: number;
  h: number;
  src: string;
  label: string;
  user?: { dx: number; dy: number };
};

if (import.meta.main) {
  const user: Record<string, { dx: number; dy: number }> = existsSync('data/joins-user.json')
    ? JSON.parse(readFileSync('data/joins-user.json', 'utf8'))
    : {};
  const levels = PAGE.map(({ area, label }, i) => {
    const laid = LAID[area] ?? [{ from: 0, to: usedColumns(loadArea(area)) - 1, x: 0, y: 0, label: 'the whole area' }];
    const pieces: Piece[] = laid.map((l, k) => {
      const id = `${area}-${k}`;
      const u = user[id];
      const src = laid.length > 1 ? `a${area}-${k}.png` : `a${area}.png`;
      return { id, from: l.from, to: l.to, x: l.x + (u?.dx ?? 0), y: l.y + (u?.dy ?? 0), w: (l.to + 1 - l.from) * 16, h: H, src, label: l.label, ...(u ? { user: u } : {}) };
    });
    // A piece moved past the top or the left: the area grows that way, every piece with it.
    const gx = -Math.min(0, ...pieces.map((p) => p.x)), gy = -Math.min(0, ...pieces.map((p) => p.y));
    for (const p of pieces) (p.x += gx), (p.y += gy);
    if (laid.length > 1) {
      const { rgb, width } = renderArea(loadArea(area), true);
      for (const p of pieces) {
        const out = new Uint32Array(p.w * H);
        for (let y = 0; y < H; y++) out.set(rgb.subarray(y * width + p.from * 16, y * width + p.from * 16 + p.w), y * p.w);
        writeFileSync(`out/levels/${p.src}`, encodePng(out, p.w, H, 1));
      }
    }
    return {
      n: i + 1,
      area,
      label,
      // The levels the run never plays: the page shows their maps alone.
      ...(area === 2 ? { offRun: true } : {}),
      src: `a${area}.png`,
      w: Math.max(...pieces.map((p) => p.x + p.w)),
      h: Math.max(...pieces.map((p) => p.y + p.h)),
      pieces,
    };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.label}: ${l.w} × ${l.h}, ${l.pieces.length} piece${l.pieces.length > 1 ? 's' : ''}`);
}
