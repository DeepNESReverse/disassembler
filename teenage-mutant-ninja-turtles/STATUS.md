# Teenage Mutant Ninja Turtles (USA) — what is known, and the experiment behind each claim

Cartridge: `Teenage Mutant Ninja Turtles (USA)`, mapper 1 (MMC1, SxROM), 128 KB PRG (8 × 16 KB, the last
fixed at `$C000`), 128 KB CHR (32 × 4 KB), read in place from `~/roms/dendy/nes` (`src/rom.ts`,
`TMNT_ROM=` to change it; never copied here). The speedrun is adelikat's TAS, TASVideos publication
1594M (16:26.89, FCEUX 2.1.4a, 26 157 rerecords): `fceux/adelikat-teenage-mutant-ninja-turtles.fm2`,
59 311 frames, one pad, no four score, no reset in the movie. It is used only for where a player goes.

## 1. The cartridge and the TAS

- Our `~/roms/dendy/nes` file: SHA-1 `71bab66d5c63b12c1e2b8e7cfebfa4b88256929c`, MD5
  `1ae34bcb5f9db9de417a9df5072f4620`; a NES 2.0 header `4E 45 53 1A 08 10 10 08 00 … 01` (mapper 1,
  8 × 16 KB PRG, 16 × 8 KB CHR).
- PRG+CHR (past the header): SHA-1 `b239c2d48e84ca676dee4461d4d6a1f77f34255d`, MD5
  `2dddc2cae0a7fe890235aef72a9a86ae`.
- TASVideos lists the game's ROM as `Teenage Mutant Ninja Turtles (U) [!].nes`, SHA-1
  `89ADF2D9E453FC7FC491F968495C80C0C4A568D5`: that is our PRG+CHR behind a plain iNES 1 header
  (`4E 45 53 1A 08 10 10 00` and zeros). FCEUX gets such a copy, written outside every repo as
  `~/roms/tas/Teenage Mutant Ninja Turtles (USA) (iNES).nes` (SHA-1 `89adf2d9…`, the same).
- **Which TAS.** The current publication is DreamYao's 4543M (15:36.19, BizHawk 2.6.1, NesHawk, a
  `.bk2`; it obsoletes 4074M, which obsoleted 1594M). Converted to `.fm2` (`src/bk2-to-fm2.ts`, with
  `LEAD=1` and `LEAD=0`) and played in FCEUX by `capture.sh`, it does not sync either way: with one
  lead frame the turtles are caught one after another in area 1 and the run sits on the information
  screen from frame ~15 000 to its end (`$48`, the area, stays 0 all 56 265 frames); with none,
  likewise. The game's random numbers come from the main loop's spin (`$45`, §3), which counts CPU
  cycles between NMIs, and NesHawk's and FCEUX's cycles differ. So the run here is the last FCEUX
  publication, adelikat's 1594M (`fceux/adelikat-…fm2`, downloaded from
  `https://tasvideos.org/1594M?handler=Download`). Its header has no ROM checksum (zeros).

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 59 311 frames captured
in about a minute, the last `f` line is 59 311. The capture is `fceux/movie_capture.play.txt`
(gitignored).

The area `$48` and the map cells `$5C` (0 the overhead map, 1 a side-view interior) and `$5D` (which
interior, or on the overhead map which area) step through the whole game in the capture (Python over
the `r` lines, as in §1's check):

```
5552:48=1  18971:48=2  30553:48=3  47580:48=4  51396:48=5
```

— areas 1-6, every overhead map and the interiors the run enters (`$5D` up to `$11` in area 4, up to
3 in area 6, the Technodrome). The movie ends in area 6.

## 3. The run on the headless NES in step with FCEUX

**Result** (2026-11-22). `src/sync.ts --off 0 --at240` with `IGNORE=45,200-2ff` (the main loop's
random spin, read at a slightly different instant of the frame end, and the sprite page): **279 of
59 309 frames differ**: one cell on frame 21 266 (`$0017`), two on 55 791 (`$0032`, `$00F7`), and the
rest from frame 58 999 on (`$0635`, then a few object cells from 59 043), in the last fight, 300 frames
before the movie's end (debt).

Three fixes made it so, all in `src/machine.ts` (Battletoads & Double Dragon's machine, with FCEUX's
power-on, dot clock, DMC stalls and sprite-0 dot, copied as it was):

- **The game does all its work in the NMI.** The main loop (`$C395-$C3A0`) only spins `$45`
  (`INC $45; CLC; LDA $45; ADC $1E; EOR $1E; STA $45; JMP`) until the NMI, which runs the frame when
  `$1F` is 0 and only the sound and the bank's restore when the last frame's work is still running
  (`$1F` ≠ 0: a lag frame, nested in the NMI before it). So where an NMI lands inside unfinished work
  decides the game, to the instruction: on frame 3 587 it landed inside a bank switch (`$CEA7`, five
  writes to `$FFFF`, guarded by `$F0`) — FCEUX after `ASL $F0`, this NES a cycle earlier before it —
  and the NMI's bank restore ran in one and not the other.
- **Y scroll past 239** (`loopyY`): the game sets the Y scroll to `$FC` on the screen before an
  interior (movie frame 701) and keeps the play field's tiles four lines below the HUD this way. The
  console then draws 4 lines from rows 30-31 and goes on from row 0 of the same nametable (a coarse
  Y of 31 wraps with no nametable flip). xrom-libs' PPU keeps the vertical place as a row 0-479 and
  clamps coarse Y 30-31 to 29, so it went on in the other nametable: the background under sprite 0
  was blank on line 194, the game's sprite-0 wait (`$8029`, bank 0) never ended and every other frame
  lagged. The machine now keeps the vertical place as the loopy `v` does (`src/machine.ts`).
- **The flags clear when FCEUX clears them** (`clearAt`): FCEUX clears the vblank and sprite-0 flags 20
  lines after it set the vblank flag, between two `X6502_Run` slices; this NES cleared them at line
  261's start, a dot and `flagLead` earlier. The game waits at `$800B` (bank 0) for sprite 0's flag to
  go at the frame's start; on movie frame 2 161 the loop left a pass early here, and from then the
  main loop's phase (where the NMI lands in the spin) differed from FCEUX's.

How they were found: `src/experiments/trace-compare.ts` / `trace-segments.ts` (the spin `$C395-$C3A0`
skipped) against `CAPTURE_TRACE=` captures, and `frame-ends.ts` against a `CAPTURE_TIMING=1` capture
(`fceux/timing`): after the third fix, frames 1-3 590 end on FCEUX's instruction with the offset 27 280
(or 27 275-27 278 where FCEUX's frame ended inside an instruction), none parted.

Pictures of the run: `src/experiments/stills-at.ts <frame …>` → `runs/stills/`.

## 4. Where a map lies in the cartridge (`src/level.ts`)

The loader at `$D34B` (bank 1 at `$8000`, `JSR $CEA7` with 1) sets a map from `$48` (the area, 0-5),
`$5C` and `$5D`. Found by `src/who-writes.ts` on `$4B-$61` at the frame the run enters a sewer (675)
and `src/vram-origins.ts` / `src/who-reads.ts` on overhead frames.

| | overhead map (`$5C` = 0, `$D425`) | interior (`$5C` = 1, `$D367`) |
| --- | --- | --- |
| tile set index | `$5D` (= the area) | `$48`; area 5: 6 + `$5D`; area 4's interior `$11`: `$0C` |
| `$4B` blocks' tiles (16 a block, 4 × 4 by rows) | bank 1 `$8001[i]` | bank 1 `$8015[set]` |
| `$4D` blocks' attribute bytes (one a block) | bank 1 `$800B[i]` | bank 1 `$8033[set]` |
| `$60` screens | bank 1 `$8051[i]` (all `$8069`) | bank 1 `$805D[$48]` |
| `$49` the grid: width, height, screens by rows | fixed `$F4AA[i]` | fixed `$F49E[$48]` → `[$5D]` |
| blocks read in bank | 4 (`$DD89[0]`) | 3 (`$DD89[1]`) |
| a screen | 8 × 8 blocks, 64 bytes, 256 × 256 | 8 × 6 blocks, 48 bytes, 256 × 192 |
| background CHR (`$28`, PPU `$1000`) | fixed `$D5C8[$5D]` | fixed `$D5CE[$48]` → byte `2·$5D` |
| sprite CHR (`$27`, PPU `$0000`) | `$10` | the next byte (also `$0604`) |
| palette | `$F718(fixed $D636[$5D])` | `$F718($D63B[$48] → [$5D])`, then `$F72E($F76C[$0604])` if < `$80` |

- A screen's size: `$DFDB` multiplies the screen number by 64 on the overhead map and by 48 inside,
  and `$DF23` cuts the y into `$C0` pages inside and leaves it whole outside. The nametables hold the
  world modulo 240 either way (`$DEFC`).
- The palettes: `$F718(n)` fills `$059F-$05BE` from the list at `$F796[n]` up to a `$FE`, every
  fourth entry being the universal colour `$2C` without a byte; `$F72E(n)` does the same from
  `$FA36[n]`, its first byte the start.
- Five overhead maps (areas 1-5: 2 × 2, 2 × 1, 5 × 5, 4 × 4, 3 × 3 screens) and 46 interiors (areas
  1-6: 6, 2, 7, 18, 9, 4; the count is the distance to the next area's list at `$F49E`). Area 6, the
  Technodrome, has no overhead map. Area 2's interior 1 is the dam (9 × 3 screens).

`src/render.ts` draws them all to `out/levels/<id>.png` (`top-<area>`, `in-<area>-<n>`).

## 5. The maps against the game (`src/check.ts`, `src/camera.ts`)

`src/check.ts 2` (every second frame of the run, 2026-11-22): in play (`$34` = 6, the map's
background CHR in `$28`), each field line (8-191) whose world row starts a tile is looked up in the
nametable the PPU drew it from (machine.ts lineX/lineY), at two points near each tile's corners, and
compared with the decoded map at the world place (camera.ts: `$4F/$50` x, `$51/$52` y, the line - 4,
moved by however far the drawn scroll is from the camera — the NMI writes the scroll before the
frame's work moves the camera). Result per map the run shows:

```
top-1    501 frames,   5 differ,  2 732 of   340 115 tiles   in-1-1  550 frames, 0 differ
in-1-3   428 frames,   0 differ                              in-1-5 1110 frames, 0 differ
top-2    305 frames,   0 differ                              in-2-0 1435 frames, 3 differ, 46 tiles
in-2-1  3139 frames,  13 differ,  6 298 of 2 089 050 tiles   (the dam)
top-3   2224 frames,   6 differ,     77 tiles                in-3-0  696 frames, 4 differ
in-3-5  1012 frames,   0 differ                              in-3-6 1746 frames, 221 differ (row 60)
top-4   1313 frames,   9 differ,     86 tiles                in-4-1 … in-4-16: 0 differ (8 maps)
in-4-17 1337 frames, 879 differ (one 4 × 2-tile spot)        top-5   111 frames, 50 differ (one spot)
in-5-2   432 frames,   0 differ                              in-6-0 1253 frames, 62 differ
in-6-1   916 frames,   6 differ                              in-6-2, in-6-3: 0 differ
```

- The frames that differ whole are the ones where the screen is being built anew (the fill
  routines `$C9E5`/`$C9C8` write those tiles: the area's first frames, a fade).
- Row 60 of area 3's interior 6, a 4 × 2-tile spot of area 4's interior `$11` and of area 5's overhead
  map, column 69 of area 6's interior 0: tiles the game rewrites as the run goes (`CA94`, the buffer's
  writer, or `$C2F7`), all inside one spot each: things in the background that change (debt: which).
- Area 4's interior 0 uses tile set 0 (the sewers' of area 1): `$D375` takes `$5D` itself when it is
  0. With set 3 every frame differed; with set 0, as above.
- Area 5's room 6 is the fight with the Technodrome: its background is drawn by code (`$C9E5` rows of
  tiles), not from map data (its set, 12, is area 4's boss room's). The page shows a frame of the run
  there (`src/code-drawn.ts`, frame 49 800, background only) and the check leaves it out.
- The information screen and the scenes between (Shredder on the TV, April) come with `$34` still 6
  and the map cells kept: their background CHR (`$28`) is another bank; the check leaves them out.

## 6. The maps' page (`src/maps.ts`, `src/take-pack.ts`, `src/play/`)

The page's levels (`src/maps.ts` → out/levels/maps.json), in the game's order: areas 1, 2, the dam,
3, 4, 5 and 6. Each level is the area's overhead map at the top and its interiors under it on
shelves (pieces of one picture), with the passages between them (§7) as a layer: a ring where the
hero goes through, a line to the dot where he comes out. The dam (area 2's interior 1, 9 × 3 screens,
the longest map of the game) is a level of its own; area 6 (the Technodrome) has only interiors.

`src/take-pack.ts` packs the run for the page from this NES's replay: per frame the page level, the
field's place on it (the map's piece + the world place of line 4), the PPU's state, the CHR banks by
line, the sprite page, the palette, the nametables and the sound chip's writes; the turtle's path (the
camera + x `$0480`, y `$0460` - 4). The field the page shows is lines 4-195 (256 × 192): above it four
lines of attribute rows (the scroll's y is the camera's - 4), below it the status bar after sprite
0's split on line 194. Local page: `node --experimental-strip-types src/play/server.ts` (port 4364,
launch.json `maps-teenage-mutant-ninja-turtles`).

## 7. The passages (`level.ts passages`, `src/experiments/passages.ts`, `passages-run.ts`)

The handler at `$E68B` takes the current map's list — `$E838`: the table at `$E84F` (fixed bank),
entry `$48` inside or entry 6 on the overhead map, then the word `$5D` — of 11-byte records, ended by
`$FF`: the place (`$7F`, the map's grid cell; x, y in the cell, within `$20` of the hero, `$28` in
area 6), then the new `$5C`, `$5D`, the hero's x and y on the screen (`$0480`, `$0460`: the sprite
drawer `$C0C3` takes y from `$0460,X` and x from `$0480,X`) and the camera (`$50:$4F`, `$52:$51`).

- 135 records over the 52 maps (`passages.ts`). Area 4's interior 16 has no `$FF`: its two records
  run into area 5's table at `$EDCF` (the decoder stops at the next table). The dam's word points
  outside the fixed bank: it has no passages (it is left by finishing it).
- Against the run (`passages-run.ts`, the FCEUX capture): **34 of the 38 changes of map** are a record
  of the map left, leading to the map entered, with the camera and the hero two frames on exactly as
  the record has them. The other four: frames 148 and 151 (`$5C` flickers to 1 and back as the game
  starts, no passage); frame 20 730 (area 3's interior 0 back to the overhead map: the record's camera,
  the hero 8 px on, he walked on in the two frames); frame 48 728 (area 5's interior 2 to 6: the
  record leads to 5, and `$E747` makes it 6 when `$5D` equals `$55` — the sewer that leads to the
  Technodrome).
