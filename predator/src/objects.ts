/**
 * The things standing in each stage (STATUS §7): bytes 0-1 of every 32-px column record, byte 0
 * `$D0 + kind` an object (the eight slots at `$05E4`) or `$C0 + kind` an item box (the four at
 * `$0100`), byte 1 `$F0 + row` (16-px rows); `$FF $FF` / `$FE $FE` nothing. Placed on the page's
 * stage pictures (maps.ts: sections glued `STEP` px apart) → out/levels/objects.json:
 *   { levels: { <page level>: [{ id, x, y, section }] }, kinds: { <id>: { name, group, note, count,
 *   picture } } } — id 'o' / 'i' + the kind in hex (src/kind-names.ts), x, y where the thing's
 * sprites start on the picture: the slot's x and y (`$E440`: the column's left, row × 16) are the
 * screen's, its sprites one line under y (as every sprite), the field from line 32.
 *   node --experimental-strip-types --no-warnings src/objects.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { prg, walk } from './level.ts';
import { STEP } from './render.ts';
import { placeOf } from './maps.ts';
import { NAMES } from './kind-names.ts';
import { existsSync, readFileSync } from 'node:fs';

const banked = (bank: number, a: number) => prg[bank * 0x4000 + (a - 0x8000)];
type Thing = { id: string; x: number; y: number; section: number };
const levels: Record<number, Thing[]> = {};
const count = { object: new Map<number, number>(), item: new Map<number, number>() };
for (const s of walk().stages) {
  const place = placeOf(s.number);
  if (!place) continue;
  const list: Thing[] = (levels[place.n] = []);
  s.sections.forEach((sec, k) => {
    for (let c = 0; c < s.width / 32; c++) {
      const b0 = banked(s.bank, sec.columns + 16 * c), b1 = banked(s.bank, sec.columns + 16 * c + 1);
      if (b0 < 0xc0 || b0 >= 0xf0 || b1 < 0xf0) continue;
      const cls = b0 >= 0xd0 ? 'object' : 'item';
      const kind = b0 - (cls === 'object' ? 0xd0 : 0xc0);
      list.push({ id: (cls === 'object' ? 'o' : 'i') + kind.toString(16).padStart(2, '0'), x: c * 32, y: k * STEP + (b1 - 0xf0) * 16 + 1 - 32, section: k });
      count[cls].set(kind, (count[cls].get(kind) ?? 0) + 1);
    }
  });
}
// The pictures from src/objects-table.ts (out/levels/kinds.json), where the run shows the kind.
const pictured = existsSync('out/levels/kinds.json') ? JSON.parse(readFileSync('out/levels/kinds.json', 'utf8')).kinds : [];
const kinds: Record<string, unknown> = {};
for (const cls of ['object', 'item'] as const)
  for (const [kind, n] of [...count[cls]].sort((a, b) => a[0] - b[0])) {
    const id = cls[0] + kind.toString(16).padStart(2, '0');
    const [name, group, note] = NAMES[id] ?? [`kind $${kind.toString(16)}`, 'enemy'];
    const pic = pictured.find((p: { id: string }) => p.id === id);
    kinds[id] = { name, group, note, count: n, picture: pic?.picture ?? null, w: pic?.w, h: pic?.h };
  }
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/objects.json', JSON.stringify({ levels, kinds }) + '\n');
const n = (cls: 'object' | 'item') => [...count[cls].values()].reduce((a, b) => a + b, 0);
console.log(`${n('object')} objects of ${count.object.size} kinds, ${n('item')} item boxes of ${count.item.size} kinds → out/levels/objects.json`);
