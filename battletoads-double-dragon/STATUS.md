# Battletoads & Double Dragon (USA) — what is known, and the experiment behind each claim

Cartridge: `Battletoads-Double Dragon (USA)`, mapper 7 (AxROM), 256 KB PRG, 8 KB CHR-RAM, read in place
from `~/roms/dendy/nes` (`src/rom.ts`, `BTDD_ROM=` to change it; never copied here). The speedrun is
Lobsterzelda and feos's two-player TAS, TASVideos publication 4323M ("2 Players", 16:27.557, FCEUX
2.2.3, 59 351 frames, 126 405 rerecords; it obsoletes feos's 1810M): the whole game, levels 1-7, the
Dark Queen beaten. It is used only for where a player goes.

The workshop's Battletoads (USA) is the same studio's (Rare) and its engine is taken apart in the
workshop (`rom_disassembly.asm`, `docs/en/RAM_MAP.md`); the music driver of this cartridge was found
there to be Battletoads' in a later build (`docs/en/BTDD_MUSIC.md`). Both are leads only: every claim
below is proved on this cartridge.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: 262 160 bytes, SHA-1 `0218a66c6ee9887ec9115213a2f5b64055d79599`, MD5
  `1acb08be36de509b4a0d2337fd0de56d`; a NES 2.0 header `4E 45 53 1A 10 00 70 08 20 00 00 07 00 00 00 01`:
  mapper 7 submapper 2 (AxROM), 16 × 16 KB PRG, no CHR-ROM, 8 KB CHR-RAM (byte 11 = 7: 64 << 7), default
  expansion device 1 = standard pads. The mirroring bit is 0; AxROM picks the one-screen page itself.
- PRG+CHR (past the header): SHA-1 `a14563325b0f33c358142e7363d31614722fddb1`, MD5
  `728a4c80306dd3debb8ba90868376255`.
- AxROM switches the whole 32 KB at `$8000`: eight banks. Every bank ends with the same reset vector
  `$FFF2`; the NMI is `$FDE0` in bank 0 and `$FF98` in banks 1-7.
- TASVideos lists the ROM as `Battletoads & Double Dragon - The Ultimate Team (U) [!]`, SHA-1
  `61832d0f955cff169ff059bd557be4f522b15b7c`, MD5 `35933222cf8658f7c6679fc7de630aaa`. The movie's
  `romChecksum` (`base64:copMgDBt0967i6kIaDdiVQ==`, the MD5 FCEUX took of the PRG+CHR it ran) is
  `728a4c80306dd3debb8ba90868376255`: ours.
- FCEUX gets a copy with a plain iNES 1 header (`4E 45 53 1A 10 00 70 00` and zeros), written outside
  every repo as `~/roms/tas/Battletoads-Double Dragon (USA) (iNES).nes`. Its SHA-1 and MD5 are exactly
  TASVideos' (above): the `[!]` dump is this file.

### The movie

`fceux/lobsterzelda-feos-battletoads-double-dragon.fm2` (the zip's
`lobsterzelda,feos-battletoadsanddoubledragonut-nes-2p.fm2`, FM2 version 3, `emuVersion 22020`,
`NewPPU 0`, `fourscore 0`, ports 0 and 1 pads), 59 351 frames, no reset or power command after the
start. Both pads play: pad 2 is pressed on 31 185 rows.

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 59 351 frames in about two
minutes; the last `f` line is 59 351, 5 560 frames lagged. The capture is 119 MB
(`fceux/movie_capture.play.txt`, gitignored).

- **The area cell is `$0015`** (`src/experiments/capture-areas.ts`, found among the cells that change
  seldom, `src/experiments/capture-rare-cells.ts`): 0 between levels, 1-`$0E` in play. Over the run:

  | movie frames | `$0015` | what the stills show (`src/experiments/run-stills.ts`, `runs/stills/`) |
  | --- | --- | --- |
  | 814-7 297 | 4, 5 (5 462) | level 1: the hull of a spaceship, the level card "LEV 1" |
  | 7 348-19 180 | 8, 9 (9 338), `$0A` (12 334) | level 2: corridors, grey, then red and magenta |
  | 19 232-35 689 | 1, 2 (23 820), 3 (29 479) | level 3: pink diamond walls, a climb up a shaft |
  | 35 741-42 804 | 6, 7 (40 483) | level 4: a flight in space beside a big ship |
  | 42 857-53 270 | `$0B`, `$0C` (47 839) | level 5: a blue cylinder, the card "LEVEL 5-1" |
  | 53 323-56 909 | `$0D` | level 6: red brick, the card "LEVEL 6-1" |
  | 56 962-59 351 | `$0E` | level 7: orange and purple, the Dark Queen at the end |

  So the area numbers are not in the game's order: level 3's areas are 1-3. `$0010` steps with the
  game's mode (3 on the title, 0/1/5 around a level's start).
- The movie's last frames are the Dark Queen's fight (stills 59 000, 59 350).

## 3. The run in step on the headless NES (`src/run.ts`, `src/sync.ts`, `src/machine.ts`)

TMNT II's `src/machine.ts` (TMNT III's FCEUX power-on, dot clock, DMC stalls, the second pad) was the
start; four more things of FCEUX's had to be made here, each found with a trace of FCEUX's own
instructions (`CAPTURE_TRACE`, `src/experiments/trace-compare.ts`) beside this NES's.

- **The main loop spins a random number until the NMI** (`$8600`-`$8637`, bank 0: `$2C-$2F`,
  `src/dis.ts 5f0:85f0:50`), so every cycle shows. With FCEUX's boot trace (frames 1-8) every
  instruction agrees, here − FCEUX 27 280 cycles from the reset on, as on TMNT II and III.
- **Sprite 0.** The game waits for the sprite-0 flag (`BIT $2002 / BVC`) at `$9401`, `$94AB`, `$97D8`
  (bank 6) and `$8190` (bank 0) to split the status bar from the field. xrom-libs' NES raises it at
  the start of the hit line; FCEUX's old PPU (`ppu.cpp`) as it draws the hit's pixel: the background is
  drawn a tile at a time as far as the CPU has got (`RefreshLine(lastpixel)`, 3 pixels a cycle from
  `ResetRL`, 16 before the line's 256), and `CheckSpriteHit` takes the first x from sprite 0's x where
  the sprite's row and the drawn background are both opaque, x < lastpixel − 16, x < 255; tile k is
  screen pixels 8(k−2)…, one tile sooner while sprite 0's own x is due; the background's left 8 pixels
  are clear when it is clipped, the sprite's clip is not looked at. `Machine.sprite0HitDot` is that
  model; a `$2002` read sees the flag once its instruction's end (FCEUX adds the base cycles before
  running it) passes the dot. A hit early in a line is armed from the end of the line before (an
  instruction that starts there ends in it). The windows FCEUX's traces give
  (`src/experiments/sprite0-windows.ts`): sprite 0 at x 209 on line 87, frames 658-669, flag between
  dots 210 and 213; at x 0 on line 128, frames 694-700, between 0.5 and 2; at x 4 (clipped) on line 51,
  frame 7 303, between 10.5 and 31.5. One offset fits them all: FCEUX's `DoLine` starts at this NES's
  dot 1 (`sprite0Dot`).
- **The open bus.** On movie frame 6 800 an object's script is read through a pointer into `$60xx`
  (`$D762`, bank 3): AxROM has nothing there, and FCEUX answers with the last byte on the bus (its
  `X.DB`, here the pointer's high byte `$60`); xrom-libs' NES with 0. `Machine.openBus`.
- **The pads at line 240.** FCEUX's frame (and its next pad) starts at its line 240; the game reads
  the pads in its main loop, and on movie frame 7 302 it read them between lines 240 and 241, where
  this NES still held the frame before's. `run.ts` and `sync.ts` change the pads at line 240.
- **The vertical step after a `$2006` write.** The game sets the PPU address `$0060` on line 14 or 15
  of every frame of play to start the field under the status bar. FCEUX steps the address a row at
  the line's end (`Fixit1`, at lastpixel 268, about this NES's dot 253, if rendering is on then), so
  the field starts a row lower than on xrom-libs' PPU; with the background turned on after that point
  (frame 828, `$2001` at dot 281) there is no step. On movie frame 42 209 the sprite-0 wait on line 30
  (sprite 0 at x 254) found the background there a row early in FCEUX
  (`src/experiments/bg-opaque-lines.ts`, `ppu-writes.ts`). `Machine.fixY`.

The result (`sync.ts --off 0 --at240`, every RAM cell but `$00-$0F` and the stack, compared as line 240
starts, where FCEUX's frame ends; `runs/sync-at240*.txt`):

- all cells: 1 036 frames of 59 349 differ, nearly all by the random number `$2C-$2F` (the snapshot
  falls inside a turn of the loop);
- `$2C-$2F` left out: 93 frames;
- also the NMI's register savers `$7B-$7D` and a sample player's cells `$4D-$54` (a CPU-timed loop,
  `$8B21`, bank 3) left out: **16 frames**, one cell each (`$1F` ±1, a sprite byte, `$13`, `$47`, `$4A`,
  `$93`, `$97`, `$98`, `$1B`, `$1C`), and the next frame agrees again. Every area change of §2 falls
  on the same frame.

`new Run(); run.to(f)` is the game as FCEUX had it after movie frame f; `runAt(f)` (`src/state-cache.ts`)
the same from a state kept in `runs/states/`.

## 4. Where a level lies in the cartridge (`src/level.ts`)

Found by following the nametable writes back (`src/vram-origins.ts`, `src/who-writes.ts`,
`src/experiments/who-reads-range.ts`, `map-reads.ts`, `src/dis.ts`). The engine is Battletoads': the
same column builder, map, block and attribute tables, with other addresses.

| Cell / address | What |
| --- | --- |
| `$0015` | the area, 1-`$0E` (§2) |
| `$0010` | the map: level 1 is 3, level 2 5, level 3 2, level 4 4, level 5 8, level 6 9, level 7 6 |
| `$8E:$8D`, `$90:$8F` | the camera x and y (signed; `src/experiments/camera-cells.ts`, `camera-print.ts`) |
| `$BE` | blocks a map row (the area record's fifth byte) |
| `$EA` | 1-3 on level 5's three rooms: the builder then reads map `$EA` + 9 |
| `$0100-$0160` | the column buffer the NMI pops (`PLA / STA $2007`, bank 5 `$812A`-`$81A7`) |

- **The column builder** (bank 5, `$A000`-`$A12A`) pushes a column of 32-px blocks onto the stack page:
  the block number from the map `($21),Y` (`$A0DF`), its 16 tiles at `$BC:$BD` + 16 × block (4 × 4,
  row by row), its attribute byte at `$BA:$BB` + block (a PPU attribute byte: the four 16-px quarters).
- **The map pointer** (`$A305`): `$A4D5/$A4E2[$10]` + x / 32 + (y / 32 − 1) × `$BE` (a row above the
  map is the bytes before it). The tables (bank 5, 13 entries each): the map `$A4D5/$A4E2`, the tiles
  `$A4A1/$A4AE`, the attributes `$A4BB/$A4C8`. In each level the tiles follow the map, so the map's
  rows are (tiles − map) / `$BE`: level 1 72 × 9 blocks, level 2 64 × 6, level 3 8 × 232, level 5
  144 × 8, level 6 32 × 7, level 7 16 × 5.
- **Level 4's map is in RAM** (`$0600`, the map pointer's entry for map 4): the game builds it (the
  big ship comes into it as the flight goes on); `check.ts` reads it off the RAM on each frame.
- **Level 3 is paged** (`$AFAC`, `$9EE0`, map 2 only): the world is 256 × 256 pages, page (x >> 8,
  (y + 32) >> 8), each mod 16, is the map's page `$F0F5[16 py + px]` (bank 5), 8 blocks across and 8
  rows, at map index 64 × page. So the 8-wide map is a staircase 11 008 × 6 600 px: right, down a
  shaft, right, … (`level.ts storageIndex`).
- **Level 2's walls are picked** column by column from pieces of its map: in the corridors (areas 8
  and 9) the map x is the camera's + 511 (rows 0-2); in the ride on the speeder bikes (area 10, camera
  x 1 552-27 923) the builder reads 256-px pieces of map x 768-1 784 (rows 3-6) in an order the game
  picks (`src/experiments/bike-columns.ts`: 60 runs, e.g. 768-1 784 then 768-1 272, 1 024-1 784, …).
  The ceiling (its first four tile rows) and the floor (lines 158 on) are bands with a scroll of their
  own (`src/experiments/bands.ts`), from map columns 0-23 (`nt-find.ts`): the floor scrolls apart from
  the walls, the ceiling repeats every 64 px.
- **Level 5's rooms** (`$EA` 1-3) use maps 10-12, one map (`$D5A2`).
- The status bar and the field are on the two one-screen pages of AxROM (the page is switched at the
  sprite-0 split): `Machine.lineNt` keeps each line's.

`src/render.ts` draws a map whole (the first look); the page's maps are `src/maps.ts`' (§6).

## 5. The maps against the game, every 10th frame of the run (`src/check.ts 10`, `runs/check-10.txt`)

On every 10th frame, every field tile of the main band (the lines that share the commonest scroll x,
from the level's first field line to 231) is looked up in the PPU's nametable (the line's page) and
compared with the decoded world, tile and palette, two points per tile near its corners. The place:
the camera + the level's origin (level 1 −1, −1; level 2 511, −14; level 3 −1, −7; level 5-7 −1, −1),
±3 px by the tiles that agree (the frame is drawn with the scroll of the frame before).

| level | frames | with a sample apart | samples same | apart | off the map |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 the hull | 647 | 154 | 1 917 693 | 26 627 | 0 |
| 2 the corridors | 1 178 | 828 | 643 957 | 802 090 | 780 621 |
| 3 the shaft | 1 644 | 1 516 | 4 257 638 | 216 902 | 0 |
| 4 the space flight | 702 | 151 | 1 647 262 | 94 660 | 390 010 |
| 5 the cylinder | 1 031 | 511 | 3 019 131 | 27 735 | 0 |
| 6 the red brick | 356 | 159 | 1 079 564 | 1 964 | 0 |
| 7 the Dark Queen | 238 | 5 | 590 214 | 88 | 132 804 |

- Level 3: the samples apart are mostly the column coming in at the right edge, its attributes not
  written yet (`src/experiments/apart-lines.ts 21000 -1 -7`: only screen x 253).
- Level 2: the walls agree in the corridors (frame 8 000: 1 488 of 1 488 below the ceiling); the
  ceiling, the floor and the ride's walls are not where this check looks for them (§4).
- Level 4: area 6's ship flies about the field while the camera stands; area 7 agrees whole (frames
  41 000 and 42 000: 3 038 of 3 038).
- Not tagged yet (debt): which code writes the other tiles apart (animated pieces, late rewrites).

## 6. The run on the maps (`src/maps.ts`, `src/take-pack.ts`, `src/play/`, port 4344)

- `src/maps.ts` places the field in the level's world on every frame (decoded levels: registered on
  the map as in §5, ±2 px; level 2: the camera's coordinates, areas 9-10 laid after area 8, 785 px on)
  and draws each 8-px cell the first time the field shows it (level 4: the last, as the ship comes
  in), with the CHR-RAM and palette of that frame; a cell the field never shows stays clear. Levels 1,
  3, 5, 6, 7 and 4 take the tile from the decoded map, level 2 from the nametable (gathered). The
  maps: 1 2 240 × 272, 2 28 968 × 200, 3 11 008 × 6 600 (the staircase), 4 544 × 304, 5 4 520 × 216,
  6 1 032 × 200, 7 520 × 208 (`out/levels/<level>.png`, `maps.json`).
- `src/take-pack.ts`: per movie frame the place, PPUCTRL/PPUMASK, the field's first line and page, its
  scroll by lines (the bands), the sprite page, the palette, both nametable pages, the 8 KB of CHR-RAM
  (the game unpacks its tiles itself, so the take carries them), and the sound writes with their owner
  (§7) → `out/levels/take.bin.gz` (47 MB raw, 16 MB packed). 52 084 of 59 351 frames show the field
  on a map; level 5's rooms and frames not on a map (fades, level 4's ship when it does not register)
  leave the window dark.
- The way (`out/levels/tas.json`): each toad's x `$03EF/$03FE` and the y of its feet, depth
  `$040D/$041C` − height `$042B/$043A`, where they fall on the field. Level 3's objects keep other
  coordinates: its way is short (debt).
- The page: the shared maps page (`libs/maps-run`, c155ca6) with `src/play/player.js`, and an
  "objects" layer (§8). `.claude/launch.json` "maps-battletoads-double-dragon".

## 7. The sound: music and effects apart

The driver is Battletoads' (the workshop's `docs/en/BTDD_MUSIC.md`), proved here by its writers
(`src/experiments/apu-writers.ts 2500 3500`): the music writes the chip from `$8ECF`-`$8EEA` (bank 3:
the voices' music registers `$0321+X`, X = 0, 4, 8, `$C`), skipped while `$0311+X` holds an effect
(`$8EC2`); the effects from `$8FA2`-`$8FCD` (`$0331+X`). `$4011` is written by the sample player
`$89AC` (6 416 times in 1 000 frames: the music's drums). Over the run: 934 600 music writes, 47 277
the effects', 2 977 other (the reset's).

## 8. What the levels place (`src/objects.ts`)

- **The slots**: Battletoads' structure one byte on, 15 parallel arrays from `$03C2`: slot s's field f
  is `$03C2 + 15 f + s` — the kind `$03C2`, x `$03EF/$03FE`, depth `$040D/$041C`, height
  `$042B/$043A` (the spawner `$D178`-`$D1B2` writes them in this order). Slots 0 and 1 are the players.
- **The lists** (bank 3): the pointer `$AE:$AF` is `$D330/$D338[$10]` at a level's start and
  `$D0CF/$D0DD[$15]` at an area's (unless `$D0C1[$15]` has bit 7). An entry is 11 bytes: [kind, the
  camera's mark (2), x (2), depth (2), height (2), → `$0584`, → `$04A3`/`$051B`]; it is taken once the
  camera x is at or past the mark (maps 2 and 5: x, y or at once, by the mark's low bits). `$FF`
  jumps, `$FE` is a pause: the spawner stops there until the game steps the pointer past it (after a
  fight).
- **Checked over the run** (`objects.ts`: every entry the spawner takes, at `$D178`, set beside the
  decoded list): **540 of 540** as decoded, 66 kinds; the lists hold 792 entries in all.

## 9. The objects table (`src/objects-table.ts`, `src/kinds.ts` → `out/levels/kinds.json`, `kinds/`)

- **The pictures are the drawer's own**: the metasprite drawer (bank 6, `$8E26`-`$8E8D`) writes the
  sprite page with the slot it draws in `$1B` (`src/experiments/drawer-slot.ts`: every one of its
  sprite x writes on frames 3 000-3 100 and 44 000-44 100 lies by that slot's object). A sprite is the
  slot's `$1B` held when its x was written; per kind and level the fullest look wholly on the field,
  drawn with that frame's CHR-RAM and sprite palette.
- 71 kinds drawn over the run, 115 looks (kind × level), 78 rows: a kind whose look is another thing
  on another level gets a row a level (`$01` is player 1's ship on level 4; `$3C` a fighter in blue on
  level 5 and the Dark Queen on level 7; `$50` a block, an egg, a ball, a disc). Names are read off the
  pictures and not checked by the user yet. `src/objects-preview.ts` → `out/art/objects.webp`.
- **On the maps** (`out/levels/spawns.json`, the page's "objects" switch): 424 of the 540 entries the
  run takes, where the object stands a frame after the spawner takes it, with its kind's picture.
  Items: the golden eggs (`$30`, `$50` on levels 2 and 5) and the pipe `$2E` are what the players
  pick up; what they give is not read yet (debt).

## Debt

- §5: the tiles apart are not tagged by the code that wrote them.
- Level 3's objects use other coordinates: no way and no places on its map.
- Level 5's rooms (maps 10-12) are not on the page.
- The kinds' names are read off the pictures; what the pickups give is not read.
