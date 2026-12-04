/**
 * The Objects chapter's table for xrom (its objectKinds.ts `Raw`), from out/levels/objects.json — the
 * game's part of the kit's public.ts (game.json `maps.objects`), as src/public.ts wrote it inline:
 * each kind (src/objects.ts, names from src/kind-names.ts) with its picture (src/objects-table.ts),
 * how many the columns put and on which stages; the Predators, whose drawer lays no sprite, with no
 * picture.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function kindsPublic(levels: string) {
  const placed = JSON.parse(readFileSync(resolve(levels, 'objects.json'), 'utf8')) as { levels: Record<string, { id: string }[]>; kinds: Record<string, { name: string; group: string; note?: string; count: number; picture: string | null; w?: number; h?: number }> };
  const GROUP: Record<string, string> = { enemy: 'enemy', boss: 'boss', weapon: 'gear', pickup: 'gear' };
  const objects = Object.entries(placed.kinds).map(([id, k]) => ({
    id: `${id[0] === 'o' ? '' : 'box '}$${id.slice(1).toUpperCase()}`,
    name: k.name,
    group: GROUP[k.group] ?? 'other',
    worth: null,
    count: k.count,
    sections: Object.entries(placed.levels).filter(([, list]) => list.some((t) => t.id === id)).map(([n]) => Number(n)),
    ...(k.note ? { note: k.note } : {}),
    img: k.picture,
    w: k.w ?? 16,
    h: k.h ?? 16,
  }));
  const words = {
    intro: 'Everything the thirty stages put in Dutch’s way, kind by kind, read from the cartridge: each 32-px column of a stage can hold one thing, an enemy or an item box, and the game makes it when the column comes on screen. Drawn as the game draws it on the TAS, slot by slot; the weapons named as the status bar names them.',
    place: 'put in the columns',
    where: 'stage',
    groups: { boss: 'The Predators: cloaked, they lay no sprite of their own.', enemy: 'Enemies.', gear: 'The item boxes: the four weapons and the life pickups.' },
  };
  return { words, objects };
}
