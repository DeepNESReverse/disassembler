/**
 * The maps the page shows (STATUS §5): the six levels in the game's order (`$A86D`: scenes 1-6), each
 * cut from its scene's map (level.ts) into the parts the game shows apart, at 1:1, background only.
 *
 * - Level 1's map (2016 px) holds three parts side by side: the pier the walk scrolls over (x 0-1471:
 *   the camera stops at 1218 by the BOAT SHOP), the shed's inside (1472-1727, one screen: the door
 *   objects at `$B3F4` records 3-4, kind `$16`, put the camera at `$B8` = 184 tiles, `$E4DC`; reached by
 *   Up at the first shed, experiments/doors.ts), and a stretch of pier piles over water (1728-2015) that
 *   no door record of level 1 leads to (STATUS Open). They are laid apart: the pier on top, the shed
 *   under the first shed's door, the piles beside it.
 * - Levels 2-6: one piece, the whole map (level 4's 512 px is the space backdrop the camera wraps on).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/*.png + maps.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { sceneMap } from './level.ts';
import { draw } from './render.ts';

interface Part { id: string; label: string; x0: number; w: number; at: [number, number] }

const GAP = 16;
/**
 * The levels' names. The game never titles a level: each one's briefing (ASCII at PRG `02833`'s
 * pointers, STATUS §2) names the place, and the names are those words — 1 `02C75` "RID THE PIER",
 * 2 `02D16` "A BACKUP BOAT IS HIDDEN IN THE SMALL DOCK" (the swamp ends at its docks), 3 `02DB7`
 * "TECHNOPOLIS NEEDS YOUR HELP" (and TECHNOPOLIS on a sign in the map), 4 `02E58` "DESTROY HIS DRUG
 * SATELLITE ON THE WAY", 5 `02EF9` "PITBULL'S EVIL HITECH CENTER", 6 `02F9A` "DESTROY THE CONTROL
 * CENTER". The briefings call each level a mission ("MISSION BRIEFING", "NEXT MISSION").
 */
export const NAMES = ['', 'The Pier', 'The Small Dock', 'Technopolis', 'The Drug Satellite', 'The Hitech Center', 'The Control Center'];
/** Per level the parts of its map: map x0, width, and where the piece goes on the level's canvas. */
const PARTS: Record<number, Part[]> = {
  1: [
    { id: 'level-1', label: 'The Pier', x0: 0, w: 1472, at: [0, 0] },
    { id: 'level-1-shed', label: 'The Pier: the shed inside', x0: 1472, w: 256, at: [0, 192 + GAP] },
    { id: 'level-1-piles', label: 'The Pier: piles over water (no door leads here)', x0: 1728, w: 288, at: [256 + GAP, 192 + GAP] },
  ],
};

export const LEVELS = [1, 2, 3, 4, 5, 6].map((n) => {
  const map = sceneMap(n);
  const parts = PARTS[n] ?? [{ id: `level-${n}`, label: NAMES[n], x0: 0, w: map.w * 8, at: [0, 0] as [number, number] }];
  const h = map.h * 8;
  const pieces = parts.map((p) => ({ id: p.id, label: p.label, src: `${p.id}.png`, x: p.at[0], y: p.at[1], w: p.w, h, mapX: p.x0 }));
  return {
    n,
    label: NAMES[n],
    scene: n,
    w: Math.max(...pieces.map((p) => p.x + p.w)),
    h: Math.max(...pieces.map((p) => p.y + p.h)),
    map: { prg: map.offset, w: map.w, h: map.h, chr: map.chrBase, palette: map.paletteAt },
    pieces,
  };
});

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('out/levels', { recursive: true });
  for (const l of LEVELS) {
    const map = sceneMap(l.n);
    for (const p of l.pieces) {
      const { w, h, px } = draw(map, p.mapX, 0, p.w, p.h);
      writeFileSync(`out/levels/${p.src}`, encodePng(px, w, h, 1));
      console.log(`${p.src}: map x ${p.mapX}-${p.mapX + w - 1}, ${w}×${h} at (${p.x}, ${p.y})`);
    }
    console.log(`${l.label}: ${l.w}×${l.h}, ${l.pieces.length} piece(s)`);
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels: LEVELS }, null, 1) + '\n');
}
