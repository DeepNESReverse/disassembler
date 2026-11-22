# Double Dragon II: The Revenge (USA, Rev 1) — what is known, and the experiment behind each claim

Cartridge: `Double Dragon II - The Revenge (USA) (Rev 1)`, Technos Japan 1989 (Acclaim, 1990), mapper 4
(MMC3), 128 KB PRG, 128 KB CHR-ROM, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `DD2_ROM=` to
change it; never copied here). The speedrun is Xipo's TAS, TASVideos publication 2481M ("1 player",
09:17.78, FCEU 0.98.28, 33 522 frames, 19 001 rerecords), on Supreme Master: all nine missions, the
last boss beaten on the movie's last frames, and the ending plays by itself after it. It is used only
for where a player goes.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes` has two USA files, both 262 160 bytes with the same NES 2.0 header
  `4E 45 53 1A 08 10 40 08 00 00 00 00 00 00 00 01` (mapper 4, 8 × 16 KB PRG, 16 × 8 KB CHR,
  vertical mirroring bit 0, default expansion device 1 = standard pads):

  | file | SHA-1 of the file | MD5 of PRG+CHR |
  | --- | --- | --- |
  | `(USA).nes` | `8b247787eeffd5c2bdce7810e5a628b40c7c2d24` | `b7876cfd30d1830a397834d256f5efab` |
  | `(USA) (Rev 1).nes` | `457bf2438e11aa86947e5911c24f7075a9eceaeb` | `b2f092f2cbb17456109a4df0468fcdd5` |

  Rev 1's PRG+CHR SHA-1 is `5bf8f3d23f0819e23b9bcc9f1dfafd3b6106c4f2`.
- **The TAS is Rev 1's.** The movie's `romChecksum` (`base64:svCS8suxdFYQmk3wRo/N1Q==`, the MD5 FCEU took
  of the PRG+CHR it ran) is `b2f092f2cbb17456109a4df0468fcdd5`: Rev 1. TASVideos lists the game version
  as `Double Dragon II - The Revenge (U) (PRG1) [!].nes`, MD5 `b94be0bf2e861bca19339920cd786f53`, SHA-1
  `e4fbbe69b3b539b198ae0e037fdc2558074a283f`: Rev 1's PRG+CHR behind a plain iNES 1 header
  (`4E 45 53 1A 08 10 40 00` and zeros) hashes to exactly these. So every tool here reads Rev 1.
- FCEUX gets that iNES 1 copy, written outside every repo as
  `~/roms/tas/Double Dragon II - The Revenge (USA) (Rev 1) (iNES).nes` (the library's file is not changed).

### The movie

`fceux/xipo-double-dragon-2.fm2` (the zip's `xipov1-doubledragon2-1p.fm2`, FM2 version 3,
`emuVersion 9828`, `NewPPU 0`, `fourscore 0`, ports 0 and 1 pads), 33 522 frames. Row 1 has the
soft-reset command (the power-on itself, as FCEUX starts a movie); no reset later. Pad 2 is never
pressed. The author: Xipo (TASVideos submission 4106S, published 2013-11-11).

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 33 522 frames in about a
minute; the last `f` line is 33 522; 16 802 frames lagged — the game runs at 30 Hz, a frame of logic
then a frame of nothing, as the submission says. The capture is 46 MB (`fceux/movie_capture.play.txt`,
gitignored).

- **The area cell is `$0422`** (`src/experiments/capture-rare-cells.ts 14 1`: the one cell that only
  steps up, 0 to `$0E`, once each). Each step's frame and the mission card the run shows
  (`src/experiments/mission-cards.ts`: every 8th frame, a nametable row holding "MISSION" in the card
  font, A = `$D0` … Z = `$E9`, 0 = `$EA` …, read off the mission 2 card with `nt-text.ts 4987`):

  | `$0422` | from movie frame | mission (the card's own words) | stills (`run-stills.ts`) |
  | --- | --- | --- | --- |
  | 0 | 309 | 1 (no card in the run: the TAS presses Start through it) | city streets, the B11 garage |
  | 1 | 4 967 | 2 "AT THE HELIPORT." | rooftops, the chopper |
  | 2 | 9 268 | 3 "BATTLE IN THE CHOPPER." | inside the chopper |
  | 3 | 10 621 | 4 "UNDERSEA BASE." | a sunset hangar, pipes |
  | 4 | 14 769 | 4 (no card) | the base's doors and water |
  | 5 | 15 285 | 5 "FOREST OF DEATH." | the forest, rocks, the bridge |
  | 6 | 20 476 | 6 "MANSION OF TERROR." | purple walls, statues, torches |
  | 7 | 22 820 | 7 "TRAP ROOM" | pipes and platforms |
  | 8-11 | 23 157, 24 038, 24 826, 25 709 | 7 (no card) | blue walls, cogs, the ladders room |
  | 12 | 28 050 | 8 "THE DOUBLE ILLUSION" | columns and statues |
  | 13 | 32 055 | 9 "FINAL CONFRONTATION" | torches over a purple floor |
  | 14 | 32 537 | 9 (no card) | the dark field, then the golden throne room |

- **The difficulty is Supreme Master.** `$0435` is the difficulty (`src/experiments/difficulty.ts`: the
  movie's frames 0-296 with its one Select on frame 274 removed leave `$0435` = 1 instead of 2; nothing
  else differs). The title menu's code (`src/dis.ts 1f4c0:f4c0:70`): Select (`$E0` bit `$20`) does
  `INC $0435` at `$F50A` and wraps it to 0 at 3; `$ED68` sets it to 1 on power-on. The menu lists
  PRACTICE, WARRIOR, SUPREME MASTER (the title screen, `runs/menu.png`), so 0 = Practice, 1 = Warrior
  (the default), 2 = Supreme Master. `$0434` beside it is 1P / 2P A / 2P B (the same routine, up/down).
- **The ending.** The movie's last frames are the last fight in the throne room. Played on past it with
  no pads (`src/experiments/after-end.ts 9000 300`), the game goes by itself through the final boss's
  words, the epilogue, the staff roll, Technos' logo and "The End" (from about frame 40 100 on).

## 3. The run in step on the headless NES (`src/run.ts`, `src/sync.ts`, `src/machine.ts`)

Battletoads & Double Dragon's `src/machine.ts` (TMNT III's FCEUX power-on and dot clock, the MMC3 clocked
at FCEUX's dots, the DMC stalls, sprite 0 as FCEUX's old PPU draws it, the open bus) was taken as it is.

- `sync.ts --off 0 --at240` over the whole movie (2026-11-22): 111 of 33 520 frames differ, each by one
  cell for that frame only, and the next frame agrees again. The cells are the game's scratch bytes
  (`$19-$2F` 87 times, `$EB` 6) and, 19 times, an object slot's work byte (`$03AD-$03B2`, `$0660`,
  `$04E5`, `$04EA`, `$0327`, `$031D`, `$03C6`). All 14 area changes fall on the same frames.
- So `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f, and every later experiment,
  still and clip starts from a frame of the run.
