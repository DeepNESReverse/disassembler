/**
 * Object types 1 and 8 never came on screen in Randil's run (STATUS §32). Fly the camera so that
 * object i is on screen (no-clip, as prisoner-look.ts), hold the player at the screen's left for 90
 * frames, and log: the slot's state ($0400+i) and X/Y, the game's sprite buffer entries ($0200)
 * within 40 px of the object's screen place, and every PC that reads its type ($04E0+i) — the
 * handler dispatch (B14:$C5A3) and whatever else looks at the type. Then the player is put on the
 * object for 60 frames: health $074A, the slot, $0747. Frames: runs/types/L<n>-<i>-{near,on}.png.
 *   node --experimental-strip-types src/experiments/type-1-8.ts <level> <object…>
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { cardState, loadState } from '../teleport.ts';
import { lead, noclip, route } from '../noclip.ts';
import { saveState } from '../machine.ts';

const [lvArg, ...objs] = process.argv.slice(2).map(Number);
const n = lvArg - 1;
const table = JSON.parse(readFileSync('out/levels/objects.json', 'utf8'))[lvArg] as { i: number; x: number; y: number; type: number }[];
const { m } = cardState(n);
let cur: [number, number] | null = null;
m.nes.beforeVblank = noclip(m, () => cur);
m.frames(1180 - 900);
const start = saveState(m);
const r = m.ram;
const camera = () => [((r[0x1a] | (r[0x1b] << 8)) << 16) >> 16, ((r[0x1c] | (r[0x1d] << 8)) << 16) >> 16] as [number, number];
const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
mkdirSync('runs/types', { recursive: true });
for (const i of objs) {
  const o = table.find((t) => t.i === i)!;
  loadState(m, start);
  // A camera the camera can stand on (prisoner-sprites.ts' screenFor), the object on the right.
  const top = Math.floor(o.y / 240) * 240, band = Math.floor(o.x / 256);
  const goal: [number, number] = o.y - top >= 40 && o.y - top < 150 ? [Math.max(0, Math.round((o.x - 200) / 4) * 4), top]
    : band % 2 ? [band * 256, Math.max(0, Math.round((o.y - 100) / 4) * 4)] : [Math.max(0, Math.round((o.x - 200) / 4) * 4), Math.max(0, Math.round((o.y - 100) / 4) * 4)];
  for (const wp of route(camera(), goal))
    for (let f = 0; f < 6000; f++) {
      cur = lead(m, wp);
      m.frame(0);
      const [cx, cy] = camera();
      if (Math.abs(cx - wp[0]) <= 2 && Math.abs(cy - wp[1]) <= 2) break;
    }
  // At rest: the player in the camera's dead zone (screen X $68-$98, B15:$FB2D).
  { const [cx, cy] = camera(); const hold: [number, number] = [cx + 112, cy + 88]; for (let f = 0; f < 60; f++) { cur = hold; m.frame(0); } }
  const readers = new Map<string, number>();
  let pc = 0;
  m.hooks.exec = ((prev) => (p: number) => { prev?.(p); pc = p; })(m.hooks.exec);
  m.hooks.read = (a) => { if (a === 0x4e0 + i) { const k = `${m.bankAt(pc)}:$${h(pc, 4)}`; readers.set(k, (readers.get(k) ?? 0) + 1); } };
  const states = new Map<string, number>();
  let sprites = 0, near: string[] = [];
  { const [cx, cy] = camera(); cur = [cx + 112, cy + 88]; }
  let last = '';
  for (let f = 0; f < Number(process.env.HOLD ?? 90); f++) {
    const [cx, cy] = camera();
    m.frame(0);
    const x = r[0x420 + i] | (r[0x440 + i] << 8), y = r[0x460 + i] | (r[0x480 + i] << 8);
    const k = `state ${r[0x400 + i]} at ${x},${y}`;
    states.set(k, (states.get(k) ?? 0) + 1);
    const sx = x - cx, sy = y - cy, list: string[] = [];
    for (let e = 0; e < 64; e++) {
      const ey = r[0x200 + e * 4] + 1, ex = r[0x203 + e * 4];
      if (ey >= 0xf0) continue;
      if (Math.abs(ex + 4 - sx) <= 40 && Math.abs(ey + 4 - sy) <= 40) list.push(`${ex - sx},${ey - sy}:t${h(r[0x201 + e * 4])}a${h(r[0x202 + e * 4])}`);
    }
    if (process.env.HOLD && list.join(' ') !== last) console.log(`    f${f} anim $04C0 ${r[0x4c0 + i]}: ${list.join(' ')}`);
    last = list.join(' ');
    sprites = Math.max(sprites, list.length);
    if (list.length >= near.length) near = list;
  }
  m.hooks.read = undefined;
  const [cx, cy] = camera();
  writeFileSync(`runs/types/L${lvArg}-${i}-near.png`, encodePng(m.ppu.snapshot().pixels, 256, 240));
  console.log(`L${lvArg} object ${i} (type ${o.type}) at ${o.x},${o.y} (fields ${[0xa0, 0xc0, 0xe0].map((c) => h(r[0x400 + c + i]))}), camera ${cx},${cy}, screen ${o.x - cx},${o.y - cy}`);
  console.log(`  states: ${[...states].map(([k, v]) => `${k} ×${v}`).join('; ')}`);
  console.log(`  type read by: ${[...readers].map(([k, v]) => `${k} ×${v}`).join(', ') || 'nobody'}`);
  console.log(`  sprites near (max ${sprites}): ${near.join(' ')}`);
  if (process.env.SHOOT) {
    // Shoot at it: the player 56 px to its left (SHOOT=-1) or right (1), facing it, fire (B) every 8th frame.
    const side = Number(process.env.SHOOT);
    const w = new Map<string, number>();
    m.hooks.write = (a, v) => { if (a === 0x4c0 + i || a === 0x400 + i) { const k = `$${h(a, 4)}=${v} by ${m.bankAt(pc)}:$${h(pc, 4)}`; w.set(k, (w.get(k) ?? 0) + 1); } };
    const at = saveState(m);
    for (let f = 0; f < 240; f++) {
      cur = [o.x + side * 56, o.y];
      m.frame(f < 4 ? (side < 0 ? 128 : 64) : f % 8 < 2 ? Number(process.env.FIRE ?? 2) : 0);
      if (f % 20 === 0 || f === 239) console.log(`    shoot f${f}: state ${r[0x400 + i]} anim ${r[0x4c0 + i]} at ${r[0x420 + i] | (r[0x440 + i] << 8)},${r[0x460 + i] | (r[0x480 + i] << 8)} ammo ${[...r.subarray(0x74b, 0x74f)]} $0756 ${r[0x756]}`);
      if (f === 60) writeFileSync(`runs/types/L${lvArg}-${i}-shoot.png`, encodePng(m.ppu.snapshot().pixels, 256, 240));
    }
    m.hooks.write = undefined;
    console.log(`  writes: ${[...w].map(([k, v]) => `${k} ×${v}`).join(', ')}`);
    loadState(m, at);
  }
  const before = { hp: r[0x74a], st: r[0x400 + i], left: r[0x747], dead: r[0x3c8] };
  for (let f = 0; f < 60; f++) { cur = [o.x, o.y]; m.frame(0); r[0x74a] = before.hp; }
  writeFileSync(`runs/types/L${lvArg}-${i}-on.png`, encodePng(m.ppu.snapshot().pixels, 256, 240));
  console.log(`  player on it 60 frames: state ${before.st} → ${r[0x400 + i]}, $0747 ${before.left} → ${r[0x747]}, $03C8 ${before.dead} → ${r[0x3c8]}`);
}
