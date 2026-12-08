/**
 * The Objects chapter's table for xrom (its objectKinds.ts `Raw`): out/levels/kinds.json and the
 * pictures it names, out/levels/kinds-xrom/<file>.png — copied by src/public.ts into the maps'
 * folder (public/maps/alien-3/kinds.json + kinds/).
 *
 * The kinds are the object types of the level tables ($1E, `$04E0`; STATUS §14, §32, §33) and the
 * item kinds of the item tables ($22; §32-§33); counts and levels from out/levels/objects.json
 * (src/objects.ts) and the item tables; each picture from src/objects-table.ts
 * (out/levels/kinds/<key>.png), the level it was taken on named in PICK.
 *   node --experimental-strip-types src/kinds-public.ts
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Level, LEVELS } from './level.ts';
import { loadCart } from './render.ts';

const repo = resolve(import.meta.dirname, '..');
const levelsDir = resolve(repo, 'out/levels');
const prg = loadCart().prg;

type Group = 'hero' | 'boss' | 'enemy' | 'shot' | 'hazard' | 'gear' | 'family' | 'platform' | 'effect' | 'other';
type Row = { id: string; name: string; group: Group; pick: string; note?: string; type?: number; anim?: number; item?: number; count?: number; sections?: number[] };

// The objects' level tables: type, X, the animation it starts in (field 7 → `$04C0`).
const placed: { level: number; type: number; anim: number; spare: boolean }[] = [];
const items: { level: number; kind: number }[] = [];
for (let n = 0; n < LEVELS; n++) {
  const h = new Level(prg, n).header;
  const ptr = (cell: number) => h.bytes[cell - 4 + 12] | (h.bytes[cell - 4 + 13] << 8);
  const b = (a: number) => prg[h.blocksBank * 0x2000 + (a & 0x1fff)];
  const t = ptr(0x1e), it = ptr(0x22);
  for (let i = 1; i < 32; i++) {
    const x = b(t + i) | (b(t + 32 + i) << 8);
    placed.push({ level: n + 1, type: b(t + 128 + i), anim: b(t + 224 + i), spare: x >= 2048 });
  }
  for (let i = 0; i < 16; i++) if ((b(it + i) | (b(it + 16 + i) << 8)) < 2048) items.push({ level: n + 1, kind: b(it + 64 + i) });
}

const ROWS: Row[] = [
  { id: 'slot 0', name: 'Ripley', group: 'hero', pick: 'hero-1', sections: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], note: 'slot 0: the level table’s first entry is where she starts' },
  { id: '$0D', name: 'the boss alien', group: 'boss', type: 0x0d, pick: 'td.a2-3', note: 'the boss rooms’ (levels 3, 6, 9, 12; two on 12)' },
  { id: '$0E', name: 'the boss’s spit', group: 'shot', type: 0x0e, pick: 'te-3', note: 'five slots a boss room, parked out of the room until it spits' },
  { id: '$02', name: 'alien', group: 'enemy', type: 0x02, anim: 0, pick: 't2-1', note: 'wakes when Ripley comes near and runs at her' },
  { id: '$02.4', name: 'alien lying in wait', group: 'enemy', type: 0x02, anim: 4, pick: 't2.a4-1', note: 'kind $02 started flat (animation 4): it gets up as she comes' },
  { id: '$02.3', name: 'alien rearing up', group: 'enemy', type: 0x02, anim: 3, pick: 't2.a3-5', note: 'kind $02 started in animation 3' },
  { id: '$0C', name: 'alien', group: 'enemy', type: 0x0c, pick: 'tc-1', note: 'walks and runs as $02 does (the same handler and walk); a kind of its own in the tables' },
  { id: '$07', name: 'crouching alien', group: 'enemy', type: 0x07, pick: 't7-1', note: 'low on its legs; it shares the climbing and rising animations with $08 and $09' },
  { id: '$09', name: 'alien on a ladder', group: 'enemy', type: 0x09, pick: 't9-1' },
  { id: '$08', name: 'thing on the ceiling', group: 'enemy', type: 0x08, pick: 't8-1', note: 'a stub under a pipe that opens its claws as Ripley passes below (animation 2), then closes; level 1 only' },
  { id: '$01', name: 'egg', group: 'hazard', type: 0x01, pick: 't1.a2-1', note: 'drawn open; it opens when Ripley comes within two blocks (64 px); one point of damage. The run never wakes one on screen: drawn from a flight with no clip' },
  { id: '$06', name: 'prisoner', group: 'family', type: 0x06, pick: 't6-1', note: 'freed at a touch; “Pr:” on the status bar counts those left' },
  { id: '$03', name: 'lift', group: 'platform', type: 0x03, pick: 't3-1' },
  { id: '$0A', name: 'blast', group: 'effect', type: 0x0a, pick: 'ta-1', note: 'one slot a level, parked out of the world until a launcher shell hits' },
  { id: 'item 0', name: 'pulse rifle ammo', group: 'gear', item: 0, pick: 'i0-2', note: '+100 rounds for the rifle (up to 99)' },
  { id: 'item 1', name: 'grenade launcher shells', group: 'gear', item: 1, pick: 'i1-2', note: '+50 for the launcher' },
  { id: 'item 2', name: 'flamethrower fuel', group: 'gear', item: 2, pick: 'i2-2', note: '+100 for the flamethrower' },
  { id: 'item 5', name: 'hand grenades', group: 'gear', item: 5, pick: 'i5-2', note: '+50 grenades' },
  { id: 'item 3', name: 'motion tracker', group: 'gear', item: 3, pick: 'i3-1', note: '+110 charge (up to 99); one goes every 50 frames while it shows what moves around her' },
  { id: 'item 4', name: 'first-aid kit', group: 'gear', item: 4, pick: 'i4-1', note: '+8 life (of 24), a point a frame' },
];

const used = ROWS.map((r) => {
  let list: { level: number }[] = [];
  if (r.type !== undefined) list = placed.filter((p) => p.type === r.type && (r.anim === undefined || p.anim === r.anim) && (!p.spare || r.group === 'boss' || r.group === 'shot' || r.group === 'effect'));
  if (r.item !== undefined) list = items.filter((p) => p.kind === r.item);
  return { ...r, count: r.count ?? (list.length || null), sections: r.sections ?? [...new Set(list.map((p) => p.level))].sort((a, b) => a - b) };
});

mkdirSync(resolve(levelsDir, 'kinds-xrom'), { recursive: true });
const objects = used.map((r) => {
  const file = `${r.pick.replace(/\./g, '-')}.png`;
  copyFileSync(resolve(levelsDir, 'kinds', `${r.pick}.png`), resolve(levelsDir, 'kinds-xrom', file));
  const png = readFileSync(resolve(levelsDir, 'kinds', `${r.pick}.png`));
  return { id: r.id, name: r.name, group: r.group, worth: null, count: r.count, sections: r.sections, ...(r.note ? { note: r.note } : {}), img: `kinds/${file}`, w: png.readUInt32BE(16), h: png.readUInt32BE(20) };
});
const words = {
  intro: 'Everything the twelve levels hold, kind by kind, read from the cartridge. Each level has a table of 32 objects — where each stands and its kind — all loaded when the level starts, and a table of up to 16 items beside it. Drawn as the game draws them, sprite by sprite, from Randil’s TAS; the eggs, which the run never wakes on screen, from a flight with no clip. The id is the kind byte of the tables; aliens of kind $02 that start lying or rearing up are shown apart ($02.4, $02.3: the animation they start in).',
  place: 'in the tables',
  where: 'level',
  groups: {
    hero: 'Ripley has slot 0.',
    boss: 'The big alien of the boss rooms: 200 points of damage on level 3, 210 on 6, 220 on 9, 230 on 12.',
    shot: 'What the boss spits, five at a time.',
    enemy: 'They come at her. Every alien takes 5 points of damage on levels 1–3, 6 on 4–6, 8 on 7–9 and 10 on 10–12; a pulse rifle round does 2, a launcher shell 4.',
    hazard: 'They sit on ledges, two or three together.',
    family: 'The ones Ripley has come for: a touch frees each.',
    platform: 'The yellow-and-black platforms.',
    effect: 'Where a grenade launcher shell hits.',
    gear: 'The items: ammo for the four weapons, the motion tracker and first aid.',
  },
  titles: { family: 'Prisoners', platform: 'Lifts', shot: 'Spit', hazard: 'Eggs', gear: 'Items' },
};
writeFileSync(resolve(levelsDir, 'kinds.json'), JSON.stringify({ words, objects }, null, 1) + '\n');
console.log(objects.map((o) => `${o.id} ${o.name} (${o.group}) ×${o.count} levels ${o.sections.join(',')} ${o.img} ${o.w}×${o.h}`).join('\n'));
