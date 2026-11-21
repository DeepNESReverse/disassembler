/**
 * Which still picture is on the screen (STATUS §42) — told the way fceux/boss-skin.lua tells it (keep the two alike).
 * By the background's banks ($B1/$B2) alone a picture can be taken for another: the dialogue after level 2 shows
 * the T-800's head (nametable 1, rectangle $BCD7) and the stop-hand (nametable 0, rectangle $AE80) from the same
 * banks $50/$52 — the head is the hand's picture cut down, the game's own. So a picture may also name its nametable
 * (the one shown: $78 & 3, the game's copy of $2000) and its rectangle (`$C950`'s, at $C967: $89/$8A the rectangle,
 * $8C the PPU address's high byte → the nametable it went to): on while the banks match, that nametable is shown and
 * the rectangle drawn into it last is its own (none seen yet — a savestate loaded — counts).
 */
import type { Machine } from '../machine.ts';

export interface Picture { banks: [number, number]; nt?: number; rectAt?: number }

/** The rectangles drawn into each nametable (last ones), and how many draws each has had. */
export interface Rects { at: (number | undefined)[]; draws: number[] }
const trackers = new WeakMap<Machine, Rects>();

/** The machine's rectangle tracker (hooked in once, chained after any exec hook it has). */
export function rectsOf(m: Machine): Rects {
  let r = trackers.get(m);
  if (r) return r;
  const t: Rects = { at: [], draws: [0, 0, 0, 0] };
  trackers.set(m, t);
  const before = m.hooks.exec;
  m.hooks.exec = (pc) => {
    before?.(pc);
    if (pc === 0xc967 && m.peek(0xc967) === 0xa0) { const nt = (m.ram[0x8c] >> 2) & 3; t.at[nt] = m.ram[0x89] | (m.ram[0x8a] << 8); t.draws[nt]++; }
  };
  return t;
}

/** Is the picture on now (the RAM as it is: in a hook, the game's mid-frame state). */
export function pictureOn(m: Machine, p: Picture): () => boolean {
  const r = p.nt === undefined ? null : rectsOf(m);
  return () => {
    if (m.ram[0xb1] !== p.banks[0] || m.ram[0xb2] !== p.banks[1]) return false;
    if (p.nt === undefined) return true;
    if ((m.ram[0x78] & 3) !== p.nt) return false;
    const at = r!.at[p.nt];
    return at === undefined || p.rectAt === undefined || at === p.rectAt;
  };
}

/** A hook's "is it on": a predicate, or banks alone (the screens told by them). */
export type On = [number, number] | (() => boolean);
export const onFn = (m: Machine, on: On): (() => boolean) => (typeof on === 'function' ? on : () => m.ram[0xb1] === on[0] && m.ram[0xb2] === on[1]);

/**
 * One of the game's raster events moved while a picture is on (the head's: its switch to the text's banks, type $13
 * at line 160, would cut the head's last row once the head is drawn a row lower — to 168, where the hand's own is):
 * at the list's sort ($C5DD) an event of that type at `from` gets `to` (its line, $03D7; $0407 — the next line,
 * 0 for it — left alone).
 */
export function hookMoveEvent(m: Machine, on: () => boolean, move: { type: number; from: number; to: number }) {
  const before = m.hooks.exec;
  m.hooks.exec = (pc) => {
    before?.(pc);
    if (pc !== 0xc5dd || m.peek(0xc5dd) !== 0xa2 || !on()) return;
    for (let k = 0; k < 16; k++) {
      if (m.ram[0x3f7 + k] && m.ram[0x3e7 + k] === move.type && m.ram[0x3d7 + k] === move.from) m.ram[0x3d7 + k] = move.to;
    }
  };
}
