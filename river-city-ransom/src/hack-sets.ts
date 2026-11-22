/**
 * The hacks as Game Genie codes (STATUS §9): first the known ones (fceux/KNOWN-CODES.md, from
 * GameHacking.org), each decoded here and its compare byte checked against our cartridge
 * (src/known-codes.ts), then our own. Every set is measured by src/experiments/hack-try.ts on the run.
 * `$C000-$FFFF` is the fixed banks 14-15, so a code there takes only where it is meant; a code at
 * `$8000-$BFFF` has its compare checked over the run by hack-try.ts (`reads`).
 */
import { decode, type Code } from './game-genie.ts';

const G = (...codes: string[]): Code[] => codes.map(decode);
const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });

export interface Set {
  codes?: Code[];
  ram?: [number, number][];
  by?: string;
}

export const SETS: Record<string, Set> = {
  // --- The known codes (GameHacking.org), as they are. ---
  /** Invincibility, human players (nolberto82): `$8C50` `$20` (JSR) → `$AD` (LDA). */
  invincible: { codes: G('SZSAEGAX'), by: 'nolberto82' },
  /** Infinite health, Ryan (megaman_exe): `$BB86` `$B9` → `$99`. */
  health: { codes: G('OOELVUOU'), by: 'megaman_exe' },
  /** Start with max stats (Whipon) and with double every attribute (Galoob): `$F6D8` 15 → 99 / 30. */
  maxStats: { codes: G('LVSNAVYA'), by: 'Whipon' },
  doubleStats: { codes: G('TOSNAVYE'), by: 'Galoob' },
  /** Player 1 starts with $100 extra (Galoob): `$F70D` 0 → 1 (the hundreds of the starting money). */
  money100: { codes: G('PAENIYAA'), by: 'Galoob' },
  /** Don't lose money after being defeated (megaman_exe): `$EC58`. */
  keepMoney: { codes: G('ATSVEKTI'), by: 'megaman_exe' },
  /** Coins worth max amount of money (Whipon): `$EC22`. */
  coinsMax: { codes: G('LZXTXGLP'), by: 'Whipon' },
  /** Start in Grotto Mall (Whipon): `$F646` 0 → 2, the entrance a new game starts at. */
  grotto: { codes: G('ZAKYTTAA'), by: 'Whipon' },
};

// --- Our own. ---
/**
 * Start in any district: a new game starts in the area `$F646`'s byte names (`$F645 LDA #$00 / STA $42`; Whipon's Grotto Mall code puts 2
 * there; STATUS §6). One a district, its first area going east.
 */
export const STARTS: [string, number, string][] = [
  ['grotto', 0x02, 'Grotto Mall'],
  ['waterfront', 0x06, 'Waterfront Mall'],
  ['downtown', 0x09, 'Downtown'],
  ['warehouse', 0x0a, 'the W.S.L. Co. Warehouse'],
  ['flatirons', 0x11, 'Flatirons Mall'],
  ['factory', 0x14, 'the Vacant 3rd Wheel Factory'],
  ['oak-hill', 0x18, 'Oak Hill Mall'],
  ['burb', 0x1a, 'Burb Village'],
  ['school', 0x1c, 'River City High'],
];
for (const [id, e] of STARTS) if (id !== 'grotto') SETS[`start-${id}`] = { codes: [P(0xf646, e, 0x00)], by: 'ours' };
SETS['start-grotto'] = SETS.grotto;
/**
 * Free shopping: the price is copied to `$06F5-$06F7` by `$990C`, `$9912`, `$9918` (`STA abs`, `$8D`) and
 * the purchase takes that from the money; as `BIT abs` (`$2C`) the copy is not made and the price stays 0.
 */
SETS.free = { codes: [P(0x990c, 0x2c, 0x8d), P(0x9912, 0x2c, 0x8d), P(0x9918, 0x2c, 0x8d)], by: 'ours' };
