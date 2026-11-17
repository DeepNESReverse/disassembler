/**
 * The maps the page shows (its levels) in the game's order, as the run enters them (STATUS §3),
 * then the maps the run never enters (STATUS §6). Each map is a level of its own for now, at its own
 * coordinates (the camera's: STATUS §5). Map $0A is left out: the game itself draws it as noise
 * (STATUS §6). The names are what the maps show.
 *   placeOf(map) → { n }: the page level of a map
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json for the page
 */
import { writeFileSync } from 'node:fs';
import { mapData } from './level.ts';

export const LEVELS: { map: number; label: string; run: boolean }[] = [
  { map: 0x0d, label: 'China — the junk', run: true },
  { map: 0x0e, label: 'China — the Great Wall', run: true },
  { map: 0x0f, label: 'China — the Great Wall, further', run: true },
  { map: 0x15, label: 'China — the Wall’s end', run: true },
  { map: 0x0c, label: 'North Pole — the ice caves', run: true },
  { map: 0x0b, label: 'North Pole — the shaft and the igloos', run: true },
  { map: 0x00, label: 'Egypt — the pyramid', run: true },
  { map: 0x01, label: 'Egypt — the desert', run: true },
  { map: 0x02, label: 'Egypt — the Sphinx', run: true },
  { map: 0x12, label: 'Egypt — the fakir', run: true },
  { map: 0x04, label: 'Hollywood — the ship', run: true },
  { map: 0x03, label: 'Hollywood — the rigging', run: true },
  { map: 0x05, label: 'Hollywood — the lake at night', run: true },
  { map: 0x06, label: 'Hollywood — the cave', run: true },
  { map: 0x07, label: 'Hollywood — the wall of tombstones', run: true },
  { map: 0x08, label: 'Hollywood — the room from above', run: true },
  { map: 0x09, label: 'Hollywood — the studio', run: true },
  { map: 0x10, label: 'Not on the run’s way — map $10', run: false },
  { map: 0x11, label: 'Not on the run’s way — map $11', run: false },
  { map: 0x13, label: 'Not on the run’s way — map $13', run: false },
  { map: 0x14, label: 'Not on the run’s way — map $14', run: false },
  { map: 0x16, label: 'Not on the run’s way — map $16', run: false },
];

const hex = (v: number) => v.toString(16).padStart(2, '0');

export function placeOf(map: number): { n: number } | null {
  const i = LEVELS.findIndex((l) => l.map === map);
  return i < 0 ? null : { n: i + 1 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = LEVELS.map((l, i) => {
    const d = mapData(l.map);
    return { n: i + 1, map: l.map, label: l.label, src: `${hex(l.map)}.png`, w: d.width * 256, h: d.height * 240, run: l.run };
  });
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} map ${hex(l.map)} ${l.label}: ${l.w} × ${l.h}`);
}
