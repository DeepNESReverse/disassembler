/**
 * The maps the page shows (its levels) in the game's order (STATUS §4): one map an area (`$0058`),
 * named by the scene whose "SCENE n CLEAR" screen ends it (the run's stills) and by what it shows.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { seen } from './seen.ts';

/** The page's levels: the area and its name. */
export const LEVELS: { area: number; label: string }[] = [
  { area: 0, label: 'Scene 1 — the beach and the pier' },
  { area: 1, label: 'Scene 2 — surfing the sea' },
  { area: 2, label: 'Scene 2 — the boat' },
  { area: 3, label: 'Scene 3 — the bridge' },
  { area: 4, label: 'Scene 4 — the streets' },
  { area: 5, label: 'Scene 4 — the subway' },
  { area: 6, label: 'Scene 4 — the sewers' },
  { area: 7, label: 'Scene 5 — the sewers’ end' },
  { area: 8, label: 'Scene 6 — the hall' },
  { area: 9, label: 'Scene 6 — the boss room' },
  { area: 10, label: 'Scene 7 — the lift' },
  { area: 11, label: 'Scene 7 — the roofs and the blimp' },
  { area: 12, label: 'Scene 8 — the Technodrome' },
  { area: 13, label: 'Scene 8 — the Technodrome, further' },
  { area: 14, label: 'Scene 8 — Shredder' },
];

/** The page level (1-based) of an area, or 0. */
export const pageOf = (n: number) => LEVELS.findIndex((l) => l.area === n) + 1;

if (import.meta.url === `file://${process.argv[1]}`) {
  // A map is the part of its area the run shows (seen.ts): `ox`, `oy` its top-left on the area.
  const box = seen();
  const levels = LEVELS.map((l, i) => {
    const { x: ox, y: oy, w, h } = box[l.area];
    const src = `${String(l.area).padStart(2, '0')}.png`;
    return { n: i + 1, level: l.area, label: l.label, src, w, h, ox, oy, pieces: [{ level: l.area, x: 0, y: 0, w, h }] };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
