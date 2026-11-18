/**
 * A stage's background as the cartridge holds it (STATUS §6), read the way the game's stage setup
 * (`$EDB1`, with A = the stage `$0120`) and its column builder (`$8BBB`-`$8C4E`, which fills the
 * column buffer `$060A`-`$0627` that the NMI copies down nametable column `$C2/$C3` at `$EC7B`) read it.
 *
 * The 8 KB bank at $A000 is set by `$EAE7` (MMC3 register 7): bank n is PRG n × $2000.
 *
 * The stage table: bank 1, the header's address lo at `$B995 + stage`, hi at `$B9B1 + stage`
 * (28 entries). A header is 20 bytes:
 *   +0..+15  eight words into `$D8`-`$E7` (`$DC` the blocks' second byte, the rest not read here)
 *   +16      the map's address (`$CE`)
 *   +18      a bank (`$0115`, `$010E`)
 *   +19      the map's bank (`$0114`)
 * At the map's address, in the map's bank: four words — the blocks' tile lists lo/hi (`$D0`, `$D2`),
 * the super-blocks lo/hi (`$D4`, `$D6`) — and the blocks' bank (`$0113`); then the map itself.
 *
 * The map: three super-blocks a 128-px column, top to bottom (`Y = 3 × column + row pair`).
 * A super-block (map's bank) is 128 × 64: eight blocks, index = 2 × block column + row (`$8BEE`).
 * A block (blocks' bank) is 32 × 32: 16 tiles, four a tile column top to bottom (`$8C1B`), then its
 * attribute byte at +16. The field is the nametable's top 24 rows (6 blocks); the status bar below.
 * Tile column c lies at world x = 8c (`$EC0B`: the first column drawn is scroll / 8 − 16).
 */
import { parseRom } from '../libs/nes/src/nes.ts';
import { romFile } from './rom.ts';

export const prg = parseRom(romFile()).prg;
/** CPU $A000-$BFFF with 8 KB bank `bank` there. */
export const at = (bank: number, cpu: number) => bank * 0x2000 + (cpu - 0xa000);
const word = (o: number) => prg[o] | (prg[o + 1] << 8);

export const STAGES = 28;
export const ROWS = 24;
export const FIELD = ROWS * 8;

export interface Stage {
  stage: number;
  header: number;
  /** `$D8`-`$E7` as the header gives them. */
  words: number[];
  mapBank: number;
  blockBank: number;
  otherBank: number;
  /** PRG offsets: the map's first super-block byte, the four lo/hi tables. */
  map: number;
  blockLo: number;
  blockHi: number;
  superLo: number;
  superHi: number;
  /** 128-px columns (`COLUMNS`, from the run), and the width in pixels. */
  columns: number;
  width: number;
}

/** How many 128-px columns each stage the run plays has (the camera's last screen; filled from the run). */
export const COLUMNS: Record<number, number> = {};

export function stage(n: number, columns = COLUMNS[n] ?? 32): Stage {
  const header = at(1, prg[at(1, 0xb995 + n)] | (prg[at(1, 0xb9b1 + n)] << 8));
  const words = Array.from({ length: 8 }, (_, i) => word(header + 2 * i));
  const mapCpu = word(header + 16);
  const otherBank = prg[header + 18];
  const mapBank = prg[header + 19];
  const m = at(mapBank, mapCpu);
  const blockBank = prg[m + 8];
  return {
    stage: n,
    header,
    words,
    mapBank,
    blockBank,
    otherBank,
    map: m + 9,
    blockLo: at(blockBank, word(m)),
    blockHi: at(blockBank, word(m + 2)),
    superLo: at(mapBank, word(m + 4)),
    superHi: at(mapBank, word(m + 6)),
    columns,
    width: columns * 128,
  };
}

/** The block (0-255) at 32-px block column `bx`, block row `by` (0-5). */
export function blockAt(s: Stage, bx: number, by: number): number {
  const sb = prg[s.map + 3 * (bx >> 2) + (by >> 1)];
  const sp = at(s.mapBank, prg[s.superLo + sb] | (prg[s.superHi + sb] << 8));
  return prg[sp + 2 * (bx & 3) + (by & 1)];
}

/** A block's 16 tiles (column-major) and attribute byte, as PRG offsets → values. */
export function blockData(s: Stage, b: number) {
  const bp = at(s.blockBank, prg[s.blockLo + b] | (prg[s.blockHi + b] << 8));
  return { tiles: prg.subarray(bp, bp + 16), attribute: prg[bp + 16], at: bp };
}

/** The tile and its palette (0-3) at tile column tx, row ty (0-23). */
export function tileAt(s: Stage, tx: number, ty: number) {
  const d = blockData(s, blockAt(s, tx >> 2, ty >> 2));
  const tile = d.tiles[(tx & 3) * 4 + (ty & 3)];
  const shift = ((ty & 2) << 1) | (tx & 2); // quadrant of the 32-px block: top-left 0, top-right 2, bottom 4/6
  return { tile, palette: (d.attribute >> shift) & 3 };
}

/**
 * The boss rooms (STATUS §6): one screen, 256 × 192, the camera at 0. The game draws the RLE screen
 * `$BD1E` (bank 4) into nametable 0 (`$E98F`, A = 0: n < $80 n bytes as they are, n ≥ $80 the next
 * byte n & $7F times, 0 ends), clears the field's 24 rows to tile 0 (`$BF31`), then lays the room's
 * blocks over its top (`$8621`, bank 13: count `$86E5 + room`, list `$86EB + 2 × room`, block k at
 * block column k & 7, row k >> 3; the blocks' tiles lo/hi `$BD7F`/`$BDB0`, laid as a stage's blocks
 * are, 16 tiles a column at a time and the attribute at +16). The room is `$0309`.
 */
export interface Room {
  room: number;
  width: number;
  /** The field's 24 × 32 tiles and the nametable's 64 attribute bytes. */
  tiles: Uint8Array;
  attributes: Uint8Array;
}

/** An RLE screen (`$E98F`) as the 1 024 bytes it writes. */
export function rleScreen(o: number): Uint8Array {
  const out: number[] = [];
  for (;;) {
    const b = prg[o++];
    if (b === 0) break;
    if (b < 0x80) for (let i = 0; i < b; i++) out.push(prg[o++]);
    else {
      for (let i = 0; i < (b & 0x7f); i++) out.push(prg[o]);
      o++;
    }
  }
  return Uint8Array.from(out.slice(0, 0x400));
}

const BANK14 = 14 * 0x2000;
export function room(n: number): Room {
  const nt = new Uint8Array(0x400);
  nt.set(rleScreen(at(4, 0xbd1e)));
  nt.fill(0, 0, 24 * 32);
  const count = prg[BANK14 + 0x6e5 + n];
  const list = BANK14 + ((prg[BANK14 + 0x6eb + 2 * n] | (prg[BANK14 + 0x6ec + 2 * n] << 8)) - 0x8000);
  for (let k = count; count && k >= 0; k--) {
    const b = prg[list + k];
    const bp = at(13, prg[at(13, 0xbd7f) + b] | (prg[at(13, 0xbdb0) + b] << 8));
    const col = (k & 7) * 4;
    const row = (k >> 3) * 4;
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) nt[(row + y) * 32 + col + x] = prg[bp + x * 4 + y];
    nt[0x3c0 + k] = prg[bp + 16];
  }
  return { room: n, width: 256, tiles: nt.slice(0, 24 * 32), attributes: nt.slice(0x3c0) };
}

export function roomTileAt(r: Room, tx: number, ty: number) {
  const attr = r.attributes[(ty >> 2) * 8 + (tx >> 2)];
  return { tile: r.tiles[ty * 32 + tx], palette: (attr >> (((ty & 2) << 1) | (tx & 2))) & 3 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (let n = 0; n < STAGES; n++) {
    const s = stage(n);
    console.log(
      `stage ${n}: header ${s.header.toString(16)} map bank ${s.mapBank} blocks bank ${s.blockBank} other ${s.otherBank} map ${s.map.toString(16)} words ${s.words.map((w) => w.toString(16)).join(' ')}`,
    );
  }
}
