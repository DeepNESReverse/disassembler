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
 * The jump's shot (STATUS §26, §27): a routine at $07E0, in the console's own RAM where the game never
 * reads or writes ($07C6-$07FF over the whole run) — held cells, as FCEUX's cheats hold them —
 * called instead of the jump's animation step (`$9CE4` → `JMP $07E0`): B pressed
 * (`$0717`) → the attack `$9DBA` (with the gun codes, a shot), the jump's mode put back (`$E8` = 2;
 * the shot sets $0E), then the animation step it replaced (`LDA $F6 / BMI / JSR $9EB7`).
 */
const JUMP_AT = 0x07e0;
const JUMP_SHOT = [
  0xad, 0x17, 0x07, // LDA $0717
  0x10, 0x0a, //       BPL $07EF
  0x4e, 0x17, 0x07, // LSR $0717
  0x20, 0xba, 0x9d, // JSR $9DBA
  0xa9, 0x02, //       LDA #$02
  0x85, 0xe8, //       STA $E8
  0xa5, 0xf6, //       LDA $F6      ($07EF)
  0x30, 0x03, //       BMI $07F6
  0x20, 0xb7, 0x9e, // JSR $9EB7
  0x60, //             RTS          ($07F6)
];

/** Walking right at 5 px a frame (STATUS §29): `JSR $9AAB` at `$9A3B` comes here (`LDA #$05 / JMP $9AAB`). */
const WALK_AT = 0x07c6;
const WALK_FAST = [0xa9, 0x05, 0x4c, 0xab, 0x9a];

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
  { id: 'punch', name: 'One punch knocks a biker out', note: 'level 1, fists (without the gun codes, B fires instead) (§28)', genie: genie('punch') },
  { id: 'unlock', name: 'Level 1’s screen never locks', note: 'the truck stop and the bar are open to their ends from the start: walk straight to the bar (§31)', genie: genie('unlock') },
  { id: 'bar-boss', name: 'The bar starts at its boss', note: 'its two waves of bikers before him skipped (§31)', genie: genie('barBoss') },
  { id: 'noclip', name: 'The bike rides through everything', note: 'cars, the crate, the oil, the gates and the T-1000’s truck pass through (§30)', genie: genie('noclip') },
  { id: 'bike-slow', name: 'The bike rides slower', note: 'half speed: 2 px a frame for 4 with A let go; A still speeds it up (§33)', genie: genie('bikeSlow') },
  { id: 'elevator', name: 'The elevator needs no card', note: 'it rides without a new key card each time (§30)', genie: genie('elevator') },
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
  source: 'terminator-2-judgment-day/STATUS.md §17-§33, fceux/GAME-GENIE.md',
  cheats,
};
writeFileSync('cheats.json', JSON.stringify(file, null, 2) + '\n');
console.log(`cheats.json: ${cheats.length} cheats, ${cheats.reduce((n, c) => n + c.genie.length, 0)} codes, ROM ${sha1}`);
