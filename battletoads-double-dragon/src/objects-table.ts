/**
 * Every kind of object the run shows, one picture a kind, with how many the lists place and where,
 * for xrom's Objects chapter (STATUS §9): out/levels/kinds.json and out/levels/kinds/<id>.png, and the
 * places on the maps (out/levels/spawns.json: each entry the spawner takes, on its level's map).
 *   node --experimental-strip-types --no-warnings src/objects-table.ts
 *
 * A kind is the slot's `$03C2,X` (src/objects.ts). The pictures are the drawer's own: the metasprite
 * drawer (bank 6, `$8E26`-`$8E8D`) writes the sprite page with the slot it draws in `$1B`
 * (src/experiments/drawer-slot.ts: every one of its sprite x writes on frames 3 000-3 100 and
 * 44 000-44 100 lies by that slot's object), so a sprite belongs to the slot `$1B` held when its x was
 * written. Per kind and level the fullest look wholly on the field, drawn with that frame's CHR-RAM
 * and sprite palette.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from './run.ts';
import { camera, levelOf } from './check.ts';

const place = readFileSync('out/levels/place.bin');
const run = new Run();
const m = run.m;
const ppu = m.ppu as unknown as { pattern(a: number): number; palette: Uint8Array; ctrl: number };
const owner = new Int8Array(64).fill(-1);
let pc = 0;
const exec = m.hooks.exec;
const spawned: { frame: number; slot: number; kind: number }[] = [];
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
  if (p === 0xd178 && m.prgOffset(p) === 0x1d178) spawned.push({ frame: run.frame, slot: m.nes.cpu.x, kind: m.nes.cpu.a });
};
m.hooks.write = (a) => {
  if (a >= 0x200 && a <= 0x2ff && (a & 3) === 3) {
    const o = m.prgOffset(pc);
    owner[(a - 0x200) >> 2] = o >= 0x30e00 && o < 0x30ea0 ? m.ram[0x1b] : -1;
  }
};

interface Look {
  frame: number;
  level: number;
  sprites: number[][];
  w: number;
  h: number;
  pixels: Uint32Array;
}
const best = new Map<string, Look>();
const seen = new Map<number, { levels: Set<number>; frames: number; first: number }>();
const pending = new Map<number, { kind: number; frame: number }>();
const spots: { kind: number; level: number; x: number; y: number; frame: number }[] = [];

const total = run.pads.length;
for (let f = 1; f <= total; f++) {
  run.to(f);
  const cam = camera(run);
  const lv = levelOf(cam.map);
  if (!lv || !cam.area) continue;
  const oam = (m.nes as unknown as { oam: Uint8Array }).oam;
  const top = place[f * 7 + 6] || 36;
  // The spawner's entries this frame: where the object stands a frame later, on the map.
  for (const [slot, p] of pending) {
    if (place[f * 7 + 1] && place[f * 7] === lv.level) {
      const r = m.ram;
      const sx = ((r[0x3ef + slot] << 8) | r[0x3fe + slot]) - cam.x;
      const sy = ((r[0x40d + slot] << 8) | r[0x41c + slot]) - ((r[0x42b + slot] << 8) | r[0x43a + slot]) - cam.y;
      const mx = place.readInt16LE(f * 7 + 2) + sx;
      const my = place.readInt16LE(f * 7 + 4) + sy - top;
      if (sx > -64 && sx < 320 && sy > -64 && sy < 300) spots.push({ kind: p.kind, level: lv.level, x: mx, y: my, frame: p.frame });
    }
    pending.delete(slot);
  }
  for (const s of spawned) pending.set(s.slot, { kind: s.kind, frame: s.frame });
  spawned.length = 0;
  // Each slot's sprites as the frame's page has them.
  const bySlot = new Map<number, number[]>();
  for (let i = 0; i < 64; i++) {
    const s = owner[i];
    if (s < 0 || oam[i * 4] >= 0xef) continue;
    if (!bySlot.has(s)) bySlot.set(s, []);
    bySlot.get(s)!.push(i);
  }
  for (const [slot, list] of bySlot) {
    const kind = m.ram[0x3c2 + slot];
    const e = seen.get(kind) ?? { levels: new Set<number>(), frames: 0, first: f };
    e.levels.add(lv.level);
    e.frames++;
    seen.set(kind, e);
    const sprites = list.map((i) => [...oam.subarray(i * 4, i * 4 + 4)]);
    const xs = sprites.map((s) => s[3]);
    const ys = sprites.map((s) => s[0] + 1);
    const x0 = Math.min(...xs);
    const y0 = Math.min(...ys);
    const tall = (ppu.ctrl & 0x20) !== 0;
    const sh = tall ? 16 : 8;
    const x1 = Math.max(...xs) + 8;
    const y1 = Math.max(...ys) + sh;
    if (x0 < 8 || x1 > 248 || y0 < top || y1 > 232) continue;
    const k = `${kind}:${lv.level}`;
    const b = best.get(k);
    if (b && b.sprites.length >= sprites.length) continue;
    const w = x1 - x0;
    const h = y1 - y0;
    const pixels = new Uint32Array(w * h).fill(0x1000000); // clear (png.ts)
    for (const [y, tile, attr, x] of [...sprites].reverse()) {
      for (let r = 0; r < sh; r++) {
        const rr = attr & 0x80 ? sh - 1 - r : r;
        let base: number;
        if (tall) base = ((tile & 1) << 12) | ((tile & 0xfe) << 4) | (rr >= 8 ? 16 : 0);
        else base = ((ppu.ctrl & 0x08) << 9) | (tile << 4);
        const lo = ppu.pattern(base + (rr & 7));
        const hi = ppu.pattern(base + (rr & 7) + 8);
        for (let c = 0; c < 8; c++) {
          const bit = attr & 0x40 ? c : 7 - c;
          const v = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
          if (!v) continue;
          pixels[(y + 1 - y0 + r) * w + x - x0 + c] = NES_RGB[ppu.palette[0x10 + (attr & 3) * 4 + v] & 0x3f];
        }
      }
    }
    best.set(k, { frame: f, level: lv.level, sprites, w, h, pixels });
  }
  if (f % 10000 === 0) console.log(`frame ${f}`);
}

mkdirSync('out/levels/kinds', { recursive: true });
const h2 = (v: number) => v.toString(16).padStart(2, '0');
const looks: Record<string, { level: number; frame: number; img: string; w: number; h: number; sprites: number }> = {};
for (const [k, b] of best) {
  const [kind, level] = k.split(':').map(Number);
  const img = `kinds/${h2(kind)}-${level}.png`;
  writeFileSync(`out/levels/${img}`, encodePng(b.pixels, b.w, b.h, 1));
  looks[k] = { level, frame: b.frame, img, w: b.w, h: b.h, sprites: b.sprites.length };
}
writeFileSync('out/levels/looks-raw.json', JSON.stringify({ seen: [...seen].map(([k, e]) => ({ kind: k, levels: [...e.levels], frames: e.frames, first: e.first })), looks }, null, 1) + '\n');
writeFileSync('out/levels/spawns.json', JSON.stringify({ spots }) + '\n');
console.log(`${seen.size} kinds drawn, ${best.size} looks (kind × level), ${spots.length} spawns placed on the maps`);
