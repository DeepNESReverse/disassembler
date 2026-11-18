/**
 * Game Genie on nes-explorer's core (the run's machine, STATUS §1): a code is a CPU address $8000-$FFFF,
 * the value to read there instead, and (eight letters) the value that must be there for it to take, as
 * the real Genie compares the cartridge's byte. `gameGenie(core, codes)` wraps the core's reads (the
 * core is imported, never edited); `encode`/`decode` turn {address, value, compare} into the letters
 * and back (the Genie's own scrambling: APZLGITYEOXUKSVN, 6 or 8 letters). The cartridge is NROM-128:
 * its 16 KB is seen at $8000 and again at $C000, and the game runs at $C000-$FFFF.
 */
import type { Core } from '../libs/nes-explorer/src/core/core.ts';

export interface Code { address: number; value: number; compare?: number }

const LETTERS = 'APZLGITYEOXUKSVN';

/** The Genie's letters for a code (8 with a compare value, else 6). */
export function encode({ address, value, compare }: Code): string {
  const a = address & 0x7fff;
  const n = new Array<number>(compare === undefined ? 6 : 8).fill(0);
  n[0] = (value & 7) | ((value >> 4) & 8);
  n[1] = ((value >> 4) & 7) | ((a >> 4) & 8);
  n[2] = (a >> 4) & 7;
  n[3] = ((a >> 12) & 7) | (a & 8);
  n[4] = (a & 7) | ((a >> 8) & 8);
  n[5] = (a >> 8) & 7;
  if (compare === undefined) {
    n[5] |= value & 8;
  } else {
    n[2] |= 8;
    n[5] |= compare & 8;
    n[6] = (compare & 7) | ((compare >> 4) & 8);
    n[7] = ((compare >> 4) & 7) | (value & 8);
  }
  return n.map((k) => LETTERS[k]).join('');
}

/** A Genie code's address, value and compare value. */
export function decode(code: string): Code {
  const n = [...code.toUpperCase()].map((c) => LETTERS.indexOf(c));
  if (n.some((k) => k < 0) || (n.length !== 6 && n.length !== 8)) throw new Error(`not a Genie code: ${code}`);
  const address =
    0x8000 | ((n[3] & 7) << 12) | ((n[5] & 7) << 8) | ((n[4] & 8) << 8) | ((n[2] & 7) << 4) | ((n[1] & 8) << 4) | (n[4] & 7) | (n[3] & 8);
  if (n.length === 6) {
    const value = ((n[1] & 7) << 4) | ((n[0] & 8) << 4) | (n[0] & 7) | (n[5] & 8);
    return { address, value };
  }
  const value = ((n[1] & 7) << 4) | ((n[0] & 8) << 4) | (n[0] & 7) | (n[7] & 8);
  const compare = ((n[7] & 7) << 4) | ((n[6] & 8) << 4) | (n[6] & 7) | (n[5] & 8);
  return { address, value, compare };
}

/** The codes put on the core: its CPU reads of $8000-$FFFF go through them. */
export function gameGenie(core: Core, codes: Code[]): void {
  const c = core as unknown as { read(a: number): number };
  const read = c.read.bind(core);
  const at = new Map(codes.map((k) => [k.address, k]));
  c.read = (a: number) => {
    const v = read(a);
    const k = a >= 0x8000 ? at.get(a) : undefined;
    if (!k) return v;
    return k.compare === undefined || k.compare === v ? k.value : v;
  };
}

/** RAM cells held before every frame, as FCEUX's own cheats hold them. */
export function holdRam(core: Core, cells: [number, number][]): void {
  for (const [a, v] of cells) core.ram[a & 0x7ff] = v;
}
