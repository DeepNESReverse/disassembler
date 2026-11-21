/**
 * §59: skin-hook.ts with its frames out (raw RGBA on stdout from DUMP=n on, for counting the steel mill's one-frame
 * jumps), and IDLE_EV=1 keeping our raster event idle when no split is wanted instead of freeing it (the Lua's fix).
 * The rest is skin-hook.ts as it was copied (keep the event code alike with fceux/boss-skin.lua).
 *
 * §39: the boss skin with no ROM patch and no RAM cheat — hooks in the drawer for slot 0, the same as
 * fceux/boss-skin.lua does with memory.registerexec (keep the two alike; the Lua's header explains the places):
 *   $80C6 (bank 4 mapped, X = 0): the entry pointer $89/$8A -> $8807 + 4 x boss frame (MAP, KICK, BLOW; outside
 *         the bar NOT_THREE, and R2_ONLY where R5 is not free); $B6 = his upper rows' bank when the frame has two;
 *   $80D7: byte 2 just stored in $0548 -> his lower rows' bank (R2, via $B3 / $07A7);
 *   $80EF: the tile base $8C -> $00 ($40 in the bar, R3-R5 = 7B 7C 7D);
 *   STA $0202,X: palette 1 -> 2; STA $0201,X (9 bytes on): list tile -> R2 (00-3F) or R5 (C0-FF) by its bank.
 * FROM=n turns the skin on at run frame n (FROM=8500 to see the bar: the skinned run never gets there).
 * KICK=1 draws every punch as the kick (the Lua does it for punches started by the L key).
 * Writes runs/skin-hook.png: slot 0 as drawn, one 64x64 cell for the first two times each (place, T-800 frame,
 * boss frame) is seen up to the last frame given, and the run frames given as whole screens below.
 *   node --experimental-strip-types --no-warnings src/experiments/skin-hook.ts [to frame] [screens,...]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH, TRANSPARENT } from '../../libs/nes/src/ppu.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { Run } from '../run.ts';

// The same tables as fceux/boss-skin.lua.
export const MAP: Record<number, number> = {
  0x01: 0x8d, 0x02: 0x99, 0x03: 0x9a, 0x04: 0x9b, 0x05: 0x9c, 0x06: 0x9d, 0x07: 0x9e, 0x08: 0x9f,
  0x09: 0xa0, 0x0a: 0x99, 0x0b: 0x8e, 0x0c: 0x8e, 0x0d: 0x8f, 0x0e: 0x8e, 0x0f: 0x8e, 0x10: 0x8f,
  0x11: 0x8d, 0x12: 0x8d, 0x13: 0x8d, 0x14: 0x90, 0x15: 0x90, 0x16: 0x90, 0x17: 0x90, 0x18: 0x90,
  0x19: 0x8d, 0x1a: 0x95, 0x1b: 0x8d,
  // Run down by the motorbike: thrown $0E0 6, flying $0E1 12, lying $0E2 21 (src/experiments/skin-runover.ts).
  0xe0: 0x96, 0xe1: 0x96, 0xe2: 0x97,
};
// The levels with guns (as the Lua): standing / crouching $0DC-$0DF, walking $0E3-$0EC and $0ED-$0F6, jumping
// $0F8-$0FE and $100-$105. Level 2's bike ($01C-$020) is left to the T-800.
for (const f of [0xdc, 0xdd, 0xde, 0xdf]) MAP[f] = 0x8d;
const WALK10 = [0x99, 0x9a, 0x9b, 0x9c, 0x9d, 0x9e, 0x9f, 0xa0, 0x99, 0x9b];
for (let i = 0; i < 10; i++) { MAP[0xe3 + i] = WALK10[i]; MAP[0xed + i] = WALK10[i]; }
for (let f = 0xf8; f <= 0xfe; f++) MAP[f] = 0x90;
for (let f = 0x100; f <= 0x105; f++) MAP[f] = 0x90;
// His punch: wind-up $08E until the T-800's arm is out ($00D / $010), then the blow $08F to the punch's end.
export const BLOW = 0x8f;
export const KICK: Record<number, number> = { 0x0b: 0x90, 0x0c: 0x91, 0x0d: 0x92, 0x0e: 0x90, 0x0f: 0x91, 0x10: 0x92 };
// His banks 0 = 7B, 1 = 7C, 2 = 7D. One-bank frames come from R2 alone. A two-bank frame comes from R2 too:
// its upper rows' bank from his top line (the game's own event, R2 = $07A7 = $B3 = $0548) and its lower rows'
// from a raster event of ours above the lower bank's first row (its OAM y, read once slot 0 is laid: $8037).
export const ONE: Record<number, number> = { 0x8d: 0, 0x8e: 0, 0x8f: 0, 0x90: 0, 0x99: 0, 0x96: 1, 0x97: 1, 0x98: 1, 0xa1: 2 };
export const SPLIT: Record<number, { top: number; bottom: number }> = {
  0x9b: { top: 0, bottom: 2 }, 0x9c: { top: 0, bottom: 2 }, 0x9d: { top: 0, bottom: 2 },
  0x9f: { top: 0, bottom: 2 }, 0xa0: { top: 0, bottom: 2 }, 0x92: { top: 1, bottom: 0 },
};
// Frames with a row of two banks (or three): the nearest that splits.
export const SUBST: Record<number, number> = { 0x9a: 0x9b, 0x9e: 0x9d, 0x91: 0x90, 0x95: 0x96 };
// The event: type $0B (handler $C474: LDA $0407,X / STA $03D7,X / LDX #2 / LDA $07A7 / JSR $E372 at $C47F), so
// the game's own list, sort and IRQ chain carry it; at $C47F the bank in A is swapped for ours. A line written as
// V switches the bank from scanline V + 5 or V + 6 on (the handler runs 4 or 5 lines after V; measured here with
// the PPU's per-line banks). With the upper rows a line up, V = the first lower row's OAM y - 5.
export const SPLIT_ADJUST = Number(process.env.SPLIT_ADJUST ?? -5);
// GAP=1: the upper rows a line up (this NES lands the switch 5 or 6 lines after the event; FCEUX by the handler's
// cycles always 6 — the Lua has no gap; here without it about a third of the split frames show a line wrong).
export const GAP_LINE = process.env.GAP === '1';
// His blows hit as hard as the boss's own on the T-800 (LDA #$05 / JSR $EADF at $E1EE, for his $08F and $092):
// where a blow takes an enemy's health (DEC $04E7,X) while he has no gun ($E9 = 0, the fists), 4 more go first
// (the health goes down when the enemy's reel ends, the T-800 long out of his punch). Thug $0B at $9B37 dies at 0 (DEC / BNE): kept at 1 or more before the DEC; vest $0D at $B0FF and the
// boss $24 at $E1C1 die below 0 (DEC / BPL): kept at 0 or more. So a thug falls to one blow, a vest and the boss
// to two.
export const BLOW_POWER = 5;
// The bar's boss: every blow that reaches it hurts ($E1A6: a state other than 5 6 7 read as 7), each for 2 (§55, as the Lua).
export const BOSS_BLOW = 2;
// His shots (levels 3-5): the T-800's bullet is tile 1 of his own bank (a slug, kind $01 in another slot, base 0:
// R2), which the boss's banks have not — and no other register is free there (the guards $07 use R3-R5). So a
// bullet takes a fist of the boss's bank R2 holds on its line (SHOT_TILE by bank), set once the drawer has laid
// every slot ($809E); and for SHOT_POSE frames after a shot ($E8 = $0E) he stands as his punch's blow $08F.
// The guards' bullets (kind $21, frame $15F) are the same tile 1 of R2: the same goes for them.
export const SHOT_TILE = [0x20, 0x1a, 0x0b];
export const SHOT_POSE = 8;
// The T-800's stagger $01A (one frame, landing between trucks) as the boss's lean back held RECOIL frames while
// he stands, so it does not flicker (as the Lua).
export const RECOIL = 8;
const RECOIL_KEEP = new Set([0x1a, 0x1b, 0x01, 0x19, 0x07]);
let recoil = 0;
const GUN_STAND = new Set([0xdc, 0xdd, 0xde, 0xdf]);
// Jumps: the knee up ($090) in the air ($014-$018 above), and higher — the jump's first speed up ($99EC
// LDA #$FC, into $F1/$F2) #$FA: 77 px up instead of 26 (STATUS §29; #$FB is 48, #$F9 113).
// The highest of these whose top keeps his head below line 34 (above it R2 is the energy bar's, bank 0): from the
// ground 77, from a truck's roof 48.
// The bar's boss (kind $24) drawn as the T-800 (§44: the player is the boss, the boss is the T-800): boss frame ->
// T-800 frame. Stand $08D -> rest $01B; punch wind-up $08E / blow $08F -> $00B / $00D; the kick $090-$092 -> the
// punch's $00C $00D $00D; the raised fist $093/$094 -> $00B $00C; hit $095 -> the stagger $01A; knocked $096 ->
// thrown $0E0; lying $097/$098 -> $0E2; walk $099-$0A0 -> $002-$009; the turn $0A1 -> $01B.
export const FOE: Record<number, number> = {
  0x8d: 0x1b, 0x8e: 0x0b, 0x8f: 0x0d, 0x90: 0x0c, 0x91: 0x0d, 0x92: 0x0d, 0x93: 0x0b, 0x94: 0x0c,
  0x95: 0x1a, 0x96: 0xe0, 0x97: 0xe2, 0x98: 0xe2, 0x99: 0x02, 0x9a: 0x03, 0x9b: 0x04, 0x9c: 0x05, 0x9d: 0x06,
  0x9e: 0x07, 0x9f: 0x08, 0xa0: 0x09, 0xa1: 0x1b,
};
export const FOE_KIND = 0x24;
export const JUMP_SPEEDS = [{ speed: 0xfa, up: 77 }, { speed: 0xfb, up: 48 }, { speed: 0xfc, up: 26 }];
const HEAD_ROOM = 34, BOSS_TALL = 48;
const BLOW_SITES: Record<number, number> = { 0x9b37: 1, 0xb0ff: 0, 0xe1c1: 0 }; // the least before the DEC
const ATTR_SITES = [0x81b9, 0x81f7, 0x8259, 0x82a7, 0x831f, 0x835d, 0x83bf, 0x840e, 0x8470, 0x84da, 0x855d, 0x85ac];
const ATTR = new Set(ATTR_SITES);
const TILE = new Set(ATTR_SITES.map((a) => a + 9));
const BAR = 2, R2 = 3;
const MODE_NAME = ['off', '', 'bar', 'R2'];

const run = new Run();
const m = run.m;
const r = m.ram;
// (FIX8000: the IRQ's exit puts back the bank select the interrupted code had last written to $8000, not $7A)
let last8000 = 0, outer8000 = 0, fixes = 0;
let alt: { reg: number; bank: number } | undefined, altFrames = 0;
let laidAtAlt: number[] = [];
process.on('exit', () => { if (process.env.ALT) console.error(`ALT: ${altFrames} frames through R3-R5`); });
{ const w = m.hooks.write; m.hooks.write = (a, v) => { w?.(a, v); if (a >= 0x8000 && a < 0xa000 && (a & 1) === 0) last8000 = v; }; }
// (PPUREG=from-to: every write to $2000/$2001/$2005/$2006 with its scanline, a line per frame, on stderr)
const PPUREG = process.env.PPUREG ? process.env.PPUREG.split('-').map(Number) : null;
let ppuw: string[] = [];
{ const w = m.hooks.write; m.hooks.write = (a, v) => { w?.(a, v); if (PPUREG && run.frame >= PPUREG[0] && run.frame <= PPUREG[1] && (a === 0x2000 || a === 0x2001 || a === 0x2005 || a === 0x2006)) ppuw.push(`${(a & 7)}:${v.toString(16)}@${scanline}`); }; }
const flushPpu = () => { if (PPUREG && ppuw.length) console.error(`F ${run.frame} ${ppuw.join(' ')}`); ppuw = []; };
process.on('exit', () => { if (process.env.FIX8000) console.error(`FIX8000: ${fixes} exits put back another select`); });
let scanline = -1;
{ const ppu = m.ppu as unknown as { scanline(l: number): void }; const sl = ppu.scanline.bind(ppu); ppu.scanline = (l) => { scanline = l; sl(l); }; }
const KICKING = process.env.KICK === '1';
// IDLE=n: no input from run frame n on (IDLE=2478: the motorbike runs him down, STATUS §23).
if (process.env.IDLE) for (let i = Number(process.env.IDLE); i < run.pads.length; i++) run.pads[i] = 0;
const FROM = Number(process.env.FROM ?? 0); // the skin from this run frame on (FROM=8500: the TAS's own bar)
let mode = 0;
let active = false; // slot 0 is being laid as the boss
let top = 0; // his bank for R2 from his top line
let ev = -1; // our raster event's index in the game's list ($03D7 line, $03E7 type, $03F7 flags, $0407 next line)
let pendingBank: number | undefined; // the lower rows' bank for the frame just laid
let pendingLine: number | undefined; // our event's line for it
let pendingTop: number | undefined; // his top row's OAM y in the frame just laid
let lowerY: number | undefined; // the first lower row's OAM y in the frame just laid (a split frame)
let shotSprites: number[] = []; // OAM offsets of his bullets laid this frame
let shotPose = 0;
let nowBank: number | undefined; // the bank for the frame being shown (latched at the chain's start, $C20F)
let handlerX = -1;
let split: { top: number; bottom: number } | undefined; // the frame being laid splits
let split0: { top: number; bottom: number } | undefined; // the same, kept for the bullets after slot 0
let slotX = 0;
// The check: each sprite of his as laid (OAM offset, the bank its tile is in), and on the frame that shows it,
// the bank R2 ($1000-$13FF, PPU slot 4) had on each of its lines — a line with another bank is a broken line.
let laid: { x: number; bank: number }[] = [];
let shownSprites: { y: number; bank: number }[] = [];
const broken = new Map<number, string>();
const blows: string[] = [];
const unmapped = new Map<number, number>(); // T-800 frames the skin has no boss frame for
const lag = new Map<number, number>(); // our handler's scanline minus its line, how often
let splitFrames = 0;
// The foe (the bar's boss as the T-800): its slot this frame, its bank (R2 = $B3 from the game's event at $071E's
// line), its sprites as laid, and its top row for that event's line.
const FOE_ON = process.env.FOE !== '0';
let foeX = -1, foeBank = -1, foeTop: number | undefined;
let foeLaid: number[] = [], foeShown: { y: number; bank: number }[] = [], foeNext: { y: number; bank: number }[] = [];
const foeFrames = new Map<string, number>();
// The naked T-800 (§53, tools/foe-skin.py → runs/foe-skin.json; NAKED=0 leaves it out): its tiles lent while the bar
// is on, the foe's frame's bank in $B3, ours placed before the OAM DMA where the game laid its own (mirrored when flipped).
type NakedFrame = { w: number; top: number; bank: number; sprites: { dx: number; dy: number; tile: string; tile_no: number }[] };
const NAKED = process.env.NAKED !== '0' && existsSync('runs/foe-skin.json') ? (JSON.parse(readFileSync('runs/foe-skin.json', 'utf8')) as { frames: Record<string, NakedFrame>; banks: number[] }) : null;
const nakedOf = new Map<number, NakedFrame>(NAKED ? Object.entries(NAKED.frames).map(([k, v]) => [parseInt(k, 16), v]) : []);
const nakedChr = new Map<number, { ours: Uint8Array; game: Uint8Array }>();
if (NAKED) {
  const chr = m.cart.chr;
  for (const b of NAKED.banks) {
    const ours = chr.slice(b * 0x400, b * 0x400 + 0x400);
    ours.set(chr.subarray(0x69 * 0x400, 0x69 * 0x400 + 16), 0); // (tile 0 as bank $69's: the player lays it)
    nakedChr.set(b, { ours, game: chr.slice(b * 0x400, b * 0x400 + 0x400) });
  }
  for (const fr of Object.values(NAKED.frames)) for (const sp of fr.sprites) nakedChr.get(fr.bank)!.ours.set(sp.tile.match(/../g)!.map((h) => parseInt(h, 16)), sp.tile_no * 16);
}
let nakedLent = false, foeNaked: NakedFrame | undefined, foeDraw: { fr: NakedFrame; slots: number[] } | undefined;
let foePlaced: { ys: number[]; bank: number } | undefined;
// (the pose's bank latched at the DMA and kept in $B3 all frame — $803A's store too — as the Lua's naked_bank)
let nakedBank: number | undefined;
const nakedWrote = new Map<number, number[]>();
const w16 = (a: number) => r[a] | (r[a + 1] << 8);
function ourEvent(): number {
  if (ev >= 0 && r[0x3e7 + ev] === 0x0b && r[0x3f7 + ev] !== 0 && ev !== r[0x71e] && ev !== r[0x71f]) return ev;
  ev = -1;
  for (let i = 15; i >= 0; i--) if (r[0x3f7 + i] === 0) {
    r[0x3f7 + i] = 0x80; r[0x3e7 + i] = 0x0b; r[0x3d7 + i] = 0xff; r[0x407 + i] = 0xff; ev = i; break;
  }
  return ev;
}
// The motorbike's event (type $0D, handler $C417: R5 = 5 only under $CF bit 4) sits on a fixed line (163 at the
// truck stop) and an event fired one or two lines after another one comes a line late. While it is asleep it
// can move: below ours when it is just above, and back home otherwise.
const bikeHome = new Map<number, number>(), bikeMoved = new Map<number, number>();
const GAP = 4;
// At the sort ($C5DD, line ~221: this frame's events up to ours have fired): our line and the bike's go in.
function placeEvents() {
  // The game's own event for him (R2 = $07A7 from $071E's line) is set for the T-800's height (48 lines above his
  // feet); the boss is 8 taller, and jumping he outruns it: it goes up to his top row - 7 when that is higher.
  const b = r[0x71e];
  if (!process.env.NO_TOP && pendingTop !== undefined && b < 16 && r[0x3e7 + b] === 0x0b) r[0x3d7 + b] = Math.max(0x1c, Math.min(r[0x3d7 + b], pendingTop - 7));
  // (and up to the foe's top row - 7: the T-800 boss is drawn from R2 too)
  if (foeTop !== undefined && b < 16 && r[0x3e7 + b] === 0x0b) r[0x3d7 + b] = Math.max(0x1c, Math.min(r[0x3d7 + b], foeTop - 7));
  for (let k = 0; k < 16; k++) {
    if (r[0x3e7 + k] !== 0x0d || r[0x3f7 + k] === 0) continue;
    if (bikeMoved.get(k) !== r[0x3d7 + k]) bikeHome.set(k, r[0x3d7 + k]);
  }
  if (process.env.NO_SPLIT) pendingLine = undefined;
  if (pendingLine === undefined) {
    // No split: ours is freed (the list has 16 places) — or with IDLE_EV kept idle while he is drawn — and the
    // bike's goes back home.
    const ours = ev >= 0 && r[0x3e7 + ev] === 0x0b && r[0x3f7 + ev] !== 0 && ev !== r[0x71e] && ev !== r[0x71f];
    if (ours && !(process.env.IDLE_EV && active)) {
      r[0x3f7 + ev] = 0; r[0x3e7 + ev] = 0; r[0x3d7 + ev] = 0xff; r[0x407 + ev] = 0;
    }
    if (!(ours && process.env.IDLE_EV && active)) ev = -1;
    for (const [k, home] of bikeHome) if (r[0x3e7 + k] === 0x0d) { r[0x3d7 + k] = home; bikeMoved.delete(k); }
    return;
  }
  const i = ourEvent();
  if (i < 0) return;
  const topLine = r[0x71e] < 16 ? r[0x3d7 + r[0x71e]] : 0;
  let v = Math.max(topLine + GAP, Math.min(0xd0, pendingLine));
  const asleep = (r[0xcf] & 0x10) === 0;
  for (const [k, home] of bikeHome) {
    if (r[0x3e7 + k] !== 0x0d) continue;
    const to = asleep && home <= v && v - home < GAP ? Math.min(0xd4, v + GAP) : home;
    r[0x3d7 + k] = to;
    if (to !== home) bikeMoved.set(k, to); else bikeMoved.delete(k);
  }
  const taken = (x: number) => { for (let k = 0; k < 16; k++) if (k !== i && r[0x3f7 + k] !== 0 && r[0x3d7 + k] === x) return true; return false; };
  while (taken(v) && v < 0xd0) v++;
  if (process.env.FORCE_V) v = Number(process.env.FORCE_V);
  r[0x3d7 + i] = v; r[0x407 + i] = v;
  if (process.env.LOGV) console.error(`V ${run.frame} ${v} pending ${pendingLine} top ${topLine} | ${Array.from({ length: 16 }, (_, k) => k).filter((k) => r[0x3f7 + k]).map((k) => `${r[0x3e7 + k].toString(16)}@${r[0x3d7 + k]}`).join(' ')}`);
}
let skinned = false;
let bossOn = false; // the last slot 0 laid was the boss outside the bar: palette 2 goes up as his colours // drawn as the boss outside the bar this frame: his colours in palette 2
let lastHero = 0, peaked = false;
// A punch starts at $00B / $00E reached from outside its own series (from rest, or chained from the other punch).
const punchStarts = (f: number, last: number) =>
  (f === 0x0b && last !== 0x0b && last !== 0x0c) || (f === 0x0e && last !== 0x0e && last !== 0x0f);
let drawn = { hero: -1, to: -1, mode: 0 };
let seenSlot0 = 0;
m.hooks.exec = (pc) => {
  if (pc === 0xc0dd && m.peek(0xc0dd) === 0xa9) {
    for (const [o, e] of nakedWrote) if (e.every((v, i) => r[0x200 + o + i] === v)) r[0x200 + o] = 0xf8;
    nakedWrote.clear();
    const fd = foeDraw;
    nakedBank = undefined;
    if (fd) {
      const vis = fd.slots.filter((o) => r[0x200 + o] < 0xef);
      if (vis.length) {
        const minx = Math.min(...vis.map((o) => r[0x203 + o])), miny = Math.min(...vis.map((o) => r[0x200 + o])), flip = ((r[0x202 + fd.slots[0]] >> 6) & 1) === 1;
        const mine = new Set(fd.slots), free = [...fd.slots];
        for (let n = 0; n < 64; n++) if (!mine.has(n * 4) && r[0x200 + n * 4] >= 0xef) free.push(n * 4);
        let k = 0;
        const ys: number[] = [];
        for (const sp of fd.fr.sprites) {
          const x = flip ? minx + fd.fr.w - sp.dx - 8 : minx + sp.dx, y = miny + sp.dy;
          if (x < 0 || x > 255 || y < 0 || y >= 0xef || free[k] === undefined) continue;
          const o = free[k++], at = flip ? 0x43 : 0x03;
          r[0x200 + o] = y; r[0x201 + o] = sp.tile_no; r[0x202 + o] = at; r[0x203 + o] = x; ys.push(y);
          nakedWrote.set(o, [y, sp.tile_no, at, x]);
        }
        for (let i = k; i < fd.slots.length; i++) r[0x200 + free[i]] = 0xf8;
        foePlaced = { ys, bank: fd.fr.bank };
        // (NAKED_AT=n: our sprites as placed at step n's DMA, drawn alone from CHR with the PPU's palette 3 → runs/naked-<n>.png)
        if (Number(process.env.NAKED_AT) === run.frame) {
          const W = 64, img = new Uint32Array(W * W).fill(0x404040), pal = (m.ppu as unknown as { snapshot(): { palette: Uint8Array } }).snapshot().palette;
          const chr = m.cart.chr, base = fd.fr.bank * 0x400;
          for (let n = 0; n < k; n++) {
            const o = free[n], tile = r[0x201 + o], at = r[0x202 + o], X0 = r[0x203 + o] - minx + 16, Y0 = r[0x200 + o] - miny + 8;
            for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
              const sx = at & 0x40 ? 7 - x : x, lo = chr[base + tile * 16 + y], hi = chr[base + tile * 16 + 8 + y];
              const v = ((lo >> (7 - sx)) & 1) | (((hi >> (7 - sx)) & 1) << 1);
              if (v && X0 + x < W && Y0 + y < W && X0 + x >= 0) img[(Y0 + y) * W + X0 + x] = NES_RGB[pal[16 + (at & 3) * 4 + v] & 0x3f];
            }
          }
          writeFileSync(`runs/naked-${run.frame}.png`, encodePng(img, W, W, 6));
          console.log(`NAKED_AT ${run.frame}: frame ${[...nakedOf].find(([, v]) => v === fd.fr)?.[0].toString(16)}, flip ${flip}, ${k} sprites`);
        }
        nakedBank = fd.fr.bank; r[0xb3] = nakedBank;
      }
    }
  }
  if (pc === 0x803a && nakedBank !== undefined && m.peek(0x803a) === 0x85 && m.peek(0x803b) === 0xb3) { m.cpu.a = nakedBank; return; }
  if (pc === 0xc20f) { nowBank = pendingBank; return; }
  // His colours go up with the NMI's palette upload (LDA $0119-$011B / STA $2007 at $C185 $C18B $C191), the RAM
  // left to the game (its fades); black where the game's is black.
  if ((pc === 0xc185 || pc === 0xc18b || pc === 0xc191) && m.peek(pc) === 0x8d && m.peek(pc + 1) === 0x07) {
    if (bossOn && m.cpu.a !== 0x0f) m.cpu.a = BOSS[(pc - 0xc185) / 6];
    return;
  }
  if (pc === 0x809e && m.peek(0x809e) === 0xa6 && m.peek(0x809f) === 0x90) {
    // (every slot laid: the foe's top row, for $071E's event at the next sort)
    const ys = foeLaid.map((x) => r[0x200 + x]).filter((y) => y < 0xef);
    foeTop = ys.length ? Math.min(...ys) : undefined;
    foeNext = ys.length && !foeNaked ? foeLaid.map((x) => ({ y: r[0x200 + x], bank: foeBank })).filter((l) => l.y < 0xef) : [];
    foeDraw = foeNaked && ys.length ? { fr: foeNaked, slots: foeLaid } : undefined;
    if (foeDraw && foeTop !== undefined) foeTop += Math.min(0, foeDraw.fr.top);
    foeLaid = [];
    // (ALT: his lower half through a free one of R3-R5 for the frame, no raster event — the Lua's alt)
    alt = undefined;
    if (process.env.ALT && skinned && split0 && pendingLine !== undefined) {
      const mine = new Set(laid.map((l) => l.x)), busy = new Set<number>();
      laidAtAlt = laid.map((l) => l.x);
      for (let n = 0; n < 64; n++) if (!mine.has(n * 4) && r[0x200 + n * 4] < 0xef) busy.add(r[0x201 + n * 4] >> 6);
      const reg = !busy.has(3) ? 3 : !busy.has(2) ? 2 : !busy.has(1) ? 1 : 0;
      if (reg) {
        for (const l of laid) if (l.bank === split0.bottom) r[0x201 + l.x] = (r[0x201 + l.x] & 0x3f) | (reg << 6);
        alt = { reg, bank: 0x7b + split0.bottom }; altFrames++;
        if (process.env.ALTLOG) console.error(`ALTF ${run.frame} reg ${reg} split ${split0.top}/${split0.bottom} hero ${(r[0x4a7] | r[0x4a8] << 8).toString(16)} lower ${laid.filter((l) => l.bank === split0!.bottom).length} upper ${laid.filter((l) => l.bank !== split0!.bottom).length}`);
        pendingLine = undefined; pendingBank = undefined; lowerY = undefined;
      }
    }
    // Every slot laid: his bullets get a fist of the bank R2 has on their line.
    if (skinned) for (const x of shotSprites) {
      const y = r[0x200 + x];
      if (y >= 0xef) continue;
      const bank = lowerY !== undefined && split0 && y >= lowerY - 1 ? split0.bottom : top;
      r[0x201 + x] = SHOT_TILE[bank];
    }
    shotSprites = [];
    return;
  }
  if (pc === 0x99ee && m.peek(0x99ec) === 0xa9 && m.peek(0x99ed) === 0xfc && run.frame >= FROM) {
    const feet = w16(0x447) - w16(0xc6);
    // (the steel mill, $06F8 = 4: the camera rises with him — the highest jump, #$F9, as the script; §43)
    if (m.ram[0x6f8] === 4) { m.cpu.a = 0xf9; return; }
    m.cpu.a = (JUMP_SPEEDS.find((j) => feet - j.up - BOSS_TALL >= HEAD_ROOM) ?? JUMP_SPEEDS[2]).speed;
    return;
  }
  if (pc === 0xe1a6 && m.peek(0xe1a6) === 0xbd && m.peek(0xe1a7) === 0xa8 && run.frame >= FROM) {
    const x = m.cpu.x, st = r[0x5a8 + x] & 0x7f;
    if (st !== 5 && st !== 6 && st !== 7) r[0x5a8 + x] = (r[0x5a8 + x] & 0x80) | 7;
  }
  if (BLOW_SITES[pc] !== undefined && m.peek(pc) === 0xde && m.peek(pc + 1) === 0xe7 && run.frame >= FROM) {
    const x = m.cpu.x, h = r[0x4e7 + x];
    if (r[0xe9] === 0 && h < 0x80) {
      r[0x4e7 + x] = Math.max(BLOW_SITES[pc], h - ((pc === 0xe1c1 ? BOSS_BLOW : BLOW_POWER) - 1));
      blows.push(`${run.frame} kind ${r[0x547 + x].toString(16)} health ${h} -> ${r[0x4e7 + x] - 1}`);
    }
    return;
  }
  if (pc === 0xc5dd && run.frame >= FROM) { placeEvents(); if (process.env.DETAIL && ev >= 0) console.log(`  sort during line ${scanline}: ours at ${r[0x3d7 + ev]}`); return; }
  if (alt && (pc === 0xd028 || pc === 0xd033 || pc === 0xd03e) && m.peek(pc) === 0x8d && alt.reg === [0xd028, 0xd033, 0xd03e].indexOf(pc) + 1) m.cpu.a = alt.bank;
  // ALTCHECK: at the NMI's R2 write, sprites in OAM not ours that draw from the register alt took (they were laid
  // after $809E's scan, or the scan missed them) — they come out of his bank, not theirs
  if (process.env.ALTCHECK && alt && pc === 0xd01d && m.peek(pc) === 0x8d) {
    const mine = new Set(laidAtAlt), bad: string[] = [];
    for (let n = 0; n < 64; n++) { const o = n * 4; if (!mine.has(o) && r[0x200 + o] < 0xef && r[0x201 + o] >> 6 === alt.reg) bad.push(`#${n} y${r[0x200 + o]} t${r[0x201 + o].toString(16)}`); }
    if (bad.length) console.error(`ALTBAD ${run.frame} reg ${alt.reg} ${bad.join(' ')} | kinds ${Array.from({ length: 15 }, (_, k) => r[0x549 + 2 * k]).filter(Boolean).map((k) => k.toString(16)).join(' ')}`);
  }
  if (process.env.FIX8000 && pc === 0xc200 && m.peek(0xc200) === 0xa9) { outer8000 = last8000; }
  if (process.env.FIX8000 && pc === 0xc244 && m.peek(0xc244) === 0x8d) { if (m.cpu.a !== outer8000) fixes++; m.cpu.a = outer8000; }
  if (pc === 0xc474 && m.peek(0xc474) === 0xbd) { handlerX = m.cpu.x; return; }
  if (pc === 0xc47f && m.peek(0xc47f) === 0x20) {
    if (handlerX === ev && ev >= 0 && nowBank !== undefined) m.cpu.a = 0x7b + nowBank;
    if (handlerX === ev && process.env.DETAIL) console.log(`  our handler during line ${scanline}, its line ${r[0x3d7 + ev]}, bank ${nowBank}`);
    if (handlerX === ev && nowBank !== undefined) { const d = scanline - r[0x3d7 + ev]; lag.set(d, (lag.get(d) ?? 0) + 1); }
    return;
  }
  if (pc === 0x8037 && m.peek(0x8037) === 0xad && active && mode !== BAR && run.frame >= FROM) {
    const all = laid.map((l) => r[0x200 + l.x]).filter((y) => y < 0xef);
    if (all.length) pendingTop = Math.min(...all) - (split && GAP_LINE ? 1 : 0);
  }
  if (pc === 0x8037 && m.peek(0x8037) === 0xad && split && run.frame >= FROM) {
    // Slot 0 is laid: the first row of the lower bank.
    const ys = laid.filter((l) => l.bank === split!.bottom).map((l) => r[0x200 + l.x]).filter((y) => y < 0xef);
    // The upper bank's rows go up a line: the switch lands in that empty line whether the handler is 4 or 5 lines
    // after its event (both happen, ~2:1), so no line of his is drawn from the other bank.
    if (ys.length && GAP_LINE) for (const l of laid) if (l.bank === split.top && r[0x200 + l.x] < 0xef && r[0x200 + l.x] > 0) r[0x200 + l.x]--;
    if (ys.length) { lowerY = Math.min(...ys); pendingBank = split.bottom; pendingLine = Math.min(...ys) + SPLIT_ADJUST; if (process.env.DETAIL) console.log(`  laid during line ${scanline}: lower row y ${Math.min(...ys)}, V ${pendingLine}`); }
    split = undefined;
    return;
  }
  if (pc !== 0x80c6 && pc !== 0x80d7 && pc !== 0x80ef && !ATTR.has(pc) && !TILE.has(pc)) return;
  if (run.frame < FROM || m.peek(0x80c6) !== 0xa0 || m.peek(0x80c8) !== 0xb1) return;
  if (ATTR.has(pc)) { if (active && mode !== BAR && (m.cpu.a & 3) === 1) m.cpu.a = (m.cpu.a & 0xfc) | 2; return; }
  if (TILE.has(pc)) {
    if (foeX >= 0 && slotX === foeX) foeLaid.push(m.cpu.x);
    if (!active && slotX !== 0 && (r[0x547 + slotX] === 0x01 || r[0x547 + slotX] === 0x21) && m.cpu.a === 0x01) shotSprites.push(m.cpu.x);
    if (active && mode !== BAR) { laid.push({ x: m.cpu.x, bank: m.cpu.a >> 6 }); m.cpu.a &= 0x3f; }
    return;
  }
  if (pc === 0x80c6) { active = false; slotX = m.cpu.x; if (slotX === 0) { foeX = -1; foeNaked = undefined; } }
  if (m.cpu.x !== 0) {
    // The bar's boss as the T-800: its frame pointer to the T-800's, the tile base $00 (R2), and $B3 — R2 from
    // $071E's line on, the player's bank as the game has it but unused by him in the bar (his are R3-R5) — the
    // T-800 frame's bank.
    const x = m.cpu.x;
    if (!FOE_ON || r[0x547 + x] !== FOE_KIND || r[0xb4] !== 0x7b || r[0xb5] !== 0x7c || r[0xb6] !== 0x7d) return;
    if (pc === 0x80c6) {
      const f = r[0x4a7 + x] | (r[0x4a8 + x] << 8), to = FOE[f];
      if (to === undefined) return;
      foeFrames.set(`${f.toString(16)}->${to.toString(16)}`, (foeFrames.get(`${f.toString(16)}->${to.toString(16)}`) ?? 0) + 1);
      const p = 0x8807 + 4 * to;
      r[0x89] = p & 255; r[0x8a] = p >> 8; foeX = x;
      foeNaked = nakedLent ? nakedOf.get(to) : undefined;
    } else if (pc === 0x80d7 && foeX === x) { foeBank = foeNaked ? foeNaked.bank : r[0x548 + x]; if (!foeNaked) r[0xb3] = foeBank; }
    else if (pc === 0x80ef && foeX === x) r[0x8c] = 0x00;
    return;
  }
  if (pc === 0x80c6) {
    seenSlot0++;
    const [b4, b5, b6] = [r[0xb4], r[0xb5], r[0xb6]];
    mode = b4 === 0x7b && b5 === 0x7c && b6 === 0x7d ? BAR : R2;
    pendingBank = undefined;
    pendingLine = undefined;
    pendingTop = undefined;
    split = undefined;
    const hero = r[0x4a7] | (r[0x4a8] << 8);
    lowerY = undefined; split0 = undefined;
    // ($E8 = $0E is a shot for 2 frames and the T-800 at a door for ~40: the shot's pose only with B in the last 3 frames, as the Lua)
    const bRecent = [0, 1, 2, 3].some((d) => (run.pads[run.frame - d] ?? 0) & 0x02);
    if (r[0xe8] === 0x0e && bRecent) shotPose = SHOT_POSE; else if (shotPose > 0) shotPose--;
    const punch = hero >= 0x0b && hero <= 0x10;
    if (punchStarts(hero, lastHero)) peaked = false;
    if (hero === 0x0d || hero === 0x10) peaked = true;
    lastHero = hero;
    let to = MAP[hero] === undefined ? undefined : (KICKING && KICK[hero]) || (punch && peaked ? BLOW : MAP[hero]);
    if (to !== undefined && shotPose > 0 && GUN_STAND.has(hero)) to = BLOW;
    if (hero === 0x1a) recoil = RECOIL;
    if (recoil > 0) { if (RECOIL_KEEP.has(hero)) { to = MAP[0x1a]; recoil--; } else recoil = 0; }
    if (to === undefined) bossOn = false;
    if (to === undefined) { unmapped.set(hero, (unmapped.get(hero) ?? 0) + 1); mode = 0; return; }
    if (mode !== BAR) {
      to = SUBST[to] ?? to;
      const sp = SPLIT[to];
      top = sp ? sp.top : ONE[to];
      split = sp; split0 = sp;
      skinned = true;
    }
    active = true;
    bossOn = mode !== BAR;
    drawn = { hero, to, mode };
    const p = 0x8807 + 4 * to;
    r[0x89] = p & 255; r[0x8a] = p >> 8;
  } else if (pc === 0x80d7 && active && mode !== BAR) r[0x548] = 0x7b + top;
  else if (pc === 0x80ef && active) r[0x8c] = mode === BAR ? 0x40 : 0x00;
};

const last = Number(process.argv[2] ?? 3000);
// TRACE=from-to: a line per frame (the T-800's frame, what was drawn, the banks, how often slot 0 was laid).
const TRACE = process.env.TRACE ? process.env.TRACE.split('-').map(Number) : null;
const screens = (process.argv[3] ?? '').split(',').filter(Boolean).map(Number);
const BOSS = [0x0f, 0x11, 0x36]; // $0119-$011B: palette 2 = the boss's palette 1
const w = (a: number) => r[a] | (r[a + 1] << 8);
const C = 64, cells: Uint32Array[] = [], labels: string[] = [], seen = new Map<string, number>();
const shots: Uint32Array[] = [];
let pending: typeof drawn | null = null, px = 0, py = 0;
let nakedFrames = 0, nakedBad = 0;
while (run.frame < last) {
  drawn = { hero: -1, to: -1, mode: 0 };
  laid = [];
  // (the bar on: the naked T-800's banks ours, between frames as the Lua's naked_tick)
  const inBar = r[0xb4] === 0x7b && r[0xb5] === 0x7c && r[0xb6] === 0x7d;
  if (NAKED && inBar !== nakedLent) { for (const [b, d] of nakedChr) m.cart.chr.set(inBar ? d.ours : d.game, b * 0x400); nakedLent = inBar; }
  // (the DMA's NMI comes at the end of a step here, after its picture: what it placed is drawn on the next one)
  const placed = foePlaced;
  foePlaced = undefined;
  run.to(run.frame + 1);
  flushPpu();
  if (process.env.CHRL && run.frame === Number(process.env.CHRL)) {
    const L = (m.ppu as unknown as { snapshot(): { chrLines: number[][]; oam: Uint8Array } }).snapshot();
    for (const sl of [4, 5, 6, 7]) { const ch: string[] = []; let last = -1; for (let l = 0; l < 240; l++) { if (!L.chrLines[l]) continue; const b = L.chrLines[l][sl] >> 10; if (b !== last) { ch.push(`${l}:${b.toString(16)}`); last = b; } } console.error('CHRL slot', sl, ch.join(' ')); }
    const ev: string[] = []; for (let k = 0; k < 16; k++) if (r[0x3f7 + k]) ev.push(`#${k} t${r[0x3e7 + k].toString(16)}@${r[0x3d7 + k]}`);
    console.error('CHRL events', ev.join(' '), '| B3-B6', [0xb3, 0xb4, 0xb5, 0xb6].map((a) => r[a].toString(16)).join(' '));
  }
  if (process.env.DUMP && run.frame >= Number(process.env.DUMP)) {
    const p = (m.ppu as unknown as { snapshot(): { pixels: Uint32Array } }).snapshot().pixels, out = Buffer.alloc(p.length * 4);
    for (let i = 0; i < p.length; i++) { out[i * 4] = (p[i] >> 16) & 255; out[i * 4 + 1] = (p[i] >> 8) & 255; out[i * 4 + 2] = p[i] & 255; out[i * 4 + 3] = 255; }
    process.stdout.write(out);
  }
  if (placed) {
    // (every line of ours must have the pose's bank in R2)
    const lines = (m.ppu as unknown as { chrLines: number[][] }).chrLines;
    nakedFrames++;
    const fp = placed;
    const badLines: string[] = [];
    for (const y of fp.ys) for (let l = y + 1; l <= y + 8 && l < 240; l++) if (lines[l] && lines[l][4] / 1024 !== fp.bank) badLines.push(`${l}:${(lines[l][4] / 1024).toString(16)}`);
    if (badLines.length && process.env.NAKED_DETAIL) { let lastB = -1; const ch: string[] = []; for (let l = 0; l < 240; l++) { const bb = lines[l] ? lines[l][4] / 1024 : -1; if (bb !== lastB) { ch.push(`${l}:${bb.toString(16)}`); lastB = bb; } } console.log(`  R2 by line ${ch.join(' ')}; ours on ${Math.min(...fp.ys)}-${Math.max(...fp.ys) + 8}`); }
    if (badLines.length) { nakedBad++; if (process.env.NAKED_DETAIL) console.log(`  ${run.frame}: ours ${fp.bank.toString(16)}, wrong lines ${[...new Set(badLines)].slice(0, 8).join(' ')}; events ${Array.from({ length: 16 }, (_, k) => k).filter((k) => r[0x3f7 + k]).map((k) => `${k}:t${r[0x3e7 + k].toString(16)}@${r[0x3d7 + k]}`).join(' ')}`); }
  }
  {
    const lines = (m.ppu as unknown as { chrLines: number[][] }).chrLines;
    let bad = 0;
    for (const sp of shownSprites) for (let l = sp.y + 1; l <= sp.y + 8 && l < 240; l++) if (lines[l] && lines[l][4] / 1024 !== 0x7b + sp.bank) bad++;
    let foeBad = 0;
    for (const sp of foeShown) for (let l = sp.y + 1; l <= sp.y + 8 && l < 240; l++) if (lines[l] && lines[l][4] / 1024 !== sp.bank) foeBad++;
    if (bad || foeBad) broken.set(run.frame, `${bad} of his sprite lines, ${foeBad} of the foe's in a wrong bank`);
    if (shownSprites.some((sp) => sp.bank !== shownSprites[0].bank)) splitFrames++;
    if (process.env.DETAIL && Number(process.env.DETAIL) === run.frame) {
      const ys = [...new Set(shownSprites.map((sp) => `${sp.y}:${sp.bank}`))].join(' ');
      const rows: string[] = [];
      const lo = Math.min(...shownSprites.map((sp) => sp.y)), hi = Math.max(...shownSprites.map((sp) => sp.y)) + 8;
      for (let l = lo; l <= hi; l++) rows.push(`${l}:${(lines[l][4] / 1024 - 0x7b)}`);
      const evs: string[] = [];
      for (let k = 0; k < 16; k++) if (r[0x3f7 + k]) evs.push(`${k.toString(16)}:${r[0x3d7 + k]}/${r[0x407 + k]} t${r[0x3e7 + k].toString(16)}`);
      console.log(`EVENTS ${evs.join(' ')} order ${Array.from(r.subarray(0x417, 0x427), (v) => v.toString(16)).join(' ')}`);
      console.log(`DETAIL ${run.frame} sprites(y:bank) ${ys} | R2 by line ${rows.join(' ')} | ev ${ev} line ${r[0x3d7 + ev]}`);
    }
    foeShown = foeNext; foeNext = [];
    shownSprites = laid.map((l) => ({ y: r[0x200 + l.x], bank: l.bank })).filter((l) => l.y < 0xef);
  }
  skinned = false;
  // The picture of this frame shows what the drawer laid the frame before.
  if (pending) {
    const key = `${pending.mode}:${pending.hero}:${pending.to}`;
    const n = seen.get(key) ?? 0;
    if (n < 2) {
      seen.set(key, n + 1);
      const cell = new Uint32Array(C * C);
      for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
        const X = px - 32 + x, Y = py - 56 + y;
        const v = X >= 0 && X < 256 && Y >= 0 && Y < 240 ? m.ppu.sprites[Y * WIDTH + X] : TRANSPARENT;
        cell[y * C + x] = v === TRANSPARENT ? 0x303030 : v;
      }
      cells.push(cell);
      labels.push(`${run.frame} ${MODE_NAME[pending.mode]} ${pending.hero.toString(16)}->${pending.to.toString(16)}`);
    }
  }
  if (TRACE && run.frame >= TRACE[0] && run.frame <= TRACE[1]) {
    const h = r[0x4a7] | (r[0x4a8] << 8);
    console.log(`T ${run.frame} hero ${h.toString(16)} drawn ${drawn.to.toString(16)} mode ${drawn.mode} banks ${[0xb3, 0xb4, 0xb5, 0xb6].map((x) => r[x].toString(16)).join(' ')} 548 ${r[0x548].toString(16)} base ${r[0x4c7].toString(16)} 80c6 ${seenSlot0}`);
  }
  if (TRACE && process.env.OAM && run.frame >= TRACE[0] && run.frame <= TRACE[1]) {
    const o: string[] = [];
    for (let i = 0; i < 256; i += 4) if (r[0x200 + i] < 0xef) o.push(`${i / 4}:${r[0x203 + i]},${r[0x200 + i]}:${r[0x201 + i].toString(16)}/${r[0x202 + i].toString(16)}`);
    console.log(`  OAM ${o.join(' ')}`);
  }
  seenSlot0 = 0;
  pending = drawn.to >= 0 ? { ...drawn } : null;
  px = w(0x427) - (w(0xc4) + 16); py = w(0x447) - w(0xc6);
  if (screens.includes(run.frame)) shots.push(Uint32Array.from(m.ppu.pixels.subarray(0, WIDTH * 240)));
  // (SHOTS=1: each screen apart too, runs/skin-hook-<frame>.png)
  if (process.env.SHOTS && screens.includes(run.frame)) writeFileSync(`runs/skin-hook-${run.frame}.png`, encodePng(Uint32Array.from(m.ppu.pixels.subarray(0, WIDTH * 240)), 256, 240, 1));
}
const cols = 12, rows = Math.ceil(cells.length / cols);
const W = cols * C, H = rows * C + Math.ceil(shots.length / 3) * 240;
const out = new Uint32Array(W * H).fill(0x181818);
cells.forEach((t, i) => {
  const ox = (i % cols) * C, oy = Math.floor(i / cols) * C;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) out[(oy + y) * W + ox + x] = t[y * C + x];
});
shots.forEach((s, i) => {
  const ox = (i % 3) * 256, oy = rows * C + Math.floor(i / 3) * 240;
  for (let y = 0; y < 240; y++) for (let x = 0; x < 256 && ox + x < W; x++) out[(oy + y) * W + ox + x] = s[y * WIDTH + x];
});
const name = KICKING ? 'runs/skin-hook-kick.png' : 'runs/skin-hook.png';
writeFileSync(name, encodePng(out, W, H, 2));
console.log(name);
labels.forEach((l, i) => console.log(String(i).padStart(3), l));
console.log(`blows: ${blows.slice(0, 12).join('; ') || 'none'}`);
console.log(`unmapped T-800 frames: ${[...unmapped].map(([f, n]) => `${f.toString(16)} x${n}`).join(', ') || 'none'}`);
console.log(`split frames shown ${splitFrames}; handler lag (line - event line): ${[...lag].sort().map(([d, n]) => `${d}: ${n}`).join(', ')}`);
if (NAKED) console.log(`the naked T-800 drawn on ${nakedFrames} frames, ${nakedBad} with a line of it in another bank`);
console.log(`foe frames (boss -> T-800): ${[...foeFrames].map(([k, n]) => `${k} x${n}`).join(', ') || 'none'}`);
console.log(`broken frames: ${broken.size}`, [...broken].slice(0, 30).map(([f, t]) => `${f}: ${t}`).join('; '));

