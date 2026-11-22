/**
 * The shops, their goods, the prices and what each raises (STATUS §8), as the shop code reads them
 * (PRG bank 2 at $8000):
 *
 * - A shop's door is an exit record with bit 7 (world.ts): byte 1 the shop number → `$0686` (`$A295`).
 * - The shop's name: `$9C3C` + the word at `$9C0C + 2 × shop` (`$9BB4`), the text with `$06` as new lines.
 * - The goods: `$A3F5 + 2 × shop` points at the shop's menus (`$98C1`-`$98DF`: the cursor `$068A` picks
 *   the byte, → the item `$068F`); a menu is item numbers ended by `$7E` (leave) or `$7F` (back to the
 *   main menu) and `$FF`; a shop's menus run to the next shop's pointer.
 * - An item: `$A4F9 + 2 × item` points at its record (`$98F5`): the name up to `$05` (`$9945`), then 3
 *   bytes of price in BCD — cents, dollars, hundreds (`$9905` → `$06F5-$06F7`, compared with the money
 *   `$04C7-$04C9` at `$996D`) —, a type byte and two more, then a 16-bit mask (`$9240`, `$9259`: bit 15 the
 *   first stat … bit 6 the tenth) and one byte a set bit, the amount (`$92A6`-`$9310`: added to the stat,
 *   `$9377 + 2 × n` → `$049F + 4 n`, player 2 one byte on, capped at `$936D + n`: 63, or 127 for stamina and
 *   max power).
 * - The stats' names: the strings at `$9F46 + 2 × ($20 + n)`: PUNCH, KICK, WEAPON, THROW POWER, AGILITY,
 *   DEFENSE, STRENGTH, WILL POWER, STAMINA, MAX POWER.
 *
 *   node --experimental-strip-types --no-warnings src/items.ts   → out/levels/shops.json
 */
import { writeFileSync } from 'node:fs';
import { PRG } from './level.ts';
import { exitsOf, placeName, text } from './world.ts';

/** A byte of PRG bank 2 at $8000 (16 KB bank 2: PRG $8000-$BFFF). */
const b2 = (a: number) => PRG[0x8000 + (a - 0x8000)];
const w2 = (a: number) => b2(a) | (b2(a + 1) << 8);

export const STATS = ['PUNCH', 'KICK', 'WEAPON', 'THROW POWER', 'AGILITY', 'DEFENSE', 'STRENGTH', 'WILL POWER', 'STAMINA', 'MAX POWER'];
export const STAT_CELLS = Array.from({ length: 10 }, (_, n) => w2(0x9377 + 2 * n));
export const STAT_CAPS = Array.from({ length: 10 }, (_, n) => b2(0x936d + n));

function str(p: number, stop = 5): number[] {
  const out: number[] = [];
  for (let i = 0; i < 64 && b2(p + i) !== stop; i++) out.push(b2(p + i));
  return out;
}

export function shopName(shop: number): string {
  return text(str(0x9c3c + w2(0x9c0c + 2 * shop)).map((c) => (c === 6 ? 0 : c))).replace(/\s+/g, ' ').trim();
}

export interface Item {
  n: number;
  name: string;
  price: number; // cents
  bytes: number[];
  type: number;
  mask: number;
  raises: { stat: string; by: number }[];
  /** Mask bits below the ten stats (bits 5-0), not decoded. */
  other: number;
}

export function item(n: number): Item {
  const p = w2(0xa4f9 + 2 * n);
  const name = str(p);
  let q = p + name.length + 1;
  const bcd = (v: number) => (v >> 4) * 10 + (v & 15);
  const price = bcd(b2(q)) + 100 * bcd(b2(q + 1)) + 10000 * bcd(b2(q + 2));
  const type = b2(q + 3);
  const mask = (b2(q + 6) << 8) | b2(q + 7);
  const raises: Item['raises'] = [];
  let y = q + 8;
  for (let s = 0; s < 10; s++) if (mask & (0x8000 >> s)) raises.push({ stat: STATS[s], by: b2(y++) & 0x7f });
  const bytes = Array.from({ length: y - q }, (_, i) => b2(q + i));
  return { n, name: text(name.map((c) => (c === 6 ? 0 : c))).replace(/\s+/g, ' ').trim(), price, bytes, type, mask, raises, other: mask & 0x3f };
}

export interface Shop {
  shop: number;
  name: string;
  areas: number[];
  menus: number[][];
}

export function shops(): Shop[] {
  const starts = Array.from({ length: 0x18 }, (_, s) => w2(0xa3f5 + 2 * s));
  const out: Shop[] = [];
  for (let s = 0; s < 0x18; s++) {
    const next = Math.min(...starts.filter((a) => a > starts[s]), 0xa4f9);
    const menus: number[][] = [];
    let cur: number[] = [];
    for (let a = starts[s]; a < next; a++) {
      const v = b2(a);
      if (v === 0xff) {
        if (cur.length) menus.push(cur);
        cur = [];
      } else if (v < 0x7e) cur.push(v);
    }
    if (cur.length) menus.push(cur);
    const areas: number[] = [];
    for (let a = 0; a < 0x23; a++) if (exitsOf(a).some((e) => e.shop === s)) areas.push(a);
    out.push({ shop: s, name: shopName(s), areas, menus });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const list = shops();
  const money = (c: number) => `$${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
  const json = list.map((s) => ({
    ...s,
    places: s.areas.map(placeName),
    menus: s.menus.map((m) => m.map((n) => item(n))),
  }));
  writeFileSync('out/levels/shops.json', JSON.stringify(json, null, 1) + '\n');
  for (const s of json) {
    console.log(`shop ${s.shop.toString(16)} ${s.name} — ${s.places.join(', ')} (areas ${s.areas.map((a) => a.toString(16)).join(',')})`);
    for (const m of s.menus)
      for (const it of m)
        console.log(
          `   ${it.n.toString(16).padStart(2, '0')} ${it.name.padEnd(14)} ${money(it.price).padStart(7)}  type ${it.type.toString(16)} ${it.raises.map((r) => `${r.stat} +${r.by}`).join(', ')}${it.other ? ` other bits ${it.other.toString(16)}` : ''}  [${it.bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ')}]`,
        );
  }
}
