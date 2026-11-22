# Double Dragon III: The Sacred Stones (USA) — what is known, and the experiment behind each claim

Cartridge: `Double Dragon III - The Sacred Stones (USA)`, Technos Japan 1990 (Acclaim, 1991), mapper 4
(MMC3), 128 KB PRG, 128 KB CHR-ROM, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `DD3_ROM=` to
change it; never copied here). The speedrun is Xipo's TAS, TASVideos publication 3409M ("1 player",
10:03.77, FCEUX 2.2.3, 36 286 frames, 69 166 rerecords): the five missions (America, China, Japan,
Italy, Egypt), Chin and Ranzou won over on the way and played, Cleopatra beaten. It is used only for
where a player goes.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Double Dragon III - The Sacred Stones (USA).nes`: 262 160 bytes, NES 2.0 header
  `4E 45 53 1A 08 10 40 08 00 00 00 00 00 00 00 01` (mapper 4, 8 × 16 KB PRG, 16 × 8 KB CHR,
  horizontal mirroring bit 0, default expansion device 1 = standard pads). SHA-1 of the file
  `c4eb74e7364e8baf70ed7370ea4bae5ac2eaeaa6`, MD5 `dcfd9a784b0ecb993dc2fa3b57353669`; of PRG+CHR:
  SHA-1 `15a70240cb7d6d029e67e6aa6c66f5987da68101`, MD5 `bc5f135b34f7fcf06c4eaf72970f654b`, CRC32
  `50FD0CC6` (GameHacking.org's for "(USA)", `fceux/KNOWN-CODES.md`).
- **The TAS is this cartridge's.** The movie's `romChecksum` (`base64:vF8TWzT3/PBsTq9ylw9lSw==`, the MD5
  FCEUX took of the PRG+CHR it ran) is `bc5f135b34f7fcf06c4eaf72970f654b`: the same. TASVideos lists the
  game version as `Double Dragon III - The Sacred Stones (U) [!]`.
- FCEUX gets the same PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 40 00` and zeros),
  written outside every repo as `~/roms/tas/Double Dragon III - The Sacred Stones (USA) (iNES).nes`
  (MD5 of the file `a5484da6feadc9c8fdb2b1a8edf97ee2`; the library's file is not changed).

### The movie

`fceux/xipo-double-dragon-3.fm2` (the zip's `xipov4-doubledragon3.fm2`, FM2 version 3, `emuVersion
22020`, `NewPPU 0`, `fourscore 0`, ports 0 and 1 pads), 36 286 frames, 12 064 with a button held on
pad 1. No row has a command (no reset: frame 1 is the power-on). Pad 2 is never pressed. The author:
Xipo (his 4th version; it obsoletes publication 1156M, 10:10.23), published 2017-05-28.

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 36 286 frames in under
two minutes; the last `f` line is 36 286; 17 897 frames lagged — the game runs at 30 Hz, a frame of
logic then a frame of nothing, as Double Dragon II does. The capture is 62 MB
(`fceux/movie_capture.play.txt`, gitignored).

- **The area cell is `$F3`, the mission cell `$F4`** (`src/experiments/capture-rare-cells.ts 14 1`: the
  two cells that only step up, `$F3` 0 to `$0E` once each, `$F4` 0 to 4 once each, `$F4` stepping on
  the frames `$F3` does at 3, 5, 8 and 10). GameHacking.org calls `$F3` "Weird Level Modifier" and `$B5`
  "Stage On Map Modifier" (Rune). Each step and what the run shows there (`src/experiments/run-stills.ts`,
  `EVERY=1500`: `runs/stills/`):

  | `$F3` | from movie frame | `$F4` | mission | stills |
  | --- | --- | --- | --- | --- |
  | 0 | 1 068 (play starts) | 0 | 1 America | the dojo, Billy and a man on the floor |
  | 1 | 2 576 | 0 | 1 America | a city street, then a building climbed up to a rooftop |
  | 2 | 5 151 | 0 | 1 America | a warehouse with purple crates, the boss; "the first stone is in China" |
  | 3 | 7 571 | 1 | 2 China | a forest of red trees, then the Great Wall and mountains |
  | 4 | 9 813 | 1 | 2 China | a room with a fireplace: Chin fought, then "allow me to join you" |
  | 5 | 13 789 | 2 | 3 Japan | a white wall under bamboo |
  | 6 | 15 446 | 2 | 3 Japan | a house's front |
  | 7 | 16 769 | 2 | 3 Japan | a hall of sliding doors: Ranzou, "Hiruko … the third stone" |
  | 8 | 20 138 | 3 | 4 Italy | the Colosseum's walls, rooftops |
  | 9 | 21 927 | 3 | 4 Italy | a hall of statues |
  | 10 | 24 197 | 4 | 5 Egypt | the desert, the sphinx and pyramid |
  | 11 | 26 497 | 4 | 5 Egypt | inside the pyramid, climbing over spikes |
  | 12 | 28 132 | 4 | 5 Egypt | a room with torches: "they will open the door" |
  | 13 | 30 947 | 4 | 5 Egypt | a hall with two golden statues; Hiruko's "I lied to you" |
  | 14 | 33 438 | 4 | 5 Egypt | the purple throne room, Cleopatra |

- **The player's character is `$74`** (GameHacking.org: Rune's "P1 Character Modifier"): 0 on the
  first frame of play (1 068), 3 from 14 104, 2 on 24 323, then 3, 2, 3 (the switches of §7); the status
  bar's name reads BILLY, CHIN and RANZOU on those frames (stills 1 500, 15 000, 26 616).

## 3. The run in step on the headless NES (`src/run.ts`, `src/sync.ts`, `src/machine.ts`)

Double Dragon II's `src/machine.ts` (itself Battletoads & Double Dragon's: TMNT III's FCEUX power-on and
dot clock, the MMC3 clocked at FCEUX's dots, the DMC stalls, sprite 0 as FCEUX's old PPU draws it, the
open bus) was taken as it is.

- `sync.ts --off 0 --at240` over the whole movie (2026-11-22, `runs/sync.txt`): 231 of 36 284 frames
  differ, each by one cell, and never two frames in a row: the next frame agrees again. The cells are the
  game's scratch bytes (`$19-$2F`, 150 times), `$A2` (13: the bank-select shadow the bank switch
  `$FF1B` writes), `$06D8` (8: the bank switch's busy flag), `$30`/`$3B` (6 each) and, once or a few
  times, object slots' work bytes (`$03E1-$03E8`, `$0490-$05FA`, …). So the area changes of §2 fall on
  the same frames.
- So `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f, and every later experiment,
  still and clip starts from a frame of the run.
