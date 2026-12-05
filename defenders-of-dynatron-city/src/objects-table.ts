/**
 * Every kind of object, one picture a kind, as the game draws it (as Predator's):
 * out/levels/kinds.json + out/levels/kinds/<id>.png (STATUS §5). It also writes down every object
 * the run makes (a slot's kind turning new) with where it is on its area's map: kinds.json `made` —
 * src/objects.ts puts the monsters among them on the page.
 *   node --experimental-strip-types --no-warnings src/objects-table.ts      (TO=<frame> to stop early)
 *
 * The slots (STATUS §5): 32, slot k's fields at `$0300+k` … `$06E0+k` (rows of 32 bytes); `$0600+k`
 * the kind in its low 5 bits (bit 7 on screen, bits 5-6 near it, `$8000`), `$03C0+k` the area it
 * lives in (`$80`), x `$0640:$0620`, the ground line `$0660`, the height `$06A0` (the drawer's anchor
 * y is `$0660` + `$06A0`, `$BCEF`), `$0680` bit 6 facing, `$06C0` the animation, `$06E0` the frame,
 * `$03E0` the graphics set. Slot 0 is the hero, 1-15 the rest, 16+k a thing slot k throws (`$D156`:
 * kind + `$10`). A kind is keyed with its graphics set (src/kind-names.ts): 'k' + kind, '-' + set
 * when the set is not the streets' (`$95A0` + kind).
 *
 * The drawer (bank 3, `$BCC6`-`$BE95`, PRG `0x7CC6`-`0x7E95`) walks the depth-sorted list `$03A0`
 * (`$805A`): the slot it draws is `$03A0 + $6F − 1`; the sprites it lays are given to that slot. The
 * page is shown from the next `$4014`; each sprite is drawn from the eight 1 KB CHR banks the mapper
 * maps at line 100 and that frame's sprite colours. Per kind the commonest set of sprites wholly on
 * the field (lines 0-189) with the slot's anchor 48-208 px into the screen (the drawer lays nothing
 * off the edges), and its offset from the anchor (x, `$0660` + `$06A0`).
 *
 * Two passes: the TAS (frames 700 to the end), then the kinds the TAS never meets, each listed area
 * of the placed monsters' list (src/objects.ts) loaded by the game itself — the TAS's street exit at
 * frame 1305 with `$80` replaced (as src/experiments/placed-check.ts) — and played 900 frames (a
 * second of no buttons, then Left or Right (toward the area's middle) held
 * and let go by turns): the game makes its monsters and draws
 * them with that area's CHR.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { Run } from '../libs/kit/src/run.ts';
import { saveState, loadState } from '../libs/kit/src/machine.ts';
import { banked, chr, fixed } from './level.ts';
import { placedList } from './objects.ts';
import { kindId } from './kind-names.ts';

interface Drawn { slot: number; id: string; ax: number; ay: number }
let building = new Map<number, Drawn>(), shown = new Map<number, Drawn>();
let sprPal: number[] = [], ctrl = 0, banks: number[] = [];
/** Watch a run's drawer and PPU (the sprites given to slots, the CHR and colours at line 100). */
function watch(run: Run) {
  const m = run.m;
  const mapper = m.nes.mapper as unknown as { chrAt(a: number): number };
  const ppu = m.ppu as unknown as { scanline(l: number): void; ctrl: number; palette: Uint8Array };
  m.hooks.write = (a) => {
    if (a === 0x4014) {
      shown = building;
      building = new Map();
      return;
    }
    if (a < 0x200 || a >= 0x300 || (a & 3) !== 0) return;
    const off = m.prgOffset(m.cpu.pc);
    if (off < 0x7cc6 || off > 0x7e95) return;
    const r = m.ram;
    const slot = r[0x3a0 + r[0x6f] - 1];
    if (slot >= 0x20) return;
    const x = r[0x620 + slot] | (r[0x640 + slot] << 8);
    const cam = r[0x13] | (r[0x14] << 8);
    building.set(a & 0xff, { slot, id: kindId(r[0x600 + slot] & 0x1f, r[0x3e0 + slot]), ax: x - cam, ay: (r[0x660 + slot] + r[0x6a0 + slot]) & 0xff });
  };
  const scanline = ppu.scanline.bind(ppu);
  ppu.scanline = (line) => {
    if (line === 100) {
      sprPal = [...ppu.palette.subarray(16, 32)];
      ctrl = ppu.ctrl;
      banks = Array.from({ length: 8 }, (_, i) => mapper.chrAt(i * 0x400));
    }
    scanline(line);
  };
}
/** An area the hero walks in: `$D609,Y` high nibble 0 room, 1 sewer, 2 street/avenue (STATUS §4). */
const walkable = (area: number) => area > 0 && area < 70 && (fixed(0xd609 + area) >> 4) <= 2;
const hex = (n: number) => n.toString(16).padStart(2, '0');

/** A sprite relative to the set's top left: x, y, tile, attributes. */
type Sprite = [number, number, number, number];
interface Look { sprites: Sprite[]; palette: number[]; tall: boolean; table: number; banks: number[]; n: number; frame: number; area: number; ox: number; oy: number; forced: boolean }
const seen = new Map<string, Map<string, Look>>();
const areasOf = new Map<string, Set<number>>();
const dark = (c: number) => (c & 0x0f) >= 0x0e || c === 0x0d || c === 0x1d;

/** The looks on the frame just shown (the run is at frame f, in `area`). */
function collect(run: Run, f: number, area: number, forced: boolean) {
  const oam = (run.m.nes as unknown as { oam: Uint8Array }).oam;
  const per = new Map<number, { sprites: Sprite[]; d: Drawn }>();
  for (const [i, d] of shown) {
    if (oam[i] >= 0xef) continue;
    const e = per.get(d.slot) ?? per.set(d.slot, { sprites: [], d }).get(d.slot)!;
    e.sprites.push([oam[i + 3], oam[i] + 1, oam[i + 1], oam[i + 2]]);
  }
  const done = new Set<string>();
  for (const { sprites, d } of per.values()) {
    const k = d.id;
    if (!forced) (areasOf.get(k) ?? areasOf.set(k, new Set()).get(k)!).add(area);
    if (done.has(k)) continue;
    if (d.ax < 48 || d.ax > 208) continue;
    if (sprites.some((p) => p[0] < 8 || p[0] > 247 || p[1] < 1 || p[1] > 182)) continue;
    if (sprites.every((p) => [1, 2, 3].every((c) => dark(sprPal[(p[3] & 3) * 4 + c])))) continue;
    const ax = Math.min(...sprites.map((p) => p[0])), ay = Math.min(...sprites.map((p) => p[1]));
    const rel = sprites.map(([x, y, t, a]) => [x - ax, y - ay, t, a] as Sprite).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    if (Math.max(...rel.map((p) => p[0])) > 96 || Math.max(...rel.map((p) => p[1])) > 96) continue;
    done.add(k);
    const key = JSON.stringify(rel) + rel.map((p) => sprPal.slice((p[3] & 3) * 4, (p[3] & 3) * 4 + 4).join('.')).join('|');
    if (!seen.has(k)) seen.set(k, new Map());
    const v = seen.get(k)!.get(key) ?? { sprites: rel, palette: sprPal, tall: (ctrl & 0x20) !== 0, table: ctrl & 0x08 ? 0x1000 : 0, banks, n: 0, frame: f, area, ox: ax - d.ax, oy: ay - d.ay, forced };
    v.n++;
    seen.get(k)!.set(key, v);
  }
}

// The TAS.
/** The objects the run makes: a slot whose kind turns new, where it is that frame. */
const made: { kind: number; id: string; slot: number; area: number; frame: number; x: number; y: number; hero?: number }[] = [];
const was = new Array(32).fill(0);
const run = new Run();
const m = run.m;
const end = Number(process.env.TO ?? run.pads.length - 1);
const from = 700;
run.to(from - 1);
watch(run);
for (let f = from; f <= end; f++) {
  run.to(f);
  const r = m.ram;
  const area = r[0x80];
  if (!walkable(area)) {
    was.fill(0);
    continue;
  }
  for (let s = 0; s < 32; s++) {
    const k = r[0x600 + s] === 0 || r[0x3c0 + s] !== area ? 0 : (r[0x600 + s] & 0x1f) | 0x100;
    if (k && k !== was[s]) made.push({ kind: k & 0x1f, id: kindId(k & 0x1f, r[0x3e0 + s]), slot: s, area, frame: f, x: r[0x620 + s] | (r[0x640 + s] << 8), y: (r[0x660 + s] + r[0x6a0 + s]) & 0xff, ...(s === 0 ? { hero: r[0xe7] } : {}) });
    was[s] = k;
  }
  collect(run, f, area, false);
}
const inRun = new Set(seen.keys());

// The listed areas, loaded by the game itself.
// The TAS's exit from C Street to 6th Ave (frame 1305): `$80` is replaced the moment it is written.
const AT = 1290;
const forcedAreas = [...new Set(placedList().map((e) => e.area))];
const again = new Run();
again.to(AT);
watch(again);
const state = saveState(again.m);
for (const id of forcedAreas) {
  const m = again.m;
  loadState(m, state);
  again.frame = AT;
  let hit = 0;
  const before = m.ram[0x80];
  m.hooks.exec = () => {
    if (!hit && m.ram[0x80] !== before) {
      m.ram[0x80] = id;
      hit++;
    }
  };
  let since = 0;
  for (let f = AT + 1; f <= AT + 900; f++) {
    // Once the exit is taken: a second of no buttons, then toward the area's middle 1.5 s, still
    // 1.5 s, by turns (the hero walks on, the camera brings the monsters in).
    const toward = ((m.ram[0x640] << 8) | m.ram[0x620]) > ((m.ram[0x12] + 1) << 7) ? 0x40 : 0x80;
    if (hit) again.pads[f] = since++ < 60 ? 0 : Math.floor((since - 60) / 90) % 2 ? 0 : toward;
    again.to(f);
    if (hit && m.ram[0x80] === id) collect(again, f, id, true);
  }
  m.hooks.exec = undefined;
}

mkdirSync('out/levels/kinds', { recursive: true });
function draw(look: Look, file: string) {
  const height = look.tall ? 16 : 8;
  const w = Math.max(...look.sprites.map((p) => p[0])) + 8, h = Math.max(...look.sprites.map((p) => p[1])) + height;
  const px = new Array(w * h).fill(-1);
  const at = (a: number) => chr[look.banks[(a >> 10) & 7] + (a & 0x3ff)];
  for (const [dx, dy, tile, attr] of [...look.sprites].reverse()) {
    for (let r = 0; r < height; r++) {
      let row = attr & 0x80 ? height - 1 - r : r;
      let base: number;
      if (look.tall) {
        base = ((tile & 1) << 12) | ((tile & 0xfe) << 4);
        if (row >= 8) (base += 16), (row -= 8);
      } else base = look.table | (tile << 4);
      const lo = at(base + row), hi = at(base + row + 8);
      for (let j = 0; j < 8; j++) {
        const bit = attr & 0x40 ? j : 7 - j;
        const c = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
        if (c && dy + r < h) px[(dy + r) * w + dx + j] = NES_RGB[look.palette[(attr & 3) * 4 + c] & 0x3f];
      }
    }
  }
  if (px.every((c) => c === -1)) return null;
  writeFileSync(file, encodePng(px, w, h, 1));
  return { w, h };
}

const out: Record<string, unknown>[] = [];
for (const [k, looks] of [...seen].sort((a, b) => a[0].localeCompare(b[0]))) {
  // The run's own look first; a forced one only for a kind the run never draws whole.
  const pool = [...looks.values()].filter((l) => !l.forced || !inRun.has(k));
  const best = pool.sort((a, b) => b.n - a.n)[0];
  const size = draw(best, `out/levels/kinds/${k}.png`);
  out.push({ id: k, kind: parseInt(k.slice(1, 3), 16), set: k.length > 3 ? parseInt(k.slice(4), 16) : banked(8, 0x95a0 + parseInt(k.slice(1, 3), 16)), picture: size ? `kinds/${k}.png` : null, ...size, ox: best.ox, oy: best.oy, frame: best.frame, area: best.area, from: best.forced ? 'forced' : 'run', looks: pool.length, areas: [...(areasOf.get(k) ?? [])].sort((a, b) => a - b) });
}
const unseen = [...areasOf.keys()].filter((k) => !seen.has(k));
writeFileSync('out/levels/kinds.json', JSON.stringify({ kinds: out, drawnButNeverWhole: unseen, made }, null, 1) + '\n');
for (const o of out) console.log(`${o.id}: ${o.from} frame ${o.frame} area ${hex(o.area as number)}, ${o.looks} looks, ${o.w}×${o.h} at ${o.ox},${o.oy}, run areas ${(o.areas as number[]).map(hex).join(' ')}`);
console.log(`${out.length} kinds pictured; drawn but never whole: ${unseen.join(' ') || 'none'}; ${made.length} objects made by the run`);
