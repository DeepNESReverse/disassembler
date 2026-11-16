/**
 * Cheats for the player of any game (any.ts): a game folder's cheats.json — what its analysis found
 * that changes play, in the repository's one format (README, "Cheats") — put on the NES while the
 * page plays. A cheat is Game Genie codes (6 or 8 letters, the 8-letter ones with the cartridge's
 * byte to compare, so they change the code only in its own bank) and/or cells below $8000 held at a
 * value (FCEUX's own cheats: the reads answered); `pick` makes cheats of a group exclusive, `needs`
 * turns on the cheats one cannot work without.
 *
 *   const cheats = new Cheats(machine);  cheats.set([...]);
 */
import type { Machine } from '../machine.ts';

export interface Cheat {
  id: string;
  name: string;
  note?: string;
  genie?: string[];
  /** RAM cells held: address ("$E9", or a number) and value. */
  ram?: { address: string | number; value: number }[];
  pick?: string;
  needs?: string[];
}
export interface CheatFile { game: string; for?: string; roms: string[]; source?: string; cheats: Cheat[] }

interface Code { address: number; value: number; compare?: number }
const LETTERS = 'APZLGITYEOXUKSVN';

/** A Genie code's address, value and compare value (the Genie's own scrambling). */
export function decodeGenie(code: string): Code {
  const n = [...code.toUpperCase()].map((c) => LETTERS.indexOf(c));
  if ((n.length !== 6 && n.length !== 8) || n.includes(-1)) throw new Error(`not a Game Genie code: ${code}`);
  const address = 0x8000 | ((n[3] & 7) << 12) | ((n[5] & 7) << 8) | ((n[4] & 8) << 8) | ((n[2] & 7) << 4) | ((n[1] & 8) << 4) | (n[4] & 7) | (n[3] & 8);
  if (n.length === 6) return { address, value: ((n[1] & 7) << 4) | ((n[0] & 8) << 4) | (n[0] & 7) | (n[5] & 8) };
  return {
    address,
    value: ((n[1] & 7) << 4) | ((n[0] & 8) << 4) | (n[0] & 7) | (n[7] & 8),
    compare: ((n[7] & 7) << 4) | ((n[6] & 8) << 4) | (n[6] & 7) | (n[5] & 8),
  };
}

const addressOf = (a: string | number) => (typeof a === 'number' ? a : parseInt(a.replace(/^\$|^0x/i, ''), 16));

export class Cheats {
  private codes = new Map<number, Code>();
  private held = new Map<number, number>();

  /**
   * Both kinds act on the CPU's reads, as FCEUX's do: a held cell answers its value while the game's
   * own writes stay in the RAM under it — so a cell of the cartridge's RAM ($6000-$7FFF) can hold code
   * too (a routine laid there, called by a Genie code's JSR).
   */
  constructor(m: Machine) {
    const n = m.nes as unknown as { read(a: number): number };
    const read = n.read.bind(n);
    n.read = (a: number) => {
      const v = read(a);
      if (a < 0x8000) {
        const h = this.held.size ? this.held.get(a) : undefined;
        return h ?? v;
      }
      const c = this.codes.size ? this.codes.get(a) : undefined;
      return c && (c.compare === undefined || c.compare === v) ? c.value : v;
    };
  }

  /** The cheats on now (replacing the earlier set). */
  set(on: Cheat[]) {
    this.codes = new Map(on.flatMap((c) => (c.genie ?? []).map(decodeGenie)).map((c) => [c.address, c]));
    this.held = new Map(on.flatMap((c) => (c.ram ?? []).map((r) => [addressOf(r.address), r.value & 0xff] as const)));
  }

  /** Kept for the callers: the held cells answer reads, nothing to do between frames. */
  frame() {}
}

/**
 * The ids on after `id` is switched to `on` in `file`: its `needs` come on with it, a `pick` group keeps
 * one, and switching a cheat off switches off those that need it.
 */
export function toggle(file: CheatFile, ids: Set<string>, id: string, on: boolean): Set<string> {
  const next = new Set(ids);
  const byId = new Map(file.cheats.map((c) => [c.id, c]));
  if (on) {
    const add = (k: string) => {
      const c = byId.get(k);
      if (!c || next.has(k)) return;
      if (c.pick) for (const o of file.cheats) if (o.pick === c.pick) next.delete(o.id);
      next.add(k);
      for (const n of c.needs ?? []) add(n);
    };
    add(id);
  } else {
    const drop = (k: string) => {
      next.delete(k);
      for (const c of file.cheats) if (next.has(c.id) && c.needs?.includes(k)) drop(c.id);
    };
    drop(id);
  }
  return next;
}
