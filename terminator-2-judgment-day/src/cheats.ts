/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Built from the sets the experiments proved (src/experiments/gg-try.ts SETS,
 * STATUS §17-§24) and encoded to the Genie's letters here, so the file and fceux/GAME-GENIE.md cannot
 * drift apart: every code written must be in GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 *
 * The cartridge is told by the SHA-1 of its PRG and CHR (no header): the codes are for the USA one —
 * the Europe and Japan cartridges differ in the banks they change (0, 1, 2, 15).
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { romFile } from './rom.ts';
import { SETS } from './experiments/gg-try.ts';

const rom = romFile();
const body = rom.subarray(16 + (rom[6] & 4 ? 512 : 0), 16 + (rom[6] & 4 ? 512 : 0) + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

/**
 * The jump's shot (STATUS §26, §27): a routine at $07DD (§38: it was at $07E0), in the console's own
 * RAM where the game never reads or writes ($07C6-$07FF over the whole run) — held cells, as FCEUX's
 * cheats hold them — called instead of the jump's animation step (`$9CE4` → `JMP $07DD`): B pressed
 * (`$0717`) → the attack `$9DBA` (with the gun codes, a shot), the jump's mode put back (`$E8` = 2;
 * the shot sets $0E), then the animation step it replaced (`LDA $F6 / BMI / JSR $9EB7`).
 */
const JUMP_AT = 0x07dd;
const JUMP_SHOT = [
  0xad, 0x17, 0x07, // LDA $0717
  0x10, 0x0a, //       BPL $07EC
  0x4e, 0x17, 0x07, // LSR $0717
  0x20, 0xba, 0x9d, // JSR $9DBA
  0xa9, 0x02, //       LDA #$02
  0x85, 0xe8, //       STA $E8
  0xa5, 0xf6, //       LDA $F6      ($07EC)
  0x30, 0x03, //       BMI $07F3
  0x20, 0xb7, 0x9e, // JSR $9EB7
  0x60, //             RTS          ($07F3)
];

/** Walking right at 5 px a frame (STATUS §29): `JSR $9AAB` at `$9A3B` comes here (`LDA #$05 / JMP $9AAB`). */
const WALK_AT = 0x07c6;
const WALK_FAST = [0xa9, 0x05, 0x4c, 0xab, 0x9a];

/**
 * B kills every enemy at once (STATUS §34): `$99FF`'s `JMP $9DBA` (B pressed) comes here. Over the
 * object slots ($1E down to 2), a guard, a biker (on foot, in a vest, on a motorbike), a SWAT officer
 * or an orderly (KILL_KINDS) is made a dying one as the game makes its bikers die (`$B92F`: its
 * picture kept, kind `$08`, which blinks it out — in 24 frames, half the game's for its fallen, as these still stand) and a biker on foot or in a vest counts
 * off the wave (`DEC $0744`, as their own fall does); then the attack. The T-1000 and the bosses are
 * left to their own ends. The routine lies in the stack page's bottom ($0193-$01C7), which no frame
 * of the run touches (the stack reaches $01D0 at most), its kinds right after it at $01C8 (§38: they
 * were at $07AD).
 */
const KILL_AT = 0x0193;
const KINDS_AT = 0x01c8;
const KILL_KINDS = [0x07, 0x0a, 0x1d, 0x22, 0x0b, 0x0d]; // the last two count off the wave
const KILL_ALL = [
  0xa2, 0x1e, //       LDX #$1E
  0xbd, 0x47, 0x05, // LDA $0547,X      (+2)
  0xa0, 0x05, //       LDY #$05
  0xd9, KINDS_AT & 0xff, KINDS_AT >> 8, // CMP KINDS,Y (+7)
  0xf0, 0x05, //       BEQ +5           (to +17)
  0x88, //             DEY
  0x10, 0xf8, //       BPL -8           (to +7)
  0x30, 0x1d, //       BMI +29          (to +46, the next slot)
  0xc0, 0x04, //       CPY #$04         (+17)
  0x90, 0x03, //       BCC +3
  0xce, 0x44, 0x07, // DEC $0744
  0xbd, 0xa7, 0x04, // LDA $04A7,X      (+24: its picture kept)
  0x9d, 0x67, 0x05, // STA $0567,X
  0xbd, 0xa8, 0x04, // LDA $04A8,X
  0x9d, 0x68, 0x05, // STA $0568,X
  0xa9, 0x18, //       LDA #$18
  0x9d, 0xa7, 0x05, // STA $05A7,X      (24 frames: the game's fallen 48, lying)
  0xa9, 0x08, //       LDA #$08
  0x9d, 0x47, 0x05, // STA $0547,X      (kind $08)
  0xca, 0xca, //       DEX / DEX        (+46)
  0xd0, 0xd0, //       BNE -48          (to +2)
  0x4c, 0xba, 0x9d, // JMP $9DBA        (the attack)
];
/**
 * The bar's boss for level 1's every enemy (STATUS §38): the bikers' handlers (`$0A`, `$0B`, `$0D` in
 * the table at `$DBEB`/`$DC25`) come here. While the slot's health `$04E7` is 0 or more, the boss's
 * own handler `$E17D`; once a blow has taken it below 0 (the boss's way into its death, state 6,
 * which ends level 1), the biker's own end (`$9B46`, bank 0 at $8000 while level 1's enemies run):
 * `DEC $0744` — the wave counted off, so the screen unlocks as in the game — its sound, and `$B92D`:
 * `PLA / PLA` (this `JSR`'s return) and `$B92F`, the picture blinking out as kind `$08`, whose `RTS`
 * goes back to the handlers' loop. The real boss ($24) keeps his handler and his death. (The first
 * version emptied the slot as Sarah's goes, `$F4C4`, the wave never counted off: the screen stayed
 * locked at the first trucks — the user found it.)
 */
const BOSS_AT = 0x07f4;
const BOSS_STUB = [
  0xbd, 0xe7, 0x04, // LDA $04E7,X
  0x30, 0x03, //       BMI +3
  0x4c, 0x7d, 0xe1, // JMP $E17D
  0x20, 0x46, 0x9b, // JSR $9B46        (the biker's fall: never returns here)
];

/**
 * The T-1000 for the hospital's guards (STATUS §38): area 3's spawn handler comes here with the
 * entry's kind address in `$8B`/`$8C` and Y = 6 (`$9216`-`$9221`). A kind of health 4 (byte 5: the
 * guards'; doors $FF, the T-1000 0) is made `$8606`, the hospital's own T-1000 (encounter 6); then
 * the game's `$9243`.
 */
const T1000_AT = 0x07ad;
const T1000_STUB = [
  0x88, //             DEY              (5: the kind's health)
  0xb1, 0x8b, //       LDA ($8B),Y
  0xc9, 0x04, //       CMP #$04
  0xd0, 0x07, //       BNE +7           (to the JMP)
  0xc8, //             INY              (6)
  0x84, 0x8b, //       STY $8B
  0xa9, 0x86, //       LDA #$86
  0x85, 0x8c, //       STA $8C          ($8606)
  0x4c, 0x43, 0x92, // JMP $9243
];

const hex4 = (a: number) => `$${a.toString(16).toUpperCase().padStart(4, '0')}`;

/**
 * Faster punches (STATUS §35): the punch's animation step (`$9EB7`, one picture-frame a frame from the
 * scripts `$9F31`/`$9F3D`: 15 frames a punch) comes here and is taken 2 or 3 times a frame — the extra
 * ones only until the punch's `$82` has set `$E4`'s bit 7, the frame where the game takes the next
 * press for the other fist (else the left-right run of punches broke into single ones).
 *   JSR $9EB7 / BIT $E4 / BMI out / [JSR $9EB7 / BIT $E4 / BMI out /] JMP $9EB7 / out: RTS
 */
const PUNCH_AT = 0x07cb;
const PUNCH_FAST = [0x20, 0xb7, 0x9e, 0x24, 0xe4, 0x30, 0x03, 0x4c, 0xb7, 0x9e, 0x60];
const PUNCH_FASTER = [0x20, 0xb7, 0x9e, 0x24, 0xe4, 0x30, 0x0a, 0x20, 0xb7, 0x9e, 0x24, 0xe4, 0x30, 0x03, 0x4c, 0xb7, 0x9e, 0x60];

const genie = (...sets: string[]) => sets.flatMap((s) => SETS[s]).map(encode);
const cheats = [
  { id: 'gun', name: 'A gun from the start', note: 'B always fires, never punches, on every level (§17); on level 1 he has no rounds, so it needs them', needs: ['ammo'], genie: genie('gun') },
  { id: 'ammo', name: 'Rounds never run out', note: 'the count stays, an empty gun still fires, the gun is never dropped (§17, §27)', genie: genie('ammo', 'ammoKeep') },
  { id: 'pose-big', name: 'Holding Cyberdyne’s big gun', pick: 'pose', needs: ['gun'], genie: genie('pose1') },
  { id: 'pose-bar', name: 'Holding the bar’s gun', pick: 'pose', needs: ['gun'], genie: genie('pose2') },
  { id: 'level-1', name: 'Level 1’s enemies die of one shot', note: 'there the game has no gun: its enemies only ever feel a fist (§18, §19, §25)', needs: ['gun'], genie: genie('askShot', 'takeMark', 'oneBlow', 'vest') },
  { id: 'boss', name: 'The bar’s boss takes shots', note: 'a point of health a shot, seven kill it (§20)', needs: ['gun', 'level-1'], genie: genie('boss') },
  { id: 'biker', name: 'The biker on a motorbike dies of a shot', note: 'in the game he cannot be killed at all (§23, §24)', needs: ['gun'], genie: genie('biker') },
  {
    id: 'jump-shot',
    name: 'Shoot in the jump',
    note: 'B fires in the air too, and the jump goes on (§26)',
    needs: ['gun'],
    genie: genie('jumpShot'),
    ram: JUMP_SHOT.map((value, i) => ({ address: `$${(JUMP_AT + i).toString(16).toUpperCase().padStart(4, '0')}`, value })),
  },
  { id: 'immortal', name: 'Immortal', note: 'no blow takes any of his health (§28)', genie: genie('immortal') },
  { id: 'lives', name: 'Lives never run out', note: 'dying costs no life (§28)', genie: genie('lives') },
  { id: 'walk', name: 'Walks faster', pick: 'walk', note: '×1.5: 3 px a frame for 2, the camera keeping up (§28, §29)', genie: genie('walk', 'camera') },
  {
    id: 'walk-fast',
    name: 'Walks much faster',
    pick: 'walk',
    note: '×2.5: 5 px a frame; a routine kept in the console’s RAM (§29)',
    genie: genie('walkFast', 'camera'),
    ram: WALK_FAST.map((value, i) => ({ address: `$${(WALK_AT + i).toString(16).toUpperCase().padStart(4, '0')}`, value })),
  },
  { id: 'jump-high', name: 'Jumps higher', pick: 'height', note: '×1.8: 48 px up for 26 (§28)', genie: genie('jumpHigh') },
  { id: 'jump-higher', name: 'Jumps much higher', pick: 'height', note: '×3: 77 px (§29)', genie: genie('jumpHigher') },
  { id: 'jump-highest', name: 'Jumps to the top of the screen', pick: 'height', note: '×4.3: 113 px (§29)', genie: genie('jumpHighest') },
  { id: 'jump-far', name: 'Jumps farther', pick: 'across', note: '×1.5: 3 px a frame in the air for 2 (§28)', genie: genie('jumpFar', 'camera') },
  { id: 'jump-farther', name: 'Jumps much farther', pick: 'across', note: '×2.5: 5 px a frame (§29)', genie: genie('jumpFarther', 'camera') },
  {
    id: 'punch-fast',
    name: 'Punches faster',
    pick: 'punch-speed',
    note: '×2: 7½ punches a second for 4; a routine kept in the console’s RAM (§35)',
    genie: genie('punchFast'),
    ram: PUNCH_FAST.map((value, i) => ({ address: hex4(PUNCH_AT + i), value })),
  },
  {
    id: 'punch-faster',
    name: 'Punches much faster',
    pick: 'punch-speed',
    note: '×3: 11½ punches a second; a routine kept in the console’s RAM (§35)',
    genie: genie('punchFast'),
    ram: PUNCH_FASTER.map((value, i) => ({ address: hex4(PUNCH_AT + i), value })),
  },
  { id: 'reel-short', name: 'The bikers take blows faster', note: 'a biker reels a moment, not a quarter of a second, and one winding up his bat can be hit: with the faster fists they go down twice as fast (§36)', genie: genie('reelShort') },
  { id: 'punch', name: 'One punch knocks a biker out', note: 'level 1, fists (without the gun codes, B fires instead) (§28)', genie: genie('punch') },
  {
    id: 'kill-all',
    name: 'B kills every enemy at once',
    note: 'guards, bikers, SWAT, orderlies: every one about blinks out as the game’s fallen do; a routine kept in the console’s RAM (§34)',
    genie: genie('killAll'),
    ram: [...KILL_ALL.map((value, i) => ({ address: hex4(KILL_AT + i), value })), ...KILL_KINDS.map((value, i) => ({ address: hex4(KINDS_AT + i), value }))],
  },
  { id: 'start-bar', name: 'Start in the bar', pick: 'start', note: 'a new game begins there, its own scenes first (§37)', genie: genie('start5') },
  { id: 'start-bike', name: 'Start on the bike', pick: 'start', note: 'a new game begins there, its own scenes first (§37)', genie: genie('start1') },
  { id: 'start-hospital', name: 'Start in the hospital', pick: 'start', note: 'a new game begins there, its own scenes first (§37)', genie: genie('start2') },
  { id: 'start-cyberdyne', name: 'Start at Cyberdyne', pick: 'start', note: 'a new game begins there, its own scenes first (§37)', genie: genie('start3') },
  { id: 'start-mill', name: 'Start in the steel mill', pick: 'start', note: 'a new game begins there, its own scenes first (§37)', genie: genie('start4') },
  { id: 'unlock', name: 'Level 1’s screen never locks', note: 'the truck stop and the bar are open to their ends from the start: walk straight to the bar (§31)', genie: genie('unlock') },
  { id: 'bar-boss', name: 'The bar starts at its boss', note: 'its two waves of bikers before him skipped (§31)', genie: genie('barBoss') },
  { id: 'noclip', name: 'The bike rides through everything', note: 'cars, the crate, the oil, the gates and the T-1000’s truck pass through (§30)', genie: genie('noclip') },
  { id: 'bike-slow', name: 'The bike rides slower', note: 'half speed: 2 px a frame for 4 with A let go; A still speeds it up (§33)', genie: genie('bikeSlow') },
  { id: 'elevator', name: 'The elevator needs no card', note: 'it rides without a new key card each time (§30)', genie: genie('elevator') },
  {
    id: 'boss-all',
    name: 'Every enemy of level 1 is the bar’s boss',
    note: 'the truck stop’s and the bar’s bikers, on foot, in vests and on motorbikes; killed, they blink out and count off their wave as the bikers do — only the bar’s own boss ends the level; a routine kept in the console’s RAM (§38)',
    genie: genie('bossAll'),
    ram: BOSS_STUB.map((value, i) => ({ address: hex4(BOSS_AT + i), value })),
  },
  {
    id: 't1000-guards',
    name: 'The hospital’s guards are T-1000s',
    note: 'every guard of level 3 is the policeman T-1000; a routine kept in the console’s RAM (§38)',
    genie: genie('t1000Guards'),
    ram: T1000_STUB.map((value, i) => ({ address: hex4(T1000_AT + i), value })),
  },
  { id: 't1000-fast', name: 'The T-1000 walks faster', pick: 't1000-speed', note: '×2.4: 3 px a frame for 1¼, faster than the T-800 walks; on the hospital’s floor where he already walks 3 it changes nothing (§38)', genie: genie('t1000Fast') },
  { id: 't1000-faster', name: 'The T-1000 walks much faster', pick: 't1000-speed', note: '×3.2: 4 px a frame, on every floor (§38)', genie: genie('t1000Faster') },
  { id: 't1000', name: 'The T-1000 dies of the first blow', note: 'in the hospital a shot or a punch and he is gone for good; in the game he splashes and comes back (§32)', genie: genie('t1000') },
  { id: 'deposit-all', name: 'One delivery counts as all ten bombs', note: 'the first bombs left at the deposit start the planting (§30)', genie: genie('depositAll') },
  { id: 'carry-all', name: 'Carry all the bombs at once', note: 'not two at a time (§30)', genie: genie('carryAll') },
  { id: 'timer', name: 'The bomb timer stops', note: 'the 80 seconds never run down (§30)', genie: genie('timer') },
  { id: 'power', name: 'The strongest shot, five at once', note: 'Cyberdyne’s gun at full power (§19)', needs: ['gun'], genie: genie('power6') },
];

const doc = readFileSync('fceux/GAME-GENIE.md', 'utf8');
// The jump's shot needs RAM cheats too, which a Game Genie has not: GAME-GENIE.md names it apart.
const ramToo = new Set(cheats.filter((c) => 'ram' in c).flatMap((c) => c.genie));
const missing = cheats.flatMap((c) => c.genie).filter((code) => !ramToo.has(code) && !doc.includes(code));
if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);

const file = {
  game: 'Terminator 2: Judgment Day',
  for: 'the USA cartridge',
  roms: [sha1],
  source: 'terminator-2-judgment-day/STATUS.md §17-§38, fceux/GAME-GENIE.md',
  cheats,
};
writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
console.log(`cheats.json: ${cheats.length} cheats, ${cheats.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
