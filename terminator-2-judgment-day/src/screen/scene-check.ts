/**
 * The dialogue after level 2 played through as fceux/boss-skin.lua plays it (STATUS §42): the built cartridge
 * (out/t2-boss-screens.nes) with every screen's hooks keyed by its picture (picture.ts: banks, the nametable shown,
 * the rectangle drawn there) and the lent banks put in between frames while their picture shows — beside the game
 * as it is, frame for frame. Left alone from 12 440 (John, the head, John … the stop-hand), or with Start pressed
 * every `start` frames (the dialogue skipped); frames listed in the third argument kept too. Every frame the game shows John on must be the game's to the pixel
 * (our colours and tiles nowhere near him); the head's and the hand's frames are kept as pictures:
 * out/screens/scene-<mode>-<frame>.png and a sheet.
 *   node --experimental-strip-types --no-warnings src/screen/scene-check.ts [to] [start] [frames]
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { Run } from '../run.ts';
import { hookMoveEvent, rectsOf } from './picture.ts';
import { onOf, SCREENS } from './t2-screens.ts';
import { hookSplit } from './title-split.ts';
import { hookAnim, hookAttrOnce, hookHideSprites, type Anim } from './title-anim.ts';

// (FROM=n: from there, TAS=1: the TAS's own pads — the scene after level 3 is 17 461)
const to = Number(process.argv[2] ?? 18400), start = Number(process.argv[3] ?? 0), from = Number(process.env.FROM ?? 12440);
// (frames kept as well, e.g. each step of the finger: 18250,18262,18269,18276)
const extra = new Set((process.argv[4] ?? '').split(',').filter(Boolean).map(Number));
const mode = process.env.TAS ? `tas${from}` : start ? `start${start}` : 'idle';
const built = new Uint8Array(readFileSync('out/t2-boss-screens.nes'));
const ours = new Run(new Machine(built)), game = new Run(new Machine(romFile()));
if (!process.env.TAS) for (const r of [ours, game]) for (let f = from; f < Math.max(to + 10, r.pads.length); f++) r.pads[f] = start && (f - from) % start < 2 && f > from + 30 ? 0x08 : 0;
const m = ours.m, chrStart = 16 + m.cart.prg.length;

// The script's hooks, one set per screen, each on while its picture is.
const lends: { on: () => boolean; from: number; ours: Uint8Array; base: Uint8Array; key: string }[] = [];
const hex = (s: string) => Uint8Array.from(s.match(/../g)!.map((x) => parseInt(x, 16)));
for (const st of Object.values(SCREENS)) {
  const on = onOf(m, st), name = st.from?.screen ?? st.name;
  if (st.split) hookSplit(m, st.split, on);
  if (st.moveEvent) hookMoveEvent(m, on, st.moveEvent);
  if (existsSync(`runs/edit-${st.name}/attr.json`)) hookAttrOnce(m, on, JSON.parse(readFileSync(`runs/edit-${st.name}/attr.json`, 'utf8')), { nt: st.nt, rectAt: st.rectAt });
  if (existsSync(`runs/edit-${st.name}/hide.json`)) hookHideSprites(m, on, JSON.parse(readFileSync(`runs/edit-${st.name}/hide.json`, 'utf8')));
  if (!st.from && existsSync(`runs/edit-${st.name}/anim.json`)) {
    const a = JSON.parse(readFileSync(`runs/edit-${st.name}/anim.json`, 'utf8')) as Anim;
    hookAnim(m, a, on);
  }
  if (existsSync(`runs/edit-${name}/lent.json`)) {
    const l = JSON.parse(readFileSync(`runs/edit-${name}/lent.json`, 'utf8')) as { ranges: { from: number; ours: string; base: string }[] };
    for (const r of l.ranges) lends.push({ on, from: r.from - chrStart, ours: hex(r.ours), base: hex(r.base), key: name });
  }
}

// (DUMP=n: at frame n's OAM DMA, after every hook, the sprites left of x 96 and nametable 1's cells there)
if (process.env.DUMP) {
  const at = Number(process.env.DUMP), before = m.hooks.exec;
  m.hooks.exec = (pc) => {
    before?.(pc);
    if (pc !== 0xc0dd || m.peek(0xc0dd) !== 0xa9 || ours.frame !== at) return;
    const o: string[] = [];
    for (let n = 0; n < 64; n++) if (m.ram[0x200 + n * 4] < 0xef && m.ram[0x203 + n * 4] < 96) o.push(`${n}:${m.ram[0x203 + n * 4]},${m.ram[0x200 + n * 4] + 1}:${m.ram[0x201 + n * 4].toString(16)}/${m.ram[0x202 + n * 4].toString(16)}`);
    console.log(`DUMP ${at}: OAM x<96 ${o.join(' ') || 'none'} | $78 ${m.ram[0x78].toString(16)} banks ${m.ram[0xb1].toString(16)} ${m.ram[0xb2].toString(16)} hand ${onOf(m, SCREENS.hand)()} head ${onOf(m, SCREENS.head)()} rects ${rectsOf(m).at.map((v) => v?.toString(16)).join(' ')}`);
  };
}
ours.to(from - 1); game.to(from - 1);
mkdirSync('out/screens', { recursive: true });
let lent: (typeof lends)[number] | undefined, bad = 0, firstBad = -1, johns = 0, last = '', since = from;
const kept: { f: number; what: string; px: Uint32Array }[] = [];
const pixels = (r: Run) => (r.m.ppu as unknown as { snapshot(): { pixels: Uint32Array } }).snapshot().pixels;
const what = (r: Run) => {
  const b = `${r.m.ram[0xb1].toString(16)} ${r.m.ram[0xb2].toString(16)}`;
  return b === '66 68' ? 'john' : b === '50 52' ? ((r.m.ram[0x78] & 3) === 1 ? 'head' : 'hand') : b;
};
for (let f = from; f <= to; f++) {
  // (between frames, as the script's lend_tick: the picture's lent bytes in, the last one's base back)
  const now = lends.find((l) => l.on());
  if (now?.key !== lent?.key) {
    if (lent) m.cart.chr.set(lent.base, lent.from);
    if (now) m.cart.chr.set(now.ours, now.from);
  }
  lent = now;
  const shownBefore = what(game);
  ours.to(f); game.to(f);
  const w = what(game);
  if (w !== what(ours)) throw new Error(`${f}: the game shows ${w}, ours ${what(ours)} — out of step`);
  const a = pixels(ours), b = pixels(game);
  if (w === 'john' && shownBefore === 'john') {
    johns++;
    let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
    if (d) { bad++; if (firstBad < 0) { firstBad = f; writeFileSync(`out/screens/scene-${mode}-john-${f}.png`, encodePng(a, 256, 240, 1)); } console.log(`${f}: John — ${d} pixels not the game's`); }
  }
  // (each picture 40 frames after it comes — the fade in done — and the head and the hand every 300 more)
  if (w !== last) { last = w; since = f; }
  if (extra.has(f) || f === since + 40 || (w !== 'john' && f > since + 40 && (f - since - 40) % 300 === 0)) kept.push({ f, what: w, px: a.slice() });
}
console.log(`${mode}: ${johns} frames of John, ${bad} not the game's${bad ? ` (first ${firstBad})` : ''}`);
// The sheet: each change of picture and some frames between (5 a row, 256 x 240 each).
const sel = kept.filter((k) => k.what === 'head' || k.what === 'hand' || k.what === 'john').slice(0, 30);
const cols = 5, rows = Math.ceil(sel.length / cols), W = 256 * cols, H = 240 * rows, sheet = new Uint32Array(W * H);
sel.forEach((k, i) => { const x0 = (i % cols) * 256, y0 = Math.floor(i / cols) * 240; for (let y = 0; y < 240; y++) sheet.set(k.px.subarray(y * 256, y * 256 + 256), (y0 + y) * W + x0); });
writeFileSync(`out/screens/scene-${mode}.png`, encodePng(sheet, W, H, 1));
console.log(`out/screens/scene-${mode}.png: ${sel.map((k) => `${k.f} ${k.what}`).join(', ')}`);
