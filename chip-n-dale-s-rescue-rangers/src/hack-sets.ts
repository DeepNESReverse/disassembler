/**
 * The hacks as Game Genie codes (STATUS §10-§11): first the known ones (fceux/KNOWN-CODES.md, from
 * GameHacking.org), each decoded here and its patch read in the disassembly, then our own. Every set
 * is tried by src/experiments/hack-try.ts on the run; `$C000-$FFFF` is the fixed bank 7, so a code
 * there takes only where it is meant; a code at `$8000-$BFFF` is checked over the whole run by
 * src/experiments/addr-reads.ts (its compare byte must be its own bank's alone at that address).
 */
import { decode, type Code } from './game-genie.ts';

const G = (...codes: string[]): Code[] => codes.map(decode);
const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });

export interface Set {
  codes?: Code[];
  ram?: [number, number][];
  /** Who found it (a known code's author on GameHacking.org), or ours. */
  by?: string;
}

export const SETS: Record<string, Set> = {
  // --- The known codes (GameHacking.org, fceux/KNOWN-CODES.md), as they are. ---
  // Infinite energy (Galoob): the hearts are sprites of the page `$0200` (`$D131,X` the last one's
  // place); a hit (`$D07A`) finds the last heart still shown and hides it, `LDA #$F8 / STA $0200,Y`
  // — the code makes it `LDA #$18`, the heart stays on its row.
  energy: { codes: G('AOEITEEN'), by: 'Galoob' },
  // Infinite lives (Ramdemann): a life lost is `LDA $05A0,Y / SBC #$01 / STA $05A0,Y` at `$D211`;
  // `STA` → `NOP $05A0,Y` (`$0C`), the count stays.
  lives: { codes: G('GAOITXOO'), by: 'Ramdemann' },
  // Mega-jump (Galoob): a jump starts with the speed `LDA #$06 / STA $0560,X` at `$C9AE`: 6 → 10.
  megaJump: { codes: G('ZEXKNPTE'), by: 'Galoob' },
  // Jump in midair (Abystus): `$CC44 LDA #$01 / STA $54,X` (in the air) → `LDA #$00`, and `$C9A8`.
  airJump: { codes: G('AAKGSGPA', 'SXXKEOZA'), by: 'Abystus' },
  // Walk through walls (Mezmorize): the wall tests at `$EE0E` and `$EE3E` (`BEQ` → `BNE`).
  walls: { codes: G('EIEVVTEY', 'EIUVVTEY'), by: 'Mezmorize' },
  // Slow motion (Mezmorize): the NMI's task counters at `$C0AE` (`BNE` → `BEQ` at `$C0B2`).
  slow: { codes: G('ENUGZAEI'), by: 'Mezmorize' },
  // Select shows a debug mode (Mezmorize): `$8992` of bank 2.
  debug: { codes: G('PEOAXOGA'), by: 'Mezmorize' },
  // No enemies (Mezmorize): the spawner's walk at `$8094` of bank 4 (`BEQ` → `BNE`).
  noEnemies: { codes: G('ESOAGAEY'), by: 'Mezmorize' },
  // Boss one-hit kill (Letzter_wunsch): four codes.
  bossOneHit: { codes: G('GEKTTIAA', 'VVKVASTU', 'TUKVGSVV', 'SXKVPISA'), by: 'Letzter_wunsch' },
  // Hit anywhere (Abystus): three codes.
  hitAnywhere: { codes: G('GXSNNPEL', 'ASVYVPEP', 'EYOEETEL'), by: 'Abystus' },
  // X-ray vision (Mezmorize): the items under the crates seen through them; the alt code is bank 6's
  // alone (the first one's compare is in banks 4 and 6, STATUS §10).
  xray: { codes: G('ENSEXLEI'), by: 'Mezmorize' },
  // Invincibility (VisitntX): `$80DA` of bank 5.
  invincible: { codes: G('ESSEZAEY'), by: 'VisitntX' },
};

// --- Our own (STATUS §11). ---
/**
 * Runs faster: a step sets the speed `$0540:$0530` (px:fraction a frame) to 1.CC (`$C909 LDA #$CC /
 * STA $0530,X`, `$C90E LDA #$01 / STA $0540,X`, src/who-writes.ts 250 254 4f0 4f0 → `$F21E-$F238`
 * adds it to the x `$04F0:$0470` each frame). The whole part 1 → 2 or 3: 2.8 or 3.8 px a frame.
 */
SETS.run2 = { codes: [P(0xc90f, 0x02, 0x01)], by: 'ours' };
SETS.run3 = { codes: [P(0xc90f, 0x03, 0x01)], by: 'ours' };

/**
 * Start on any zone (hybrid's template `?AEKLTA?`, found again here: STATUS §7). The game's start
 * sets the zone with `$C60A LDA #$00 / STA $31`; the value at `$C60B` is the zone.
 */
for (let z = 1; z <= 10; z++) SETS[`zone${z}`] = { codes: [P(0xc60b, z, 0x00)], by: 'hybrid' };
