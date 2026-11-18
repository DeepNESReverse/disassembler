/**
 * The maps the page shows (its levels) in the game's order: one a scene (`$0042`, STATUS §4), each
 * as wide as the field ever showed it (out/levels/seen.json), the street three rows of screens high.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { scene } from './level.ts';
import { mapWidth, readSeen } from './render.ts';

/**
 * The page's levels: the map (`$0042`) and its name — the game's own scene number, from the card it
 * shows before a scene (src/experiments/scene-cards.ts), and what the map shows.
 */
export const LEVELS: { scene: number; label: string }[] = [
  { scene: 0, label: 'Scene 1 — the burning building' },
  { scene: 1, label: 'Scene 1 — April’s apartment' },
  { scene: 2, label: 'Scene 2 — the streets' },
  { scene: 3, label: 'Scene 2 — the sewers' },
  { scene: 4, label: 'Scene 3 — the snowy streets' },
  { scene: 5, label: 'Scene 3 — the car park' },
  { scene: 6, label: 'Scene 4 — the road' },
  { scene: 7, label: 'Scene 4 — the highway on a skateboard' },
  { scene: 8, label: 'Scene 5 — the secret factory' },
  { scene: 9, label: 'Scene 6 — the dojo' },
  { scene: 10, label: 'Scene 7 — the Technodrome' },
  { scene: 11, label: 'Scene 7 — Shredder’s room' },
];

/** The page level (1-based) of a scene, or 0. */
export const pageOf = (n: number) => LEVELS.findIndex((l) => l.scene === n) + 1;

if (import.meta.url === `file://${process.argv[1]}`) {
  const seen = readSeen();
  const levels = LEVELS.map((l, i) => {
    const s = scene(l.scene);
    const w = mapWidth(s, seen[l.scene]);
    return { n: i + 1, scene: l.scene, label: l.label, src: `${l.scene}.png`, w, h: s.height, pieces: [{ scene: l.scene, x: 0, y: 0, w, h: s.height }] };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
