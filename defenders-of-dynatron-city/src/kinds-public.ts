/**
 * The Objects chapter's table for xrom (its objectKinds.ts `Raw`), from out/levels/objects.json — the
 * game's part of the kit's public.ts (game.json `maps.objects`), as Predator's: each kind
 * (src/objects.ts, names from src/kind-names.ts) with its picture (src/objects-table.ts), how many the
 * placed monsters' list puts and on which of the page's levels (out/levels/maps.json, by area).
 * Kinds the list does not put (the heroes, the streets' monsters made at random, what they throw)
 * have `count` null and `code` true: the levels named are where the run (or a script) shows them.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface Kind { name: string; group: string; note?: string; count: number; listed: number; picture: string | null; w?: number; h?: number; runAreas: number[]; from: string | null }

export function kindsPublic(levels: string) {
  const placed = JSON.parse(readFileSync(resolve(levels, 'objects.json'), 'utf8')) as { areas: Record<string, { id: string }[]>; kinds: Record<string, Kind> };
  const mapsFile = resolve(levels, 'maps.json');
  const pageLevels = existsSync(mapsFile) ? (JSON.parse(readFileSync(mapsFile, 'utf8')).levels as { n: number; area: number | null }[]) : [];
  /** The page's own level of an area (the one that is that area alone). */
  const levelOf = (area: number) => pageLevels.find((l) => l.area === area)?.n;
  const objects = Object.entries(placed.kinds).map(([id, k]) => {
    const areas = new Set<number>(k.runAreas);
    for (const [a, list] of Object.entries(placed.areas)) if (list.some((t) => t.id === id)) areas.add(Number(a));
    const [kind, set] = id.slice(1).split('-');
    return {
      id: `$${kind.toUpperCase()}${set ? ` (set $${set.toUpperCase()})` : ''}`,
      name: k.name,
      group: k.group,
      worth: null,
      count: k.listed ? k.listed : null,
      sections: [...areas].map(levelOf).filter((n): n is number => n !== undefined).sort((a, b) => a - b),
      ...(k.note || k.from === 'forced' ? { note: [k.note, k.from === 'forced' ? 'drawn by the game in its area loaded by hand (the TAS never meets it)' : ''].filter(Boolean).join('; ') } : {}),
      ...(k.listed ? {} : { code: true }),
      img: k.picture,
      w: k.w ?? 16,
      h: k.h ?? 16,
    };
  });
  const words = {
    intro: 'Everything that walks, flies or is thrown in Dynatron City, kind by kind, read from the cartridge and drawn as the game draws it on the TAS, which plays the whole game. The streets have no list: their robots are made at random at the edge of the screen, of more kinds as streets are cleared. The sewers and the Proto Cola factory have one list, forty monsters with their places, made when the hero comes in and gone for good once the place is cleared. The bosses are put by their places’ own code: the blimp and the Monster Maker are drawn in the background and hit through a fixed slot.',
    place: 'put by the list',
    where: 'map',
    groups: {
      hero: 'The heroes: the six the menu lets you switch between.',
      enemy: 'Dr. Mayhem’s monsters.',
      boss: 'The bosses: the blimp and the Mutant Monster Maker (their targets), the mall boss, the hero clones of the Proto Cola factory, Dr. Mayhem.',
      shot: 'What heroes and monsters throw: a slot’s shot lives in the slot 16 after it.',
      hazard: 'The Proto Cola factory’s rings.',
      effect: 'Flashes, and the shade over a hero in a doorway.',
    },
  };
  return { words, objects };
}
