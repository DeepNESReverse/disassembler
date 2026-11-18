/**
 * The pizzas on the maps (STATUS §10) → out/levels/items.json, the page's layer: every pizza a script
 * places (kind $8B, the runner's write `$A9B0`), where it lies on the scene's map, the frame it is
 * placed and the frame it is taken (its slot's kind leaves $8B), and the RAM cells that change on
 * the frame it is taken (what it gives).
 *   node --experimental-strip-types --no-warnings src/items.ts
 *
 * Its place: the camera `$B4:$B1` (+ the street's vertical camera, as take-pack.ts) and the slot's
 * screen x `$047E` and feet y `$04A2`, the picture offset from the kind's box (kind-boxes.json).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { pageOf } from './maps.ts';
import { FIELD_TOP } from './take-pack-layout.ts';

const PIZZA = 0x8b;
const box = JSON.parse(readFileSync('out/levels/kind-boxes.json', 'utf8'))[PIZZA];
const run = new Run();
const m = run.m;
const cpu = m.cpu as unknown as { x: number };
interface Item { level: number; scene: number; x: number; y: number; w: number; h: number; img: string; frame: number; taken: number | null; slot: number; gives: string; n: number }
const items: Item[] = [];
const open = new Map<number, Item>();
let before: Uint8Array | null = null;
m.hooks.exec = (pc) => {
  if (pc === 0xa9d1 && m.prgOffset(pc) === 0x129d1 && m.ram[0x424 + cpu.x] === PIZZA) {
    const r = m.ram;
    const s = cpu.x;
    const cam = (r[0xb4] << 8) | r[0xb1];
    const v = r[0x82] * 192 + r[0x81];
    const it: Item = { level: pageOf(r[0x42]), scene: r[0x42], x: cam + r[0x47e + s] + box.ox, y: v + r[0x4a2 + s] - FIELD_TOP + box.oy, w: box.w, h: box.h, img: box.img, frame: run.frame + 1, taken: null, slot: s, gives: '', n: 0 };
    items.push(it);
    open.set(s, it);
  }
};
for (let f = 300; f < run.pads.length; f++) {
  before = m.ram.slice();
  run.to(f);
  for (const [s, it] of open) {
    if (m.ram[0x424 + s] === PIZZA) continue;
    it.taken = f;
    const changed: string[] = [];
    for (let a = 0x10; a < 0x100; a++) if (before![a] !== m.ram[a] && a !== 0x22 && a !== 0x1b) changed.push(`${a.toString(16)}:${before![a].toString(16)}→${m.ram[a].toString(16)}`);
    it.gives = changed.join(' ');
    open.delete(s);
  }
}
let n = 0;
for (const it of items) if (it.taken !== null) it.n = ++n;
writeFileSync('out/levels/items.json', JSON.stringify({ items: items.map(({ slot, ...it }) => ({ ...it, kind: PIZZA, gives: 'pizza' })) }, null, 1) + '\n');
for (const it of items) console.log(`scene ${it.scene}: pizza at ${it.x},${it.y} placed ${it.frame}, taken ${it.taken}; zero page then: ${it.gives}`);
