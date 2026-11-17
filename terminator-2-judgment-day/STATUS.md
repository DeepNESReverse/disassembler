# Terminator 2: Judgment Day (USA) — what is known, and the experiment behind each claim

Cartridge: `Terminator 2 - Judgment Day (USA)`, mapper 4 (MMC3), 128 KB PRG, 128 KB CHR, read in place
from `~/roms/dendy/nes` (`src/rom.ts`, `T2_ROM=` to change it; never copied here). The speedrun is
goofydylan8's TAS, TASVideos publication 2123M (submission 3441S, 11:52.56, FCEUX 2.1.5):
`fceux/goofydylan8-terminator2.fm2`, 42 824 frames, four score on (pad 2 presses B once, row 36126).
It is used only for where a player goes.

## 1. The cartridge is the TAS's

- TASVideos lists the run's ROM as `Terminator 2 - Judgment Day (USA).nes`, MD5 of the whole file
  `7e7edbc2801aefb931f4cefc638383a7`. The copy downloaded on 2026-11-16 (`~/Downloads/Terminator 2 -
  Judgment Day (USA).zip`) is that file: an iNES 1 header with mapper 4 and nothing else.
- Our `~/roms/dendy/nes` copy holds the same PRG and CHR (MD5 of everything past the header,
  `fe78b86e…`, equal for both); its header is NES 2.0 with submapper 3 (Acclaim's MC-ACC, an MMC3
  whose IRQ counts differently). xrom-libs' NES ignores submappers, so for the tools here the two
  files are one cartridge. **FCEUX gets the iNES file** — the emulator the TAS was made on knew no
  NES 2.0, and a newer FCEUX could time the IRQ by the submapper.
- The movie's own `romChecksum` (`8301909c…`) matches neither: FCEUX 2.1.5 summed something else.
  Not followed further.

## 2. The TAS on the headless NES — first without FCEUX's power-on (superseded by §3)

Before the capture, `src/replay.ts` played the .fm2 on a NES with zeroed RAM and its own seed. The
story was skipped (Start 1015), the title taken (Start 1193), then the run parted: from 1216 to 1250
the pad was not read (`src/experiments/title-flow.ts 1180 1260`: a 20-frame wait `$E8FE`, a fade
`$C918`, two 15-frame waits `$B2EE`, all counted in NMIs by `$C739`), the Start on 1241 was lost,
and the Start on 2549 paused level 1 for good. The cause was the power-on, not these waits (§3):
FCEUX's capture has the area `$D1 = 6` already on frame 1040 — the game took another way through
its intro from the first frames.

## 3. The TAS plays on the headless NES in step with FCEUX

The FCEUX capture (`fceux/movie_capture.lua` on FCEUX with the iNES file, 2026-11-16): 42 824
frames, 1 026 lagged, the areas in `src/experiments/capture-areas.ts`. Two things make this NES
power on as FCEUX does (`src/machine.ts`):

- **The RAM pattern.** FCEUX starts with `00 00 00 00 FF FF FF FF` repeated (the capture's frame 1);
  zeros here gave 888 cells apart from frame 3.
- **The random seed `$06FC/$06FD`.** The reset code counts while it waits for seven vblanks
  (`$FFA8`: `INC $06FC / DEC $06FD / BIT $2002 / BPL`), so the count is how long the PPU takes to
  its first vblanks — another number on this NES than in FCEUX. Then `$A50F` XORs the pages
  `$0200-$06FF` into it. The seed decides where enemies appear: with this NES's own (`$A6/$A6`
  against FCEUX's `$02/$02`) the first enemy of level 1 came 6 frames later in another slot
  (frame 1532) and the run parted. `Machine.seed` sets FCEUX's `$02/$02` at `$A52D`, the first
  instruction after the XOR. The random routine itself is `$C76E` (adds and XORs of the two cells).

`src/sync.ts --off 2` with the sprite page and `$8C/$90/$91` left out (`IGNORE=8c,90,91,200…2ff`;
they rotate the sprites' order — flicker — and their timing within the frame differs): **750 of
42 822 frames differ, in 319 runs, the longest 26 frames, every one by 1-26 cells and back.** The
most frequent is `$0404` (340 frames, late in the game, 1 vs 0). `src/replay.ts --off 2` passes
the 50 area changes on the same frames as FCEUX's capture and draws the game to the end (the
truck stop, the bar `$D1 = 8`, the bike, the hospital floors 2-4, the Cyberdyne building 5/7, the
finale 0). The run can be played here.

## 4. Known from the workshop (2026-10-20), corrected

`$D1` is the area the script picks (§5 has which header each one loads): the workshop's "7 and 8 =
the hospital and the steel mill" was wrong — 8 is the bar, 7 Cyberdyne's labs, 0 the steel mill.
`LDY $D1 / LDA $8F68,Y` picks the level's CHR banks (not checked here yet). The game's flow is a
bytecode script: pointer `$E0/$E1`, handler `$E2/$E3` (`JMP ($E2)` at `$E75D`).

## 5. Where an area lies in the cartridge (`src/level.ts`)

Found by following the nametable writes back (`src/vram-origins.ts 1530 2500`, `src/who-writes.ts`,
`src/who-reads.ts`, the truck stop):
- **The column builder.** `$C565` (fixed bank) writes a column of 30 tiles (`$2000` = 4, +32 a
  write) from the buffer `$05EF`. `$D6FF` fills it: `$D875` copies 16 block numbers down a column of
  the layout (pointer `$93`, `+$03CA` a row) to `$0154`, and each block gives two tiles, top and
  bottom, from `($A5)/($A9)` for its left half and `($A7)/($AB)` for its right. `$D797` gives the
  block's palette, `($AD),Y & 3`, merged into the attribute shadow `$060F` by the quadrant masks
  at `$D88E/$D89E`.
- **The header.** `$A3E0` takes header `X / 2` through the 9 words at CPU `$A40C` (PRG `$640C`) into
  27-byte entries in bank 2 (PRG `$4000`): 6 words to `$A5-$B0` (the tables: TL, TR, BL, BR tiles,
  attributes, a sixth not read yet), the row stride and the rows (`$03CA`, `$03CB`), 4 words
  (`$03CC-$03D3`, not read yet), the 8 KB bank for `$8000` (`$03D4`; `$E37B` maps it and the next
  at `$A000`), the layout's address (`$03D5`), and a routine the loader jumps to.
  `src/experiments/headers.ts` prints all 9.
- **Which `$D1` loads which header** (`src/experiments/header-loads.ts`, every load of the TAS):
  0 → 0, 1 → 6, 2 → 1, 3 → 2, 4 → 3, 5 → 4, 6 → 5, 7 → 7, 8 → 8. `$D1` changes long before the
  load (the mission screens come between).
- The layout ends exactly where the first tile table starts in the truck stop (160 × 14 bytes from
  `$99E6` to `$A2A6`) and the bar (48 × 14, `$B99D` to `$BC3D`).

| header | `$D1` | area | blocks | px |
|---|---|---|---|---|
| 5 | 6 | truck stop | 160 × 14 | 2560 × 224 |
| 8 | 8 | bar | 48 × 14 | 768 × 224 |
| 6 | 1 | flood channel (bike) | 808 × 384, sheared (§7) | 12928 × 6144 |
| 2 | 3 | hospital corridors | 96 × 38 | 1536 × 608 |
| 1 | 2 | hospital offices | 96 × 38 | 1536 × 608 |
| 3 | 4 | hospital elevator shaft | 20 × 38 | 320 × 608 |
| 4 | 5 | Cyberdyne corridors | 96 × 37 | 1536 × 592 |
| 7 | 7 | Cyberdyne labs | 96 × 37 | 1536 × 592 |
| 0 | 0 | steel mill | 96 × 80 | 1536 × 1280 |

`src/render.ts` → `out/levels/<header>.png`, with the background banks on line 100 and the palette
of a frame of the TAS inside the area (`LOOK`).

The flood channel's layout is not a grid: §7.

## 6. The maps against the game, every frame of the TAS (`src/check.ts`)

On every frame of the run, every world tile wholly inside the field (the lines drawn with line
120's scroll) is looked up in the PPU's nametable and compared with the decoded one, tile and
palette. The area is the header `$A3E0` loaded last. The camera is `$C4/$C5`, `$C6/$C7` as the NMI
writes the scroll, **plus 16, 0** (the elevator shaft: 40, 0). `PROBE=` first gave 13, -3: one
point a tile, at its centre, fits anywhere from 3 px before to 4 px after the place, and the probe
took the lowest; the user saw the frame 3 px too high on the page (§8). The place is the one where
the map's tile edges meet the nametable's, which only two points near a tile's corners pin down.
The RAM's Y is often 1-4 px ahead of the picture while it moves; within ±8 px the best fit is taken
("only shifted").

| header | frames | something else | differ | tiles apart |
|---|---|---|---|---|
| 0 steel mill | 7 857 | 40 | 2 | 32 of 5 180 066 |
| 6 flood channel | 3 410 | 225 | 1 616 | 4 679 of 1 323 010 |
| 1 hospital offices | 1 290 | 595 | 0 | 0 |
| 2 hospital corridors | 3 139 | 0 | 0 | 0 |
| 3 elevator shaft | 720 | 0 | 0 | 0 |
| 4 Cyberdyne corridors | 10 378 | 736 | 55 | 20 508 of 5 925 472 |
| 5 truck stop | 5 478 | 0 | 524 | 1 919 of 4 569 219 |
| 7 Cyberdyne labs | 5 663 | 0 | 961 | 15 058 of 3 074 751 |
| 8 bar | 2 278 | 74 | 0 | 0 |

"Something else": more than half the tiles differ — text screens, fades. What is left:
- **Cyberdyne corridors, 33 817-34 234:** the building's explosion; the screen shakes and the
  picture is a tile off within the frame (the tiles come from the column writers `$C565/$C5A7`).
- **Palettes on the field's top or bottom row** (truck stop row 1, labs row 47, steel mill row 85):
  written by the status bar's unrolled copy in bank 3 (`$A0B7-$A2C8`, from the buffers
  `$0600-$0650`). An attribute byte covers 4 tile rows; on the field's edge row it is shared with
  the status bar's rows, and the status bar's write wins. Not a fault of the map.
- **The flood channel:** 1-3 tiles a frame, nearly all in the screen's corners — the top-left
  cell where the row strip and the column strip meet (2 509 tiles at cells 0-1 of row 0-1: the
  game, moving 4 px right and 2 up a frame, renews it a frame late) and the bottom-right at the
  ride's start (432 tiles), where the camera looks past the 384th row and the game reads row
  "pointers" out of the row data. Its picture is searched ±16 px: at 4 px a frame it runs up to 12
  px from the RAM's camera.

## 7. The flood channel: a sheared corridor (`src/level.ts`, `src/bike-corridor.ts`)

The camera does move on the bike — `$C4/$C5` +4 and `$C6/$C7` -2 a frame (it stands still only
before the start, where I looked first), from x 416, y 6136 up to x 12180, y 22. The columns and
rows are written by the same `$C565`/`$C5A7` from tiles of header 6's tables, but the blocks come
from other builders (`src/who-writes.ts 9600 9604 140 163`):
- `$D8C4-$D921` set `$CC/$CD` = the header's layout word `$935C` + 2 × the block row, and
  `$95/$96` = block column - 2 × ($17F - block row).
- `$DA53` (a column, 15 blocks to `$0154`) and `$DA33` (a row, 21 blocks to `$0140`) take each row's
  pointer from `($CC)` and the block at index `$8D/$8E` of it; down a row the index grows by 2
  (`INY / INY`). An index outside 0-41 stores its high byte instead: $FF left of the row, 0 right of it
  (1, 2 further right — never in view).

So `$935C` is a table of row pointers (`src/experiments/bike-rows.ts`): 384 words, 81 distinct rows
of 42 blocks from `$965C` on (the next words are row data). Block column c of row r is byte
c + 2r - 766 of its row: the world is 808 × 384 blocks and the road a corridor 42 blocks wide
going up and right, two blocks across for one up — the camera's own slope. The broken cars,
crates and the bridges the channel passes under are background in it.

`src/bike-corridor.ts` → `out/levels/6-corridor.png` (12 064 × 6 144): the world drawn only where
the camera looked during the ride (`$C4-$C7` + 13, -3, ±16 px) and cut to that band — the
corridor, everything else black. `out/levels/6.png` is the whole 808 × 384-block world.
Its place in the world (x 416, y 0) goes to `out/levels/6-corridor.json`.

## 8. The run on the maps (`src/take-pack.ts`, `src/play/`)

`node --experimental-strip-types src/play/server.ts` → http://127.0.0.1:4330/: the shared maps page
(`src/maps-run` → `libs/maps-run`), its levels the maps of `src/maps.ts` in the game's order (§10:
the truck stop with the bar, the flood channel, hospital corridors, offices, elevator, Cyberdyne
corridors, labs, steel mill). The run's spans follow the header loads one after another, so the
run goes from map to map as the game loads them (the hospital and Cyberdyne switch maps 10-12
times each); the screens between levels play on the map loaded before them.

What `src/take-pack.ts` keeps per frame (its header comment has the layout): the header loaded, the
field's place on the map, PPUCTRL/PPUMASK, the field's scroll, the MMC3's CHR banks **line by
line** (`src/experiments/line-banks.ts`, frames 1700-35500: the scanline IRQ sets the sprites' slot 4
to bank 0 at line 20 and back further down, and in the steel mill the background's slots 2-3 change
at line 179), the sprite memory, the palette, the nametables; and the sound-chip writes.
- **The field** is lines 0-219, one scroll; below, the status bar has its own.
- **Its place on the map**: the field's plane (line 120's scroll) minus a constant, the one nearest
  the RAM's camera + (16, 0). The constant is voted per visit (each load of a header) by the frames
  that fit at the RAM's camera as it is, each tile tested at two points near its corners, and is a
  multiple of 8 (the plane and the map share the tiles' grid): x 496 everywhere, y 80 (steel mill),
  64 (hospital; 32 on some visits to the corridors and offices — so per visit, not per header),
  224 (Cyberdyne), 208 (truck stop, bar); on the bike, where the RAM's camera runs off the picture,
  from the place within ±16 px where every tile fits: 80, 80 (`TRY=6,x,y` tries another: 8 px off
  either way leaves 0.76-1.1 million tiles apart, against 8 292 corner tiles of §6). A frame is
  shown on the map when fewer than half its tiles differ there (38 644 of 42 824 frames); the rest
  is dark (text screens, fades). On shown frames no tile differs in the hospital, the elevator and
  the bar; elsewhere the edge rows and corners of §6.
- **The fix of 2026-11-16.** The first pack placed the field 3 px left and 3 px up (it took the
  constant at the tile test's low edge: 499, 211…); the user saw it in the bar.
- **The player's path** (`out/levels/tas.json`, per page level): `$0427/$0428` (x) and
  `$0447/$0448` (y, the feet) — found by `src/experiments/player-cells.ts` (the words that stay in
  the camera's screen and move most), right in every area including the bike — moved onto the map
  as the field was, 20 px up.
- **The sound's owner.** The driver (bank 8, PRG `$10000-$111FF`, entries `$8000` play a frame,
  `$8003` start effect X, `$8006` start song X, `$8009` stop) runs six streams a frame, each by
  its own code (`src/experiments/sound-flags.ts`): music A `$8113`, effect 2 `$8334`, music B
  `$8545`, C `$8756`, D `$8869`, effect 1 `$897E` (flags `$39-$3E`, bit 7 = playing). A write is
  the music's from the music streams' code, an effect's from the effects' code: 208 755 music,
  64 895 effects, 1 671 neither (start, stop). The writes are FCEUX's on 42 792 of 42 822 frames
  (`src/experiments/apu-writers.ts`; the others a frame early or late around 3 618).

Checked in the browser (2026-11-16, again after the fix): the truck stop, the bar, the flood
channel, the hospital corridors and the steel mill — the game's frame sits on the map with no seam
at its edges, the path ahead, no errors.
**Open:** the music/effect split is from the code, not yet heard; the hospital's and Cyberdyne's
many short spans make the clock per span short (6 s in the first hospital corridors).

## 9. A map's CHR banks, tile by tile (`src/tile-banks.ts`)

The maps were drawn from the background banks of one frame each (render.ts `LOOK`). In the steel
mill the user saw the ladles of molten steel as noise on the map: the game draws them from banks
no single frame's top lines use. `src/experiments/bank-runs.ts <header>` (the sets opening the field
and the sets the scanline IRQ switches to further down, from the packed run) and
`src/experiments/mill-phases.ts` (the mill's top with each set) show how the banks go:
- **The steel mill's fans turn by bank switching:** slots 2-3 cycle 8/9, a/b, c/d, e/f, 4.1 frames
  each. **The ladles exist only in 28/29**, which the game holds instead while they are in view
  (1 474 frames open with it), switching the lines below them back to the fans' set at line
  179-180. Drawn with any fans' set the ladles are noise; with 28/29 they are whole.
- **The elevator's car is a window of banks.** The shaft's layout is the car over and over; the IRQ
  draws lines 65-154 or so from 42/43 (the car) and the rest from 2/3 (black), and moves that window
  down the shaft.

So per tile, from the packed run: the set its line was drawn with on every shown frame (the field's
last tile row left out — on some frames it is the status bar's, banks 2/3). A set whose stretches
at the field's top average under 30 frames is an animation (only the mill's four fans' sets): a tile
drawn from it, or never from another, keeps the look's banks, so a fan stays one picture. Else the
tile takes the bank it was drawn from most — the status bar's 2/3 only where nothing else was seen
(the game draws parts of the hospital's corridors by the elevator from them on its way between
maps: black patches when they won). The elevator shaft keeps the look's banks (a car on every floor
otherwise). Result: 308 tiles of the steel mill (the ladles) changed, every other map pixel for
pixel as before; the flood channel's corridor redrawn the same way.

## 10. The page's maps (`src/maps.ts`)

By the user's word level 1 is one map: the truck stop's last screen is the bar's porch and door,
the T-800 walks in at its right edge, and the bar's inside (header 8, 768 × 224) is laid right after
it at x 2560 — shrunk, by the user's word on seeing it, so that its ceiling and floor go on from the
porch's roof and floor: the roof begins at row 128 of the truck stop and the porch's floor at 202,
the bar's ceiling beam at row 66 and its floor beam at 178, so the bar is drawn at 74 / 112 (0.661)
of its size with its top at 128 - 66 × 0.661 = 84.4 (a 3 068 × 233 map). While the run is in the
bar the page scales the game's frame the same and zooms so that the bar fills the window, the
follow paused; out of it (scrubbing back) the zoom and the follow come back — the way Cliffhanger
shows its house (`src/play/player.js` `onFrame`/`view`). `src/maps.ts` lists the
page's maps (8 now) and where each area lies on its map; it writes `out/levels/maps.json` for the
page and gives the packing each area's shift (`placeOf`: the bar +2560; the flood channel −416, its
corridor cut out of its world). The run's spans follow the maps, so level 1 plays as one: frames
1-9 187, the GET READY screen between the two dark on the map. Checked in the browser.

## 11. Level 3: the hospital as one map (`src/maps.ts`, `src/take-pack.ts`, `src/play/player.js`)

The user found level 3 broken: the run was cut into three maps that took turns (6 s on the first
corridors). The level is one place: corridors (header 2), offices (header 1) entered through their
doors, and an elevator (header 3) between floors. `src/experiments/transitions.ts 12600 15400`
(the player's `$0427/$0447` and the camera around every load):
- **Corridor ↔ office:** the player and the camera keep their places to the pixel (218, 592 →
  218, 592; camera 94 → 94). The offices are the corridors' plan without the walls, at the same
  coordinates, so on the page they are an overlay: the offices' map (1.png) laid over the corridors'
  at 0, 0, fading in while the run is in an office.
- **The elevator:** entered at a door (the player 338-352, floor 592), the car rises 48 px in the
  shaft, and the player comes out one floor up in the corridors (496): a corridor floor is 96 px, a
  floor of the shaft 48. Every ride of the TAS is the same column. The shaft has no picture of its own
  (§9: it is the car over and over); the ride's frames are laid on the corridors' map, the player
  going from the door entered (its place 20 frames before the load — on the last frames the game has
  already put the player on the floor they come out on) to the door left (the place on the first
  frame after), in step with their height in the shaft from its first frame to its last.
  Horizontally the car's middle is put over the door's: in the frame the car is columns 89-166
  (`src/experiments/elevator-car.ts`, 39.5 px right of the player's x), on the map the door is x
  346-390 (16 px right of the player's x as they come out) — so 24 px left of the exit's x. The page
  draws a ride's frame with its black clear and without its lines above 32 (the energy bar is at
  22-28, the car never above 65): only the car is laid on the hospital. While the run rides, the
  map dims to 60 % black (by the user's word: as the game blacks out all but the car, but with the
  hospital still in view); the car is drawn over the dimming.
- The packing writes every frame's place on the level's map into its state (bytes 88-91), the bar's
  scale and the rides included, so the page takes it as it is. Level 3 is one span now, frames
  12 722-18 637 (1:38). Checked in the browser: an office fades in over the plan with the frame on
  it seamless; the car rides up the elevators' column between two floors.

## 12. The screens between levels left out

By the user's word, as on the Alien 3 page: a level is played from the first frame its field is on
the map (state byte 1) to the last; the title, the story, the mission texts and scores, the weapon
screen, GET READY and the fades between levels are left out, the run jumping from level to level
(`src/play/player.js` `load`). Dark frames inside a level stay (the doors, GET READY between the
truck stop and the bar). Cyberdyne's corridors and labs, which the game goes back and forth
between, share one stretch (the maps' first-to-last frames merged where they overlap), and within
it the run changes maps as the game loads them. Stretches: level 1 frames 1 310-9 017, the flood
channel 9 237-12 433, the hospital 12 770-17 442, Cyberdyne 18 686-34 246, the steel mill
34 927-42 824.

## 13. Level 4: Cyberdyne as one map

By the user's word, the way of the hospital (§11): Cyberdyne's labs (header 7) are its corridors'
(header 4) plan without the walls — through a door the player and the camera keep their places
(`src/experiments/transitions.ts 19400 20700`: 1086, 576 → 1086, 576; camera 960 → 960) — so they
lie on the corridors' map at 0, 0 as an overlay shown while the run is in a lab. The page has five
maps now, one a level; Cyberdyne is one stretch, frames 18 686-34 246 (4:19). Checked in the
browser: the corridors in a corridor, the labs fading in over them in a lab.

## 14. The blend slider

By the user's wish, on the levels with two plans (the hospital, Cyberdyne) the header has a slider
from "Corridors" to "Rooms": how much of the rooms' plan (the floors without the walls) shows over
the corridors, to see one laid on the other. Until it is moved — and again after "auto" — it follows
the run (the rooms while the run is in one, §11, §13); moved, it holds the rooms' plan at its
opacity whatever the run does. It works on the map alone too, the run not started. Checked in the
browser: hidden on levels 1, 2 and 5; at 50 % both plans show through each other; "auto" lets go.

## 15. Objects, and Cyberdyne's bombs on the map (`src/objects.ts`, `src/bombs.ts`)

**Where an area's objects are placed.** Who writes a bomb's X into its slot (`src/who-writes.ts`)
leads to the spawner `$9149`-`$929E` (bank 6 at $8000, PRG `$C000`): per area `$D1` a list's address
(lo at `$8000 + $D1`, hi at `$8009 + $D1`), how many entries it looks at a frame (`$8012 + $D1`;
the list is walked a few entries a frame, `$E0` going on from where it stopped) and a handler
(`$801B/$8024 + $D1`, via `$079A`). The list ends at an entry whose X is $FFFF. An entry is 7 bytes:
flags (→ `$04C8,X`), X and Y words (→ `$0427,X`, `$0447,X`: the same arrays as the player's, the
player being slot 0 — objects are slots 2-$1E) and the address of the object's kind, whose first
bytes go to `$04C7,X`, `$0547,X`, `$04A7,X`, `$0027,X`. The slot arrays are words, 16 slots, from
`$0407 + $20 k`. `src/objects.ts [$D1]` lists an area's objects by kind; Cyberdyne's corridors
place 84, its labs 58.

**Which are the bombs.** `src/experiments/object-life.ts` cuts each object out of the first frame
it is well in view: the yellow canisters (the bombs the T-800 gathers) are kind `$8BB9` in the
corridors (one: 1486, 384) and `$8BB2` in the labs (nine) — ten in all; `$8E3F` is the DEPOSIT sign
with its canister (corridors, 328, 96), and `$8BAC` (labs, ten on the top floor) the places bombs are
laid. A bomb taken does not leave its slot (it goes when the camera leaves it); its slot's
`$04E8,X` gets bit 7 (`src/experiments/object-slot.ts`: the bomb at 536, 576 on frame 19 819, the
player at 548 turning back). `src/bombs.ts` → `out/levels/bombs.json`: every bomb, the frame it is
taken and its number in that order — all ten taken, the player within 12 px of each.

**On the page** (by the user's wish, as the Alien 3 page shows its prisoners): on level 4 the bombs
switch (on by default, with the count) and a layer under the run's frame: the game's own canister
(`src/bomb-sprite.ts`: the sprite layer around bomb 2 on frame 20 255, where it is the only sprite
— 10 × 14 at 12, -13 from the object's X/Y → `out/levels/bomb.png`) at each bomb's place, and with
the switch on a glow and an orange ring with the bomb's number. While the run plays, the bombs it
has taken by the frame shown leave the map (10 at frame 19 800, 6 at 23 100). The object's X/Y are
in the corridors' (and so the map's) coordinates: the canisters stand on their floors and on the
game's own canister in the run's frame. Checked in the browser.

## 16. Each bomb with its own plan

By the user's word (all bombs at once were too much over the corridors): a bomb is in a lab or in a
corridor by its area (`room` in bombs.json: its area is the overlay of maps.ts). On the page the
labs' bombs (nine) have pink rings and show as much as the rooms' plan does — fully while the run is
in a lab, not at all in a corridor, as the blend slider says when it is held — and the corridors' (one,
#5) orange, as much as the corridors show. Checked in the browser: on the corridors' plan only #5;
at the slider's "Rooms" end only the nine; "auto" follows the run again.

## 17. The weapon, and the game to play with one from level 1 (`src/play/game.*`)

**Where the game keeps the weapon** (the user wanted a gun on level 1, where the T-800 only punches).
`src/experiments/press-diff.ts` (the code a press of B adds: level 1 frame 1 603 against 13 065 in
the hospital) leads to the attack:
- the scanline IRQ (`$C227`-`$C23E`) shifts a set bit into `$0717` on a press of B (`$85`), into
  `$0716` on A, unless `$D0` bit 1;
- the player's code takes it at `$99F7` (`LSR $0717`, `JMP $9DBA`);
- `$9DBA`, the attack: `LDX $E9 / BNE $9DFB` — **`$E9` not 0 is a gun in hand**, else the punch
  (`$9DC5`). The shot: `$EB` the rounds (none: no shot), `$EA` **which gun** (0-6; tables at `$9E57`
  the shot's object, `$9E5E`, `$9E65`, `$9E6C` how many may fly at once: 2 3 3 4 4 5 5), `$ED` the
  shots flying; `JSR $DC8E` makes the shot, `DEC $EB` (at 0 `$E9` goes back to 0, the fists).
- In the run (the capture): `$E9` becomes 2 on frame 9 005 (the end of the bar: the shotgun, gun 0),
  gun 6 from 18 015 (Cyberdyne); `$EA`/`$E9` are not touched by the levels' starts.

`src/experiments/weapon-tas.ts` (OWN=1: B tapped standing at the truck stop, `$E9` 2, `$EA` 6, `$EB`
56): the attack takes the gun's way, the shot is made (`$ED` 1, then 2), the T-800 holds a gun and the
status bar shows the rounds ("R:"). The shot is there but dark grey on the black night: level 1's
sprite colours (`runs/bullet-look.ts`, the sprite layer).

**The page.** http://127.0.0.1:4330/play (the maps' server): the cartridge on xrom-libs' NES, keys
or a gamepad, the sound, a save slot, after the Alien 3 folder's `src/play/any.*`; a weapon list —
as the game gives it, fists, or gun 0-6 — and "ammo never runs out": before every frame `$E9` = 2 and
`$EA` = the gun (and `$EB` = 56). Checked in the browser: the title, Start through the screens to the
truck stop, gun 6 chosen, the T-800 armed with the rounds' bar, B fires. The guns' names are not in
the code (only their table rows); gun 0 is the one the bar gives.

## 18. Shots that hurt level 1's enemies (`src/shots-hurt.ts`)

The user found the guns of §17 hurt no one on level 1. Why, from the code:
- The shot (bank 0, `$9C1B`-`$9CDA`) walks the slots and, on one that is hittable (`$0547,Y` not 0
  or 1, no bit 7 in `$04E7,Y`/`$0508,Y`, `$04A7,Y` not 0) and inside its box (`$0507,Y`, `$0508,Y`),
  marks it — `$04E8,Y` |= 1 — and is gone (`$9CD0`-`$9CD8`). Level 1's thugs are hittable
  (`src/experiments/enemy-fields.ts`), so they get the mark.
- The hit flags' bits 5-7 are worked out anew every frame (`$A59C`, `$A5AB`: the T-800's fist over
  an object sets bit 6); bits 0-4 are kept.
- A thug of the truck stop asks `JSR $B8CE` "was I hit?" (its handler `$98E8`-`$9939`,
  `src/experiments/callers-of.ts`): `$B8CE` looks at bit 6 only, then the facing and `$E6` (one hit a
  blow). It never reads bit 0; nothing on level 1 does — there the game has no gun. The later
  levels' enemies read the shots' mark themselves.
- A blow puts the thug in state 6 (it reels), its state 1 handler `$9B29` takes a point off its
  health `$04E7,X` (`$9B37`), at 0 state 8 (it dies) — `src/experiments/slot-writes.ts`.

`src/shots-hurt.ts`: on the truck stop and in the bar (`$D1` 6, 8), when a thug asks `$B8CE` with
a shot's mark on it, the mark is taken off and the routine answers as for a blow — on to `$B8F6`
(SEC / RTS) with A = 0. `src/experiments/weapon-tas.ts` (HURT=1, gun 6 from frame 1 535, B tapped):
the thug in slot $1E is hit at 1 663, 1 675, … 1 742, its health 4 → 0 (a point every two hits, as
with fists), state 8 on 1 744, gone from its slot on 1 811 (`runs/death-check.ts`). The play page
installs it (`src/play/game.ts`); a cheat of the page, the cartridge's code is not changed.

## 19. Two guns and a power; one shot, one plain enemy

The user saw no change between the guns of §17 and wanted shots that kill as later levels' do.
- **`$E9` is the gun in hand, not only "a gun or not".** The player's pose table is picked by it
  (`$9AEE`: `LDX $E9 / LDA $9B18,X`): 0 the fists, 2 the bar's gun held at the shoulder, 1 the big gun
  held low that Cyberdyne gives (the run: 2 from frame 9 005, 1 from 18 579). `runs/poses.ts` draws the
  T-800 firing with each. §17 always set 2, so only the shots changed between "guns".
- **`$EA` is the power the screen before a level gives** (`$B44A`, the weapon screen's rating; the
  run: 0 with the bar's gun, 6 with Cyberdyne's): the shot's object and how many may fly at once
  (`$9E57`-`$9E6C`).
- The play page has a gun list (as the game, fists, the bar's, Cyberdyne's) and a power list (0-6;
  picking a gun sets the run's power for it).
- **One shot kills a plain enemy on level 1.** `src/shots-hurt.ts` now puts a plain enemy's health
  to 0 before answering `$B8CE` as for a blow: it reels and dies (`runs/death-check.ts`: shot on
  1 663, state 8 on 1 677, gone 1 696; the next thug likewise on 1 879-1 912). The bar's boss
  (`$0547` $24, health 6 — `src/experiments/enemy-kinds.ts`; plain ones: $0B health 4, $0D 5, $0A 1)
  takes a shot as one blow.

## 20. Shots on the bar's boss

The user found the shots did nothing to level 1's boss. Its handler (`$E17D`, fixed bank) asks
`JSR $B8CE` at `$E19A`, then `$DE66` with $16: is the T-800 within 22 px across (`$DE10`)? — a fist's
reach; a shot from further fails there. Past it: in state 7 (stunned) a blow takes a point of
health (`$E1BD`-`$E1C6`: `DEC $04E7,X`, knocked back, state 5; below 0, state 6, dying); in states 5
and 6 no blow is taken; else the blow stuns it (state 7). With the T-800 out of reach a stunned boss is
up again the next frame (state 4), so through its own test shots from afar only ever stunned it.

`src/shots-hurt.ts` (the play page): when the boss asks `$B8CE` with a shot's mark on it (its return
address on the stack is `$E19D`), the return address is dropped and it goes on at `$E1BD`, the blow on
the stunned boss — unless it is in state 5 or 6 (CLC / RTS, the shot spent).
`src/experiments/boss-check.ts 8480` (Cyberdyne's gun at power 6, B tapped from 108 px off): a point a
shot, health 6 → -1 in seven shots (8 495-8 567), state 6, gone on 8 786, and the level goes on. The
plain enemies still die of one shot (`src/experiments/death-check.ts`).

## 21. The same as Game Genie codes (`src/game-genie.ts`, `fceux/GAME-GENIE.md`)

The user wanted codes any player can type into FCEUX. A Genie code only changes a byte the CPU reads
from the cartridge (here eight letters: with the byte to compare, so a switched-out bank is left
alone) — no RAM, so every change of the play page is made in the code. `src/game-genie.ts` encodes
and decodes the letters (checked on Super Mario Bros.' SXIOPO = `$91D9` ← $AD) and puts codes on the
NES's reads; `src/experiments/gg-try.ts <from> <frames> <sets>` (or CODES="…") runs the TAS to `from`,
then puts the codes on and taps B. The sets (`SETS` there):
- gun: `$9DC1` `LDX $E9` → `LDX #$02`; ammo: `$9DFE` the no-rounds branch → 0; pose: `$9AEE`
  `LDX $E9` → `LDX #$01` (or #$02); power6: the three `LDY $EA` → `LDY #$06`.
- askShot: `$B8CE`'s `ASL / BPL` (bit 6, a fist) → `LSR / BCC` (bit 0, a shot's mark).
- takeMark: `$B8EA`-`$B8EE` (`INC $E6 / LDA #$00 / LDY…`) → `DEC $04E8,X / SEC / RTS`: the mark is
  taken off as the hit is answered (it is set, so DEC clears only it); without it nothing on level 1
  clears bit 0 and one shot melted the boss a point every 10 frames.
- oneBlow: `$9B3B` the "still alive" branch after `DEC $04E7,X` → 0: a plain enemy's blow is its last.
- boss: `$E1A5` the reach test's branch → 0, `$E1BC` → 0 (`BNE` falls into `$E1BD`, the blow on it
  stunned).

Tried and dropped: marking a shot as a fist too (`$9CBE` `ORA #$01` → #$41) — bits 5-7 are redone
every frame (`$A59C`/`$A5AB`) before the enemy reads them, nothing was hit; clearing bit 0 in that redo
(`AND #$1F` → #$1E at `$A5A2`, `$A65A`) — the mark is gone before the enemy asks, nothing was hit.

Checked with the letters themselves (CODES=): from frame 1 535 the thugs die of one shot each (1 663 →
1 677, 1 879 → 1 893, as with the page); from 8 480 the boss dies on 8 567 after seven; from power-on
the game runs on to level 1 with the codes on; in the hospital (12 950) its enemies take the shots
in their own way as before.

## 22. The objects table (`src/objects-table.ts` → `out/levels/kinds.json`, `out/levels/kinds/`)

As Cliffhanger's, for xrom's Objects chapter (the user's ask): every kind of object, one picture a
kind, its group, how many the spawn lists place, on which levels. Seen at `http://127.0.0.1:4330/objects`.

- **A kind is the slot's handler, `$0547,X`** — byte 1 of a list entry's kind (§15); the game's own
  code sets it for what no list places. 56 kinds are ever in a slot over the run
  (`src/experiments/enemy-kinds.ts 0 43000`).
- **Which sprites are whose, exactly** (`src/experiments/oam-writers.ts`, `oam-slots.ts`): the frame's
  loop (`$8076`/`$808A`, bank 4) calls `$80AE` for each slot with a kind; the drawer (`$8300`-`$85FF`)
  reads the slot's mirror byte `$0527,X` (then `$0528,X`) before laying its sprites, so the sprites
  written after that read are that slot's. Left out: the status bar's (`$AD44`/`$AD49`), the
  page's clearing (`$8027`, `$80A7`). The page is the one the next `$4014` sends; each sprite is drawn
  with the CHR banks of its own line and the frame's sprite colours; per kind the commonest set, among
  the common ones the fullest (the T-800: the commonest, in the hospital — on the bike he is all bike,
  on the truck stop dark on the night).
- **The T-800's shots** are the kinds that come into a slot on the frame `$ED` goes up
  (`src/experiments/shot-kind.ts`): `$01` (his gun, 61 of 61) and `$2F` (from the bike, 100 of 114).
- **The bike level's obstacles are the road's own tiles.** The car `$18` (and `$36`), the crate `$1B`,
  the oil `$26`, the overturned car `$33` lay no sprite (only the clearing writes the page while they
  are on), and the frame differs from the decoded road nowhere near them — 0 pixels on every frame
  tried, the road fitting at −4, 2 (`src/experiments/bg-try.ts`; one routine writes the whole field,
  `bg-writers.ts`). Their slots are only what the bike runs into; their pictures are cut from the road
  round the list's first place (`src/bg-objects.ts`, boxes measured on `6-corridor.png`).
- **The T-1000's truck `$1C`** stays at the bike's left edge and the drawer clips its sprites there: it
  is never on the screen whole; the table has the fullest part seen (32 sprites).
- **Eight kinds lay no sprite and are not in the road**, left out of the table: `$0E` (7 216 frames in
  a slot on the truck stop and in the bar, the list's every 256 px at y 128), `$20`, `$29` (hp 80, at
  the hospital's doors and Cyberdyne's), `$30`, `$31` (the steel mill's end), `$35`, `$38`, `$39` (one
  frame) — triggers and controllers by their places (`src/experiments/unseen-kinds.ts` cuts the frame
  round each: nothing drawn at any).
- **`$2A` is three people, told apart by `$05A7,X`** — set from byte 4 of the list entry's kind: 0
  Sarah at the hospital's end, 2 Sarah and 3 John at the steel mill's (the two `$2A` slots of frame
  42 807 differ there, `src/experiments/slot-diff.ts`). The user asked where John was: one picture a
  kind had shown only Sarah. They are rows `$2A.0`, `$2A.2`, `$2A.3`. A set drawn past the movie's end
  (the game fading, other banks) can draw empty; the next one is taken then.
- **The names are read off the pictures in place** (`src/experiments/kind-frames.ts`: the frame each
  picture was taken from): 49 rows — the T-800, 7 enemies (the T-1000 `$02`: a policeman in the
  hospital, liquid metal in the steel mill), 2 bosses (the bar's, the T-1000's truck), 3 shots, 15
  hazards, 5 pieces of gear (energy, the bomb and its set place, the key card, the deposit), and 16
  others (the doors drawn open as dark sprites over the wall, the elevator, Sarah twice, John…). Not
  checked by ear or by the user yet: `$05` (the elevator car's roof), `$09`
  (the overpass's dark), `$13` (a black square over a hook's chain), `$1A` (a tick), `$27` (a dirt bike
  at the channel's end).

## 23. The biker on a motorbike (`$0A`) cannot be killed

The user asked whether the truck stop's biker on a motorbike can be killed. No:

- Its handler (`$B96E`, bank 1 at `$A000`; the handlers' table is `$DBEB`/`$DC25` by `$0547`, read at
  `$DBCE`) never asks `$B8CE`, never reads a shot's mark (bit 0 of `$04E8`) or a fist's (bit 6), and
  never touches its health `$04E7` (1 throughout). It waits off the screen at x 434 (`$05A7` ≥ 0),
  then rides left; when it touches the T-800 (bit 7 of `$04E8`, within 16 px across by `$DE66` and 8
  down, `$E8` ≠ 2) it hurts him (`JSR $EADF` with 8), takes state `$FF` (`DEC $05A8`), rides off the
  left edge and waits again at 434.
- In the run (`src/experiments/kind-fate.ts 0a`): seven rides, health 1, state 0, no hit flag ever —
  the TAS jumps them all.
- Tried (`src/experiments/biker-shot.ts`): from frame 2 478, the T-800 standing, punching (PUNCH=1) —
  a fist's flag on frame 2 531, nothing happens to the biker; it runs him down (state `$7F`) and rides
  on to x 79, then waits again. Shooting with the play page's codes — a shot's mark on it for 126
  frames (its handler never takes it off), health 1, state 0 throughout.

## 24. A shot kills the biker on a motorbike (the play page, Game Genie codes)

The user asked for it after §23.

- **How the game kills an enemy** (`src/experiments/kind-maker.ts 08`): a thug dying (state 8,
  `$9B41`) goes to `$B92D` — `PLA / PLA`, then `$B92F`-`$B945`: its picture `$04A7/8` kept in
  `$0567/8`, `$05A7` = $30, its kind `$0547` = **`$08`, the dying enemy**. `$08`'s handler (`$B946`)
  counts `$05A7` down, hides the picture three frames in four, and frees the slot at 0 (`$DF17`) — 48
  frames (the run: slots 1a, 1e, 1c from 1 737, 1 917, 2 032, 48 frames each). `$08` in the objects
  table, named "a thrown biker" from its picture before, is this.
- **The play page** (`src/shots-hurt.ts`): when the biker's handler `$B96E` starts with a shot's mark
  on it (bit 0 of `$04E8`) while it rides (`$05A7` bit 7), the mark is taken off and it is made `$08`
  as above (`$B945`, RTS).
- **As Game Genie codes** (`fceux/GAME-GENIE.md`, the set `biker` of `src/experiments/gg-try.ts`): the
  riding code's random engine roar (`$BA01`-`$BA12`, `LDA $66 / AND #$1F / BNE / JSR $C76E …`)
  becomes `LDA $04E8,X / LSR A / BCC $BA13 / JMP $B92F` — 8 codes (`$BA06` is $0C already). Two of the
  bytes compared ($BA01 $A5, $BA03 $29) are found in bank 14 too, which never sits at `$A000` (banks
  1, 3, 13 only over the whole run). The roar's random number is not drawn any more, so the game's
  randomness differs from there (no matter to a player; a TAS would not keep in step).
- Tried (`src/experiments/biker-shot.ts`, from frame 2 478, the T-800 standing and shooting): with
  HOOK=1 the biker hit on 2 503 is `$08` on 2 504; with SETS=gun,ammo,biker on 2 507-2 520; it blinks
  out and the list puts a new biker waiting at x 434 later.
- **Not a hang:** with every enemy of the first wave dead early (oneBlow), the game shows its red
  "TARGET PROGRAM / FIND LEADER / USE ARROWS ← → TO LOCATE TARGETS" screens for ~950 frames, the
  objects stopped — the TAS sees them too, shorter (2 575-2 625). Noted in GAME-GENIE.md.

## 25. The bikers in white vests (`$0D`) and one shot

The user found the bikers in white vests no longer died of the first bullet in the Play button's
player (cheats.json, §21's codes); on the play page (`src/shots-hurt.ts`) they did. §21's codes had
been tried on the thugs `$0B` only.

- `$0D`'s handler (`$B0A8`, bank 1) asks `$B8CE` and then, unlike `$0B`, a fist's reach
  (`LDA #$10 / JSR $DE7E` at `$B0EB`) or a punch's pose (`$E3` ≥ $1C), and takes the blow with its own
  `DEC $04E7,X / BPL` (`$B0FF`; health 5, state $0B reeling, $0C dying) — oneBlow (`$9B3A`) is not on
  its way. With §21's codes a shot took a point, and only from close by (`gg-try.ts 2830 300`,
  FACE=right, KINDS=0d: health 5 → 4 → 3 …).
- Four codes more (the set `vest`): `$B0EB` → `JMP $B0F8` (no reach test) and the `BPL` at `$B102` →
  the next line. With them (and through the player's own `Cheats`, alien-3/src/play/cheats.ts, from
  cheats.json) the six bikers in white vests of frames 2 830-3 530 die of their first hit, health
  full (2 944, 2 987, 3 145, 3 238, 3 348, 3 419); the thugs `$0B` still die of one (1 684, 1 911).
  While a biker in a white vest jumps down from the truck (states 1, 4, 6) shots pass him, as in the
  game.
- The codes' compared bytes are each in bank 1 only. In GAME-GENIE.md and in cheats.json's "Level 1"
  (now 12 codes).

## 26. Shooting in the jump

The user asked for it. The T-800's modes go by `$E8` through the table at `$994C` (an RTS jump at
`$9941`): 0 standing and walking, 2 the jump (`$9C62`), $0C a punch, $0E a shot. Only mode 0 reads B:
the scanline IRQ sets `$0717` on a press, `$99F7` takes it to the attack `$9DBA`; the jump reads none
of it and clears it on landing (`$9C7E`). The attack's gun path ends in mode $0E (two frames still,
then mode 0 — on the ground a stand, in the air a straight fall), so calling it is not enough: the
jump's mode must be put back.

- There is no room for that in the code: no run of free bytes in the fixed banks or the player's bank
  (the one 25-byte run, `$9E88`, is a table). The cartridge's RAM is: the board's $6000-$7FFF is never
  protected (`$A001` is never written), the game never writes there and reads only `$713D/$713E`
  (`$92A9`, `$8C07`, `$8DEA`).
- So the cheat lays a routine at `$6000`-`$6016` as held cells (`src/cheats.ts` JUMP_SHOT): `LDA $0717 /
  BPL / LSR $0717 / JSR $9DBA / LDA #2 / STA $E8`, then the jump's own animation step `LDA $F6 / BMI /
  JSR $9EB7 / RTS`; and three Genie codes turn that step at `$9CE4` into `JMP $6000` (each compared
  byte in bank 2 only; banks 0, 2, 4, 6, 8 sit at `$8000` over the run). The player's cheats now answer
  reads, as FCEUX's do, so held cells may be code (alien-3/src/play/cheats.ts).
- Tried (`src/experiments/jump-shot.ts 1700`, through the player's Cheats and cheats.json): a jump with
  B on its 8th and 20th frames — without the cheat no shot; with it shots on 1 709 and 1 721, the
  jump's heights frame for frame the same as without (128 … 102 … 128, mode 0 on landing),
  runs/jump-shot.png. Not tried in FCEUX; GAME-GENIE.md lists the 23 cells for its Cheats window.

## 27. The rounds kept; the jump's routine in the console's RAM

The user asked for "rounds never run out" as a hack of its own, and for one Lua script of the
chosen hacks on xrom's Hacks page.

- §17's `ammo` only lets an empty gun fire (`BEQ` at `$9DFD`): the count still goes down (`DEC $EB`
  at `$9E11`), and at none the gun is dropped (`$E9` = 0, `$9E15`). Three codes more (`ammoKeep`):
  `DEC $EB / BNE $9E19` → `JMP $9E19` — no round spent, the gun never dropped (each compared byte in
  bank 2 only). Tried in the hospital from 13 070, B every 10 frames, 20 shots: without, the rounds
  go 53 → 36; with `ammo` and `ammoKeep`, 55 throughout and the gun kept. The cheat "Rounds never run
  out" is both; "A gun from the start" needs it (on level 1 the T-800 has no rounds).
- The jump's routine (§26) moved from the cartridge's RAM at `$6000` to the console's own at `$07E0`:
  whether FCEUX's MMC3 answers at `$6000` before a game turns its RAM on is not sure, and the
  console's RAM is always there. `$07C6`-`$07FF` is never read or written over the whole run (every
  CPU access of the TAS, power-on to the end); the routine is `$07E0`-`$07F6`, the Genie codes
  `JMP $07E0` (GKVPKGSX EVVPSGVY YEVPVGAL). Tried as the Lua script does it — the codes on, the
  cells written before every frame — shots in the jump on 1 709 and 1 721, the jump to its landing.
- xrom's Hacks page builds one FCEUX Lua script of the ticked hacks (`emu.addgamegenie` for every
  code, taken off by `emu.delgamegenie` when the script stops; the cells written every frame by
  `memory.writebyte`): the five functions are in FCEUX 2.6.6's binary; the script has not been run in
  FCEUX.

## 28. The T-800's own cheats: immortal, lives, walk, jump, punch

The user asked for them (and for a run's speed: the game has no run — the T-800 walks, at one speed).

- **Health** is `$071B` (56 full, `$AC74` at a level's start); a blow on him goes `JSR $EADF` → `$EAFC`
  (`EOR #$FF / SEC / ADC $071B`: health less A; below 0 → 0 and `$CF` |= $80). Immortal: `EOR #$FF` →
  `LDA #$FF` — the sum is the health itself (OXNVKXPK, the fixed bank). Standing still from 2 478 for
  600 frames: without, health 56 → 0 (the biker, the thugs); with, 56 throughout.
- **Lives** are `$071C` (4, 3, 2… seen at each death: "TERMINATED", then back at 56). `DEC $071C` at
  `$8196` (bank 2) → `LDA $071C` (SXOATOVK; its `BMI` then never game over). Dying from 2 478: 4 → 3
  without, 4 kept with.
- **Walking**: mode 0 moves `LDA #$02 / JSR $9A70` (left, `$9A1D`) or `JSR $9AAB` (right, `$9A39`),
  2 px a frame. Left's #$02 → #$03; right's #$02 is bank 8's too (the sound driver's bank, at `$8000`
  while it plays), so its `LDA #` becomes `ADC #` (A 0, carry set there: 3) (LAOOVZZA PTUOOXOX). Right
  for 59 frames from 1 700: 106 px → 154 (left is walled by the screen's edge there).
- **Jump across**: the jump's own `LDA #$02` at `$9CD3`/`$9CDF` → #$03 (LESPKGZA LEVPEGZA): 2 → 3 px a
  frame in the air, a jump's 70 px across → 105.
- **Jump height**: the jump starts `$F1`/`$F2` (its speed up) at `LDA #$FC` (`$99EC`); #$FB: 48 px up
  for 26, 48 frames in the air for 36 (UNVOSOKN); #$FA would be 77.
- **Punch**: a thug's blow is `DEC $04E7,X / BNE` (`$9B37`, §21's oneBlow) and a vest's its own `BPL`
  (`$B102`, §25): both → the last blow (AAUOULZA AAELLPZA). Fists from 1 640: the first thug down on
  1 660 (health 2 left) with, on 1 720 after four punches without. With the gun codes B fires instead.
- Every compared byte was looked for in the banks that sit at its window (bank 2's at `$8000`: 0, 2,
  4, 6, 8; the fixed bank's are its own) — the walk's right is the one that needed another way.
- The hacks page's clips of these show the game above and the hack below (src/hacks.ts `compare`): the
  walk and the jumps in the hospital's grey (the T-800 is dark on the night), immortal at the truck
  stop with the energy bar, the punch on the truck's roof; lives a still of "TERMINATED".

## 29. How much: levels of the walk and the jumps; the camera kept up

The user asked to choose how much faster and higher, from a little to the most. Each is now a `pick`
of levels in cheats.json (one at a time), measured as §28's were:

- **The camera** stopped a faster walk: it follows at `$9867`[|`$072D`| / 16], `$072D` growing while
  the T-800 is past the screen's middle and held at $7F — the 8th, `$986E`, 2 px a frame. So a T-800
  walking 3 or 5 reached the right edge (screen x 229) and went on at 2. `$986E` → #$05 (IAVOVAZA,
  bank 2 only): the camera never moves more than he has gone past the middle, so plain play is as it
  was (150 frames right: 300 and 282 px with and without it, in the hospital and at the truck stop).
- **Walk**: ×1.5 (§28's two codes and the camera: 450 px in 150 frames for 300) or ×2.5 — left's #$02
  → #$05, and right's `JSR $9AAB` at `$9A3B` → `JSR $07C6`, a routine kept in the console's RAM
  (`LDA #$05 / JMP $9AAB`; `$07C6`-`$07CA`, never touched by the game, §27): 750 px in 150 frames.
  Right's own #$02 at `$9A3A` cannot change: bank 8's music reads that byte (8 times over the run).
  Left is walled by the screen's edge — the camera does not go back — so it shows no gain there.
- **Jump height** (`$99EC`'s first speed): #$FB 48 px up (×1.8), #$FA 77 (×3), #$F9 113 — the T-800's
  feet at screen line 15, his head over the top (#$F8 is no more, 127).
- **Jump across** (`$9CD3`/`$9CDF`): 3 px a frame (×1.5) or 5 (×2.5) — 70 px across → 105 → 175; 6
  and 7 go no farther; 4 is left out: with an even step the walls' tests (`x & 7` ≥ 6 right, < 2
  left) may never come up.
- The hacks page shows each with the game and every level side by side (src/hacks.ts `variants`): the
  jump's heights in columns at the truck stop's open sky, the walk and the jump across in rows in the
  hospital.

## 30. A level's own: the bike's no-clip, the elevator's cards, Cyberdyne's bombs

The user asked for a no-clip for level 2, for the elevator's key cards (level 3) and for the bombs
(level 4), and for the hacks grouped by the T-800 and by level, with switches on the page.

- **Level 2, through everything.** The road's obstacles (`$18` car, `$1B` crate, `$26` oil, `$33`
  overturned car, `$36`; handlers `$BAD5`, `$985F`, `$983C`, `$BAFD`, `$BAA1`) all ask `$BB1F` (bank 1):
  it counts the object's life down and answers a hit with `SEC` at `$BB88` — then a blow (`$EADF`)
  or, at speed, a crash (`$D042` #$80). `SEC` → `CLC`: no hit, the life kept (AOEUEUAU). The gates `$34`
  (§22's "grate") kill with a wrong lane (`$0749` outside $18-$3A as the bike passes): `LDA #$80 / JMP
  $D042` at `$BF7C` → `LDA #$00` (AANUSYEA). The T-1000's truck, caught up, takes a point a frame
  (`LDA #$01 / JSR $EADF` at `$9707`) → `JMP $9711` (GGEPYNOX PPEOAYPA NPEOPYAZ). Tried with no pad
  at all from 9 460: without, energy down from 9 602 and dead on 9 670; with the five, no blow and no
  death, and the bike rides the channel to the hospital (area 1 → 3 by 12 760).
- **Level 3, the elevator.** Cards held are `$0736` (the hospital's five, one a floor: 13 107-16 189);
  a door (`$06`, `$A86C`) rides only if `$0736` ≠ `$0737`, the cards at the last ride (then
  `$0737` = `$0736`), else `JSR $D042` #$01 (the red "no" screen). `BNE` at `$A899` → `BCS` (never
  fewer: always) (EUOXOAEI). Up at the door just after a ride (13 575): without, no ride; with, it
  rides (area 4 from 13 627).
- **Level 4, the bombs.** `$073E` is held (HOLDING), `$073F` left at the deposit, `$0736` bombs
  taken; the deposit (`$32`, `$BEA5`): in the first part a touch adds the held to `$073F` and at ten
  (`CMP #$0A / BEQ` at `$BED0`) the planting starts — `$073F` 8 to take, the timer 80 (`$0740`/`$0741`
  decimal digits; `$0742` frames to a second, `$AB6E` in bank 3; at 00 the T-800 is terminated); in
  the second a touch takes one a frame up to two (`CMP #$02` at `$BEF3`). Codes: the first delivery as
  all ten, `CMP #$01 / BCS` (PESLOVZA EUSLXTEY: at the run's first, 21 331, the planting starts with 2
  held); all at once, #$0A (ZENLKTZE: at the deposit 30 337 — 8 held by 30 344, for 2); the timer,
  `DEC $0742` → `LDA $0742` (SZVXVUVK: 78 kept from 29 960 to 30 600).
- The hacks page groups them (hacks.json `group`, src/hacks.ts GROUPS): the T-800's own, then level 1
  to 4, with "all" and a switch a group at the top (HacksBoard).

## 31. Level 1 unlocked: the truck stop and the bar open to their ends

The user asked for level 1 and its bar without the locked screen, to run straight to the end
(`src/experiments/unlock-try.ts`).

- **The lock.** The camera's stop, `$03D0/1`, is a wave's: `$A498` (bank 3) does `LDX $F8 / LDA
  $A4AD,X / STA $03D0 / LDA $A4B6,X / STA $03D1 / LDA $F451,X / STA $0744` — `$F8` the wave, `$0744`
  its bikers still to come. The stops: the truck stop's waves 0-5 at 448, 1 072, 1 520, 1 856, 2 192,
  2 288; the bar's 6-8 at 80, 288, 496. A wave beaten (`$0744` = 0) is the next (`INC $F8 / JSR
  $A498` at `$AA28`), but not after 5 or 8, the last; the bar starts at 6 (`LDA #$06 / STA $F8` at
  `$A424`). `$A498` is called only in the truck stop (area `$D1` 6) and the bar (8).
- **Unlocked.** `LDX $F8` → `LDX $D1` (OSOXPKEY): the area picks the stop, and the table's 6th and
  8th are made the two last stops — the 8th is the bar's already; the 6th `$0050` → `$08F0`
  (ENUZLGAI AEUXGGAE). Every wave then has `$F451[6]` or `[8]` bikers (4, 3).
- **The bar's door** (`$A98B`, every frame of the truck stop): the T-800 standing (`$E8` = 0) at x
  `$09C0`-`$09CF` and y below `$C9` — on the step at the back, which the TAS jumps onto at 2 422 —
  is taken into the bar (`$06F8` = 5); no wave is asked. The bar's end is its boss (`$24`): its death
  (`$E312`, the fixed bank) is the level's end (`$06F8` = 1) and the shotgun (`$E9` = 2); no wave is
  asked there either.
- **The red screens.** Walking on past a wave, the arrow over the T-800 (`$23`, `$90AA`, bank 0)
  starts the game's red "TARGET PROGRAM / FIND LEADER" screens (`JSR $D042` #$01, `$A1` = $0C, ~850
  frames, every object stopped) when the area is the truck stop and none of the wave is beaten yet
  (`$0744` = `$F451,Y`) or its own count `$05A7` is under $14. Held right from 1 500, the unlocked
  T-800 stood in them from 1 932 to 2 855. `LDA $D1` at `$9112` → `LDA #$00` (OZOPZPSX AAOPLPOI):
  never the truck stop for it, no screens (both compares bank 0's alone, at `$8000`).
- **The bar at its boss.** `LDA #$06` at `$A424` → #$08 (AAXZIGTE): the bar starts at its last wave,
  the boss's.
- Tried from the run's frame 1 200 (the level's start) with right held, immortal, A on the step,
  up at the door: with the five codes the bar from 3 267 (the TAS: 6 777; without the red screens'
  two, 4 267); with the bar's code the boss out at ~3 780 as the T-800 walks to the bar's end
  (x 740); with the gun, level 1's and the boss's codes and B tapped at him, level 2 from 4 202 (the
  TAS: 9 019). The camera codes' compares are bank 3's own at `$A000` (`$A4BC`'s 00 is in bank 11
  too, never there).

## 32. The T-1000 dies of the first blow

The user asked for the T-1000 killed at the first try (`src/experiments/t1000-try.ts`).

- **He is `$02`** (handler `$9CDB` in bank 0, its states' routines `$A1AA` and flags `$A236` by the
  state `$05A8`). In the hospital (encounter `$0587` = 3) he walks at the T-800 (state 2) and hits
  him (8); a shot (`$04E8` low bits, `$9D83`) adds 7 to his harm `$0588`, a punch (`$B8CE`, `$9D73`)
  $11, and either knocks him back (state $0A, `$A2B1`, bank 1).
- **Knocked back, then:** his harm against the encounter's `$A4B1,Y` (7F for all but the 2nd's 1F):
  below and under 8, he walks again (2); below, 8 or more, he reels (`$0B`, the harm going down);
  at or over it, `$A4A9,Y` (4 1 7 7 4 4 1B 1E) below $1E — he splashes apart (state 9: harm 7F and up
  again from state 7), else he is gone (state `$1F`, `$A309`: kind 0, the level's music back by
  `$FC1D`). Only the 8th encounter's is $1E (the T-1000 the run meets in area 2, the hospital's
  elevator, at 15 476 and 16 191).
- **The code:** `LDY $0587,X` at `$A2DC` → `SEC / BCS $A2F2` (AUSXGXKU EUSXIZNA LOSXTZIA) and `BCC
  $A304` at `$A2FD` → the next line (AENXTZIA): the first knock-back ends in `$1F`. Shot from 16 810
  (the hospital's T-1000 at 16 800) with the gun codes and B tapped, turned right: knocked at
  16 843, `$1F` at 16 851, gone at 16 895 and not back in 1 500 frames. All four compares are bank 1's
  own at `$A000` (`$A2DE`'s 05 is in bank 14 too, never there).
- **The steel mill's T-1000** (encounters 0 and 4, area 0) is the game's wrestling: states 4, $0C, 3,
  $22, $21 have flags 7 or B — bit 0 no shot, bit 1 no fist — so the code does not touch them. With
  the code and the TAS's own pads, the hospital (14 000-18 500) and the mill (35 000-41 500) run as
  without it, every T-1000 state change on the same frame.

## 33. The bike slower

The user asked for the flood channel's speed slowed down.

- **The speed** is `$074E` (0-255; `$8C13`, bank 2): with A held (`$82` bit 7) it grows by $12 a
  frame, let go it falls by 6 (by $10 with `$81` bit 7), never below `$074F`. The bike moves
  `$8D39[$074E / 8]` (1 1 1 1 1 1 1 1 1 2 … 2 3 … 3: 1 for 0-71, 2 for 72-175, 3 for 176-255) px a
  frame down (`$0754`) and twice that across (`$0753`): the camera `$C4` += `$0753`, `$C6` -=
  `$0754` (`$8B89` → `$9FB8`, `$9F8D`).
- **The least speed** is set once at the level's start: `LDA #$91 / STA $074F` at `$82D8` (bank 2) —
  145, 2 down and 4 across, the speed the whole run rides at (its pads never press A: 145/145 on
  2 997 of the channel's frames). Nothing in the game goes below it.
- **The code:** #$91 → #$00 (AESEPZOP): with A let go the bike falls to 1 down, 2 across — half
  speed; A still takes it to 3 and 6. One compare, bank 2's own at `$8000`. Tried from 9 400 with no
  pad and the no-clip: the channel ridden in 5 897 frames (to the hospital at 15 297) for 3 017
  (12 417) at the game's speed. Without the no-clip and with no pad at all, the bike is lost at either
  speed (the T-1000's truck, the road): it does not come of the slowness.

## 34. B kills every enemy at once

The user asked for a mega cheat: the punch's button kills every enemy on the screen
(`src/experiments/kill-try.ts`).

- **How the game's enemies die.** A biker on foot (`$0B`) or in a vest (`$0D`) falls (its state 8),
  then counts off the wave (`DEC $0744` at `$9B46` / `$B248`) and goes to `$B92F` (bank 1): its
  picture `$04A7/8` kept in `$0567/8`, `$05A7` = $30, kind `$08`, whose handler `$B946` blinks the
  picture for 48 frames and empties the slot (`$DF17`). Over the whole run kind `$08`'s handler and
  the guards' (`$B58F`) run from bank 1 at `$A000` in every area that has enemies: the object
  handlers have it there, so a `$08` made anywhere dies the same way.
- **When B is pressed** (`$99F7`: `LDA $0717 / BPL / LSR $0717 / JMP $9DBA`) bank 3 is at `$A000` in
  every area, so `$B92F` cannot be called from there: the routine does its four stores itself.
- **Room for it.** Over the run's 41 000 frames no instruction reads or writes `$0193-$01CF` (the
  stack never goes below `$01D0`) nor `$07AD-$07BE`, besides `$07C6-$07FF` (§27). The routine,
  53 bytes, lies at `$0193-$01C7`; its six kinds at `$07AD`.
- **The routine** (src/cheats.ts KILL_ALL): for X = $1E down to 2, the kind `$0547,X` looked up in
  07 0A 1D 22 0B 0D (a guard, the biker on a motorbike, a SWAT officer, an orderly, the bikers on foot
  and in vests — the last two also `DEC $0744`), then `$B92F`'s stores, the blink 24 frames (the game's 48 are for a body lying; these still stand); at the end `JMP $9DBA`, the
  attack the press was for. `JMP $9DBA` at `$99FF` → `JMP $0193` (UPEPEXXL PAEPOXSP; both compares
  bank 2's alone at `$8000`). The T-1000 (his mill fights are the game's script, §32) and the bosses
  (the bar's ends the level by its own death) are not in the list. The first try branched past the
  `DEX / DEX` for a slot not in the list and spun on it (the CPU in `$019A-$01A0` from then on):
  `BMI` now goes to the `DEX`.
- Tried with the run's own pads and B at: 1 720 (the truck stop: three bikers, `$0744` 6 → 3, all
  three `$08` and gone, the wave's next ones coming), 7 200 (the bar), 19 060 (the hospital's guards
  `$07`), 23 000 (Cyberdyne's SWAT `$1D`): each enemy in the slots `$08` on the next frame, the game
  going on (Cyberdyne to the next area by 23 300).

## 35. Faster fists

The user asked for the T-800 to punch faster (`src/experiments/punch-try.ts`).

- **A punch** is the T-800's mode `$0C` (`$9D6F`): B (`$9DBA`, no gun) starts an animation script —
  the left fist `$9F31`, the right `$9F3D` by turns (`$E4`), a hook `$9F49` — of picture/frames pairs
  stepped by `$9EB7` once a frame (`$F6` the frames left): `16×2 17×4 18×6 17×2`, the command `$82`
  (`$9F23`: `$E4` bit 7, the next press now taken for the other fist, `$9DA9`), `16×1`, `$80` (the end,
  `$9EF1`: mode 0, `PLA / PLA` back past the caller). 15 frames a punch: B mashed every other frame,
  8 punches in 120 frames.
- **Not by the scripts' frame counts:** `$9F36`'s 06 is read from bank 6 at `$8000` too (4 times in
  the run, a 06 there as well), so a Genie code on it would change that bank's byte.
- **By the step:** `JSR $9EB7` at `$9D9C` (the punch's own call, bank 2) → `JSR $07CB` (UKOOSINU
  YEOOVSVP; both compares bank 2's alone), a routine in `$07CB-$07DC` (free, §27): `JSR $9EB7 / BIT
  $E4 / BMI out / JMP $9EB7 / out: RTS` (×2), or two extra steps (×3). The extra steps stop once `$82`
  has run: stepping on through it ran each punch to its end before the game could take the next
  press — single punches with 2 frames of standing between, ×1.5 only. A second step after the
  `$80` (back in mode 0) is harmless.
- Tried, B every other frame: from 1 570 (no one about) 8 / 15 / 23 punches in 120 frames — 4, 7½,
  11½ a second; from 2 830 (the bikers in vests) 20 / 37 / 59 punches in 300 frames and 5 / 6 / 8 blows
  on their health: a biker reels after a blow and takes none meanwhile, so more punches land, not
  all.

## 36. The bikers take blows faster

The user asked for the bikers to take blows faster: with §35's fists most punches hit the air.

- **A thug (`$0B`, `$98E8`, bank 0).** A blow (`$B8CE`) puts it in state 6 (`$9939` → `$9BEC`), whose
  animation must end (`$9B29`: `JSR $DEC2 / BCC`) before its health goes down and it is state 1 —
  then at once 5, its swing. Hits are let through by `$99D5[state]` (0 yes), but state 5 only when its
  picture is not $64 (`$990D-$9916`): its swing's wind-up, $64 for 14 frames. From 1 640 (the run's
  own pads): blows at 1 650, 1 680, 1 710, one in 30 frames.
- **The objects' animations** (`$DD9B`, fixed bank) are scripts in bank 9, which it maps at `$A000`
  for the moment (MMC3 R7): three bytes a step, the picture's word and its frames, a word of $80 and
  up the end (`$05A8` bit 7, which `$DEC2` answers). The thug's reel `$BAC8`: `64×4 68×8`; its swing
  `$BAA7`: `64×14 6B×4 6A×6 6B×4 6C×10 64×4`. A vest's (`$0D`) reel, state `$0B`: `$BD2C` `8B×6`.
- **The codes (PEKUSXAA PAXUVITA ELOPVPEI):** `$BACD` 8 → 1 (`$BACA`'s 4 is read from bank 1 at `$A000` too, 83 times
  in the run, so it stays: the thug reels 5 frames, not 12), `$BD2E` 6 → 1, and `BNE` at `$9916` →
  `BCS` (its pictures are all $64 and up: the wind-up takes blows). Over the run `$BACD` and `$BD2E`
  hold their values only in bank 9 and `$9916`'s `D0` only in bank 0 of the banks they are read from.
- Tried with the much faster fists (§35), B every other frame: the thug from 1 640 down at 1 667 (its
  three blows at 1 642, 1 650, 1 660) for 1 724 without the codes; a vest from 2 906, a blow every 5
  frames for every 10, down at 2 939 for 2 964. With the game's own fists the thug is down at 1 683
  for 1 720.

## 37. Start on any level

The user asked for the levels to be picked (`src/experiments/start-try.ts`).

- **The game's order.** A new game (`$8000`, bank 2) does `LDX #$00 / LDA $8037,X / STX $06F8 / STA
  $D1` at `$8013`: `$06F8` is the level's index into the areas at `$8037` — 6 (the truck stop), 1 (the
  bike), 3 (the hospital), 5 (Cyberdyne), 0 (the steel mill), 8 (the bar) — and after an area
  (`$8092 JSR $8DCE` returns) `$80A4` takes the next from `$06F8`, which the areas set themselves (the
  bar's door 5, its boss 1; the run: 1 on 9 005, 2 on 12 421, 3 on 17 430, 4 on 34 234).
- **The codes:** `LDX #$00` → `#n` at `$8014` (IAOAGAAA PAOAGAAA ZAOAGAAA LAOAGAAA GAOAGAAA: the bar, the bike, the hospital,
  Cyberdyne, the mill). Of the banks the run reads at `$8014` (0, 2, 4, 6, 8) only bank 2 has its 00;
  bank 5 has one too and is never there.
- Tried from the power-on with the run's pads to 1 250 (the title, Start), then right held and the
  immortal code: every one is in its area by 1 040 with health 56 and 4 lives, its own scenes first
  (the T-1000 and John for the hospital, the mission bonus for Cyberdyne and the mill). The bike rides
  (x 1 412 by 4 560), Cyberdyne gives its big gun (`$E9` 1) and walks (x 1 508 by 3 960), the bar
  walks (x 324 by 2 040), the mill plays (lives lost to it, right held). The hospital waits on the
  T-800's portrait for Start (the run presses it there, 12 464-12 698); with Start pressed it begins
  with the bar's shotgun (`$E9` 2).

## 38. Other enemies, a faster T-1000, and room in the console's RAM

The user asked whether four things could be made: the T-1000's speed; level 1's enemies all the
bar's boss; levels 3 and 4's enemies all the T-1000; Sarah and John killable. Three are cheats now;
`src/experiments/swap-try.ts` tries them (an area's spawn entries swapped, raw codes `GG=`, held cells
`RAM=`, or cheats.json's own `CHEATS=` through the player's Cheats; a picture every N frames).

- **The T-1000's speed.** His walk at the T-800 (state 2, `$A41D`, bank 1 at `$A000`) steps `LDA
  #$03 / JSR $DEB8 / JSR $DF51` at `$A45E` (the other floor's, `$F7` = $50, `LDA #$03` at `$A45A`
  without the `JSR`). `$DEB8` is `AND $66`: 1 px on three frames of four, 2 on the fourth — 1.25 px a
  frame, measured 10 px each 8 frames in Cyberdyne. `JSR $DEB8` → `JSR $DEBE` (its `RTS`, the 3
  kept): 3 px a frame (237, 261, 285, 309 each 8 frames); with `$A45F` and `$A45B` 3 → 4: 4 px a
  frame (359, 375, 391, 407 each 4 frames in the hospital, cheats.json's own). The T-800 walks 2.
  On the floor where `$F7` = $50 — the hospital's top, the T-1000 of 16 800 — the game's own step is
  already 3 (the T-800 walking left from 16 840, the T-1000 closing 1 px a frame on screen with the
  camera's 2): `t1000-fast` changes nothing there, `t1000-faster` makes it 4 (`$A45B`). The
  Hacks clip is on the first floor, a guard made a T-1000 (from 12 970: 1.25, 3, 4 px a frame).
  `$A460`'s `JSR` byte was the first try, but bank 11 has its 20 too and is at `$A000` in the run
  (`src/experiments/compare-banks.ts`: the banks with a code's compare at its window, and of those the
  ones the run ever has there); `$A461`'s B8 is bank 1's alone. Cheats `t1000-fast`, `t1000-faster`.
- **Level 1's enemies as the bar's boss.** Swapping the spawn entries' kind (`SWAP=6:0b,0d,0a:8037`)
  works and draws right — the boss's sprites are in the truck stop's banks — but the codes are fewer
  through the handlers' table: `$0A`, `$0B`, `$0D` (`$DBF5/6/8`, `$DC2F/30/32`, the fixed bank) →
  the boss's `$E17D`. Six codes, the bikers' own health (1-5) and places kept; three bosses at once on
  the truck stop's first screen. **Their death:** the boss's state 6 (`$E312`) ends level 1 (`JSR
  $D042` #1, `$A1` = 6, `$06F8` = 1, the shotgun `$E9` = 2): the first fake killed (the gun codes, B
  tapped standing from 1 250) took the run to the bike on 2 130. So the table sends them to a routine held at
  `$07F4` (`BOSS_STUB`): health `$04E7` below 0 — set by the blow that sends the boss to state 6, the
  next frame before his handler — empties the slot as Sarah's goes (`$F4C4`: `LDA #$02 / JMP $DF17`,
  the spawn entry marked done), else `JMP $E17D`. Tried: a fake killed on 1 950 vanishes, the truck
  stop goes on (`$06F8` 0); in the bar (start code 5) the real boss `$24` keeps his handler and his
  death: level 2 from 2 040. Cheat `boss-all`.
- **The screen stayed locked** (the user, playing it): a fake emptied as Sarah's goes never counted
  off its wave (`$0744`), so wave 0 never ended and the camera stopped at the first trucks (448). The
  stub's last instruction is now `JSR $9B46` (11 bytes still): the biker's own end in bank 0, there at
  `$8000` while level 1's enemies run (`compare-banks.ts`: its bytes bank 0's alone) — `DEC $0744`, the
  sound, `JMP $B92D` (`PLA / PLA`: this `JSR`'s return, then `$B92F`, kind `$08` blinking 48 frames,
  whose `RTS` goes back to the handlers' loop). `src/experiments/boss-run.ts` (a simple player: turn to
  the nearest, fire, else walk right; gun, level 1's and the boss's codes, immortal): waves 0 → 5,
  the stop 448 → 1 072 → 1 520 → 1 856 → 2 192 → 2 288 by 5 280 (the game's red TARGET PROGRAM
  screens after wave 0 included). The motorbike's fakes (`$0A`) count off too, which the game's
  motorbike never does: a wave may end with one of them left. With fists alone three bosses keep the
  T-800 knocked (`$E8` = $0C) and take nothing; a shot point-blank flies past one standing on him.
- **The T-1000 for the guards.** With his kind `$85FF` for the guards' (`SWAP=3:07:85ff`) the hospital
  is full of policemen T-1000 that walk at the T-800, shoot (kind `$21`) and splash. In Cyberdyne
  (`5:07:85ff`) they walk and fight but are drawn from the wrong tiles: the sprite banks there are 6F
  37 38 49 (the hospital's 70/71 37 38 39) — the T-1000 is in 39, and 49 holds Cyberdyne's own (SWAT,
  arms, bombs), so not made. The guards' kinds are shared by both areas (`$8E45`, `$8E4B`, `$92CE`,
  `$92E0`, `$85BC`), so the hospital's alone goes through area 3's spawn handler (`$801E`/`$8027`,
  bank 6, `$9243`) → a routine held at `$07AD` (`T1000_STUB`): it comes with the kind's address in
  `$8B`/`$8C` and Y = 6 (`$9216`-`$9221`); a kind of health 4 (byte 5: the guards'; the doors and
  the elevator's door $FF — the elevator's door has the guards' 40 in byte 6, so that byte cannot
  tell them — the T-1000 0) becomes `$8606`, the hospital's own T-1000 of encounter 6 (Y = 6 stored
  as its low byte). Tried with the start code 2: T-1000s where the guards were, the doors and the
  elevator's door kept; Cyberdyne's guards untouched. The orderlies (`$22`) are put by the hospital's
  own code and stay. Cheat `t1000-guards`.
- **Sarah and John** (`$2A`, handler `$F480`, by `$05A7`: `$F494` the hospital's Sarah, `$F4E5` and
  `$F4D3` the mill's) never ask for a hit; the hospital's Sarah ends level 3 when the T-800 reaches
  her (`JSR $D042`, `$A1` = 6, `INC $06F8` at `$F4C0`). Not made: a routine of its own is needed, and
  what follows her death (the level never ending, or the game over) is the user's to choose.
- **Room in the console's RAM** (`src/experiments/free-ram.ts`: every CPU access of the whole run): only
  `$0193-$01CF`, `$07AD-$07BE`, `$07C6-$07FF` are never read or written (the cartridge's RAM at
  `$6000` is not sure in FCEUX, §27; the fixed banks have no free bytes). The two new routines (17 and
  11 bytes) fit after two moves: kill-all's kinds `$07AD` → `$01C8`, right after its routine (its
  Genie codes the same), and the jump's shot `$07E0` → `$07DD` (one Genie code new: EVVPSGVY →
  SSVPSGVN). Both tried again as before: shots in the jump on 1 709 and 1 721, the three bikers of
  1 720 killed. The layout: kill-all `$0193-$01C7` and its kinds `$01C8-$01CD`; the T-1000's routine
  `$07AD-$07BD`; the fast walk `$07C6-$07CA`; the fast punches `$07CB-$07DC`; the jump's shot
  `$07DD-$07F3`; the boss's `$07F4-$07FE`.
- cheats.json (41 cheats), fceux/GAME-GENIE.md and the local xrom's hacks.json (its codes) follow;
  the xrom Hacks page has no rows or clips for the four new cheats yet.
