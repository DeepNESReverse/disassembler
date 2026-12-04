/**
 * The things standing in each stage (STATUS §7): bytes 0-1 of every 32-px column record, byte 0
 * `$D0 + kind` an object (the eight slots at `$05E4`) or `$C0 + kind` an item box (the four at
 * `$0100`), byte 1 `$F0 + row` (16-px rows); `$FF $FF` / `$FE $FE` nothing. Placed on the page's
 * stage pictures (maps.ts: sections glued `STEP` px apart) → out/levels/objects.json:
 *   { levels: { <page level>: [{ class: 'object' | 'item', kind, x, y, section }] }, kinds: … }
 * x, y are the block's top left on the picture (32 × 16 px).
 *   node --experimental-strip-types --no-warnings src/objects.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { prg, walk } from './level.ts';
import { STEP } from './render.ts';
import { placeOf } from './maps.ts';

const banked = (bank: number, a: number) => prg[bank * 0x4000 + (a - 0x8000)];
type Thing = { class: 'object' | 'item'; kind: number; x: number; y: number; section: number };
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
      list.push({ class: cls, kind, x: c * 32, y: k * STEP + (b1 - 0xf0) * 16, section: k });
      count[cls].set(kind, (count[cls].get(kind) ?? 0) + 1);
    }
  });
}
const kinds = Object.fromEntries(
  (['object', 'item'] as const).map((cls) => [cls, Object.fromEntries([...count[cls]].sort((a, b) => a[0] - b[0]))]),
);
mkdirSync('out/levels', { recursive: true });
writeFileSync('out/levels/objects.json', JSON.stringify({ levels, kinds }) + '\n');
const n = (cls: 'object' | 'item') => [...count[cls].values()].reduce((a, b) => a + b, 0);
console.log(`${n('object')} objects of ${count.object.size} kinds, ${n('item')} item boxes of ${count.item.size} kinds → out/levels/objects.json`);
