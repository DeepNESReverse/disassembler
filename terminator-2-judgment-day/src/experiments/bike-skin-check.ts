// §49: level 2's bike drawn as the boss, as fceux/boss-skin.lua does it (keep the two alike): runs/bike-skin.json's
// poses (tools/bike-skin.py) in banks 60 61 62 63 66 while $06F8 = 1 (each the game's $3E with our tiles round
// 00-04 and 2B). On level 2 R2 is $B3 for the whole road (the NMI, $D016), $B3 slot 0's $0548 (bank 2's $831E): slot 0
// laid with $01C-$020 gets its pose's bank in $0548 (at $80D7), and before the next OAM DMA ($C0DD) our sprites go into its
// entries and free ones at its place ($0467/$0487); sprite palette 3's white goes up blue ($C1A9). Over the TAS's
// level 2 (or from `from` with PAD held): every frame the check that R2 holds the pose's bank on each line of ours
// (another bank: a broken line), the frames with a line over 8 sprites (ours then may drop), screens at SHOTS.
//   SHOTS=9500,10000 node --experimental-strip-types --no-warnings src/experiments/bike-skin-check.ts [from] [to]
import { readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Run } from '../run.ts';

const BANKS: Record<string, number> = { '1c': 0x70, '1d': 0x71, '1e': 0x72, '1f': 0x73, '20': 0x74 };
const GAME_BANK = 0x3e;
type Pose = { sprites: { dx: number; dy: number; tile: number; pal: number }[]; tiles: Record<string, string>; top: number };
const skin = JSON.parse(readFileSync('runs/bike-skin.json', 'utf8')) as { frames: Record<string, Pose> };
const [from, to] = [Number(process.argv[2] ?? 9300), Number(process.argv[3] ?? 12400)];
const shots = new Set((process.env.SHOTS ?? '').split(',').filter(Boolean).map(Number));
const SITES = new Set([0x81b9, 0x81f7, 0x8259, 0x82a7, 0x831f, 0x835d, 0x83bf, 0x840e, 0x8470, 0x84da, 0x855d, 0x85ac].map((s) => s + 9));
const run = new Run(), m = run.m, r = m.ram, chr = m.cart.chr;
if (process.env.PAD) for (let f = from; f <= to; f++) run.pads[f] = Number(process.env.PAD);
const ours = new Map<number, Uint8Array>(), game = new Map<number, Uint8Array>();
for (const [f, b] of Object.entries(BANKS)) {
  const bank = chr.slice(GAME_BANK * 0x400, GAME_BANK * 0x400 + 0x400);
  for (const [t, h] of Object.entries(skin.frames[f].tiles)) bank.set(h.match(/../g)!.map((x) => parseInt(x, 16)), Number(t) * 16);
  ours.set(b * 0x400, bank); game.set(b * 0x400, chr.slice(b * 0x400, b * 0x400 + 0x400));
}
let lent = false;
// OFF=1: the game as it is (no lending, no placing) — the same count of crowded lines at the DMA, to compare.
const OFF = process.env.OFF === '1';
// (at the OAM DMA: lines with more than 8 sprites — the PPU drops the 9th on — counted once a frame)
let over = 0;
let short = 0, shortBy = 0;
const shortAt: number[] = [];
const entries: number[] = [];
const atDma = () => {
  if (r[0x6f8] !== 1) return;
  const per = new Map<number, number>();
  for (let n = 0; n < 64; n++) { const y = r[0x200 + n * 4]; if (y < 0xef) for (let l = y + 1; l <= y + 8; l++) per.set(l, (per.get(l) ?? 0) + 1); }
  if ([...per.values()].some((v) => v > 8)) over++;
};
const wrote = new Map<number, number[]>();
let slot = -1, draw: { fr: Pose; bank: number; slots: number[] } | undefined;
let shown: { bank: number; ys: number[] } | undefined, check: typeof shown;
const s16 = (lo: number, hi: number) => { const v = lo | (hi << 8); return v >= 32768 ? v - 65536 : v; };
m.hooks.exec = (pc) => {
  if (pc === 0xc0dd && m.peek(0xc0dd) === 0xa9 && OFF) { atDma(); return; }
  if (pc === 0xc0dd && m.peek(0xc0dd) === 0xa9) {
    // (ours from last time the game has not written over: hidden — it leaves unused entries as they were)
    for (const [o, e] of wrote) if (e.every((v, i) => r[0x200 + o + i] === v)) r[0x200 + o] = 0xf8;
    wrote.clear();
    if (!draw || !draw.slots.length) { atDma(); return; }
    const ax = s16(r[0x467], r[0x468]), ay = s16(r[0x487], r[0x488]);
    const mine = new Set(draw.slots), free = [...draw.slots];
    for (let n = 0; n < 64; n++) if (!mine.has(n * 4) && r[0x200 + n * 4] >= 0xef) free.push(n * 4);
    let k = 0;
    const ys: number[] = [];
    for (const sp of draw.fr.sprites) {
      const x = ax + sp.dx, y = ay + sp.dy - 1;
      if (x < 0 || x > 255 || y < 0 || y >= 0xef || free[k] === undefined) continue;
      const o = free[k++];
      r[0x200 + o] = y; r[0x201 + o] = sp.tile; r[0x202 + o] = sp.pal; r[0x203 + o] = x; ys.push(y + 1);
      wrote.set(o, [y, sp.tile, sp.pal, x]);
    }
    for (let i = k; i < draw.slots.length; i++) r[0x200 + free[i]] = 0xf8;
    // (short of entries: sprites of ours on the screen that found none)
    const want = draw.fr.sprites.filter((sp) => { const x = ax + sp.dx, y = ay + sp.dy - 1; return x >= 0 && x <= 255 && y >= 0 && y < 0xef; }).length;
    if (want > k) { short++; shortBy = Math.max(shortBy, want - k); if (shortAt.length < 400) shortAt.push(run.frame); }
    entries.push(free.length);
    shown = { bank: draw.bank, ys };
    atDma();
    return;
  }
  if (pc === 0xc1a9 && lent && m.peek(0xc1a9) === 0x8d && m.cpu.a !== 0x0f) { m.cpu.a = 0x11; return; }
  if (m.peek(0x80c6) !== 0xa0 || m.peek(0x80c8) !== 0xb1) return;
  if (pc === 0x80c6) {
    slot = m.cpu.x;
    if (slot !== 0) return;
    draw = undefined;
    if (r[0x6f8] !== 1 || !lent) return;
    const f = (r[0x4a7] | (r[0x4a8] << 8)).toString(16);
    if (BANKS[f] !== undefined) draw = { fr: skin.frames[f], bank: BANKS[f], slots: [] };
    return;
  }
  if (pc === 0x80d7 && draw && m.cpu.x === 0) { r[0x548] = draw.bank; return; }
  if (SITES.has(pc) && draw && slot === 0) draw.slots.push(m.cpu.x);
};
run.to(from - 1);
let frames = 0, broken = 0, firstBroken = -1, detail = 8;
for (let f = from; f <= to; f++) {
  const on = r[0x6f8] === 1;
  if (on !== lent && !OFF) { for (const [at, b] of (on ? ours : game)) chr.set(b, at); lent = on; }
  run.to(f);
  // (the frame just drawn shows what the NMI before it sent: the check is of that placement)
  if (check) {
    frames++;
    const lines = (m.ppu as unknown as { snapshot(): { chrLines?: number[][] } }).snapshot().chrLines ?? [];
    let bad = 0;
    for (const y of check.ys) for (let l = y; l < y + 8; l++) if (l >= 0 && l < 240 && lines[l] && lines[l][4] / 1024 !== check.bank) bad++;
    if (bad) { broken++; if (firstBroken < 0) firstBroken = f; }
    if (process.env.DETAIL && bad && detail-- > 0) {
      const ls = [...new Set(check.ys.flatMap((y) => [y, y + 7]))].sort((p, q) => p - q);
      console.log(`${f}: ours ${check.bank.toString(16)}, frame ${(r[0x4a7] | (r[0x4a8] << 8)).toString(16)}; R2 on our lines ${ls.map((l) => `${l}:${lines[l] ? (lines[l][4] / 1024).toString(16) : '?'}`).join(' ')}`);
    }
  }
  check = shown; shown = undefined;
  if (shots.has(f)) writeFileSync(`runs/bike-skin-${f}.png`, encodePng((m.ppu as unknown as { snapshot(): { pixels: Uint32Array } }).snapshot().pixels, 256, 240, 1));
}
entries.sort((p, q) => p - q);
console.log(`placements short of OAM entries: ${short} (at most ${shortBy} sprites${shortAt.length ? `; e.g. ${shortAt.filter((_, i) => i % 15 === 0).join(' ')}` : ''}); entries at hand (the slot's + free): min ${entries[0]}, median ${entries[entries.length >> 1]}`);
console.log(`frames with the bike shown: ${frames}, with a line of ours in another bank: ${broken}${broken ? ` (first ${firstBroken})` : ''}; frames sent with a line over 8 sprites: ${over}`);
