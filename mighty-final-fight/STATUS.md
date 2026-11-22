# Mighty Final Fight (USA) — what is known, and the experiment behind each claim

Cartridge: `Mighty Final Fight (USA)`, Capcom 1993, mapper 4 (MMC3), 128 KB PRG, 128 KB CHR-ROM, read
in place from `~/roms/dendy/nes` (`src/rom.ts`, `MFF_ROM=` to change it; never copied here). The
speedrun is Xipo's TAS, TASVideos publication 3538M (Guy, 8:06.15, FCEUX 2.2.3, 29 217 frames, 80 798
rerecords): the five rounds, no damage taken. It is used only for where a player goes.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Mighty Final Fight (USA).nes`: 262 160 bytes, NES 2.0 header
  `4E 45 53 1A 08 10 40 08 00 00 00 00 00 00 00 01` (mapper 4, 8 × 16 KB PRG, 16 × 8 KB CHR,
  horizontal mirroring bit 0, default expansion device 1 = standard pads). SHA-1 of the file
  `d64f112d29fad63a0f4f5aca4473f60e9d1bd5a3`, MD5 `a8ad5d885a3e4e70ac083f4589374df8`; of PRG+CHR:
  SHA-1 `cc5bac121d94b23d7581f4f443dd42f6cfe8eb67`, MD5 `be4670792b17c74eecf3a0e7f37ecfe2`.
- **The TAS is this cartridge's.** The movie's `romChecksum` (`base64:vkZweSsXx07s86Dn837P4g==`, the MD5
  FCEUX took of the PRG+CHR it ran) is `be4670792b17c74eecf3a0e7f37ecfe2`: the same. TASVideos lists the
  game version as `Mighty Final Fight (U) [!]`.
- FCEUX gets the same PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 40 00` and zeros),
  written outside every repo as `~/roms/tas/Mighty Final Fight (USA) (iNES).nes` (SHA-1 of the file
  `1bb410bc457694fe3109791b6be8f75bf157b8c8`, MD5 `1355eccce09d3e9554ff9120387f64b0`; the library's file
  is not changed).

### The movie

`fceux/xipov3-mightyfinalfight.fm2` (the zip's own name, FM2 version 3, `emuVersion 22020`, `NewPPU 0`,
`fourscore 0`, ports 0 and 1 pads), 29 217 frames. No row has a command (no reset: frame 1 is the
power-on). Pad 2 is never pressed. The author: Xipo (his third version; it obsoletes publication 1062M,
9:06.62, with Haggar), published 2017-10-26.

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 29 217 frames in about a
minute; the last `f` line is 29 217; 12 frames lagged — the game runs at 60 Hz. The capture is 41 MB
(`fceux/movie_capture.play.txt`, gitignored).

- **The round is `$61` (0-4), its part `$60` (0-2), and `$67` counts the parts of the whole game
  (0-14)** (`src/experiments/rare-cells.ts`: the cells that change seldom; `src/experiments/capture-areas.ts`:
  on the capture, `$67` steps once on each of the 14 frames below and `$61`/`$60` step with it, `$67` =
  `$61` × 3 + `$60` on every frame of play). The status bar's `RD n` is `$61` + 1 on the stills
  (`src/experiments/run-stills.ts`: `runs/stills/`).

  | `$67` | from movie frame | round | part | the stills |
  | --- | --- | --- | --- | --- |
  | 0 | 6 (title) | 1 | 1 | a street of shops, MOTEL, a café |
  | 1 | 2 549 | 1 | 2 | a street by a cinema (MOVIE NOW OPEN), barrels |
  | 2 | 4 104 | 1 | 3 | a warehouse of crates, the boss; ROUND 1 CLEAR |
  | 3 | 5 342 | 2 | 1 | a purple park at night |
  | 4 | 7 147 | 2 | 2 | a car park by the river |
  | 5 | 9 641 | 2 | 3 | the riverside, a green lawn; BONUS STAGE (the car) |
  | 6 | 12 624 | 3 | 1 | a fence under trees, holes in the pavement |
  | 7 | 14 254 | 3 | 2 | a hall of red curtains |
  | 8 | 16 241 | 3 | 3 | a wrestling ring, the boss |
  | 9 | 17 143 | 4 | 1 | a factory of crates (C-51) |
  | 10 | 18 838 | 4 | 2 | a dark lift going down (B1) |
  | 11 | 19 810 | 4 | 3 | a Chinese restaurant |
  | 12 | 23 547 | 5 | 1 | a ship's side, then a deck with a pool |
  | 13 | 25 789 | 5 | 2 | a golden door, a hall of windows |
  | 14 | 28 227 | 5 | 3 | the glass hall over the city, the last boss |

## 3. The run in step on the headless NES (`src/run.ts`, `src/sync.ts`, `src/machine.ts`)

Double Dragon III's `src/machine.ts` (MMC3, FCEUX's power-on and dot clock, from TMNT III and Bad Dudes)
plays the movie here unchanged: `sync.ts --off 0 --at240` compares every RAM cell but `$00-$0F` and the
stack page at line 240 of every frame with the capture: **0 of 29 215 frames differ**. No seed had to
be put in. From here `new Run(); run.to(f)` is the machine as FCEUX had it after movie frame f.

## Debt

