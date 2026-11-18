/**
 * What a stage sends (STATUS §9), read the way the game reads it. Every object is made by `$80CA`
 * (bank 14) from `$05F2`-`$05FA` into a free slot (`$037B` = $FF) of the 30 (STATUS §3); in a stage
 * two paths fill those cells:
 *
 * - **The stage's list** (`$C250`-`$C2FD`, bank 11 at $C000): its bank `$8038 + stage`, its address
 *   lo `$8000 + stage`, hi `$801C + stage` (bank 14 at $8000; in a boss room `$8054`/`$805C + room`,
 *   bank `$8064 + stage`). Entries of 3 bytes: the 16-px column, y, the template. An entry is sent
 *   when the column at the screen's right edge (`$C300`: camera / 16 + 19, − 4 going left) reaches
 *   it (`$C360`; templates with bit 7 of the entry's third byte through the 8 last columns
 *   remembered at `$05FC`, `$C21D`).
 * - **The templates** `$C524 + t` lo, `$C5BE + t` hi (bank 11), 6 bytes: the type (`$0579`), x added
 *   to the column × 16, the script (`$053D`), `$055B`, `$037B`, the flags (`$04E3`); y is the entry's.
 *   A type with bit 7 starts a **generator** instead (`$C384`): one of 8 (`$0342`) running the script
 *   `$C973 + g` lo, `$C996 + g` hi (g = type & $7F): two timer bytes, then a template and two timer
 *   bytes again and again until both timers are $FF (`$C875`-`$C8B9`); each template is made at the
 *   entry's column and y as above (`$C8BA`).
 *
 *   node --experimental-strip-types --no-warnings src/objects.ts [stage]
 */
import { at, prg } from './level.ts';

/** PRG offset of a CPU address in bank 14 at $8000 and in bank 11 at $C000. */
const b14 = (cpu: number) => 14 * 0x2000 + (cpu - 0x8000);
const b11 = (cpu: number) => 11 * 0x2000 + (cpu - 0xc000);

export interface Template {
  t: number;
  at: number;
  type: number;
  dx: number;
  script: number;
  b3: number;
  kind: number;
  flags: number;
}

export function template(t: number): Template {
  const o = b11(prg[b11(0xc524) + t] | (prg[b11(0xc5be) + t] << 8));
  return { t, at: o, type: prg[o], dx: prg[o + 1], script: prg[o + 2], b3: prg[o + 3], kind: prg[o + 4], flags: prg[o + 5] };
}

/** A generator's templates in order (g = type & $7F), with their two timer bytes. */
export function generator(g: number): { t: number; timers: [number, number] }[] {
  const o = b11(prg[b11(0xc973) + g] | (prg[b11(0xc996) + g] << 8));
  const out: { t: number; timers: [number, number] }[] = [];
  for (let p = o + 2; out.length < 64; p += 3) {
    out.push({ t: prg[p], timers: [prg[p + 1], prg[p + 2]] });
    if ((prg[p + 1] & prg[p + 2]) === 0xff) break;
  }
  return out;
}

export interface Entry {
  n: number;
  at: number;
  column: number;
  y: number;
  t: number;
  /** The world x of what it makes (column × 16 + the template's x; a generator's: column × 16, each
   *  of its templates adding its own), and the types. */
  x: number;
  types: number[];
  /** A generator's makes: each template's type and world x. */
  makes?: { type: number; x: number }[];
  generator?: number;
}

/** A stage's list (`$0120`), up to its last column (`columns` 16-px columns: 256 a stage). */
export function listOf(stage: number, columns = 256): Entry[] {
  const bank = prg[b14(0x8038) + stage];
  const o = at(bank, prg[b14(0x8000) + stage] | (prg[b14(0x801c) + stage] << 8));
  const out: Entry[] = [];
  let last = -1;
  for (let k = 0; ; k++) {
    const p = o + 3 * k;
    const [column, y, t] = [prg[p], prg[p + 1], prg[p + 2]];
    if (column < last || column >= columns || (column === 0 && y === 0 && t === 0)) break;
    last = column;
    const tp = template(t);
    const e: Entry = { n: k, at: p, column, y, t, x: column * 16 + tp.dx, types: [tp.type] };
    if (tp.type & 0x80) {
      e.generator = tp.type & 0x7f;
      e.x = column * 16;
      e.makes = generator(e.generator).map((s) => ({ type: template(s.t).type, x: column * 16 + template(s.t).dx }));
      e.types = [...new Set(e.makes.map((k) => k.type))];
    }
    out.push(e);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
  const stages = process.argv[2] ? [Number(process.argv[2])] : [2, 3, 4, 7, 19, 9, 6, 25, 13, 16, 0, 23, 8, 10, 11, 12];
  for (const s of stages) {
    const list = listOf(s);
    console.log(`stage ${s}: ${list.length} entries`);
    for (const e of list)
      console.log(`  #${e.n} column ${e.column} (x ${e.x}) y ${e.y} template ${h(e.t)}: ${e.generator !== undefined ? `generator ${h(e.generator)} → types ` : 'type '}${e.types.map(h).join(' ')}`);
  }
}
