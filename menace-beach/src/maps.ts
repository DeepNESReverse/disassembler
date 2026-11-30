/**
 * Every area's map drawn whole from the cartridge (`level.ts`, `render.ts`), in the game's order:
 * the area table at `$A8C3` (indexed by `$0002` = 2 × the area `$0001`, `$D547`) gives each area's
 * block list; its look (CHR bank and palette) is the one the game set when it entered the area
 * (`src/experiments/visit-worlds.ts`, out/levels/areas.json).
 *   node --experimental-strip-types --no-warnings src/maps.ts [out dir, out/levels]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { listAt, prg } from './level.ts';
import { drawList, type Look } from './render.ts';

/** The area table: the list each area walks (`$A8C3 + 2 × area`); `$A8FF` is none (a cut scene). */
export function areaList(area: number): number {
  const o = 0xa8c3 + 2 * area - 0x8000;
  return prg[o] | (prg[o + 1] << 8);
}

/** The areas that are worlds, with their names on the page, and the two after world 12. */
export const WORLDS: { area: number; name: string }[] = [
  { area: 2, name: 'World 1' },
  { area: 4, name: 'World 2' },
  { area: 6, name: 'World 3' },
  { area: 7, name: 'World 4' },
  { area: 9, name: 'World 5' },
  { area: 10, name: 'World 6' },
  { area: 12, name: 'World 7' },
  { area: 13, name: 'World 8' },
  { area: 15, name: 'World 9' },
  { area: 16, name: 'World 10' },
  { area: 18, name: 'World 11' },
  { area: 20, name: 'World 12' },
  { area: 21, name: "Alex's (the end)" },
  { area: 23, name: 'Area 23' },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] ?? 'out/levels';
  mkdirSync(dir, { recursive: true });
  const looks = new Map<number, Look>(
    (JSON.parse(readFileSync(join(dir, 'areas.json'), 'utf8')) as { area: number; look: Look }[]).map((a) => [a.area, a.look])
  );
  const levels: { n: number; label: string; src: string; w: number; h: number; area: number }[] = [];
  for (const { area, name } of WORLDS) {
    // The table points two bytes before a list's first block (the `$FFFF` mark's place), as `$85AB` reads it.
    const pointers = listAt(areaList(area) - 2);
    const look = looks.get(area);
    if (!look) continue;
    const { pixels, width, height } = drawList(pointers, look);
    const src = `area-${String(area).padStart(2, '0')}.png`;
    writeFileSync(join(dir, src), encodePng(pixels, width, height, 1));
    // The page's levels: the twelve worlds (the end's one black block and area 23 are left off it).
    if (name.startsWith('World')) levels.push({ n: levels.length + 1, label: name, src, w: width, h: height, area });
    console.log(`${name} (area ${area}): list $${areaList(area).toString(16)}, ${pointers.length} blocks, ${width}×${height}`);
  }
  writeFileSync(join(dir, 'maps.json'), JSON.stringify({ levels }, null, 1));
}
