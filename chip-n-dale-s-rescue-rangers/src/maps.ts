/**
 * The maps the page shows (its levels) in the game's order: one a zone (`$31`, STATUS §4), the
 * zone's whole grid of screens (out/levels/<zone>.png, src/render.ts), and the zone joined as a
 * player walks it (`joined`: out/levels/<zone>-joined.png, src/compose.ts).
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { zone } from './level.ts';
import { joined } from './compose.ts';

/**
 * The page's levels: the zone (`$31`) and its name — the letter the game's map and its "ZONE x
 * CLEAR!" card give it, and what the map shows. Zones A, C and E are the ones Aglar's run leaves out.
 */
export const LEVELS: { zone: number; label: string }[] = [
  { zone: 0, label: 'Zone 0 — the street, the wires and the laboratory' },
  { zone: 1, label: 'Zone A — the tree' },
  { zone: 2, label: 'Zone B — the kitchen' },
  { zone: 3, label: 'Zone C — the library' },
  { zone: 4, label: 'Zone D — the toy shop' },
  { zone: 5, label: 'Zone E — out in the open' },
  { zone: 6, label: 'Zone F — the shaft' },
  { zone: 7, label: 'Zone G — the casino' },
  { zone: 8, label: 'Zone H — the pipes' },
  { zone: 9, label: 'Zone I — the shop of phones and cans' },
  { zone: 10, label: 'Zone J — Fat Cat’s factory' },
];

/** The page level (1-based) of a zone, or 0. */
export const pageOf = (z: number) => LEVELS.findIndex((l) => l.zone === z) + 1;

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = LEVELS.map((l, i) => {
    const zn = zone(l.zone);
    const w = zn.cols * 256;
    const h = zn.rows * 240;
    const j = joined(l.zone);
    // The joined map (src/compose.ts): the rooms laid by their doors, the page's switch.
    const join = { src: `${zn.name}-joined.png`, w: j.cols * 256, h: j.rows * 240 };
    return { n: i + 1, zone: l.zone, label: l.label, src: `${zn.name}.png`, w, h, joined: join, pieces: [{ zone: l.zone, x: 0, y: 0, w, h }] };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
