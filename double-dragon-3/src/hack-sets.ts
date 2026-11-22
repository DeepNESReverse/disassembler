/**
 * The hacks as Game Genie codes (STATUS §8): first the known ones (fceux/KNOWN-CODES.md, from
 * GameHacking.org), each decoded here and its compare byte checked against Rev 1 (src/known-codes.ts:
 * every one below is that bank's byte on our cartridge), then our own. Every set is measured by
 * src/experiments/hack-try.ts on the run. `$C000-$FFFF` is the fixed banks 14-15, so a code there takes
 * only where it is meant; a code at `$8000-$BFFF` has its compare checked over the whole run by
 * hack-try.ts (`reads`: every read of the address over the run, which banks, which values).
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
  /**
   * Infinite lives: a life is taken (`DEC $0432,X`, `$DE`) at three places — energy gone at `$8A97`
   * (bank 4; Mezmorize's code on the Rev 1 page, `$DE` → `$BD` LDA), a fall at `$8427` (bank 12; the run's
   * two deaths, frames 5 387 and 20 575, `who-writes.ts 5380 5390 432`) and water at `$8B6D` (bank 4):
   * Galoob's "never lose lives from falling / water" (`$DE` → `$AD`).
   */
  lives: { codes: G('SUOANXVS', 'SZXAYKVS', 'SZVESUVS'), by: 'Mezmorize, Galoob' },
  /** Invulnerability (Mezmorize, the Rev 1 page): `$ADA9`. */
  invulnerable: { codes: G('AEXXOITA'), by: 'Mezmorize' },
  /** Infinite health (Ramdemann): `$AED3-$AED4`. */
  health: { codes: G('NNSZKTGE', 'NNSZUVTO'), by: 'Ramdemann' },
  /** One hit kills (nolberto82): four codes. */
  oneHit: { codes: G('OXUPGLOU', 'PEUPIULZ', 'PAVXAILP', 'PAOEOVYY'), by: 'nolberto82' },
  /** Jump much further (BigBossman): `$9E37`. */
  farJump: { codes: G('NYUPNTAT'), by: 'BigBossman' },
  /** Slow down gameplay (Galoob) and speed up game (brunsr): `$ED89`. */
  slow: { codes: G('NNEVOIAE'), by: 'Galoob' },
  fast: { codes: G('EEEVOIAA'), by: 'brunsr' },
  /** Player 1 starts with 8 lives (Galoob): `$EE58`. */
  lives8: { codes: G('AASVETGE'), by: 'Galoob' },
};

// --- The missions: the game's start puts the first area in `$0422` with `$EE31 LDA #$00` (STATUS §8).
// The known codes give some (drgonzo7: 2, 3, 8, the final boss; Galoob: 4-7, its "mission 7" being the
// cogs room, area 9); the missions' first areas (STATUS §2) are 0, 1, 2, 3, 5, 6, 7, 12, 13. ---
const FIRST_AREA = [0, 1, 2, 3, 5, 6, 7, 12, 13];
const MISSION_BY: Record<number, string> = { 2: 'drgonzo7', 3: 'drgonzo7', 4: 'Galoob', 5: 'Galoob', 6: 'Galoob', 7: 'ours', 8: 'drgonzo7', 9: 'ours' };
for (let n = 2; n <= 9; n++) SETS[`mission${n}`] = { codes: [P(0xee32, FIRST_AREA[n - 1], 0x00)], by: MISSION_BY[n] };

// --- Our own. ---
/**
 * Supreme Master without the menu's Select: the power-on puts Warrior (1) in the difficulty `$0435`
 * with `$ED66 LDA #$01` (who-writes.ts 0 300 435: `$ED68`, the value from `$ED67`); 1 → 2.
 */
SETS.supreme = { codes: [P(0xed67, 0x02, 0x01)], by: 'ours' };
