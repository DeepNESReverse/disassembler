/**
 * Each level's background pattern table and palette from the cartridge (STATUS §4), and, to check
 * them, as the game leaves them in the PPU once the level is in play.
 *
 * - The pattern table: the CHR-RAM's `$1000-$1FFF` (the split sets PPUCTRL's background bit, `$C6FB ORA
 *   #$10`) as src/chr.ts unpacks it.
 * - The palette: 32 bytes from the word at bank 0's `$AE09 + 27 × level` (`$C212-$C218` → `$C7D0-$C7E0`
 *   copies them to `$01A0`, the target the fade-in `$C7F0-$C827` brings `$0180` to): Niagara `$BE1F`,
 *   Bermuda and the ship `$BE3F`, Egypt `$BE5F`, Mu `$BE7F`, Scotland `$BE9F`, the underground `$BEBF`.
 *   Its background half is the maps'.
 *
 * `node … src/level-chr.ts` takes the PPU's `$1000-$1FFF` and `$3F00-$3F0F` on the first frame in play
 * 200 or more frames into each level, to `runs/chr/<level>.bin` / `.pal` (gitignored), and sets them
 * beside the cartridge's: the tiles are the same byte for byte; the palettes differ only where the
 * game cycles palette 3 (`$BF8F-$BF9E` rotates `$018D-$018F` every 8 frames: Egypt's water; Bermuda's
 * and the ship's flashes).
 *   node --experimental-strip-types --no-warnings src/level-chr.ts
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { Run } from './run.ts';
import { banked, inPlay, LEVELS } from './level.ts';
import { levelChr as unpackLevel } from './chr.ts';

export const chrPath = (l: number) => new URL(`../runs/chr/${l}.bin`, import.meta.url).pathname;
export const palPath = (l: number) => new URL(`../runs/chr/${l}.pal`, import.meta.url).pathname;

/** Level `l`'s palette (32 colour indices) from the cartridge. */
export function levelPalette(l: number): number[] {
  const at = banked(0, 0xae09 + 27 * l) | (banked(0, 0xae0a + 27 * l) << 8);
  return Array.from({ length: 32 }, (_, i) => banked(0, at + i));
}

/** Level `l`'s background pattern table (4 KB) and palette (16 colour indices), from the cartridge. */
export function levelChr(l: number): { chr: Uint8Array; pal: number[] } {
  return { chr: unpackLevel(l).slice(0x1000, 0x2000), pal: levelPalette(l).slice(0, 16) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(new URL('../runs/chr/', import.meta.url).pathname, { recursive: true });
  const run = new Run();
  const first = new Map<number, number>();
  const ppu = run.m.ppu as unknown as { chr: Uint8Array; palette: Uint8Array };
  for (let f = 1; f < run.pads.length && [...first.values()].filter((v) => v < 0).length < LEVELS; f++) {
    run.to(f);
    const l = run.m.ram[0xc8];
    if (!inPlay(run.m.ram)) continue;
    if (!first.has(l)) first.set(l, f);
    if (f >= first.get(l)! + 200 && first.get(l)! > 0) {
      writeFileSync(chrPath(l), ppu.chr.slice(0x1000, 0x2000));
      writeFileSync(palPath(l), ppu.palette.slice(0, 16));
      first.set(l, -1e9);
    }
  }
  for (let l = 0; l < LEVELS; l++) {
    if (!existsSync(chrPath(l))) continue;
    const { chr, pal } = levelChr(l);
    const ppuChr = new Uint8Array(readFileSync(chrPath(l)));
    const ppuPal = [...readFileSync(palPath(l))];
    const tiles = ppuChr.reduce((n, v, i) => n + (v !== chr[i] ? 1 : 0), 0);
    const cols = pal.map((v, i) => (v !== ppuPal[i] ? i : -1)).filter((i) => i >= 0);
    console.log(`level ${l}: tiles ${tiles} bytes differ; palette entries differing ${cols.join(',') || '-'}`);
  }
}
