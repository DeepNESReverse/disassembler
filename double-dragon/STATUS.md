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
  the hearts (§8).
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

## 5. The maps against the game, every 10th frame of the run (`src/check.ts 10`, `TAG=1`)

`runs/check-10-tag.txt` (2026-11-22): every 10th frame in play (rendering on, the area's own CHR bank
in), every field line sampled at two points of every tile, the nametable's tile and quarter against
the world's (level.ts `worldTile`):

| area | frames | points | tiles differ | quarters differ | at the ring's edges |
| --- | --- | --- | --- | --- | --- |
| 0 | 335 | 4 026 600 | 4 992 | 0 | 13 627 |
| 1 | 48 | 576 840 | 7 840 | 0 | 0 |
| 2 | 394 | 4 736 340 | 4 704 | 0 | 33 246 |
| 3 | 501 | 6 017 040 | 122 672 | 0 | 13 791 |
| 4 | 227 | 2 726 040 | 33 024 | 0 | 5 054 |
| 5 | 242 | 2 906 340 | 46 080 | 0 | 6 667 |
| 6 | 132 | 1 585 980 | 8 856 | 0 | 7 125 |
| 7 | 289 | 3 474 300 | 12 792 | 0 | 45 116 |
| 8 | 218 | 2 619 720 | 4 640 | 0 | 55 478 |
| 9 | 515 | 6 183 840 | 113 704 | 0 | 5 760 |

- **Every palette quarter agrees**, and every tile but the ones below.
- **Every differing tile's byte came from PRG bank 1** (`TAG=1`: the instruction that put the byte in
  the NMI's buffer and the PRG page its value was read from), but 1 232 that came from `$C73A`'s
  `LDA #$00` (the vertical scroll clearing a ring row, areas 2, 7, 9) and 160 not from the ROM (area 8).
  Bank 1 holds a second layer drawn over the map by events: `$BDC6`-`$BE72` (called from `$C7F1`, after
  each column) looks up `$BD49[$3D × 4 + $3E]`, checks an event's state `$0446,Y`, and writes the
  patch's rows (`$BD59` pointers) where the camera shows them. These are the doors, the cliff and the
  rooms' changes as the fights go: the maps show each area as it starts; the run's own frame (§6) shows
  the patches. Decoding the patch table into a layer is debt.
- The first frames with a camera y off by one (frame 8 000, mission 2's climb: 640 tiles) are gone once
  the drawn camera is the PPU's (§4).

## 6. The page's maps (`src/seen.ts`, `src/maps.ts`, `src/take-pack.ts`, `src/play/`, port 4381)

- `seen.ts` → `out/levels/seen.json`: on every frame in play (rendering on, the area's CHR bank in, the
  status bar's split between lines 150 and 230 — it is 200 —, more than half of the field's tiles the
  map's), the map tiles under the field. The run never shows area 4's lower page row (its camera stays at
  y 240) nor the floor rows behind the status bar (world y 0-39).
- `maps.ts` → `out/levels/<mission>.png`, `maps.json`: one picture a mission, its areas left to right,
  bottoms aligned, each cut to what the run shows (tiles never shown left clear): 1296 × 216, 1024 × 464,
  4400 × 688, 2344 × 680.
- `take-pack.ts` → `out/levels/take.bin.gz` (the game's frame per movie frame: scroll by lines, CHR banks,
  sprites, palette, nametables, sound writes) and `tas.json` (Billy's path: x `$5A:$62`, the feet's
  world y = the height `$8A:$92` + the depth `$72:$7A`, as the sprite drawer adds them at `$F8DB`):
  29 281 of 31 869 frames shown on a map (4 099, 3 944, 11 016, 10 222 by mission).
- `src/play/server.ts` (port 4381; `maps-double-dragon` in the workshop's launch.json, started by hand:
  the app's five-servers limit) serves the shared maps page (libs/maps-run) with `src/play/player.js`;
  the run plays over mission 1 in the browser with the frame on the map, no seam (2026-11-22).

## 7. The objects (`src/objects-table.ts` → `out/levels/kinds-raw.json`, `src/kinds.ts` → `kinds.json`)

- **Eight slots**, X = 0-7 (`$D080`-`$D0AC` walks them): `$4A,X` the state (bit 7 alive, bits 5-6 the
  category, `$D08A`; the low bits the handler), `$9A,X` the type, `$5A/$62,X` x, `$72/$7A,X` depth,
  `$8A/$92,X` height, `$A2,X` the pose. Slot 0 is Billy. Categories (over the capture: `cat` × type ×
  slots, see objects-table.ts): 0 Billy and the opening scene's people, 1 the enemies (slots 1-2),
  2 what lies about and is thrown (slots 4-5), 3 the traps (slots 4-7).
- **The pictures are the drawer's own**: the sprite drawer `$F8C2`-`$FA7E` draws the slot in `$49`
  (`$F974 LDX $49`); each sprite written to `$0200` belongs to that slot; the page is taken when `$4014`
  sends it. 20 kinds drawn (`runs/kinds-sheet.png`), four never drawn in the run (`e00` 22 times a frame
  or two as a slot is cleared, `h00`, `h0c`, `w00`). Names by look (kinds.ts): Abobo (e06), Linda with
  the whip (e04), Willy with the machine gun (e07); the rest described.
- **Where the waves lie** (not decoded yet, debt): bank 6's area records at `$9BEF` (§4) point at lists of
  15-byte records (area 0 `$9CE2`, `$9CF1`; … area 9 `$9F49`), each pointing at three tables
  (`$9FE6`…, `$A1C7`…, `$A2D7`…).

## 8. The hearts, the experience and the moves (`src/experiments/moves-try.ts`, `moves-shots.ts`)

- **The hearts are `$40`** (0-6: 1-7 hearts). `$F826`-`$F83A` draws `$40` + 1 hearts into the status
  bar's buffer (`$0489,X` = `$FC`). In the run: 2 hearts on frame 3 611, 3 on 7 909, 4 on 12 897, 5 on
  16 303, 6 on 27 224 (`runs/sheet.png`'s status bars agree).
- **The experience is BCD in `$42:$41`** (`$FB8B`-`$FBDE`, reached through `JMP $FB8B` at `$FFDE`): A
  (BCD) is added; at 1000 (`$42` reaching `$0A`) `$40` steps up, `$41:$42` go back to 0 (what was over
  1000 is lost) and sound `$1B` plays. At `$40` = 6 (7 hearts) nothing is added any more (`$FB97`). The
  status bar's number under 1P is it (frame 1 600: `$42:$41` = 02 40, the bar 240; frame 3 610: 09 90,
  then 3 611: 00 00 and `$40` 0 → 1).
- **What a blow is worth.** Bank 4's `$AFEF`: the attacker's type `$9A` picks a table at `$B0FE`
  (Billy, type 0: `$B132`), the attack number `$03B0 & $0F` a 7-byte record; byte 6 is the experience
  (BCD) given to Billy when the attacker is slot 0 and `$32` is 0 (`$B0E3`-`$B0EF`). Billy's records:

  | attack | the move (Billy's pose, `runs/moves-sheet.png`) | points | opened at |
  | --- | --- | --- | --- |
  | 0 | kick (A) | 20 | 1 heart |
  | 1 | jump kick (A+B) | 20 | 1-2 hearts |
  | 2 | flying jump kick (A+B) | 12 | 3 hearts on (replaces 1) |
  | 3 | — | 25 | |
  | 4 | knife | 20 | with a knife |
  | 5 | whip | 30 | with the whip |
  | 6 | dynamite (the stick held up) | 20 | with dynamite |
  | 8 | crate held up | 20 | with a crate |
  | a | punch (B) | 15 | 1 heart |
  | b | knee (on a held enemy) | 12 | first at 2 hearts in the run |
  | c, d | — (the same wind-up pose) | 10, 10 | first at 3 and 4 hearts in the run |
  | e | the kick behind (Left+A facing right) | 03 | 6 hearts on |
  | f | — | 03 | |

  Attacks 7 and 9 share attack 0's record. `moves-try.ts 1000` (the enemies' slots emptied, `$40` held
  at 0-6, each pad sequence from the same state): B is always attack `a`, A always `0`; A+B is attack 1
  at 1-2 hearts and 2 from 3 hearts on; Left+A facing right is `0` up to 5 hearts and `e` at 6 and 7.
- **The code's gates on `$40`** (bank 6, each skipped when `$32` ≠ 0): `$AB79` ≥ 1 (2 hearts), `$9052`
  and `$AC62` ≥ 2 (3 hearts; `$AC62` picks the grab's move from `$ACAF` by the enemy's type), `$ACC3`
  ≥ 3 (4 hearts), `$AD10` ≥ 4 (5 hearts), `$AAF7` ≥ 5 (6 hearts: the kick behind, above), `$AB35` ≥ 6
  (7 hearts: action `$0F` when the attack is `d`). The gates on a held enemy need one in reach; naming
  each of them by experiment is debt.

## Mode B

Mode B (the title menu's MODE B 1PLAYER / 2PLAYER, §2) is the duels: not taken apart here. The code's
`$32` ≠ 0 skips every heart gate and the experience (§8), so all moves are open there — by the code; not
played.

## Debt

- The event patches of bank 1 (§5) as a layer on the maps.
- The wave records (§7) decoded into the enemies' places.
- Which move each heart gate opens on a held enemy (§8: `$AB79`, `$9052`, `$AC62`, `$ACC3`, `$AD10`,
  `$AB35`).
