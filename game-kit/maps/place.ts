/**
 * What a game's place module (game.json `maps.place`, src/place.ts) gets and gives — kept apart from
 * take-pack.ts so the game's module can import it without a cycle (take-pack imports the game's).
 */
import type { Run } from '../src/run.ts';
import type { Machine } from '../src/machine.ts';

export interface Place {
  n: number;
  shown: boolean;
  x: number;
  y: number;
  hero?: [number, number] | null;
  section?: number;
  /**
   * (optional) Changes to the frame's packed state before it is stored (layout.ts; `nt` = NT, the
   * four logical nametables at nt + n × $400) — a room the run shows undrawn drawn from the
   * cartridge (The Terminator). The run itself is not touched. None: as before.
   */
  patch?: (state: Uint8Array, nt: number) => void;
}

export interface PlaceContext {
  run: Run;
  m: Machine;
  ppu: PpuView;
  fieldTop: number;
  /** How many of the field's tiles (every other one) are `map`'s with the field's top-left at world (x, y). */
  fieldMatch(map: { w: number; h: number; tiles: ArrayLike<number> }, x: number, y: number): number;
}

export interface PpuView {
  vram: Uint8Array;
  bank(n: number): number;
  palette: Uint8Array;
  ctrl: number;
  mask: number;
  scanline(l: number): void;
}

/** Shortest signed difference of `d` modulo `n` (a camera against a 512-wide plane). */
export const near = (d: number, n: number) => ((((d % n) + n + n / 2) % n) - n / 2);

