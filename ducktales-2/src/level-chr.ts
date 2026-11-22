/**
 * Each level's background pattern table and palette as the game leaves them in the PPU once the
 * level is in play (STATUS §4): the CHR-RAM `$1000-$1FFF` (the split sets PPUCTRL's background bit,
 * `$C6FB ORA #$10`) and `$3F00-$3F0F`, on the first frame in play 200 or more frames after the level's first, to
 * `runs/chr/<level>.bin` / `.pal` (gitignored: the cartridge's own tiles, never published as such).
 * The CHR comes from the cartridge through the game's byte-stream reader `$D093-$D0AE` (`$67/$68`
 * the address, `$69` the bank, banks 1-3); its unpacking is not decoded here.
 *   node --experimental-strip-types --no-warnings src/level-chr.ts
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { Run } from './run.ts';
import { inPlay, LEVELS } from './level.ts';

export const chrPath = (l: number) => new URL(`../runs/chr/${l}.bin`, import.meta.url).pathname;
export const palPath = (l: number) => new URL(`../runs/chr/${l}.pal`, import.meta.url).pathname;

/** Level `l`'s background pattern table (4 KB) and palette (16 colour indices). */
export function levelChr(l: number): { chr: Uint8Array; pal: number[] } {
  if (!existsSync(chrPath(l))) throw new Error(`run src/level-chr.ts first (no ${chrPath(l)})`);
  return { chr: new Uint8Array(readFileSync(chrPath(l))), pal: [...readFileSync(palPath(l))] };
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
      console.log(`level ${l}: in play from frame ${first.get(l)}, taken at ${f}`);
      first.set(l, -1e9);
    }
  }
}
