/**
 * The shops as rows of the Objects chapter (STATUS §8), after objects-table.ts: one row a shop, its
 * picture the shop's name written with the game's own letters (the text bytes are the tile numbers:
 * `$C0`-`$FF` lie in the background's last 1 KB bank, bank 7 in Sticksville, read on frame 900), its
 * goods in the note with each price and what each raises (items.ts). Appends to out/levels/kinds.json.
 *   node --experimental-strip-types --no-warnings src/shops-table.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT } from '../libs/nes/src/ppu.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { CHR, PRG } from './level.ts';
import { item, shops, STATS } from './items.ts';
import { placeName } from './world.ts';

const FONT_BANK = 7;
const w2 = (a: number) => PRG[a] | (PRG[a + 1] << 8);

/** The shop's name bytes as the game keeps them (`$9C3C` + the word at `$9C0C + 2 × shop`), lines split at `$06`. */
function nameLines(shop: number): number[][] {
  const p = 0x9c3c + w2(0x9c0c + 2 * shop);
  const lines: number[][] = [[]];
  for (let i = 0; i < 64 && PRG[p + i] !== 5; i++) {
    const c = PRG[p + i];
    if (c === 6) lines.push([]);
    else lines[lines.length - 1].push(c);
  }
  return lines;
}

function drawText(lines: number[][]) {
  const w = Math.max(...lines.map((l) => l.length)) * 8;
  const h = lines.length * 10 - 2;
  const px = new Uint32Array(w * h).fill(TRANSPARENT);
  const ink = [0, NES_RGB[0x10], NES_RGB[0x00], NES_RGB[0x30]];
  lines.forEach((line, row) =>
    line.forEach((t, col) => {
      if (t < 0xc0) return; // the font is $C0-$FF; 0 is a space
      const base = FONT_BANK * 0x400 + (t & 63) * 16;
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const v = ((CHR[base + y] >> (7 - x)) & 1) | (((CHR[base + y + 8] >> (7 - x)) & 1) << 1);
          if (v) px[(row * 10 + y) * w + col * 8 + x] = ink[v];
        }
    }),
  );
  return { px, w, h };
}

const money = (c: number) => `$${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
const short: Record<string, string> = {
  PUNCH: 'punch', KICK: 'kick', WEAPON: 'weapon', 'THROW POWER': 'throw', AGILITY: 'agility', DEFENSE: 'defense',
  STRENGTH: 'strength', 'WILL POWER': 'will power', STAMINA: 'stamina', 'MAX POWER': 'max power',
};
void STATS;

const kinds = JSON.parse(readFileSync('out/levels/kinds.json', 'utf8'));
kinds.objects = kinds.objects.filter((o: { group: string }) => o.group !== 'item');
for (const s of shops()) {
  const { px, w, h } = drawText(nameLines(s.shop));
  const img = `kinds/shop-${s.shop.toString(16).padStart(2, '0')}.png`;
  writeFileSync(`out/levels/${img}`, encodePng(px, w, h, 1));
  const goods = s.menus
    .flat()
    .filter((n) => n !== 0x7d && n !== 0x50) // "No Thanks" and Merv's "Smile" are menu lines, not goods
    .map((n) => {
      const it = item(n);
      const what = it.raises.length ? it.raises.map((r) => `${short[r.stat]} +${r.by}`).join(', ') : 'raises no stat (a book of techniques: type $90)';
      return `${it.name} ${money(it.price)} (${what})`;
    });
  kinds.objects.push({
    kind: s.shop,
    id: `$${s.shop.toString(16).toUpperCase().padStart(2, '0')}`,
    name: s.name,
    group: 'item',
    item: true,
    worth: null,
    count: null,
    sections: s.areas,
    note: `${s.areas.map(placeName).join(', ')}: ${goods.join('; ')}`,
    img,
    w,
    h,
  });
  console.log(`${s.shop.toString(16)} ${s.name}: ${goods.length} goods`);
}
writeFileSync('out/levels/kinds.json', JSON.stringify(kinds, null, 1) + '\n');
