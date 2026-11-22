/**
 * The things to pick up the stages' lists place (STATUS §9) → out/levels/items.json, the maps page's
 * layer: where each lies on its page level's map (src/maps.ts), its picture (out/levels/kinds/, src/
 * objects-table.ts) and the frame the run takes it — the frame its slot (holding the entry, `$0590,X`)
 * goes away within 24 px of Darkwing — or null. The "GO" signs (picture `$37`) are listed too: two a
 * stage, drawn only when the game shows them (§9).
 *   node --experimental-strip-types --no-warnings src/items.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { spawns } from './objects.ts';
import { stageInPlay } from './level.ts';
import { ORDER, crops, pageOf } from './maps.ts';

/** The list kinds that are things to pick up (their picture `$0420` `$1C-$28`), and the GO signs. */
export const ITEM_NAMES: Record<number, string> = {
  0x10: 'diamond (100 points)',
  0x11: 'bonus (500 points)',
  0x12: 'Darkwing’s head (1UP)',
  0x13: 'first-aid kit (health)',
  0x15: 'gas canister',
  0x1e: 'gas canister',
  0x17: 'arrow gas',
  0x18: 'heavy gas',
  0x19: 'thunder gas',
};
const GO = new Set([0x1b, 0x1c, 0x1d, 0x59, 0x5a, 0x5b, 0x5c, 0x5d, 0x5e, 0x5f, 0x60, 0x61, 0x62, 0x63]);

const RAW = JSON.parse(readFileSync('out/levels/kinds-raw.json', 'utf8')) as { img: string; ox: number; oy: number }[];
const run = new Run();
const r = run.m.ram;
const taken = new Map<string, number>();
let prev = r.slice();
for (let f = 1; f < run.pads.length; f++) {
  run.to(f);
  const st = stageInPlay(prev);
  if (st >= 0) {
    for (let s = 1; s < 16; s++) {
      const e = prev[0x590 + s];
      if (!(prev[0x4d0 + s] & 0x80) || e === 0xff) continue;
      if (r[0x4d0 + s] & 0x80 && r[0x590 + s] === e) continue;
      const dx = Math.abs(prev[0x500 + s] * 256 + prev[0x4f0 + s] - (prev[0x500] * 256 + prev[0x4f0]));
      const dy = Math.abs(prev[0x520 + s] * 240 + prev[0x510 + s] - (prev[0x520] * 240 + prev[0x510]));
      const k = `${st}:${e}`;
      if (dx <= 24 && dy <= 32 && !taken.has(k)) taken.set(k, f);
    }
  }
  prev = r.slice();
}

const items: object[] = [];
let n = 0;
for (const st of ORDER) {
  const level = pageOf(st);
  const crop = crops[level - 1];
  const list = spawns(st).filter((e) => ITEM_NAMES[e.kind] || GO.has(e.kind));
  const withFrame = list.map((e) => ({ e, f: taken.get(`${st}:${e.entry}`) ?? null })).sort((a, b) => (a.f ?? 1e9) - (b.f ?? 1e9));
  for (const { e, f } of withFrame) {
    const key = e.kind.toString(16).padStart(2, '0');
    const go = GO.has(e.kind);
    const img = go ? 'kinds/1c.png' : `kinds/${key}.png`;
    const [w, h] = existsSync(`out/levels/${img}`) ? pngSize(`out/levels/${img}`) : [16, 16];
    // The picture's top-left from the object's place, as the drawer put it (objects-table.ts ox/oy).
    const look = RAW.find((k) => k.img === img);
    items.push({
      level,
      kind: e.kind,
      entry: e.entry,
      name: go ? 'GO sign (bonus mission)' : ITEM_NAMES[e.kind],
      x: e.x - crop.ox + (look?.ox ?? -w / 2),
      y: e.y - crop.oy + (look?.oy ?? -h / 2),
      w,
      h,
      img,
      taken: go ? null : f,
      n: !go && f !== null ? ++n : 0,
    });
  }
}

function pngSize(p: string): [number, number] {
  const b = readFileSync(p);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

writeFileSync('out/levels/items.json', JSON.stringify({ items }, null, 1) + '\n');
const by = new Map<string, number>();
for (const it of items as { name: string; taken: number | null }[]) by.set(it.name, (by.get(it.name) ?? 0) + 1);
console.log(`${items.length} items; taken by the run ${(items as { taken: number | null }[]).filter((i) => i.taken !== null).length}`);
for (const [k, c] of by) console.log(`   ${k}: ${c}`);
