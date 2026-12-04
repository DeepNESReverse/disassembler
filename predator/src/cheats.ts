/**
 * The game's cheats for every player of this repository -> cheats.json (the format: the repository's
 * README, "Cheats"). Only what the experiments proved on our cartridge (STATUS §10):
 * src/experiments/known-codes.ts (the known codes, each measured with and without),
 * src/experiments/genie-banks.ts (every Genie address read with its compare value in one bank only),
 * src/experiments/stage-select.ts (our stage select and the weapon a life starts with). Every code
 * written must be in fceux/GAME-GENIE.md, or this fails.
 *   node --experimental-strip-types --no-warnings src/cheats.ts
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { encode } from './game-genie.ts';
import { romFile } from './rom.ts';
import { walk } from './level.ts';

const rom = romFile();
const body = rom.subarray(16, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
const sha1 = createHash('sha1').update(body).digest('hex');

type Cheat = { id: string; name: string; note?: string; genie?: string[]; ram?: { address: string; value: number }[]; pick?: string; needs?: string[] };
const ram = (s: string) => s.split(/\s+/).map((c) => { const [a, v] = c.split(':'); return { address: '$' + a.toUpperCase(), value: parseInt(v, 16) }; });

const cheats: Cheat[] = [
  { id: 'lives', name: 'Infinite lives', note: 'Galoob: a life lost takes none ($C1A2, $C274 DEC $0504 → LDA)', genie: ['SZNGGXVK', 'SXXGZOVK'] },
  { id: 'pit', name: "Don't die in a pit", note: "Galoob: the fall below the field ($8802, $EF ≥ $E8) no longer empties the LIFE bar", genie: ['NTEENEGE', 'ATOAEEOZ'] },
  { id: 'health', name: 'Infinite health', note: 'megaman_exe: the LIFE bar never goes down (two hits on the run at frame 873: 9 → 9)', genie: ['AVUGVGSA', 'VVVAXUVK'] },
  { id: 'health-ram', name: 'LIFE bar held full', note: 'VisitntX: $0C (the LIFE bar) held at 10', ram: ram('000C:0A 038C:08') },
  { id: 'invincible', name: 'Invincible (most hits)', note: 'megaman_exe: of the run’s two hits from frame 843 one still lands (9 → 8)', genie: ['VASAOASA', 'OGKKNGVK'] },
  { id: 'jump', name: 'Mega jump', note: 'Galoob: stage 1’s jumps reach the screen’s top ($EF 1, not 33)', genie: ['AEOETOPE'] },
  { id: 'more-lives', name: 'Start with 8 lives', note: 'Galoob: a new game’s lives $0504 = 8, not 4', genie: ['AAVKGPGE'] },
  { id: 'walls', name: 'Walk through walls', note: 'Pugsy: right held on stage 1 reaches x 789, not 628', genie: ['AOOISNAU'] },
  { id: 'no-big', name: 'Skip the big mode stages', note: 'Ramdemann: the big stage’s card, then straight on (stage 5 on frame 8 124, not 11 493)', genie: ['EEVAGIEI'] },
  { id: 'big-one-hit', name: 'The big Predator dies with one hit', note: 'Ramdemann: big mode 1 ends on frame 10 820, not 11 493', genie: ['PASZPOAA'] },
  { id: 'big-dies', name: 'The big Predator dies by itself', note: 'adamL: $0396 held at 0 — big mode 1 ends on frame 10 787', ram: ram('0396:00') },
  { id: 'predator-one-hit', name: 'The Predator dies with one hit', note: 'Ramdemann: its hit points 15 → 1 ($F8F9: $F8E4 + kind $15)', genie: ['PENNOEYA'] },
  { id: 'final-one-hit', name: 'The final Predator dies with one hit', note: 'Ramdemann: its hit points 38 → 1 ($F8F8: $F8E4 + kind $14)', genie: ['PENNEATZ'] },
  { id: 'laser-always', name: 'Always the laser', note: 'Ramdemann: every life starts with it and no box takes it away', pick: 'weapon', genie: ['SZSSYKSE', 'LASEOELA', 'XLSEUEVX'] },
];
// The weapon a life starts with: Galoob's laser code ($8859 LDA #$0B → #$03, $885B STA $07AE → STA
// $07BA), and ours with the two other weapons the game names (STATUS §9).
for (const [w, name, by] of [[3, 'LASER', 'Galoob'], [1, 'MC.GUN', 'ours, after Galoob’s laser'], [2, 'PINE', 'ours, after Galoob’s laser']] as const)
  cheats.push({ id: `life-${name.toLowerCase().replace('.', '')}`, name: `Every life with the ${name}`, note: `${by}: $07BA = ${w} at each life’s start`, pick: 'weapon', genie: [encode({ address: 0x8859, value: w, compare: 0x0b }), encode({ address: 0x885b, value: 0xba, compare: 0xae })] });
// Our stage select, after Ramdemann's "Start on the final stage": the first stage record's address
// ($C163 LDA #$7C, $C167 LDA #$FA) put to any stage's (level.ts walk()); stage 1 is the game's own.
for (const s of walk().stages.sort((a, b) => a.number - b.number)) {
  if (s.number === 0) continue;
  const genie = [encode({ address: 0xc164, value: s.record & 255, compare: 0x7c })];
  if (s.record >> 8 !== 0xfa) genie.push(encode({ address: 0xc168, value: s.record >> 8, compare: 0xfa }));
  cheats.push({ id: `stage-${s.number + 1}`, name: `Start on stage ${s.number + 1}`, note: s.number === 29 ? 'Ramdemann’s "Start on the final stage"' : 'ours: a new game starts there', pick: 'stage', genie });
}

const book = readFileSync(new URL('../fceux/GAME-GENIE.md', import.meta.url), 'utf8');
const missing = cheats.flatMap((c) => c.genie ?? []).filter((g) => !book.includes(g));
if (missing.length) throw new Error(`not in fceux/GAME-GENIE.md: ${missing.join(' ')}`);
writeFileSync(
  new URL('../cheats.json', import.meta.url),
  JSON.stringify({ game: 'Predator', for: 'the USA cartridge', roms: [sha1], source: 'predator/STATUS.md §10; the known codes from GameHacking.org (fceux/KNOWN-CODES.md), credited by author', cheats }, null, 1) + '\n',
);
console.log(`${cheats.length} cheats → cheats.json (PRG+CHR SHA-1 ${sha1})`);
