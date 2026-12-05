/**
 * Where the field's tiles come from (STATUS §3): over a stretch of our pad script's run (`$00BE` held
 * at `$80`), every map byte the game reads and every metatile it puts in the NMI's buffer.
 *
 *   node --experimental-strip-types --no-warnings src/experiments/map-source.ts [--from 1000] [--to 1400]
 *
 * - The map byte: in the NMI (`$D9AB-$D9C4`, fixed bank) the game switches the 4 KB CHR bank at PPU
 *   `$1000` to `$F2` (MMC1 serial writes, `$FFC7`), reads PPU `$F1:$F0` through `$2007` (a dummy read
 *   first) and keeps the byte in `$F3` (`$D9C4`); the loader does the same at `$A0D5-$A0EA` (bank 2).
 *   `$A0AC` makes `$F0-$F2` from the camera `$0028:$0027`. Checked here: the byte equals the CHR
 *   ROM's byte at `$19000 + (camera & $7FFF)` (the camera at that NMI).
 * - The metatile: `$A04F-$A0AB` (bank 2) takes the next ring slot `$2D`, its PPU address from the
 *   table at `$A101 + 2·slot` and its attribute address from `$A2E2 + 2·slot` (STATUS §4), and the four tiles
 *   from the pages `($08)`, `($0A)`, `($0C)`, `($0E)` indexed by the metatile id (X), the palette bits
 *   from `($10)`; the NMI (`$DF92`, fixed bank) writes them to `$2000` or `$2800` on alternate frames.
 *   Checked here: `$32-$35` equal the bytes of bank 2 at those pages + id, and which pages they are.
 */
import { Run } from '../../libs/kit/src/run.ts';
import { romFile } from '../rom.ts';
import { opt } from '../../libs/kit/src/experiments/args.ts';

const from = Number(opt('from') ?? 1000);
const to = Number(opt('to') ?? 1400);
const rom = romFile();
const prg = rom.subarray(16, 16 + 0x10000);
const chr = rom.subarray(16 + 0x10000);
const run = new Run();
const m = run.m;
m.pins.set(0xbe, 0x80);
run.to(from);
const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
let reads = 0, readsOk = 0, offsetOk = 0;
let tiles = 0, tilesOk = 0;
let id = 0;
const pages = new Map<string, number>();
const kinds = new Map<string, number>();
m.hooks.exec = (pc) => {
  const r = m.ram;
  if (pc === 0xd9c4) {
    const off = r[0xf2] * 0x1000 + (r[0xf1] & 0x0f) * 0x100 + r[0xf0];
    const cam = (r[0x28] << 8) | r[0x27];
    reads++;
    if (m.cpu.a === chr[off]) readsOk++;
    if (off === 0x19000 + (cam & 0x7fff)) offsetOk++;
    const k = (cam & 0x0f) === 0 ? 'row byte 0 (palette)' : (cam & 0x0f) === 0x0f ? 'row byte 15 (section)' : 'row bytes 1-14';
    kinds.set(k, (kinds.get(k) ?? 0) + 1);
  }
  if (m.bankAt(0x8000) !== 4) return; // bank 2 ($8000-$BFFF) = 8 KB banks 4-5
  if (pc === 0xa088) id = m.cpu.x;
  if (pc === 0xa0ab) {
    tiles++;
    const at = (p: number) => (r[p + 1] << 8) | r[p];
    const want = [0x08, 0x0a, 0x0c, 0x0e].map((p) => prg[0x8000 + ((at(p) + id) & 0x3fff)]);
    if (want.every((v, i) => v === r[0x32 + i])) tilesOk++;
    const k = [0x08, 0x0a, 0x0c, 0x0e, 0x10].map((p) => h(at(p), 4)).join(' ');
    pages.set(k, (pages.get(k) ?? 0) + 1);
  }
};
run.to(to);
console.log(`frames ${from}-${to}: ${reads} map bytes read; ${readsOk} equal the CHR ROM byte at $F2·$1000 + ($F1&$0F)·$100 + $F0, ` +
  `${offsetOk} of those addresses = $19000 + (camera & $7FFF)`);
console.log(`  by the camera's low nibble: ${[...kinds].map(([k, n]) => `${k} ${n}`).join(', ')}`);
console.log(`${tiles} metatiles fetched; ${tilesOk} with $32-$35 = bank 2's bytes at the four pages + id`);
for (const [k, n] of pages) console.log(`  pages ($08 $0A $0C $0E | $10): ${k} — ${n} metatiles (PRG ${[0x08].map(() => h(0x8000 + (parseInt(k, 16) & 0x3fff), 5))}…)`);
