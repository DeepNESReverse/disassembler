/**
 * The Objects chapter's table: objects-table.ts's raw kinds (out/levels/kinds-raw.json) with names and
 * groups → out/levels/kinds.json. Names are by look (each picture checked by eye, out/levels/kinds/);
 * a character's name as the game's fans know it only where the look leaves no doubt (Abobo's size,
 * Linda's whip, Willy's machine gun). Billy's picture is his own slot standing (runs/moves/c.png's
 * frame 10 759 is a wind-up; kinds/p00.png is redrawn from it).
 *   node --experimental-strip-types --no-warnings src/kinds.ts
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const NAMES: Record<string, [string, string]> = {
  p00: ['Billy', 'hero'],
  p01: ['a man in red trousers (the opening scene)', 'other'],
  p02: ['the thug carrying Marian away (the opening scene)', 'other'],
  p08: ['the thug who strikes Marian (the opening scene)', 'other'],
  e01: ['a green-skinned fighter (Willy’s room)', 'enemy'],
  e02: ['a thug in a brown vest with a knife', 'enemy'],
  e03: ['a man in green trousers lifting a crate', 'enemy'],
  e04: ['Linda, the woman with the whip', 'enemy'],
  e05: ['a bare-chested fighter in purple trousers', 'enemy'],
  e06: ['Abobo, the giant', 'boss'],
  e07: ['Willy, with the machine gun', 'boss'],
  w09: ['a baseball bat', 'gear'],
  w0a: ['a burst', 'gear'],
  w0b: ['the whip, dropped', 'gear'],
  w0c: ['a blast', 'gear'],
  w0d: ['an oil drum', 'gear'],
  w0e: ['a crate', 'gear'],
  w10: ['a burst (Willy’s room)', 'gear'],
  h0f: ['a falling rock', 'hazard'],
  h10: ['a stone block that slides out of the wall', 'hazard'],
};

interface Raw {
  key: string;
  category: number;
  type: number;
  count: number;
  missions: number[];
  first: number;
  drawn: number | null;
  img: string | null;
  w: number;
  h: number;
}
const raw: Raw[] = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8'));
if (existsSync('runs/moves/c.png')) {
  copyFileSync('runs/moves/c.png', 'out/levels/kinds/p00.png');
  const b = readFileSync('runs/moves/c.png');
  const p = raw.find((r) => r.key === 'p00');
  if (p) [p.w, p.h, p.drawn] = [b.readUInt32BE(16), b.readUInt32BE(20), 10759];
}
const CAT = ['Billy’s slot / the opening scene', 'enemy', 'what lies about', 'trap'];
const objects = [];
for (const r of raw) {
  if (!r.img) {
    console.log(`${r.key}: never drawn in the run — left out (STATUS §7)`);
    continue;
  }
  const [name, group] = NAMES[r.key] ?? [`${CAT[r.category]} $${r.type.toString(16)}`, 'other'];
  objects.push({
    kind: r.category * 256 + r.type,
    id: `${r.key[0]}$${r.type.toString(16).toUpperCase().padStart(2, '0')}`,
    name,
    group,
    item: r.category === 2,
    worth: null,
    count: r.count,
    sections: r.missions,
    note: `category ${r.category} (${CAT[r.category]}), type $${r.type.toString(16).toUpperCase().padStart(2, '0')}; first on frame ${r.first}, drawn from frame ${r.drawn}`,
    img: r.img,
    w: r.w,
    h: r.h,
  });
}
const words = {
  intro:
    'Everything the run meets, kind by kind, read from the cartridge and drawn as the game draws it. Eight object slots; each holds a category (enemy, a thing that lies about or is thrown, a trap) and a type byte, and the sprite drawer names the slot it draws, so each picture is the slot’s own sprites. The id is the category’s letter and the type.',
  place: 'sent in the run',
  where: 'mission',
  groups: {
    hero: 'Billy.',
    boss: 'The bosses.',
    enemy: 'The Black Warriors’ gang.',
    gear: 'What lies about, is picked up and thrown.',
    hazard: 'Traps.',
    other: 'The opening scene.',
  },
};
writeFileSync('out/levels/kinds.json', JSON.stringify({ words, objects }, null, 1) + '\n');
console.log(`${objects.length} kinds → out/levels/kinds.json`);
