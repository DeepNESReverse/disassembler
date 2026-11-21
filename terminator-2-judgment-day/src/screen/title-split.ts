/**
 * More tiles for a still screen (STATUS §40): the background's CHR banks switched partway down the picture, so its
 * lower rows draw from borrowed CHR — 128 or 256 tile numbers more. The game has the handler: raster event type 8
 * ($C49A: $2000 = $78, R0 = A = $16 by its `LDA #$16` at $C49F / `JSR $E372` at $C4A3, R1 = A + 2 at $C4AA), unused
 * on these screens; an event of ours of that type goes into the game's raster list (flags $80 — it stays — type 8,
 * line), put in at the list's sort ($C5DD, before the chain starts), and at $C4A1 its A ($16) becomes the borrowed
 * bank (R0 = A; R1 = A + 2, or — `keepR1` — the game's own $B2: only R0 borrowed, 128 tiles). The handler's X is
 * its event ($C49A), so only ours is touched; should ours still fire once the screen has gone (the sort ran before
 * it changed), it puts the game's banks ($B1, $B2). The NMI sets R0/R1 back from $B1/$B2 every frame, so the top
 * stays the game's. A screen is told by its banks ($B1, $B2): the title $16/$18, the stop-hand $50/$52 (each shown
 * on nothing else) — or by a predicate (picture.ts: the stop-hand and the head share their banks). The switch lands 4
 * lines below the event's line (src/experiments/title-split-land.ts).
 * fceux/boss-skin.lua does the same (keep the two alike).
 */
import type { Machine } from '../machine.ts';
import { onFn, type On } from './picture.ts';

export interface TitleSplit {
  /** The event's line (the switch lands 4 lines below it: the IRQ's lag). */
  line: number;
  /** The borrowed 1 KB banks: R0 = bank, bank + 1; R1 = bank + 2, bank + 3 (bank even) — or R1 the game's. */
  bank: number;
  keepR1?: boolean;
}

export const TITLE_BANKS: [number, number] = [0x16, 0x18];
export const screenOn = (ram: Uint8Array, banks: [number, number]) => ram[0xb1] === banks[0] && ram[0xb2] === banks[1];
export const titleOn = (ram: Uint8Array) => screenOn(ram, TITLE_BANKS);

/** Hooks a screen's split into a machine (chained after any exec hook it has). */
export function hookSplit(m: Machine, split: TitleSplit, banks: On) {
  const ram = m.ram, on = onFn(m, banks), before = m.hooks.exec;
  let ev = -1, handlerX = -1, mine = false;
  m.hooks.exec = (pc) => {
    before?.(pc);
    if (pc === 0xc5dd && m.peek(0xc5dd) === 0xa2) {
      if (on()) {
        if (!(ev >= 0 && ram[0x3e7 + ev] === 8 && ram[0x3f7 + ev])) {
          ev = -1;
          for (let i = 15; i >= 0; i--) if (!ram[0x3f7 + i]) { ev = i; break; }
        }
        if (ev >= 0) { ram[0x3f7 + ev] = 0x80; ram[0x3e7 + ev] = 8; ram[0x3d7 + ev] = split.line; ram[0x407 + ev] = split.line; }
      } else if (ev >= 0) {
        if (ram[0x3e7 + ev] === 8) { ram[0x3f7 + ev] = 0; ram[0x3e7 + ev] = 0; ram[0x3d7 + ev] = 0xff; ram[0x407 + ev] = 0; }
        ev = -1;
      }
      return;
    }
    if (pc === 0xc49a && m.peek(0xc49a) === 0xa5) { handlerX = m.cpu.x; return; }
    if (pc === 0xc4a1 && m.peek(0xc4a1) === 0xa2 && m.cpu.a === 0x16) {
      mine = ev >= 0 && handlerX === ev;
      if (mine) m.cpu.a = on() ? split.bank : ram[0xb1];
      return;
    }
    if (pc === 0xc4aa && m.peek(0xc4aa) === 0x20 && mine) { if (!on() || split.keepR1) m.cpu.a = ram[0xb2]; mine = false; }
  };
}

export const hookTitleSplit = (m: Machine, split: TitleSplit) => hookSplit(m, split, TITLE_BANKS);
