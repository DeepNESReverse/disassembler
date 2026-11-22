# Double Dragon (USA) — what is known, and the experiment behind each claim

Cartridge: `Double Dragon (USA)`, Technos Japan 1988 (Tradewest), mapper 1 (MMC1), 128 KB PRG, 128 KB
CHR-ROM, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `DD1_ROM=` to change it; never copied
here). The speedrun is Alyosha's TAS, TASVideos publication 3211M (08:50.28, FCEUX 2.2.2, 31 869 frames,
45 487 rerecords), Mode A, one player: all four missions, Willy beaten on the movie's last frames. It is
used only for where a player goes.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Double Dragon (USA).nes`: 262 160 bytes, an NES 2.0 header
  `4E 45 53 1A 08 10 10 08 00 00 00 00 00 00 00 01` (mapper 1, 8 × 16 KB PRG, 16 × 8 KB CHR, horizontal
  mirroring bit 0 — the MMC1 sets its own). File MD5 `3d04d732c9f6940e43de656cb75e2786`; PRG+CHR MD5
  `4ef4221310288831301d269993e146ec`, SHA-1 `96356da50ff4cd4e3d399181ac19dafbf298eea8`.
- **The TAS is this cartridge's.** The movie's `romChecksum` (`base64:TvQiExAoiDEwHSaZk+FG7A==`, the MD5
  FCEUX took of the PRG+CHR it ran) is `4ef4221310288831301d269993e146ec`. TASVideos lists the game
  version as `Double Dragon (U) [!]`, MD5 `79AA819580967FFB27A9698EFBF493B9`, SHA-1
  `84698B12F4E56A37C67BB47359758124C9B012BB` (GoodNES 3.23): the same PRG+CHR behind a plain iNES 1 header
  (`4E 45 53 1A 08 10 10 00` and zeros) hashes to exactly these.
- FCEUX gets that iNES 1 copy, written outside every repo as `~/roms/tas/Double Dragon (USA) (iNES).nes`
  (the library's file is not changed).

### The movie

`fceux/alyosha-doubledragon.fm2` (the zip's own name; FM2 version 3, `emuVersion 22020`, `NewPPU 0`,
`fourscore 0`, port 0 a pad, port 1 nothing), 31 869 frames. Row 1 has command 2 (the power-on as FCEUX
starts a movie); no reset later. The author: Alyosha (TASVideos submission 5207S, published 2016-09-03).

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 31 869 frames in about a
minute; the last `f` line is 31 869. The capture is 38 MB (`fceux/movie_capture.play.txt`, gitignored).

- **Mode A, one player.** The title waits for Start; then a menu of four (`runs/title/sheet.png`,
  `src/experiments/title-menu.ts`: no presses but Start on frame 300 and two Selects): MODE A 1PLAYER,
  MODE A 2PLAYER, MODE B 1PLAYER, MODE B 2PLAYER. Select steps `$0527` (`$E2C9`-`$E2DB`, wrapping at 4),
  so 0 is MODE A 1PLAYER. In the capture `$0527` is 0 on every frame up to the first area (the TAS's one
  Select, frame 10, falls before the menu reads the pad); its Start is on frame 14.
- **The area is two cells**: the mission `$3D` (0-3) and its section `$3E`
  (`src/experiments/capture-rare-cells.ts 12`: `$3D` steps 1, 2, 3 on frames 4 562, 9 138, 20 996; `$3E`
  1 on 4 019, back to 0 on 4 562, 1, 2, 3 on 14 775, 17 113, 19 610, 0, 1, 2 on 20 996, 24 400,
  26 644). The title sets `$3D:$3E` = 4:2 (`$E238`). Ten areas (level.ts `AREAS`), and the stills of the
  run (`src/experiments/run-stills.ts`, `runs/sheet.png`):

  | area | `$3D:$3E` | from movie frame | what is there |
  | --- | --- | --- | --- |
  | 0 | 0:0 | 16 (card), 946 in play | Mission 1, the city streets: the garage door, the train track's fence |
  | 1 | 0:1 | 4 019 | Mission 1, the warehouse (Abobo) |
  | 2 | 1:0 | 4 562 (card), 5 190 | Mission 2, the industrial area: the conveyor, then the building climbed |
  | 3 | 2:0 | 9 138 (card), 9 766 | Mission 3, the forest, the bridge and the cliff |
  | 4 | 2:1 | 14 775 | Mission 3, the cave: purple rock |
  | 5 | 2:2 | 17 113 | Mission 3, the cave: the crumbling bridges, the falling stones, the flashing water |
  | 6 | 2:3 | 19 610 | Mission 3, the cave's last room (the green giant) |
  | 7 | 3:0 | 20 996 (card), 21 496 | Mission 4, the hideout's gate: the statues, the spears from the wall |
  | 8 | 3:1 | 24 400 | Mission 4, the hideout: the moving walls, the platforms |
  | 9 | 3:2 | 26 644 | Mission 4, Willy's room |

  `$0040` (0 → 5 on frames 3 611, 7 909, 12 897, 16 303, 27 224) also steps up once each, inside areas:
  not the area (debt).
- **The ending.** The movie's last frames are the fight with Willy in area 9 (`runs/stills/f-31868.png`).

## 3. The run in step on the headless NES (`src/run.ts`, `src/sync.ts`, `src/machine.ts`)

Darkwing Duck's `src/machine.ts` (an MMC1 game: TMNT III's FCEUX power-on and dot clock, Battletoads &
Double Dragon's sprite 0, open bus and `$2006` y-step) was taken as it is.

- `sync.ts --off 0 --at240` over the whole movie (2026-11-22, `runs/sync-at240-full.txt`): 143 of 31 867
  frames differ, in 45 runs: 33 of one frame and one cell (the scratch `$16`, `$1C`, `$1E`, and single
  bytes of the NMI's buffer `$0528-$0627`), 12 of 6-13 frames in the buffer only (`$0547-$054D` on
  25 095-25 101, `$05CD-$05DC` on 28 089-28 101: bytes the buffer holds past its end mark, never drawn).
  Every run ends with the frames agreeing again; every area change falls on the same frame.
- So `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f, and every later
  experiment, still and clip starts from a frame of the run.

## 4. Where an area lies in the cartridge (`src/level.ts`, `src/special.ts`)

Found by following the field's nametable writes back to the ROM (`src/vram-origins.ts 940 960`: the
first screen of area 0 from `$C3DA`, bank 0; `1000 1300`: the column the camera uncovers through the
NMI's buffer `$0528`, `$CC1A`-`$CC7F`; `src/who-writes.ts 1000 1300 528 5ff`), then reading the code that
does it (`src/dis.ts`).

- **The area tables** (`$C991`): y = mission × 8 + section × 2 indexes `$C000,y` (the screen map),
  `$C01E,y` (the 16 KB PRG bank at `$8000` the screens lie in, `$FEEE`: MMC1 `$E000`), `$C03C,y` (a byte
  a page: the background palette `$04F4`, `$CB50`; `$ED38` loads 16 colours from the pointer at
  `$EECE + 2 × it`). The map's bytes run up to its palette bytes (the tables lie map, palettes, map, …).
- **The map** (`$CA03`): a byte a 256 × 240 px page, eight pages a map row (row × 8 + the camera's x
  high byte & 7). The byte is an offset into the bank's screen table at `$8000`: a word to the screen's
  30 row pointers, a word to its attribute bytes. Map rows count **up**: row 1 is above row 0 (mission
  2's building, climbed).
- **Rows are bottom up.** `src/experiments/row-order.ts 1200` (area 0, camera 0,0): nametable `$2800`'s
  row r is the screen's row 29 − r for r = 0-24, 31-32 of 32 tiles each; rows 25-29 hold the status bar.
  A row is 32 tile bytes, rows shared between screens (the same pointer).
- **Attributes** (`$CA3C`-`$CA93`): `$C1BD[row >> 1]` = v picks the byte (v >> 1) + (column >> 2) and its
  half (v & 1: the upper nibble, else the lower); bit 1 of the column picks the pair. The screen's
  attribute rows are thus stored bottom up and half a byte apart from the PPU's.
- **The camera** x `$DB:$DC`, y `$DD:$DE` counting up. The field above the status bar shows world y
  from y + 40 up to y + 239: screen line l is world y + 239 − l (`src/check.ts`, `TOP=239` beside 207-247:
  the only value with no mismatch at frame 8 000, mission 2's climb). The drawn camera is the PPU's: line
  0's plane y = 240 − y mod 480, the RAM's y a frame ahead while it scrolls (frame 8 000: 64 drawn, 65
  in RAM).
- **The background CHR** (MMC1 4 KB at `$1000`, `$010A`, `$FEC6`) is one bank an area: bank 6's table at
  `$9BEF`, 5 bytes an area in the areas' order, byte 0 (`src/who-writes.ts 14830 14840 10a`: `$010A` = `$14`
  from PRG `$19C03`, area 4's record). They are `$10`-`$19`, areas 0-9.
- **The warehouse** (area 1) has no map (its pointer is 0): `$C25A` with A = 14 draws it whole from a
  command stream in bank 2 (`src/vram-origins.ts 4060 4090`: `$C2D8`, PRG `$0A000-$0A2FF`). The stream
  (`special.ts`): `00 00` the end, `00 hi lo inc` a PPU address and its step, `n len bytes` the bytes
  written n times. Streams 0-24 are also the title, the menu and the mission cards.
- **Pages the run shows** (`src/experiments/camera-pages.ts` → `out/levels/pages.json`): the map's
  bytes the camera can reach; frames before the area's CHR bank is in are skipped (the camera still
  holds the last area's). The other bytes are 0 or stale and name the bank's screen 0 (`ALL=1
  src/render.ts`, `runs/all-areas.png`): not part of the level.

## Debt

- `$0040` steps up five times inside areas: what it counts.
