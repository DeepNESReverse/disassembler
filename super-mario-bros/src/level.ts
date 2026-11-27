/**
 * Super Mario Bros.' areas, built whole by the game's own code (STATUS §4-§5).
 *
 * The cartridge is NROM: the PRG is 32 KB at CPU $8000-$FFFF (no banks), the CHR 8 KB (sprites at
 * $0000, the background at $1000).
 *
 * An area is one byte (`$0750`): bits 5-6 its type (0 water, 1 ground, 2 underground, 3 castle),
 * bits 0-4 its number within the type. The game's `$9C22` turns it into the area data pointer
 * `$E7/$E8` (`$9D2C/$9D4E` indexed from `$9D28[type]`) and the enemy data pointer `$E9/$EA`
 * (`$9CE4/$9D06` from `$9CE0[type]`), and reads the area's two header bytes into `$0710 $0715 $0727
 * $0733 $0741-$0744`. There are 34 areas: 3 water, 22 ground, 3 underground, 6 castle.
 *
 * The level is not decoded here by a copy of the game's rules: the game's own routines run on the
 * headless CPU, as its NMI runs them while the screen scrolls (the task table at `$92CB`):
 *   `$8FE4`  the area's start (the RAM cleared, the column position, `$9C22`);
 *   `$93FC`  one column: the 13 metatiles from 32 px down into `$06A1-$06AD`;
 *   `$92DB`  the next column (`$0726` 0-15 within the page `$0725`).
 * A metatile is 2 × 2 tiles: bits 6-7 its palette and the table (`$8B08/$8B0C` → `$8B10 $8BAC $8C64
 * $8C8C`), bits 0-5 ×4 its four tiles, top-left, bottom-left, top-right, bottom-right (`$88AE`).
 */
import { Machine } from './machine.ts';
import { romFile } from './rom.ts';

const file = romFile();
/** The PRG; CPU address a reads prg[a - $8000]. */
export const prg = file.subarray(16, 16 + 0x8000);
export const chr = file.subarray(16 + 0x8000, 16 + 0x8000 + 0x2000);
export const cpu = (a: number) => prg[a - 0x8000];
const word = (lo: number, hi: number, i: number) => cpu(lo + i) | (cpu(hi + i) << 8);

export const TYPES = ['water', 'ground', 'underground', 'castle'] as const;
/** The first area of each type in the pointer tables, and how many there are. */
const FIRST = [0, 1, 2, 3].map((t) => cpu(0x9d28 + t));
export const COUNT = [FIRST[1] - FIRST[0], FIRST[2] - FIRST[1], FIRST[3] - FIRST[2], 34 - FIRST[3]];
/** Every area byte the pointer tables hold. */
export const AREAS = [0, 1, 2, 3].flatMap((t) => Array.from({ length: COUNT[t] }, (_, i) => (t << 5) | i));

/** The area data's address in the CPU (`$9D2C/$9D4E`). */
export const areaData = (area: number) => word(0x9d2c, 0x9d4e, FIRST[(area >> 5) & 3] + (area & 31));
/** The enemy data's address (`$9CE4/$9D06`). */
export const enemyData = (area: number) =>
  word(0x9ce4, 0x9d06, cpu(0x9ce0 + ((area >> 5) & 3)) + (area & 31));

/** The levels: world w (0-7) → the area bytes the game steps through (`$9CBC[$9CB4[w] + $0760]`);
 * a level's first is its intro when there is one (1-2's pipe). */
export function worldAreas(w: number): number[] {
  const from = cpu(0x9cb4 + w);
  const to = w < 7 ? cpu(0x9cb4 + w + 1) : 0x24;
  return Array.from({ length: to - from }, (_, i) => cpu(0x9cbc + from + i));
}

/** The four tiles of metatile `v`: [top-left, bottom-left, top-right, bottom-right]. */
export function metatile(v: number): [number, number, number, number] {
  const base = word(0x8b08, 0x8b0c, v >> 6) + (v & 0x3f) * 4;
  return [cpu(base), cpu(base + 1), cpu(base + 2), cpu(base + 3)];
}

export interface Area {
  area: number;
  type: (typeof TYPES)[number];
  /** The columns, 13 metatiles each (rows 2-14 of the screen, from y 32). */
  columns: Uint8Array[];
  /** The header's cells after `$9C22`: terrain `$0727`, background scenery `$0742`, foreground
   * `$0741`, background colour `$0744`, cloud `$0743`, platforms `$0733`, entrance `$0710`, time `$0715`. */
  header: Record<string, number>;
  /** The column where the area data's end mark `$FD` was read. */
  endColumn: number;
  /** The columns where the parser flips the scroll lock `$0723` (the object handler `$970D`): past
   * one the camera stands, and the parser builds 4 columns more and stops (STATUS §10). */
  locks: number[];
  /** The background colour control `$0744` after each column: an area object (`$96C6`) may change
   * it part way (3-1: 6, snow at night, at column 24) (STATUS §6). */
  bg: Uint8Array;
}

/** Run a routine of the game on the CPU until its RTS (no PPU, no NMI). */
export function call(m: Machine, address: number, limit = 200_000) {
  const c = m.cpu as unknown as { pc: number; s: number };
  // Return to $0001: push $0000, the RTS adds one.
  m.ram[0x100 + c.s] = 0;
  c.s = (c.s - 1) & 0xff;
  m.ram[0x100 + c.s] = 0;
  c.s = (c.s - 1) & 0xff;
  c.pc = address;
  for (let i = 0; i < limit; i++) {
    if (c.pc === 0x0001) return;
    m.cpu.step();
  }
  throw new Error(`$${address.toString(16)} did not return`);
}

/**
 * Build an area whole. `world` (0-7) is set for the routines that look at it (world 8's water
 * scenery, `$9472`); `columns` is how many to build — by default until 32 columns past the end mark.
 * `startPage`: the page the area is entered at (`$0751`); 0 builds it from its start.
 */
export function area(byte: number, opts: { world?: number; columns?: number; startPage?: number } = {}): Area {
  const m = new Machine(romFile());
  m.ram.fill(0);
  m.ram[0x75f] = opts.world ?? 0;
  m.ram[0x750] = byte;
  m.ram[0x751] = opts.startPage ?? 0;
  m.ram[0x752] = opts.startPage ? 2 : 0;
  (m.cpu as unknown as { s: number }).s = 0xff;
  call(m, 0x8fe4);
  const header = {
    terrain: m.ram[0x727],
    scenery: m.ram[0x742],
    foreground: m.ram[0x741],
    bgColor: m.ram[0x744],
    cloud: m.ram[0x743],
    platforms: m.ram[0x733],
    entrance: m.ram[0x710],
    time: m.ram[0x715],
  };
  const columns: Uint8Array[] = [];
  let endColumn = -1;
  const pointer = () => m.ram[0xe7] | (m.ram[0xe8] << 8);
  const locks: number[] = [];
  const bgs: number[] = [];
  m.hooks.exec = (pc) => {
    if (pc === 0x970d) locks.push(columns.length);
  };
  for (let c = 0; c < (opts.columns ?? 4096); c++) {
    call(m, 0x93fc);
    columns.push(m.ram.slice(0x6a1, 0x6ae));
    bgs.push(m.ram[0x744]);
    if (endColumn < 0 && m.peek(pointer() + m.ram[0x72c]) === 0xfd) endColumn = c;
    call(m, 0x92db);
    if (opts.columns === undefined && endColumn >= 0 && c >= endColumn + 32) break;
  }
  return { area: byte, type: TYPES[(byte >> 5) & 3], columns, header, endColumn, locks, bg: Uint8Array.from(bgs) };
}

/** A VRAM buffer of the game's (`$805A/$806D` by index `$0773`) as palette writes into `pal`. */
function paletteBuffer(index: number, pal: Uint8Array) {
  let a = word(0x805a, 0x806d, index);
  while (cpu(a) !== 0) {
    const at = ((cpu(a) << 8) | cpu(a + 1)) - 0x3f00;
    const n = cpu(a + 2) & 0x3f;
    for (let i = 0; i < n; i++) if (at + i >= 0 && at + i < 32) pal[at + i] = cpu(a + 3 + i);
    a += 3 + n;
  }
}

/**
 * The area's palette as the game loads it (STATUS §6): the buffer `$85BB[type]` (1 water `$8CA4`,
 * 2 ground `$8CC8`, 3 underground `$8CEC`, 4 castle `$8D10`); with a background colour control
 * `$0744` (`bg`, the header's or an area object's), the buffer `$85C7[bg]` over it (`$85E3`: 4 none,
 * 5 → 9 snow by day, 6 → 10 snow at night — palette 0 white `30 00 10` —, 7 → 4 the castle's);
 * then `$85F1`'s backdrop `$85CF[bg || type]` into `$3F10` (= `$3F00`); and with mushroom platforms
 * (`$0733 = 1`, `$8643`) the buffer `$0B`: background palette 0 orange.
 */
export function palette(a: Area, bg = a.header.bgColor): Uint8Array {
  const pal = new Uint8Array(32);
  paletteBuffer(cpu(0x85bb + ((a.area >> 5) & 3)), pal);
  if (bg && cpu(0x85c7 + bg)) paletteBuffer(cpu(0x85c7 + bg), pal);
  pal[0] = cpu(0x85cf + (bg || ((a.area >> 5) & 3)));
  if (a.header.platforms === 1) paletteBuffer(0x0b, pal);
  return pal;
}

/** The background colour control column `col` is seen under: `$0744` as the parser has it when the
 * column stands mid-screen (the parser runs about 12 columns ahead of that). */
export const bgAt = (a: Area, col: number) => a.bg[Math.min(a.bg.length - 1, col + 12)] ?? a.header.bgColor;

/** The tile and palette at tile (tx, ty) of the area's 240-px-high field (rows 0-3 lie above the
 * metatiles: the backdrop, tile -1). */
export function tileAt(a: Area, tx: number, ty: number): { tile: number; palette: number } {
  const row = (ty >> 1) - 2;
  const col = a.columns[tx >> 1];
  if (row < 0 || !col) return { tile: -1, palette: 0 };
  const v = col[row];
  return { tile: metatile(v)[(ty & 1) + (tx & 1) * 2], palette: v >> 6 };
}
