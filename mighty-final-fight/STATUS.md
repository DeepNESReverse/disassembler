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

## 4. Where a part lies in the cartridge (`src/level.ts`, `src/render.ts` → `out/levels/part-<nn>.png`)

Found by following the nametable writes back to the ROM (`src/vram-origins.ts`, `src/who-writes.ts`): the
NMI copies a column list from `$0780` (`$C201`, PPUCTRL's +32 step); the column is built at
`$E4DF`-`$E6AA` in the fixed bank from tables in the round's bank (`taint.ts`: the tiles come from PRG
`$03B00-$03EFF` in round 1). `src/level.ts`'s header has each step with its address; in short:

- **The camera** is `$2D:$FC` (`src/experiments/wrap-cells.ts fc`: `$2D` steps up on each of the 35
  frames `$FC` wraps; `src/experiments/cell-trace.ts`: `$FC` is copied to `$7D` for the NMI's `$2005`).
- **The round's bank** at `$A000`: `$C1F8 + round` = 1, 5, 7, 9, 13 (`$C1DF`, `$22` = the round).
- **A part's header**, 48 bytes at `$AE60 + 48 × part`: bytes 0-7 the screens left to right, byte 8 =
  flags `$20` | the last screen's index (`$2C`: the camera stops there), bytes 24-25 the background's
  two 2 KB CHR banks (`$E8/$E9`: `src/experiments/part-ranges.ts` shows those cells take the header's
  values in each part), bytes 28-43 the background palette.
- **A screen** is 5 × 8 blocks of 32 × 32 px at `$AF00 + 64 × screen`; **a block** four metatiles at
  `$B700 + 4 × block`; **a metatile** four tiles from `$BB00/$BC00/$BD00/$BE00 + metatile` and a palette
  quarter from `$BF00 + metatile`.
- **The playfield** is nametable rows 4-23 (screen lines 32-191) under a 32-px status bar, with 48 px of
  status bar below. The column's first tile is then set to 0 (`$E5F6`): the blocks' top tile row is
  never drawn (`drawnTile`).
- The 15 parts (`src/render.ts`): 4, 4, 2 / 4, 5, 2 / 4, 4, 1 / 4, 1, 3 / 4, 4, 3 screens.
- **Palettes** (`src/experiments/part-palettes.ts`, header against the PPU on a frame of each part): the
  same in 7 parts; in 7 one colour differs (a colour the game cycles: round 1-1's sign `$15`/`$05`);
  round 1-3's header palette is all `$0F` — the warehouse's is put in by other code (PRG `$02E00`,
  `PAL=1 src/vram-origins.ts 4104 4300`). The maps are drawn with the PPU's palette on a frame of each
  part (`render.ts LOOK`).
- **A new part is built a column a frame while the background palette is all black**
  (`src/experiments/transition.ts 2540 2640`: 18-ish nametable cells a frame from 2 549 to 2 581, the
  palette `$0F` until 2 588), and the round's card (the map of Metro City, `$98` = `$FF`) is a picture
  of its own (bank 4's tiles, `$C241`).
- **Round 2-2 has a band scrolled apart**: the IRQ at line 109 starts the street at the camera's x;
  the river and the skyline above it stand at x = 0 (`src/experiments/line-scroll.ts 8180`:
  the lines' x at frame 8 180 are 0 down to line 108, 203 from 109). That band shows the same ring of
  columns as the street.

### The maps against the game (`src/check.ts 10`, `TAG=1`)

On every 10th frame of play from 480 to 29 216, every field line sampled at two points of every tile and
the nametable's tile and attribute quarter compared with the map's (a band's lines through the ring of
columns under the camera): **33.4 million points; 0 quarters differ; 10 176 tiles differ, all of them
from bank 0's scene patches** (TAG: PRG `$01800-$019FF`). 4 594 more at the camera's edges (the column
just uncovered, written a frame after it shows).

The scene patches (`$987A`, bank 0): patch Y's nametable list at `$989A/$989E + Y` (`$98A2`, `$98DA`,
`$9918`, `$9927`) is copied into the NMI's buffer. `src/experiments/scene-patches.ts` lists the run's
calls: patch 0 on frame 2 609 (round 1-2, camera 0: the door at the left of the cinema street), patches 1
and 2 on 4 031 and 4 033 (round 1-2's end, camera 768), patch 3 on 16 223 (round 3-2's end, camera 768).
The maps show the cartridge's map without them.

## 5. The page's maps (`src/seen.ts`, `src/maps.ts`, `src/take-pack.ts`, `src/play/`)

- **One map a round** (`src/maps.ts`), its three parts left to right with a 16-px gap, named after the
  round card's map of Metro City (its dot on SLUM, RIVERSIDE, OLD TOWN, FACTORY, BAYAREA for rounds 1-5:
  `src/experiments/run-stills.ts 380 5400 12700 17200 23600`).
- **What the run shows** (`src/seen.ts`): the camera passes over every column of every part; only each
  part's first tile column is never shown, under the 8 px PPUMASK hides. The maps draw it dimmed.
- **The run on the page** (`src/take-pack.ts` → `out/levels/take.bin.gz`): per frame the PPU's state as
  Double Dragon III's pack has it, the field's place (screen line 32 at the camera on the part's piece);
  shown while `camera.ts inField` (rendering on, the field's lines at their rows, the palette not all
  black, no round card): 27 127 of 29 217 frames.
- **The hero's path**: x `$0380:$0360` (slot 0's x, `src/experiments/cell-trace.ts 600 1100 fc 2d 360
  380`: the hero stands at camera + 128 while the camera follows), y the ground line `$36` + 16. `$03C0` is
  the hero's y and climbs in a jump; `$36` keeps the ground (`src/experiments/ground-cell.ts 690 720`: the
  cells equal to `$03C0` before the jump at 691 that keep it to 720 are `$36`, `$A6`, `$056C/D`; `$36`
  follows the hero's y on the ground through round 1, `cell-trace.ts 600 3000 3c0 36`). The feet are 16-17
  px under it on standing frames (`src/experiments/feet-fit.ts`: the lowest sprite line near the hero; the
  other values are frames where an enemy stands near).
- `src/play/server.ts` serves the page on port 4383 (`launch.json` "maps-mighty-final-fight").

## Debt

