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

## 39. Playing level 1 as the bar's boss (in progress, 2026-11-19)

The user asked for level 1 played as the bar's boss (`$24`) instead of the T-800. Started on 11 % of the
usage limit, so each finding is written here as it comes; continue from the last line.
- **The drawer's frame.** `$80AE` (bank 4, `src/experiments/dis-bank.ts 4 80AE:60` — bank 4 is not
  mapped on most frames, so `runs/dis-live.ts` shows the wrong bytes) takes a slot's 16-bit frame number
  from `$04A7,X`/`$04A8,X` (X = slot × 2, the T-800 is X = 0) and reads a 4-byte entry at
  `$8807 + 4 × frame` (bank 4): the sprite list's pointer (`$93`/`$94`), a byte into `$0548,X`, and the
  1 KB sprite CHR bank for R7 (`$7C` caches it). So each frame brings its own tiles: drawing the boss's
  frame numbers in slot 0 should draw the boss, with no CHR work (his tiles are in the truck stop's
  banks anyway, §38).
- Plan: (1) list the frame numbers slot 0 uses in level 1 and the boss's (`src/experiments/boss-frames.ts`);
  (2) map each T-800 pose to a boss frame; (3) a hook where slot 0's frame is set (or in the drawer for
  X = 0) through that map, in free RAM; (4) try on the headless NES, then Genie codes and a clip.
- **Frames found** (`runs/boss-frames.txt`, run frames 2-9000): the T-800 uses `$001-$01B` (entries
  carry PRG bank 7 for the list at `$A5CD…$AAD3`, byte 2 `$69-$6D`) and `$0FF` (off screen); the boss
  `$08D` (133 frames, from 8 475), `$095` (102), `$096` (74), `$097` (107, from 8 814), `$099-$09E`
  (5 frames each, 8 505-8 530: one move), `$000` (81, not drawn). Byte 3 of an entry is the PRG bank
  for `$A000` (R7 — PRG, not CHR: hero 7, boss 5), byte 2 goes to `$0548,X`.
- **The poses** (`src/experiments/frames-sheet.ts` → `runs/boss-frames.png`): T-800 `$001` stands,
  `$002-$00A` walk, `$00B-$010` punch, `$011-$013` crouch / hit, `$014-$018` jump, `$019`/`$01A` hurt,
  `$01B` (not drawn at its first frame); the boss `$097` stands, `$099-$09E` walk (5 frames each),
  `$095` punches, `$096` is hit, `$08D` stands close. He is ~8 px taller. First map to try:
  001→097, 002-006→099-09D, 008→09E, 009→099, 00A→09B, 007→095, 00B/00C→08D, 00D-010→095,
  011-013→096, 014-018→097, 019/01A→096, 01B→097.
- **First try** (`src/experiments/skin-try.ts`, whole 4-byte entries copied, `runs/skin-try.png`): the
  boss IS drawn in slot 0 (1 607, on the tanker), in the T-800's colours; at 1 530 / 1 545 / 1 725 his
  tiles come out broken in part, and the run goes off the TAS (energy drains, PAUSED by 2 640) — byte 2
  (`$0548,X`) is likely read by the game's logic. Next: copy bytes 0, 1, 3 only.
- **Byte 2 is the slot's sprite CHR bank** (KEEP=0,1,3 drew the boss from the T-800's tiles: garbage), so
  all 4 bytes are copied. `src/experiments/skin-diff.ts`: the skin changes the game from frame 1 267 —
  `$0507`/`$0508` 0C/20 → 14/28: the drawer writes the slot's box (width/height) from the sprite list,
  so the boss is hit as a bigger body; the TAS goes off from there (expected — a played game, not the
  run). Still open: his tiles break in part at some places (1 530 by the truck, 1 545 on the cab,
  1 725's legs) — see who reads `$0548,X` (a 1 KB bank may hold only part of the boss's tiles).
- **Why his tiles break** (`src/experiments/skin-banks.ts`): `$B1-$B6` are R0-R5 (`$D000`); sprites
  use `$1000-$1FFF`, so R2 (`$B3`, tiles 00-3F) R3 (`$B4`, 40-7F) R4 (`$B5`, 80-BF) R5 (`$B6`, C0-FF).
  Slot 0's bank (`$0548` → `$B3` at `$803A`) is R2. Truck stop: B3-B6 = 69 79 7A 7B; the bar with
  its boss: 69 7B 7C 7D. Drawn in slot 0 the boss's `$08D` uses tiles 00-0E only (R2 — drawn right,
  1 607), but his walk (`$099-$09E`) also uses 92-99 (R4: 7C in the bar, 7A at the truck stop —
  the broken legs of 1 725), and 1 530's frame 83-89. So frames that reach past the slot's own 1 KB
  need the bar's R4/R5 (7C/7D). Next: either keep to boss frames whose tiles are all in R2, or set
  `$B5`/`$B6` to 7C/7D in level 1 (and see what the truck stop's enemies lose — bikers are in 79/7A?).
- **The boss's tiles span three 1 KB banks** (`src/experiments/skin-tiles.ts`, every T-800 frame drawn as
  one boss frame, tiles round slot 0 at 1 607; 56 59 5C 75 are a biker's): `$08D` and `$099` (the same
  stand) 00-0E; `$095` 19-1A 55-62; `$096` 63-72; `$097` 73-79; `$09A` 7B-82; `$09B` 83-89; `$09C`
  8A-91; `$09D` 92-99; `$09E` 9A-9F — counted from the slot's base, so his art is 7B 7C 7D (the bar's
  R3-R5). Slot 0's base is R2, so he needs R2-R4 = 7B 7C 7D; the truck stop has 69 79 7A 7B (enemies in
  79/7A): only the stand fits there. Holding `$B5`/`$B6` from outside breaks every slot (the drawer
  hands out banks itself) — `HOLD=` in skin-try.ts, tried, no.
- Ideas left: (a) in the bar (R3-R5 = 7B 7C 7D, as the real boss) give slot 0 the base R3 instead of R2
  — read how the drawer picks a slot's base past `$80FD`; (b) a CHR patch (IPS, not Genie) packing the
  frames we use into one 1 KB bank; (c) stand frame only (`$08D`) everywhere — a statue boss, cheap.
- **A slot's tile base is `$04C7,X`** (`$80EA` → `$8C`, added to every tile at `$81C0`, `$81FE`, …): the
  T-800's is 0 (R2). Idea for the truck stop (R5 = 7B): base `$C0` sends list tiles 00-3F to R5 (7B)
  and 40-7F (wrapping) to R2 = `$B3` = the entry's byte 2, so byte 2 set to 7C gives 7B+7C: `$08D`
  `$095` `$096` `$097` `$099` fit, the walk `$09B-$09E` (83-9F, 7D) does not — walk drawn as stands.
  The bar (R3-R5 = 7B 7C 7D) would take base `$40` with every frame. Trying: `skin2-try.ts`.
- **It works at the truck stop** (`SKIN=2 HOLD=4c7:c0 … skin-try.ts`, runs/skin-try.png): the boss drawn
  clean standing (1 607, 2 000) and punching (1 803). Some frames show a white lying figure: T-800
  frames outside `$001-$01B` (knocked down — the TAS never is, the bigger box gets him hit). Next: list
  them (boss-frames.ts with SKIN/HOLD) and map them (to `$096`).
- The white lying figure IS the boss: the T-800 knocked down is `$019` → `$096`, the boss falling (the
  diverged run gets knocked down often — 3 473 frames of `$019` to 6 000). All 27 T-800 frames are
  `$001-$01B`, so the map covers them.
- **Patch for FCEUX** (`src/experiments/make-boss-skin.ts`): `out/boss-skin.ips` (applies to the USA ROM)
  and `out/boss-skin.nes`, plus a FCEUX RAM cheat `04C7` = `C0`. Truck stop only: the bar has R3-R5
  = 7B 7C 7D and R5 is not 7B there, so the base `$C0` is wrong in the bar — there it wants `$40`
  (and the walk frames can come back). NOT YET played by the user in FCEUX. Not Game Genie: 108 bytes
  differ (27 entries × 4), too many codes. Colours are the T-800's palette (dark boss).
- Next: (1) the user tries out/boss-skin.nes + cheat 04C7=C0 in FCEUX; (2) the bar: a small routine or
  a cheat 04C7=40 while in the bar (`$06F8` = 5?); (3) his palette; (4) a clip for Hacks.
- **The user tried the patch + cheat in FCEUX: "no boss, some garbage".** Not found why (the cheat's
  timing? the ~/roms NES 2.0 header with submapper 3 in FCEUX?). So the same thing done as hooks, no
  patch, no cheat: `src/experiments/skin-hook.ts` (headless, `m.hooks.exec`; `runs/skin-hook.png` is the
  same picture as the patch's) and **`fceux/boss-skin.lua`** (memory.registerexec at `$80C6`/`$80D7`/
  `$80EF`, X = 0, bank 4 checked by its bytes; picks truck stop / bar by `$B4-$B6`; the bar gets the
  walk frames and base `$40`; a status line at the bottom: mode, T-800 frame → boss frame, or the banks
  when off). Lua is not verified here — only the user can run it in FCEUX.
- **User in FCEUX (Lua): "something works"** — the punch drawn as the boss, but at rest he lay down
  (`$019` is the T-800 standing at rest, not knocked down: now → `$08D`) and his colours were wrong.
- **Colours** (`src/experiments/skin-pal.ts`, `skin-pal2.ts`): the drawer EORs `$8B` = `$0527>>1 | $0528`
  into each attribute; the boss's own sprites are palettes 0/1 (attr 40/41), the T-800's 2/3. The game's
  palette copy is RAM `$0100-$011F` (sprites `$0110-`). Bar: sprite palette 0 = 0F 11 00, 1 = 0F 11 36;
  truck stop: 0 = 0F 11 20, 1 = 0F 00 20, 2 = 0F 00 0C (the T-800's), 3 = 0F 26 20 (T-800 AND the
  bikers — writing 3 turned them blue, tried). Done: at each `STA $0202,X` of the lay routines (81B9 81F7
  8259 82A7 831F 835D 83BF 840E 8470 84DA 855D 85AC) while slot 0 is the boss at the truck stop, palette
  1 → 2, and `$0119-$011B` = 0F 11 36 every frame: blue boss, skin face, white trousers (palette 0 kept);
  bikers stay red. In skin-hook.ts and boss-skin.lua.
- **Profiler for the user's FCEUX run** (in `fceux/boss-skin.lua`, 2026-11-19): turns on Genie `immortal`
  (OXNVKXPK) and `unlock` (5 codes) via emu.addgamegenie; logs the real boss (`$24`) to
  `runs/boss-log.txt`: `B` lines on each change of a boss slot's frame (frame, slot, x/y, `$0527`/`$0528`,
  base `$04C7`, bank `$0548`, `$B1-$B6`, the T-800's frame, pad), `O` lines (OAM round him, first time
  each frame is seen), `P` lines (sprite palettes on change). Next: read the log → his walk / punch
  sequences and timings, the bar's banks and palettes → fix BAR map and the bar mode.
- **The user's logged run (runs/boss-log.txt, 112 frame changes, bar 11 188-12 000)**: the boss stands
  `$08D`; walks `$099-$0A0` (8 frames × 5); punches `$08E` (7) → `$08F` (11) → `$08D`; grabs `$08E` (3)
  → `$090` (4) → `$091` (5) → `$092` (10) → `$091` → `$090`; turns `$0A1` (8, then `$0527` bit 7
  flips); hit `$095` (21), knocked `$096` (9); **`$097` is him lying beaten** (the "lying at rest" the
  user saw: the T-800's rest is `$01B`, not `$019`; `$019` ends a jump). T-800: walk `$002-$00A`, punches
  `$00B-$010`, crouch `$011-$013` (pad down), jump `$014-$019`. In the bar the banks are 3A 3C 7B | 7B
  7C 7D with him, base `$40`, palettes 0 = 0F 11 00, 1 = 0F 11 36 (before he comes: truck-like banks
  … 79 7A 7B). Maps rewritten in boss-skin.lua: BAR uses all of it; TRUCK only `$08D/$095/$096`
  (his walk and punch reach 7D). skin-try.ts MAP/MAP2 are the old guesses — the Lua is the reference.
- **All the boss's frames seen** (`src/experiments/boss-all-frames.ts` → `runs/boss-all-frames.png/.txt`, each
  frame forced into slot 0 in the bar, slot 0 moved away from the real boss; the picture lags the drawer by one
  frame): `$08D` stands, `$08E` side stance, `$08F` lunge, **`$090-$092` kick** (knee up, leg out), **`$093-$095`
  punch** (fist up, higher, arm out — the user's "this is the punch"), `$096` knocked flying, `$097` lying,
  `$098` one tile, `$099-$0A0` walk, `$0A1` turn. The log's labels above ("hit `$095`", "grabs `$090-$092`")
  were guesses from his timings — wrong. Banks (list tile from the base): 08D-090 7B; 091-095 7B+7C; 096-098 7C;
  099 7B; **09A 7B+7C+7D**; 09B-0A0 7B+7D; 0A1 7D.
- **Done (2026-11-19), fceux/boss-skin.lua and skin-hook.ts alike:** the T-800's punch `$00B` 2 → `$00C` 4 →
  `$00D` 6 → `$00C` 2 → `$00B` 2 (also `$00E-$010`) drawn ~~`$093/$094/$095`~~ (the user: "waves his palm" —
  see the correction below); **kick on the keyboard's L**
  (`input.get`; J/K stay the pad's A/B): L holds pad B for the game, a punch starting within 4 frames of L is
  drawn `$090/$091/$092` to its end (the game's punch: same reach and damage); hurt `$01A` → ~~`$096`~~ `$095`. **The
  truck stop walks**: frames `$09B-$0A0` take R2 = 7D (`$0548` at `$80D7`) and each tile at the lay routines'
  `STA $0201,X` (= the `STA $0202,X` sites + 9) in `$40-$7F` loses `$40`; `$09A` (three banks) is drawn as
  `$09B`. Headless (`skin-hook.ts`, `KICK=1`, `FROM=8500` for the bar — the skinned run never reaches it):
  walk, punch and kick clean at the truck stop and in the bar, no one-frame glitch at the 7C↔7D switches.
  Not yet seen in the user's FCEUX: whether `input.get` sees L there (the status line shows `[L]` and `KICK`).
  Left: crouch and jump still draw the stand `$08D` (no such boss frames; `$08F`/`$091` could stand in).
- **Correction (the user: "the punch looks like waving a palm — the boss doesn't punch like that; see the
  profiler")**: runs/boss-log.txt, his own moves with their lengths: **punch `$08D` 3 → `$08E` 7 (turns side-on)
  → `$08F` 11 (the lunge, the blow) → `$08D`**, fast `$08E` 2 → `$08F` 10; kick `$08E` 3 → `$090` 3 → `$091` 5 →
  `$092` 10 → `$091` 5 → `$090` 4; **`$095` 14 → `$096` 9 is him being hit and knocked away** (not a punch);
  `$093/$094` never appear. Now: the T-800's punch is `$08E` until his arm is out (`$00D`/`$010`), then `$08F` to
  its end (`BLOW` in the Lua); a punch starts at `$00B`/`$00E` reached from outside its own series, so the
  chained `$00B..` → `$00E..` starts again with `$08E`; `$01A` (hurt) → `$095`. `$08E`/`$08F` are all 7B, so
  the truck stop draws them too. Headless: runs/skin-hook.png (truck stop, 1 606-1 621), runs/skin-hook-bar.png
  (`FROM=8500`, 8 523-8 545 with the chain). Kick unchanged (it was his own already).
- **Two bugs from the user's FCEUX run (2026-11-19): "this is me when a motorbike rides by" (the boss's tiles
  in pieces) and "when the men in white T-shirts come" (the T-800 drawn in the boss's blue).** Found:
  - **Raster bank splits.** The game switches sprite CHR mid-screen with MMC3 IRQs (handler `$C1FB` →
    `$C24D`, events by line in `$03D7`, type in `$03E7`, order `$0417`; `src/experiments/dis-live-at.ts`
    disassembles them live): `$C461` R2 = 0 near the top and `$C47A` R2 = `$07A7` (= `$B3`, the T-800's
    bank) from his top line — every frame; **`$C417`: R5 = 5 from a passing motorbike's top line (under
    `$CF` bit 4)**. The skin drew his 7B tiles from R5 at the truck stop, so below the bike's top line (his
    legs) they came from the bike's bank 5. Also, while a bike passes, the game blanks R3-R5 to `2 2 2` in 7
    frames of 8 (`$B0A1`), so the skin (which wanted `$B6` = 7B) was off in those and the T-800 flickered in.
  - **Who uses which register** (`src/experiments/skin-regs.ts`, the TAS): at the truck stop (79 7A 7B) and
    in the `2 2 2` frames R5 is used by the motorbike `$0A` alone (through `$C417`); in the bar before the
    boss and its car park (21 22 23) the men in white T-shirts `$0D` use R3 R4 R5; R2 is the T-800's
    everywhere; kind `$23` uses R2 only where the skin leaves it alone.
  - **The blue T-800**: in the 21 22 23 scene the skin was off, but palette 2 kept the boss's colours.
  - **Fix (Lua and skin-hook.ts alike):** base `$00` always outside the bar; each tile at `STA $0201,X` goes
    to R2 (`00-3F`) or R5 (`C0-FF`) by its bank. `LAYOUT`: one-bank frames (`$08D-$090`, `$099`; `$096-$098`
    7C; `$0A1` 7D) from R2 alone; two-bank frames put their lowest rows' bank in R2 (`$0548` → `$B3` →
    `$07A7`) and the upper rows' in R5 (the script writes `$B6`): walk `$09B-$0A0` R2 = 7D / R5 = 7B,
    kick `$091`/`$092` R2 = 7B / R5 = 7C, hit `$095` R2 = 7C / R5 = 7B (`boss-all-frames.ts` now prints each
    bank's rows). R5 is taken only at the truck stop and in the `2 2 2` frames; in 21 22 23 R2 only, so
    `R2_ONLY`: walk → `$099` (he slides there), kick → `$090` (a knee), hit → `$08D`. Palette 2 gets his
    colours while he is drawn outside the bar and the game's own back otherwise. Headless: the bike pass
    (`FROM=4700`, 4 920-4 930) whole in every frame; 21 22 23 (`FROM=2800`) the boss, no blue T-800; the truck
    stop's walk / punch / kick and the bar unchanged. Not seen in the user's FCEUX yet.
  - Left: the walk and the full kick in 21 22 23 would need a second raster split of R2 inside him (an extra
    IRQ event at his waist line in the game's list) — not tried.
- **Second round from the user's FCEUX (2026-11-19): still broken by the motorcyclists (now his upper body),
  he slides in the bar before the boss, a kick there only lifts a knee, run down by the bike the T-800 falls;
  asked also: the blows as strong as the boss's, a jump with the knee up and higher.** Done, Lua and
  skin-hook.ts alike (the TS one checks every sprite line of his against the bank R2 had on it — `chrLines`,
  "broken frames" — 0 at the truck stop 1 529-2 540, the bar before the boss 2 800-3 300, the bike pass
  4 700-4 950, the car park 6 300-6 720 and 7 045-8 000):
  - **The raster list** (`src/experiments/skin-irq-timing.ts`, `skin-irq-alloc.ts`, `skin-w413.ts`): line
    `$03D7`, type `$03E7`, flags `$03F7` (≥ $80 kept; the allocator `$C639` takes a 0 from index $0F down and
    puts $7F), next line `$0407` (the type-$0B handler copies it in after firing), order `$0417`; sorted by
    line at `$C5DD` (scanline ~221), the chain started from the NMI at `$C20F`, each handler setting the
    counter to the next. Types by `$C26F`/`$C28B`: $0A `$C45B` R2 = 0 and `$B3` → `$07A7` (line 17, index
    `$071F`); $0B `$C474` R2 = `$07A7` (index `$071E`, line = his y − `$BE` − 48, clamped $1C-$A0, written by
    bank-4 code at `$8740`); $0D `$C417` R5 = 5 under `$CF` bit 4 (the motorbike, a fixed line 163).
  - **No more R5.** All of him through R2: one-bank frames from it; two-bank frames (walk `$09B-$0A0`, the kick
    `$092`) take the upper rows' bank from his top line and the lower rows' from **an event of ours** (type
    $0B, allocated like the game's, freed when not needed) whose bank is swapped in at `$C47F`; its line = the
    first lower row's OAM y − 5, read from OAM once slot 0 is laid (`$8037`). The handler runs 4 or 5 lines
    after its line (about 2:1), so the upper rows are moved up a line and the switch lands in the empty line.
    The motorbike's event one line before ours made ours a line late: while it sleeps it is moved below ours
    and home again. The game's own top event is pulled up to his top row − 7 (the boss is 8 taller than the
    T-800 and outran it jumping). `$09A`, `$09E`, `$091`, `$095` have a row in two banks: `$09B`, `$09D`,
    `$090`, `$096` instead. Lines are written at the sort, after this frame's events fired.
  - **Run down by the motorbike** (`src/experiments/skin-runover.ts`, IDLE=2478 in skin-hook.ts): the T-800's
    `$0E0` 6 (thrown), `$0E1` 12 (flying), `$0E2` 21 (lying) → the boss's `$096`, `$096`, `$097`.
  - **Blows like the boss's**: the boss hits the T-800 for 5 (`LDA #$05 / JSR $EADF` at `$E1EE`, for his
    `$08F` and `$092`; `src/experiments/eadf-callers.ts` lists every blow's size). Health goes at `DEC
    $04E7,X` (`src/experiments/blow-sites.ts`): thug `$0B` `$9B37` (dies at 0), vest `$0D` `$B0FF` and the
    boss `$24` `$E1C1` (die below 0); with fists (`$E9` = 0) 4 more go first, kept at 1 / 0: a thug falls to
    one blow, a vest and the boss to two (seen: 1 630, 1 822, 1 897 thugs; 2 919 → 2 934 a vest).
  - **Jump**: `$014-$018` → `$090` (the knee up, the user's pick); `$99EC`'s first speed #$FC → #$FB at
    `$99EE`: 48 px up for 26-32 (`src/experiments/jump-height.ts`, SPEED=251).
  - Not seen in the user's FCEUX yet: the raster timing there may differ from this NES's by a line
    (`SPLIT_ADJUST`), and `input.get`'s L.
- **Third round (2026-11-19/20): "almost perfect", but walking before the bar the body is torn across** — the
  one-line gap of the split. The Lua now has no gap (`GAP_LINE = false`): by the handler's cycles (~131 from the
  IRQ at dot 260) a dot-exact PPU such as FCEUX's takes the switch after the line's sprite fetches, always 6
  lines on; this NES lands it 5 or 6 (headless with `GAP=0`: a line wrong in 126 of 158 split frames — this
  NES's timing, not FCEUX's; with `GAP=1`: 0). Keys while playing: N / M move the split line, G the gap back
  (the status line shows `split -5`). Not yet confirmed in FCEUX.
- **Jumps higher, by headroom**: the highest of #$FA (77 px) / #$FB (48) / #$FC (26) whose top keeps his head at
  line 34 or below (above it R2 is the energy bar's bank 0 — §39's `$071F` event at line 17): 77 from the
  ground, 48 from a truck's roof (`JUMP_SPEEDS`; a #$FA jump off a roof put his head into lines 27-31, broken).
- **Other levels** (the user asked whether he can be played elsewhere but level 2): `src/experiments/level-spans.ts`
  — `$D1` spans of the TAS and the T-800's frames per area: the gun levels use `$0DC-$0DF` (standing /
  crouching with the big gun and the rifle), `$0E3-$0EC` / `$0ED-$0F6` (walking), `$0F8-$0FE` / `$100-$105`
  (jumping) — `hero-frames-sheet.ts` draws them; level 2's bike is `$01C-$020` (left alone). Mapped to the
  boss's stand / walk / knee (MAP, Lua and TS). The raster events are there too (hospital 15 800, Cyberdyne
  21 000, the steel mill 36 000 have `$071E`'s; Cyberdyne at 18 000 none, R2 whole-screen). Headless with the
  skin (`GAP=1`): hospital 15 750-16 160 252 split frames, 0 broken; Cyberdyne 19 000-19 500 337, 0; the steel
  mill 34 248-35 200 one frame at 34 885 (120 lines — a scene change, not looked into). Left: colours — his
  legs take each level's palette 0 (the hospital's guards: khaki and pink), and palette 2 (his) is shared
  with kinds `$1E`/`$1F` in Cyberdyne (`src/experiments/skin-pals.ts` now keys by `$D1`); with a gun he
  shoots standing as the boss (no gun drawn), and L fires instead of kicking.
- **Level 2's no-clip in the script** (the user asked): fceux/boss-skin.lua turns on §30's five `noclip` codes
  (AOEUEUAU AANUSYEA GGEPYNOX PPEOAYPA NPEOPYAZ) with the others; 8-letter codes, so each acts only where its
  bank is in. Tried in §30 on this NES (no pad from 9 460: no blow, no death, through to the hospital); not in
  the user's FCEUX with the script yet.
- **Level 4's bombs in the script** (the user asked to carry as many as wanted): §30's `carry-all` (ZENLKTZE,
  `CMP #$02` at `$BEF3` → #$0A: all at once, not two at a time) added to the script's codes. Tried in §30 (at
  the deposit 30 337: 8 held by 30 344); not with the script in FCEUX yet.
- **Shots from level 3 on** (the user: "you should shoot there, and the bullets are a broken square"): the
  T-800's bullet (kind `$01`, frame `$0F7`) and the guards' (kind `$21`, frame `$15F`) are tile 1 of R2 — a slug
  in the T-800's own banks (`src/experiments/shot-tiles.ts`, KIND=; `tile-look.ts`), drawn on his lines, where
  R2 now holds the boss's bank; no register is free on levels 3-5 (`skin-regs.ts` BY_LEVEL=1: the guards `$07`
  use R3-R5). So each bullet takes a fist of the boss's bank on its line (`tile-like.ts` → 7B:`20`, 7C:`1A`,
  7D:`0B`), set at `$809E` once every slot is laid; and for 8 frames after a shot (`$E8` = $0E, 2 frames —
  `shot-life.ts`) he stands as his blow `$08F`, so he throws them. Headless in the hospital (15 750-15 860):
  the lunge, then a fist flying, 0 broken lines. Lua and TS alike; not in FCEUX yet.
- **The lean back flickered; jumps farther** (the user liked the lean back in the jump, but between trucks it
  shows a frame): the T-800's stagger on landing is `$01A` 1 frame → `$007` 1 → `$01B` (rest); its boss frame
  (`$095` → `$096`) is held 8 frames (`RECOIL`) while the T-800's frame stays `$01A`/`$007`/`$01B`/`$001`/`$019`;
  any other ends it (headless 1 607-1 614 `$096`, 0 broken lines). Farther: the script turns on `jump-far`
  (§28: LESPKGZA LEVPEGZA, 3 px a frame across for 2, and IAVOVAZA, the camera) — with the higher jumps' longer
  air time it goes much farther still. Not in FCEUX yet.
- **The boss in the T-800's greys while a level loads** (the user's screenshot, every level): the script wrote his
  colours into the palette copy `$0119-$011B` after each frame he was drawn, so a level's first frames (drawn
  before) showed the T-800's 0F 00 0C, and the fades between levels (`$C89A` darkens the copy, `$C8C6` brings it
  back from `$0120-`; `src/experiments/pal-flow.ts`) rewrote it. Now the RAM is left to the game and his
  colours go in at the NMI's upload (`$C164-$C1A9`: `LDA $01xx / STA $2007`; at `$C185 $C18B $C191`, palette 2)
  while the last slot 0 laid was the boss outside the bar; where the game's colour is black ($0F, faded) his is
  too. Headless: level 1 from 1 529 and the hospital's fade-in 15 600-15 625 in his colours; the hospital's
  first frames 15 563 / 15 605-15 606 have lines in bank 2 (R3-R5 2 2 2, slot 0 not laid every frame, the
  screen still black). Lua and TS alike; not in FCEUX yet.
- **Restarting the script took effect only after a soft reset** (the user): the script leaves its raster event
  (type $0B, flags $80) in the game's list, and the motorbike's event moved; a new run did not know them and
  allocated another, the old one firing beside it until a reset cleared the list (older versions also left
  `$B6` = 7C/7D and palette 2 = 0F 11 36). Now `clean_up()` runs at the script's start and in `registerexit`:
  frees every type-$0B event that is not `$071E`'s / `$071F`'s, puts the bike's event home (this run's record,
  or 163 on level 1, `$D1` 6/8), and undoes the old versions' `$B6` and palette. Not tried in FCEUX (it is the
  only place the script restarts).
- **Rounds never run out in the script** (the user asked): §17 / §27's `ammo` (AENOVSUY GGOPOTVK PPOPXVUV
  VPOPUTES) with the others. The script's codes are now a list `CODES`, each taken off (`emu.delgamegenie`) before
  it is put on and when the script stops — as xrom's Hacks script does — so they no longer stay on after it or
  pile up over restarts. Not in FCEUX yet.
- **Level 4: more than three bombs carried** (the user: three taken, the fourth refused, with `carry-all` on):
  `carry-all` (§30) is the deposit's take in the second part; picking a bomb up is `$F56F` (fixed bank, live by
  `src/experiments/who-writes-live.ts 073E`): `LDA $073E / CMP #$03 / BCS / INC $073E` — three at most.
  `CMP #$0A` (ZANYLILE: `$F573` 03 → 0A) lets all ten be carried: `src/experiments/bombs-carry.ts` with
  HELD=3 at 20 270 — with the code the pickup at 20 285 makes 4, without it stays 3. In the script's codes.
  (Ten held shows the count as the tile after '9'.) Not in FCEUX yet.
- **The new cheat on the Hacks page** (the user: a new cheat, publish it with a preview): cheats.json
  `carry-more` (ZANYLILE, after `carry-all`), src/hacks.ts a row in "Level 4 — Cyberdyne" with a compare clip —
  the TAS from 25 770 with `$073E` = 3 in both runs (Clip `ram`, new: cells set at `from` in every run; said in
  the caption), the bomb he takes at 25 806: above (the game) it stays on the floor, below (with it) he takes it.
  `node … src/hacks.ts ~/xrom/public/hacks/terminator-2-judgment-day carry-more` → carry-more.mp4/.png and
  hacks.json's row (34 lines added, nothing else changed); seen on the local xrom (:4100 /hacks). Queued with
  /deploy-queue (3 files), not pushed. The Lua script builder on the page takes it from hacks.json.
- **Level 5, the lava** (found by a side session, checked here again): the T-800's routine (bank 2, `$9900`) ORs
  the flags of the three tiles under his feet (`$017E`-`$0180`, from the area's flag table `LDA ($AF),Y` at
  `$DB4E`/`$DB7E`/`$DB90`) into `$EE`. Bit 7 is a floor; bit 6, the steel mill's molten metal, is `LDA #$80 /
  JMP $D042` at `$990C`, an instant death with the health untouched (the immortal code does not stop it). The
  pit's death (screen y `$0487` ≥ `$DE`, `BCS` at `$98FB`) shares `$990C` on every level, so the death itself
  stays. Instead the mill's flag table (`$A300`, bank 11) makes its molten tiles `$F6`-`$F9` `$80` instead of
  `$40`: a floor (EENZTLAG EENZYLAG EENXALAG EENXPLAG; cheats.json `lava`). From 35 248 with right held:
  without, dead on 35 531 (lives 4 → 3, the same with OXNVKXPK); with, he lands on the lava on 35 532 and jumps
  out with A (rechecked: PADS=128*286,129*20,128*30, no death). A bot (right, A at a pit's bottom) over 1 500
  frames: two lava deaths without, none with. The TAS's own pads 34 248-42 823 with the codes: the same RAM at
  the end. `$A3F8`'s `$40` is in bank 8 too, but bank 8 is never at `$A000`. Walking sideways off a bottom
  pit's lava is still the pit's fall (rechecked: right held only, the fall's death on 35 544) — jump out.
  Dropped: AAEOOPAG (`$9909` `AND #$40` → `#$00`) sinks him through the lava into the pit's death a frame later
  (`src/experiments/lava-try.ts`, `lava-states.ts`, `lava-cells.ts`, `lava-tiles.ts`, `lava-map.ts`; states in
  `runs/lava-states/`). In fceux/boss-skin.lua's codes; not on the Hacks page yet.

## 40. Screen swap: a photo into a still screen (the title's head, for the boss mode)

The user asked for a tool that swaps a game's static screens for a picture of their own — first the title's
head (Schwarzenegger, half robot) for the bar's boss in the boss mode — usable on other games later.

- **The title** is passed by the TAS while still black (frames 1 013-1 037; the fade never runs): drawn here from
  the PPU with the fade's target palette in RAM `$0120-$013F` (`src/screen/t2-title.ts` → runs/title-original.png;
  `src/experiments/screen-gray.ts` drew it in greys first). BG palettes: 0 `0F 06 16 26` (the human half, reds),
  1 `0F 0F 36 20`, 2 `0F 01 11 21` (the robot, blues), 3 `0F 00 10 20` (the logo); sprites the same, 8x16
  (`$2000` = $A8). CHR: background 1 KB banks `16 17 18 19`, sprites `7E 7F` — over the whole TAS on this screen
  only (`src/experiments/chr-bank-use.ts`). The nametable is the game's own format (`$C98D` reads 480 bytes from
  `$BAF7-$BCD6`, `$CAEA` 56 from `$B886-`, `$CBFA` 190 from a table; `src/experiments/ppu-feed.ts`), so it is kept.
- **The canvas**: 245 of the 248 tiles are used by one cell only (tile 0, blank, by 700): the human half is 113
  cells of palette 0 with tiles of their own, and 29 sprites of palette 1 (`0F 36 20`: skin and white
  highlights) over them, those over the robot's cells left out (`src/screen/canvas.ts`). Repainting those tiles
  changes nothing else; the face keeps the original's outline.
- **The tool**: `src/screen/screen.ts` (capture a screen from the headless NES, render it back), `canvas.ts`,
  `export-canvas.ts` (canvas.json + screen.png), `tools/screen-swap.py` (the photo cropped / mirrored / contrast,
  fitted to the canvas's box, every pixel the nearest colour it may have — its cell's 4, a sprite's 3 over it —
  with Floyd-Steinberg; result.json + preview / compare PNGs; run with plain `python3`, PIL), `apply.ts` (the
  tiles into CHR ROM by each 1 KB slot's place, out/<name>.nes + .ips, and the title drawn again by the headless
  NES from the patched ROM → after.png).
- **Self-test** (the original face as the photo): the portrait comes back nearly the same; the cartridge's
  after.png equals the converter's preview pixel for pixel; 527 ROM bytes, an 846-byte IPS. Waiting for the
  user's photo of the boss's actor (as a file) to make the real one.
- **The whole head** (the user: "take the robot away too — only the man I sent"): the canvas is both halves —
  background palettes 0 and 2, sprite palettes 1 and 2: 195 cells, 61 sprites (the logo, palette 3, stays).
  The title's colours are one table entry, `$D1E9` (13 bytes: the shared colour, 3 a palette; `$D109` loads it
  for the background `$0120` and the sprites `$0130`), loaded by the title alone in the whole run
  (`src/experiments/palette-loads.ts`, runs/palette-loads.txt): so palettes 0-3 are the background's and the
  sprites' at once; `export-canvas.ts --pal "0:…;1:…;2:…"` gives them new colours (warm skin tones: 0 and 2
  `07 17 27`, 1 `0F 37 30`), `apply.ts` writes them into the entry.
- **Found on the way and fixed:** (1) CHR is 128 KB, so bank `$FF` is `$7F`: slots 5-7 are one bank and tile
  numbers alias — uniqueness and writing now go by the tile's place in CHR ROM (`chrAt`, `spriteTiles`,
  `bgTile`); (2) the TAS presses Start at once and leaves the title before its sprites are all laid — the title
  is now taken as a player sees it, the pads off from 1 012 (it stands 1 013-1 490, every sprite in place, the
  palette faded in; `src/experiments/title-anim.ts`); (3) the converter's base was the screen with the canvas's
  own old sprites — now without them (screen.png; original.png for the "before"). With those, the cartridge's
  title equals the converter's preview pixel for pixel on the whole head too (a stand-in picture). Still
  waiting for the photo as a file: the one in the chat was sent mid-turn and is not on disk.
- **The two screens done** (the user's photos `art/title.png` and `art/swear.png`; out/t2-boss-screens.nes / .ips
  — both on one ROM, the IPS against the game's own; out/t2-boss-screens.png: before / after from the cartridge):
  - *The title*: the head's 24 x 20 rectangle in ROM is raw (`$C950`'s format: `$BAF5` = 18 14, then the tiles;
    PRG bank 5) — laid out anew (`src/screen/layout.ts` relayout): the picture's cells cleared, a 14 x 14 block at
    column 3, row 11 given the 205 tile numbers nothing else on the screen uses (196), the head's 61 sprites blanked
    (`--no-sprites`; their tiles are the title's alone), the palettes 0 and 2 → `0F 00 17 37` (greys, brown, pale)
    in the `$D1E9` entry. The old outline (half head, half robot, a shared filled tile) could not hold a face.
  - *The hand* ("сразу после второго уровня": the T-800's stop-hand between "Target acquired" and the hospital,
    12 633 — the run passes it in 50 frames; shown again before Cyberdyne's two parts, 17 464 and 18 552, the same
    picture): its 25 x 20 rectangle at `$AE82` (bank 5, after 19 14). By the user's word only the head is
    swapped (`--area 128,8,200,112`), the hand, jacket and shirt kept. Its banks `50-53` are the hospital's and
    Cyberdyne's too: `src/experiments/chr-tile-use.ts` (what is on screen, by each line's scroll) over the whole run
    — the picture's own tiles show nowhere but its three showings; 10 tile numbers of those banks nothing shows,
    given to the sunglasses' blank cells and shared cells nearest the face (`fillHoles`); the face's 28 highlight
    sprites (the picture's own) blanked; the cursor sprite 0 (the intro's too) kept.
  - The converter grew: `--parts` (pieces of the photo to places), `--match luma` and `--fit-ramp PCT
    --fit-palettes 3` (a one-hue ramp — the red face — stretched over the brightness of the photo's pixels on those
    cells only; that is what made the face read), `--equalize`, `--autolevels`; the canvas respects sprites that
    stay (`fixed.png`) and shared tiles (`--shared`, one pattern); the preview is drawn from the tiles written.
    Both screens: the cartridge equals the preview pixel for pixel. Not seen in FCEUX yet.
- **The hand's head cleaned** (the user: "what are these stripes and dots"): the head's area held some grey (palette 0)
  cells — the collar and the T-800's ear edge — where the photo's dark background became sparse grey dither (the
  stripe on the right, the dots below), and the dark background round the hair dithered dark red over whole cells.
  Now: `--black 35` (the photo's pixels darker than that are plain black, no error passed on), the head's grey cells
  painted black (`--blank-palettes 0`), the free tiles for the red zones only (`--fill-palettes 3`), the area to
  y 112 (the chin row). Then zoomed out (the user's idea): the photo crop ×1.15 (`394,98,702,805`) so the whole head — hair and beard — fits the old outline instead of being cut by it (×1.3 and more bring his own raised fingers in). Cartridge = preview, 0 pixels; out/t2-boss-hand.png.
- **The new title photo** (the user's red cut-out, `art/title.png`, with a white caption left at the bottom):
  `tools/photo-prep.py --text 0,850,830,935 --text-min 80 --text-grey 75 --grow 5 --fill below --cutout` →
  `art/title-clean.png` — the caption's band replaced by the beard just below it (faded in at the band's edges,
  black kept black), the white round the cut-out made black. Laid out by the photo's silhouette, not a block:
  `screen-swap.py --plan` writes the cells the photo covers at `--parts "0,0,1285,1238>16,64,152,146"` (290 cells,
  205 tiles), `export-canvas.ts --cells` takes them (`relayoutCells`); palettes 0 and 2 → `0F 06 16 36` (the
  photo's reds), `--match luma --fit-ramp 4 --black 30`. Rebuilt `out/t2-boss-screens.nes/.ips` (title + hand);
  both = preview, 0 pixels.
- **Before / after page**: `src/screen/page.ts [patched .nes]` → `out/screens/index.html` (each screen from the
  game's ROM and the patched one, ×1/×2/×3, hold the "after" to see "before", the photo beside); served by the
  workshop's launch entry `t2-screens` (http://localhost:4340).
- **The editor** (the user: "make the page an editor, I'll do it and you carry it over"): `src/screen/editor.ts`
  (server, launch entry `t2-screens`, http://localhost:4340) + `editor.html`. Per screen: the photo moved (drag,
  arrows), scaled (wheel round the cursor), turned (slider, Alt + wheel), cropped, its edges faded to black,
  brightness/contrast, the black threshold, the repainted area (8-pixel cells); the view ×2-×5; views: overlay /
  the game / as the cartridge draws it. Save → `art/edits/<screen>.json` + `<screen>-layer.png` (the page's own
  drawing, 1024 x 960 — WYSIWYG, the converter only shrinks it); "build" → `src/screen/build-edits.ts` (~1 min):
  - the title's colours: its attribute script is in bank 13 (`$B83E`: `82 02` palette 2, then runs `81 col row
    88 n 00`, one 16 x 16 row pair each); the robot's runs inside the area are cut (moved to the black corner), so
    the head goes over both halves red while the robot's body stays blue (`cutAttrRuns`);
  - `areaLayout`: the area's cells cleared, their own tiles freed (+ the hand's 10 free ones / what the title's
    screen does not draw), given to the cells the layer covers, most first (the title has ~170 for its head; the
    least covered cells beyond that stay black); only sprites wholly inside the area are blanked (the shoulder's
    highlights stay); sprites blanked before the cells are written (a freed tile may be both);
  - the hand: the stray specks left of the head gone (`--erase` boxes in its edit; shared cells without a tile of
    their own blank instead of keeping the T-800's bits). Converter options added: `--erase`; export: `--clear`.
- **Several areas per screen** (the user: the hand screen's head *and* hand from swear.png): an edit is now
  `{ pieces: [...], black, erase }`, each piece its own photo (any of `art/`), crop, place, scale, turn, fade and
  area; the page draws each piece only inside its own area into the one layer (a later piece over an earlier);
  the build takes all the areas (colour runs, cells, sprites wholly inside any). An edit saved before pieces reads
  as one piece. Editor: areas listed (+ new / delete), a click on an area selects it, "the whole photo" (crop off,
  the shown part kept in place), the selected piece's photo faintly outside its area (its own slider). The hand
  screen seeded with two pieces, "голова" and "рука" (palm at 24,40-72,112; the old one-piece edit kept in
  `art/edits/hand.before-pieces.json`): built from the page, 119 of 130 covered cells given tiles.
- **"⚡ На NES" — the result without saving or building**: `build-edits.ts` split — `layoutScreen` (colours cut,
  screen captured, areas laid out, converter → preview.png) apart from writing the ROM; the converter's
  preview.png = the built ROM's own drawing (checked: 0 pixels apart, both screens). The editor's server
  (`POST /api/preview/<screen>` with the page's unsaved layer) keeps each captured screen per ROM hash, so only
  the first look at a screen runs the emulator (~28 s); then ~1 s. In that view the photo can be moved too: a new
  look a moment after the last change. Unsaved edits are kept as a draft in the browser (restored on reload).
- **Colours chosen in the editor**: each still screen's palettes come from one 13-byte entry in the fixed bank
  (black, then 3 colours for each of palettes 0-3, loaded for background and sprites alike): the title `$D1E9`,
  the hand `$D314` (`0F | 00 10 20 | 21 21 21 | 36 36 36 | 06 16 26` — loaded at 12 631, 17 460, 18 549: its three
  showings only; the head and hand are palette 3). An edit's `palettes: { "3": [c1, c2, c3] }` goes into the ROM
  (`patchPalette`) and into the captured screen (no new emulator run: the quick look stays ~1 s). Editor: the four
  palettes as swatches, a click opens the 64 NES colours; "Цвета как в игре". Checked: hand with palette 3 →
  `07 17 37`, the cartridge = the preview, 0 pixels apart.
- **Colours out of the editor again** (the user: the game's own are fine) — the build still reads an edit's
  `palettes` if one has them; none do.
- **The title with head and shoulders** (`art/title.png` replaced by the user: a cut-out on white →
  `art/title-shoulders.png`, `photo-prep.py --cutout`): one piece over the whole picture (area 16,56-208,216,
  crop top 380, scale 0.14, x 7, y 96) — the robot's colours cut to red (a run whose second row lies below the
  picture's rectangle now counts as inside), the robot's body sprites blanked too (title `sp: [1, 2]`) — but only
  sprites over the photo or over the old picture's cells (the logo has sprites of that palette over empty black:
  kept). 205 of 205 covered cells given tiles. Tiles coming out alike are shared (all black → tile 0, same pattern
  → one tile) and the freed ones handed on, pass by pass — little to gain on a dithered photo, but free when it is.
  Built from the page: cartridge = preview, 0 pixels, both screens.
- **The title from ChatGPT's pixel art** (`art/title.png`, 1234 x 1275: a portrait drawn in the title's reds at
  8 real pixels per NES pixel, smoothed — 52k shades; two bright bars at eye height left and right, junk): cropped
  152 left / 216 right (the bars), scale 0.108 (a little under 1/8, so the head is ~202 cells — the title has ~205
  tiles for its picture), at 40,72. New edit option `pixelArt` (editor: "картинка уже в цветах NES"): the
  converter takes each pixel to the nearest colour, no dithering, no ramp fitting (`--match rgb --dither none`).
  The sprite rule back to "wholly inside an area" (the logo "damage" that made it narrower was a scaled-down
  screenshot's artefact; the robot's body sprites showed through again under it).
- **The screens in the boss script, not a ROM** (the user: it must be the same Lua script that plays the boss):
  `src/screen/lua-screens.ts` writes the bytes out/t2-boss-screens.nes changes (102 runs, 6 890 bytes: 22 in PRG
  — the rectangles, the title's colour runs — 80 in CHR) between `-- SCREENS BEGIN / END` in
  `fceux/boss-skin.lua` as `{offset in the .nes, ours, the game's}`; the script checks every byte is the game's or
  ours (another ROM → "not this ROM", nothing written), puts ours with `rom.writebyte` (FCEUX 2.6.6 has it: PRG
  and CHR, file offsets, not the header) at its start and the game's back in its exit hook; the status line shows
  `screens: on`. build-edits.ts runs it after each build (the editor's button). Checked: the runs turn the game's
  ROM into the built one byte for byte. Not yet run in FCEUX.
- **Twice the tiles for the title (a bank switch halfway down)**: the title's background is R0 = $16, R1 = $18
  (2 KB each, tiles 00-7F / 80-FF), the same all frame; its raster list runs (events at lines 10 and 223). The
  game has the handler: raster type 8 ($C49A: $2000 = $78, R0 = A = $16 at $C4A3, R1 = A + 2 at $C4AA), unused on
  the title. `src/screen/title-split.ts`: an event of ours, type 8 at line 128, put in at the list's sort ($C5DD)
  while the title shows ($B1 = $16, $B2 = $18 — banks 16-19 are on screen only at the title, frames 1014-1036);
  at $C4A1 its A becomes the borrowed bank; the handler's X tells ours ($C49A), and should ours fire once the
  title has gone it puts the game's $B1/$B2. It lands 4 lines below its line, every time (title-split-land.ts).
  Borrowed: banks $5C-$5F — never on screen in the whole TAS (`src/experiments/bank-first-use.ts` →
  runs/bank-first-use.txt; $5A-$5F all unseen). Screens learned a second bank set (`Screen.low`: tile numbers
  256-511 for rows from `fromRow`, `bgTile` / `render` / `lowBanks`); the title's StillScreen has `split:
  { line 128, bank $5C, fromRow 17 }`, stillScreen hooks it and numbers rows 17 on +256. `areaLayout` has two
  pools: rows above 16 top numbers, rows 17+ low ones, row 16 (where the switch lands) top numbers whose low twin
  is free — its tiles, and every cell from there down the photo does not paint, are copied into the low banks
  (`twins`), so either bank draws them the same. Slack checked on the PPU's own frame (title-split-slack.ts):
  landing anywhere on lines 128-136 gives the preview exactly. ChatGPT's head now at 1:1 (scale 1/8, 263 cells,
  446 tile numbers free). The boss script: the screens block moved up beside the raster code, TITLE_SPLIT and
  TITLE_LOW (the borrowed banks' 2 424 bytes) written by lua-screens.ts, lent each frame the title shows and given
  back when it goes (and on stop), our event put in from the boss's $C5DD hook (one callback per address), the
  $C49A / $C4A1 / $C4AA hooks; the status line shows "(title split)". Built: cartridge = preview, 0 pixels; the
  script's data turns the game's ROM into the built one. Not yet run in FCEUX.
- **The title the user picked**: ChatGPT's second picture (head, shoulders, jacket, the bar's lamps; ~240 x 225
  NES pixels at ~5.4 real each) went in whole at 0.13 — but the user liked better the frame the editor first showed
  by mistake (the browser's cached copy of the FIRST picture, same file name, at that scale: a bigger head, the
  lamps at its sides). That file was overwritten; the frame was recovered from the saved preview (already NES
  colours, 1:1) as `art/title-head.png` and put in at scale 1 (333 cells, all with tiles; 17 pixels off the liked
  frame). Editor: photos now load fresh (no cached copy of a replaced file), and pixel art blown up is drawn
  without smoothing. Built: cartridge = preview, the script's data = the built ROM.
- **"JUDGMENT DAY" → "BAR BOSS DAY"** (`src/screen/title-text.ts`): the subtitle is the logo's row 9, cells 19-28,
  tiles $71-$7A — each on its own cell, in the title's banks (R0 $16 / R1 $18 at $0000), palette 3 — so only those
  ten tiles are redrawn (the logo's script, bank 13 at $B8D1, untouched). The font: 5 wide (A 6), 6 tall, 1-pixel
  strokes shaded 1-2-3; "DAY" kept as the game's, its A reused (its 6th column shares Y's), B R O S drawn after its
  D (left stroke 1 2 3 2 1 1, top bar 1 1 2 3, bottom 1 1 2 2). "BAR BOSS" sits where "JUDGMENT" was, 5 px between
  words. The title recipe's `extra` runs it on the ROM before the capture, so preview, build and script carry it.
- **The title's smoke (animation)** — the film's shot: he blows a white cloud into the T-800's face. Frames:
  `tools/smoke-frames.py` (from art/title-head.png: a density blob out of the mouth at 108,157, growing up and
  right with a ragged edge, held, thinning away — 15 frames, timeline 2.5 s still / 8 x 5 frames out / 70 held /
  6 x 8 away; blocks thick with it in palette 1 = the cloud's whites `0F 26 36 30`, the face showing through in
  light tones, Bayer-dithered; red blocks at its edge lightened; the logo left alone) → art/smoke/. The edit's
  `animation` points at frames.json; the build takes coverage over all frames (398 cells, all with tiles),
  converts each frame on the one layout with its blocks' palettes (`src/screen/animate.ts` → runs/edit-title/
  anim.json: 341 tiles that change, 12 attribute tables) and puts the cloud's colours into the title's palette
  entry, slot 1 (unused there: its sprites are blanked). Playing (`src/screen/title-anim.ts`, the script alike):
  tiles that differ written into CHR on a frame change; the attribute table sent by the NMI in place of its
  palette upload — at $C0E4/$C0E9 the address $3F00 → $23C0 + 32 x half, its 32 STA $2007 ($C0EF + 6k) the bytes,
  two halves on two NMIs (the PPU keeps the palette). The script's 32 STA hooks are shared with the boss's colour
  hooks ($C185/$C18B/$C191 — one callback per address). Checked headless (title-anim-check.ts): the PPU's frames
  = the converter's previews (frame 0: 1 pixel). Editor: "▶ Анимация" plays the last build's frames by the
  timeline. Not yet run in FCEUX.
- **The smoke's path, by the user's word**: first it bursts out of the mouth into the screen (in place, 8 x 5
  frames), holds (60), then flies off to the left thinning as it goes (8 x 7 frames) — 17 frames, 363 tiles change,
  14 attribute tables; the cycle ~4.6 s with 2.5 s still. Headless: the PPU's frames = the previews (0-1 pixel).
- **The smoke cued to THE STORY** (the user: when the smoke covers the screen, the story is to begin). The title
  has no countdown in RAM: it is a run of steps, $E0 = 88, 90 … 98, 100 (most 140 frames), then — not on the first
  showing after power-on — 66 … 82 (src/experiments/title-e0.ts, title-spans.ts: 490 frames the first time, 1 411
  the next). It fades out as 98 turns 100 (first showing) or 4 frames into 78 (the others; there the NMI's
  palette upload stops, $67 = $FF, the screen black ~80 frames, then THE STORY; title-exit-ram.ts). The player
  waits on frame 0 and starts the exhale `lead` (35) + 2 frames before a cue — CUES {98, 132}, {76, 136}: the
  cloud full 8 frames before the fade; on the later showings it also bursts at 98 → 100, flies off left, and comes
  again for the fade. Headless (title-anim-cue.ts, the built ROM, split + player hooked): frame 8 (full) on screen
  at 1480 / 1481 (first fade) and 6817 (second). The script: anim_tick tracks $E0 and the frames into it, the
  generator writes TITLE_ANIM.lead and .cues. Not yet run in FCEUX.
- **The stop-hand from ChatGPT** (`art/swear.png`, 1402 x 1122 = 200 x 160 at 7: the boss giving the finger, the
  jacket in greys) — 1:1 at scale 1/7 over the whole rectangle, pixel-art mode. It keeps to neither the game's
  colour zones (red only where the T-800's palm and head were) nor its tiles (254 cells, ~199 tiles), so:
  - **Colour zones from the picture** (edit `zones`): `pictureZones` gives each 16 x 16 block of the areas (above
    the text rows, y 176) the palette more of its pixels are nearest to; the captured screen takes that table
    (layout and converter go by it), runs/edit-<name>/attr.json keeps it, and the script sends it through the NMI
    (as the smoke's tables) on the screen's 3rd and 20th frame (`hookAttrOnce` headless; SCREEN_ATTRS +
    attrs_tick in the script — the smoke's player no longer clears that queue off the title).
  - **The split for any screen** (`hookSplit`, StillScreen `banks` = its $B1/$B2 = how it is told): the hand ($50 /
    $52; the game's own event at line 172 switches to the text's banks at 176) splits at line 88 (lands 92, row
    11), rows 12-21 (`toRow` 22) with R0 from $5A-$5B — the last 2 KB never shown — and R1 the game's (`keepR1`:
    the handler's R1 = A + 2 replaced by $B2): +128 tiles. Layout: the old picture's lower tiles are freed too
    (they had low numbers: the title had lost ~100 that way), low rows and the seam may take a top number whose
    low twin is the same tile (R1 shared).
  - 255 of 257 cells with tiles; cartridge = preview, 0 pixels. The script: SPLITS (title $5C-$5F, hand $5A-$5B,
    each lent while its screen shows), split_sort / lend_tick / the $C4A1 / $C4AA hooks per screen, SCREEN_ATTRS.
    Not yet run in FCEUX.
- **Queue (§40, the user's, 2026-11-20)**:
  1. The stop-hand's text, typed below the picture (blue, the text's own banks after the game's split at line
     172-176): `" I SWEAR …` → `YOU FORGOT TO SAY "PLEASE"`. Not started: find where the text comes from (the
     typed-out lines' data) and whether the font has the letters (F G Y P L … and the quotes).
  2. The finger: fist → middle finger up, 4 frames from ChatGPT (only the hand's box, x 16-72, y 8-88 of the
     picture, taken from each), played once as the screen comes (the animation machinery of the title's smoke).
  3. "My character doesn't move" with the script (the user, after the hand's build): the log's last run shows Start
     on the title, ~3 s of flashing, another screen 3.5 s, back to the title. Not reproduced headless (Start
     mid-smoke with the split + player hooked goes into level 1). Waiting for where it happens.

## 41. The game's text (to change it through the script)

`src/text/dump.ts` → `src/text/texts.txt` (to read) and `texts.json` (each: file offset, 8 KB bank and CPU address,
column/row, length in bytes, text, kind). The text is in the screen scripts (the interpreter that draws the title
and the stop-hand; commands from $80: `81 col row` the cursor, `8D n` a wait while typing, `82 p` a palette, `89 n`
a line set another way, `83` the end; some scripts follow a `JSR $CA46` inline) and the characters are tiles of the
font in CHR banks 0/1: `00` space, `2F-38` 0-9, `39-52` A-Z, `03` . , `53` ( , `54` ) , `55` ; , `56` : , `57` ' ,
`58` ? , `59` ! , `5A` - , `5B` # , `5C` , , `5D` " , `04` ©, `05` $, `60` ® (src/text/dump.ts CHARS / CODE). Found
by the stop-hand's lines (`"I SWEAR` / `I WILL NOT KILL ANYBODY."`, fixed bank $EFED, typed by $CAEA).
- 107 lines after a cursor command, 50 first lines (cursor set another way — after `89 n 82 p`, `8D n 8F 91` …;
  a few of those are font tables, not text), 277 loose runs (no command before them: HUD words of the missions —
  SEARCH / PROGRAM / LOCATE / DEPOSIT BARRELS, PAUSED, GET READY … — often with a length or place byte first, and
  some tables). All of the story: the intro (THEY SENT A MACHINE …), the briefings (T1000 IDENTIFIED …), the
  results (ACQUIRED BOOTS …, MISSION BONUS), the dialogues with John, the ending (THE FUTURE IS NOT SET …), the
  copyrights.
- Changing text: same length in place (pad with spaces), bytes by CODE, into the boss script as permanent runs
  like the screens' (PRG data). Not built yet. The stop-hand's lines are queued for `YOU FORGOT TO SAY "PLEASE"`.
- The queue's item 3 ("the character doesn't move") is closed: the user says it moves.
- **The stop-hand's finger, animated** (ChatGPT's sheet art/swear-animation.png: 2 x 2 frames of 700 x 560 = 200 x
  160 at 3.5, grey lines between, a number in each corner). `tools/swear-frames.py` → art/swear-anim/: each frame
  sampled at its own grid phase (3.5 does not land alike in the four; found by the fewest pixels apart), the number
  blacked out — and since ChatGPT redrew the whole picture in each (hair, jacket ~1000 pixels apart), only the
  hand's box (x 14-72, y 2-104 of the picture) is taken from each, the rest from the first: nothing but the hand
  moves. The screen's picture is now the fist (fist.png), the timeline 45 frames, then the finger up in 3 steps of
  7, the last kept (`once`). Animation made general: animate() per screen (out/screens/<screen>-anim-NN.png),
  zones over all frames (the finger's tip red from the start), the player for any screen told by its banks —
  `hookAnim` headless, the script's ANIMS (mode cue: the title's smoke; once: the finger) with anim_cur following
  the screen shown.
- **A split screen's top banks were read from the wrong line** (found playing the finger on the PPU): the hand's
  pictures's banks were captured at line 100, but its split lands on 92, so line 100 shows the borrowed bank — the
  layout took that for the top, and the real top rows (from $50/$51) drew other tiles. The build's check passed it:
  it compared the preview with a capture redrawn under the same idea of the banks. Now the hand's line is 40 (above
  the split; the title's 100 is above its 132), and the build checks the PPU's own frame (`stillFrame`), not a
  redrawn capture. The previous hand build in the script (before this one) had that fault. Zones: pure white
  pixels no longer decide a block (a white highlight on the forehead made it grey). Hand rebuilt: 246 cells, 364
  tile numbers free; PPU frame = preview, 0 pixels, both screens; the finger played headless (all hooks): fist,
  then the finger up at +50…+58, kept (41-43 pixels apart from the frames' own previews: the base was converted
  from the editor's layer, the frames from their PNGs — a nearest colour or two apart).
- **Seen in FCEUX by the user (2026-11-20)**: the stop-hand with the finger up, colours right, nothing garbled; the
  text below still the game's (`" I SWEAR` / `I WILL NOT KILL ANYBODY."`) — its change stays queued (§41).
- **Correction: banks $5A-$5F are shown after all** — not in the TAS, but in the attract sequence left alone from
  the title (banks $5A/$5C as R0/R1 from ~4 592 to ~5 304, src/experiments/… scan in the session). The lending
  design covers it: the script puts our tiles into them only while the title (or the hand) shows and the game's
  back once it goes, so that screen draws its own. Never write them permanently. (The user's cyan T-800
  endoskeleton screen — THE STORY's start, after Sarah Connor's — is left alone at the user's word.)
- **Queue: the attract's motorbike screen** ("THE BATTLE FOR TOMORROW BEGINS TODAY", ~4 590-5 300 left alone from
  the title): its picture is a 21 x 22 rectangle at col 9, row 8 (x 72-240, y 64-240; header at file $B4A1, bank
  5, drawn by $C98D), 232 tiles, background palette 0 greys (00 10 20); the face and hands are 40 sprites of
  palette 3 (06 16 26). Its banks are R0 $5A, R1 $5C — the very banks the title ($5C-$5F) and the hand ($5A-$5B)
  borrow; lines 32-96 take R1 from the text's banks 0/1 (so its rows 8-11 can use tiles 00-7F only). To swap it,
  the lending must give back *its* new bytes, not the game's. Source for ChatGPT: out/screens/bike-source.png
  (168 x 176 at 7). Waiting for the user's picture.
- **The bike screen swapped** (ChatGPT's art/bike.png, 1143 x 1376 at ~6.8: the boss on the bike with the
  shotgun): `SCREENS.bike` (idle from 1 012, seen at 4 800, banks $5A/$5C, line 150), recipe first in build order;
  the editor has it ("Заставка — мотоцикл": width-fit, top black cropped, pixel art, zones from the picture).
  - **Shared banks**: the bike's picture is permanent in $5A-$5D; the title ($5C-$5F) and the hand ($5A-$5B) lend
    themselves those banks and now give back the *base* — the bike's bytes — not the game's:
    buildAll keeps each split screen's lent bytes apart (runs/edit-<name>/lent.json: ours + base) and gives the
    ROM the base back for the next screens; the checks draw each split screen from its own lent ROM; the
    script's SPLITS runs are { offset, ours, base }, its fit check looks at the permanent runs only, and on stop
    the lent bytes go back before the permanent ones.
  - **Rows 8-12 take tiles 00-7F only** (`halfRows`): the game's text split gives R1 to the text's banks 0/1 on
    lines 32-96 — and line 96 is row 12's first (a red dash by the ear until row 12 was in).
  - **The old face sprites hidden, not blanked** (`hideOwn`: their banks may be others'): before the NMI's OAM DMA
    ($C0DD) the palette-3 sprites inside the area go off the screen (`hookHideSprites`, SCREEN_HIDES).
  - PPU frame = preview (picture rows), 0 pixels; title and hand unchanged, 0 pixels. 239 of 257 cells with tiles.
  - **Skin the game's way** (the user: the hands' red spills over the bars — 16 x 16 zones): `skinSprites` — a
    block red only if ≥ 85 % skin; the skin left in grey blocks becomes 8 x 8 sprites of palette 3, the old face
    sprites' slots moved there with their tiles repainted (≤ 8 a row of cells, ≤ the slots); the script writes
    them into those slots in OAM order before the DMA. Waiting on src/experiments/bike-sprite-tiles.ts: are those
    39 tiles shown anywhere else (the TAS, the attract)?
  - The sprites' 39 tiles are the bike's alone (bike-sprite-tiles.ts: none seen in the TAS nor the attract
    outside it), so they are repainted. The user's new art/bike.png (1176 x 1232 = 168 x 176 at 7: the game's
    bike with the boss's head pasted in) at scale 1/7, no crop: 25 skin sprites over the grey blocks (the hands),
    the head's blocks red, 214 of 218 cells with tiles. On the PPU's frame the tile sharing passes had handed
    numbers 80-FF to rows 8-12 (a white block and an ® by the barrel, a red dash) — the passes are off now on
    screens with half rows (as on split ones). PPU frame = preview on all three screens, 0 pixels. Not yet seen in
    FCEUX.
  - **Seen in FCEUX (the user, 2026-11-20)**: "almost perfect" — but the hair's top-left (x ~162-173, y ~87-108)
    came out black, and a few red dots sat on the headlight. FCEUX gives R1 back from the text's banks some
    lines later than the headless NES does (line 97 here), so rows 11-13 drew tiles 80-FF from the font there:
    `halfRows` now 8-14 (a row to spare). The dots were skin sprites on cells of 3-7 reddish pixels: a skin
    sprite now wants 8. Rebuilt: 19 skin sprites, 210 of 218 cells with tiles, PPU frame = preview on all three.
  - **Worse in FCEUX after that** (the user): rows 8-13 to tiles 00-7F left the head's cells without tiles — the
    bike below, more covered, took the 00-7F numbers first (210 of 218 cells). Now on a screen with half rows the
    other rows take 80-FF first, 00-7F kept for the half rows: 218 of 218 cells with tiles, the head whole, PPU
    frame = preview on all three. Lesson: a cell without a tile is black on the cartridge — read the count
    ("N of M cells … given tiles") as well as the pixel check.

## 42. The dialogue after level 2: the head alone, John left alone (2026-11-20)

The user: after level 2 the head-only screen showed garbage, John Connor came out broken after it, and the colours
broke when Start skipped the dialogue. Left alone from 12 440 the dialogue is John (NT0, rectangle $B9B0, banks
$66/$68) and the T-800's head (NT1, rectangle $BCD7 drawn to $242A, banks **$50/$52 — the hand's**) by turns, then the
stop-hand (NT0, $AE80) at 18 211 (src/experiments/dialogue-scenes.ts). The script told screens by their banks alone,
so the head was taken for the hand: its finger animation, its split at line 88 and — on the head's 3rd and 20th
frame — the hand's colour zones into $23C0, John's nametable (src/experiments/attr-writes.ts: the game writes each
table only when the picture is set up).
- **A picture is told by its banks, the nametable shown ($78 & 3) and the rectangle drawn into it last** ($C967:
  $89/$8A, $8C's high byte → the nametable; none seen yet — a savestate — counts). src/screen/picture.ts and the
  script's `picture()` / PICTURES (keep the two alike); every per-screen table goes by the picture's name.
- **The head is the hand cut down — the game's own**: rectangle $BCD7 (15 x 19, header at file $BCE7) is the hand's
  columns 10-24, rows 1-19, the same tiles. So ours is too (t2-screens.ts `head.from`, build-edits.ts
  `deriveScreen`): our hand's rectangle cut the same way, and the script's `8B D7 BC 2A 24` (file $1B79D) drawn at
  $244C — column 12, row 2, where it lies in the hand, so the colour blocks (16 x 16) and the split fall the same:
  the hand's zones go to $27C0, the hand's split and lent banks (SPLITS `same = "hand"`). One row lower its last row
  met the game's switch to the text (type $13 at line 160, lands 164): moved to 168 while the head shows
  (EVENT_MOVES, picture.ts `hookMoveEvent`). Its sprites are the hand's 16 left / 8 up — blanked with them.
- **Zones**: sent 5 and 20 frames after the picture comes on or after its rectangle is drawn into its nametable (the
  head's go in while John is still shown: no flash of the game's colours), into that nametable ($23C0 + $400 nt);
  a table waiting is dropped once its picture has gone (another rectangle there; or, told by banks only, not on),
  so it never lands on the next screen.
- **Checked** (src/screen/scene-check.ts — the script's hooks per picture, the lent bytes between frames, beside the
  game frame for frame): left alone 12 440-18 400, 3 213 frames of John — all the game's to the pixel; with Start
  every 60 frames, 185 — all the game's. The head (our boss, no hand) whole in each showing, the text under it
  uncut; the hand after it with its zones. Sheets: out/screens/scene-idle.png, scene-start60.png. Not yet seen
  in FCEUX.
- **The sleeve without the hand's red** (the user, every step of the finger): the wrist's 16 x 16 blocks were red
  (more skin than sleeve), so the cuff's greys came out red. Now in a box over the wrist (x 32-80, y 64-96: the
  recipe's `skinSprites.box`) a block with 12+ pixels of sleeve is grey, and the fist's skin in it is red sprites
  (sprite palette 3 = 06 16 26) — 5 of the hand's 28 old sprites moved there, their tiles repainted (`hideOwn`, the
  rest hidden in OAM and still blanked in CHR: `blankOwn`); the converter splits each cell pixel by pixel between
  the grey tile and the red sprite over it. The wrist is the same in all four frames, so one set serves the whole
  animation. The head's own sprites are the same tiles elsewhere: hidden on it (runs/edit-head/hide.json). Checked
  (scene-check.ts, frames 18 216-18 290 for each step): the cuff grey, the fist red as the art; John still the
  game's to the pixel (3 213 frames left alone, 185 with Start); no stray sprites on the head.
- **The jacket under the hair** (the user: the lapels took the hair's red): the same both ways — `skinSprites.mix`
  (build-edits.ts `mixSprites`): in a box (the wrist; x 80-224, y 96-168 for the jacket) a cell whose block is one
  of the two palettes and has 8 / 3+ pixels nearer the other's gets a sprite of the other (grey over the hair's
  blocks, red over the jacket's; sprite palettes 0 and 3 are the background's). 21 of the 28 slots; on the head
  the 15 over its rectangle go in its slots too (the wrist's do not), the rest hidden. Art, hand and head alike at
  the lapels; John still the game's to the pixel (3 213 / 185 frames).

## 43. Cheats for levels 3-5 in the boss script (2026-11-20)

The user: level 3 all the elevator's cards ("ride straight to the top and finish"), level 4 all the bombs at once,
level 5 higher jumps. The level is `$06F8` (§37: 2 the hospital, 3 Cyberdyne, 4 the steel mill).
- **Level 3**: §30's `elevator` (EUOXOAEI) into the script's CODES. With it, Up held in the car rides floor after
  floor to the top (src/experiments/elevator-top.ts from 13 560: y 496 → 96 by 14 413; without it the car stays).
  A bot (Up through the shaft, right — A when stuck — Up at the office door x 1258, right) ends the level on
  15 067 with one card (the TAS: 17 444 with five). With the script's immortal on.
- **Level 4**: §30's `deposit-all` (PESLOVZA EUSLXTEY) into CODES, and the script gives nine bombs in hand while
  none is taken, held or left (`$0736`, `$073E`, `$073F` all 0 on `$06F8` = 3; again after a reset of them).
  Headless with the TAS's pads: 9 held from 18 579, its first touch of the deposit (21 331) starts the planting —
  8 left, 2 held, the timer going.
- **Level 5**: the boss's jump was held by the head room rule (his head under the energy bar, line 34): in the mill
  the feet stand at screen ~143 (median), so 48 px at most. But the mill's camera rises with a jump (36 500: 113
  px up, the camera 28, the feet never above line 120; 38 000: the feet at 120 already, the camera 26), so the head
  stays below line 72. On `$06F8` = 4 the jump's first speed is #$F9 (113 px) always (Lua `MILL_JUMP`, skin-hook.ts
  alike). Not in FCEUX yet — none of the three.

## 44. The bar's boss is the T-800 (2026-11-20)

The user: in the bar he plays the boss, so the boss should be the T-800. The boss (kind `$24`) is drawn in its own
slot with tile base `$40` (`$04C7,X`: R3-R5 = 7B 7C 7D); a frame entry ($8807 + 4 f) is the sprite list, its CHR bank
(→ `$0548,X`) and its PRG bank; `$B3` = slot 0's bank after slot 0 is laid (`$803A`), copied to `$07A7` by the
type-$0B handler (`$C468`) and put in R2 from `$071E`'s line down. The T-800's frames are one bank each (69-6D:
src/experiments t800-banks probe). In the bar the player's boss is drawn from R3-R5 (`mode` BAR), so R2 is free:
- the drawer's hooks for the boss's slot (Lua and src/experiments/skin-hook.ts alike): `$80C6` its frame pointer
  to the T-800 frame (FOE: stand → rest `$01B`, walk `$099-$0A0` → `$002-$009`, punch `$08E`/`$08F` → `$00B`/`$00D`,
  kick → the punch, hit `$095` → stagger `$01A`, knocked `$096` → thrown `$0E0`, lying `$097` → `$0E2`); `$80D7`
  `$B3` = that frame's bank; `$80EF` tile base `$00` (R2); its sprites' top row (at `$809E`) lifts `$071E`'s event
  to it - 7 as the player's own does. Unmapped frames are left as the game's.
- Its colours are the T-800's own (palettes 2/3 in the bar: 0F 00 0C, 0F 26 20) — as dark as the T-800 is there.
- Headless (skin-hook.ts FROM=8500, the R2 check per line extended to the foe's sprites): the TAS's fight (walk in,
  stagger, thrown, lying: 8 520-8 700) and left alone from 8 515 (his punches and kicks on the player) — 0 broken
  frames. Its moves, health and blows are the boss's (5 a blow, BLOW_SITES). Not in FCEUX yet.

## 45. Bikers knocked down by walking into them, not killed (2026-11-20)

The user: walk into the plain enemies and they fall, not die. Level 1's bikers have the game's own fall-and-get-up,
given when the T-800 lands on one from a jump (`LDA #$05 / JSR $B8FA`: $04E8 bit 7 — the body over it — while $E8 =
2; then health off and the state): on foot (`$0B`, handler `$98E8`, bank 0) at `$9960` state `$0C` (handler
`$99E4`: the animation `$BAD5`, then it walks again; no blow lands while down, `$99D5[$0C]` = 1); in a vest (`$0D`,
handler `$B0A8`, bank 1) at `$B0CD` state `$11` (handler `$B236`). The script (and
src/experiments/knock-down.ts) gives that state at those sites every frame one is touched (bit 7) in a state that
takes blows (`$99D5` / `$B16A` = 0; a thug's swing too), as the kind's setter does (`$9BEC` / `$B3D1`), its health
kept. Headless, right held: a thug in its swing at 1 605 thrown back, lying, up and walking at 1 646, health 4
throughout; a vest at 2 956 thrown, lying, up at 2 978, health 5. Level 1 only (the later levels' guards are other
kinds). Not in FCEUX yet.

## 46. The bar's boss hard to hit: the reach as the boss's picture (2026-11-20)

The user: the first boss (the T-800 now) is hard to hit, only sometimes with the kick. The hit test is the game's,
by half-widths in RAM, not by pictures: the fist out (`$A665[$E3]` < 0) reaches the player's `$0507` (12, -2) + 8 in
front (bank 3, `LDA #$08` at `$A5E1`), and the bar's boss takes a blow only within 22 px across (`$E19F LDA #$16 / JSR
$DE66`); the first blow stuns it (state 7, its picture `$095` ~15 frames), a blow while stunned takes health. The
TAS strikes from 14 px. The boss's blow `$08F` is drawn 27 px in front of him (`$092` 24; a reach probe), so struck
where the pictures meet (~26 px) nothing landed. Both tests made 9 px longer (Lua `REACH`;
src/experiments/boss-reach.ts EXTRA): a bot keeping 26 px from the boss with B every 8 frames — without, 0 stuns in
600 frames; with, 6 stuns and a blow on its health. At 18 px both alike (7 stuns). The fist's reach is longer on the
bikers too. Not in FCEUX yet.

## 47. Level 5: a ceiling for the high jump (2026-11-20)

The user: from the mill's top platform a jump up comes out at the bottom, in the lava. The mill climbs to world y
~56 (feet, TAS 41 602; the camera's top 14); §43's jump (#$F9, 113 px) from there takes y past 0 (`$0447/8` →
65 533) and the player is lost. Now in the air (`$E8` = 2) on `$06F8` = 4 the feet are kept at world y 24 or lower
(Lua `ceiling_tick`, between frames: y put at 24, `$F1/$F2` 0 — he falls from there, the jump across going on).
src/experiments/mill-ceiling.ts: without, y 1 → 65 533 on 41 615 and stuck; with CEIL=24, held at 24 for 4 frames,
falling, landed on the next ledge (y 88) ~96 px across on 41 636, then on again. Not in FCEUX yet.

## 48. Pose sheets for redrawing (2026-11-20)

src/experiments/pose-sheets.ts (a character's frames as the game draws them: slot 0's sprites cut from the PPU's
sprite layer under its OAM entries; the TAS's own frames, or forced ones — FORCE / BASE / AWAY to keep the others
out) + tools/pose-sheet.py (a sheet at 6x, transparent and with frame numbers, and each frame apart) →
art/sprites/t800-bike* (level 2: $01C-$020) and art/sprites/boss* (the bar's boss: $08D-$0A1). The boss's sheet is on
xrom (the Sprites chapter, commit 2109a70 in ~/xrom, queued, not pushed).

## 49. Level 2: the boss on the bike (2026-11-20)

The user's art/bike_level2.png (ChatGPT over the sheet: five poses in the order $01C-$020, the boss in blue on the
bike) drawn in the T-800's place.
- **The game's bike** (src/experiments/bike-frames.ts, level2-banks.ts): the frames never flip on level 2; their
  sprites are palettes 0 (the bike: 0F 10 00) and 1 (the rider's yellow), tiles from R2 = bank $3E and R3. On level 2
  R2 is `$B3` for the whole road (the NMI's `$D016`; above line 32 the energy bar's bank 0, below 220 the game's 2),
  `$B3` slot 0's `$0548` every frame (bank 2: `LDA $0548 / STA $B3` at `$831E`); slot 0 is drawn there without `$8034`-
  `$803A`. Other objects draw R2 tiles 00-04 (the sparks, kind 9) and 2B (kinds 27, 34). Sprite palette 3 (0F 36 20) is
  the energy bar's (y 21) and the sparks'. 98 of the 128 banks are never shown on level 2.
- **tools/bike-skin.py**: each pose cut out, scaled to its game frame's width (ChatGPT drew them at 6.3-7.8 px a
  pixel), placed where its dark pixels best cover the game's, colours to black, the greys (palette 0) and skin / blue
  (palette 3 as 0F 36 11); 8 x 8 cells (the grid's origin of 64 with no row over 8 sprites, the fewest sprites), two
  sprites on a cell with both palettes, specks of one pixel left out: 16-27 sprites a pose (the game's 14-18), tiles in
  its own bank (60 61 62 63 66) round 00-04 and 2B, which keep bank $3E's. → runs/bike-skin.json, out/bike-skin.png and
  the script's BIKE block.
- **fceux/boss-skin.lua** (src/experiments/bike-skin-check.ts alike): while `$06F8` = 1 the five banks are ours (the
  game's back after, and when the script stops); slot 0 laid with a bike frame gets its pose's bank in `$0548`
  (`$80D7`); before the next OAM DMA (`$C0DD`) our sprites go into its OAM entries and free ones at its place
  (`$0467/$0487`), the game's left over hidden, and ours from the last time hidden unless rewritten (the game leaves
  unused entries as they were); palette 3's white (`$011F`, at `$C1A9`) goes up as blue `$11` — the energy bar's white
  and the sparks are blue on level 2.
- **Checked** over the TAS's level 2 (9 300-12 400): the bike shown on 2 895 frames, R2 the pose's bank on every
  line of ours but those below line 220 (89 frames, the game's own bottom band — its bike is cut there too); frames
  sent with a line over 8 sprites 606 against the game's 316 (beside cars and crates a sprite more drops or flickers).
  Not in FCEUX yet.
- **Pieces gone by a truck or a gate** (the user, in FCEUX: the bike's lower half missing): the OAM ran out — the gates
  and the trucks take most of its 64 entries, and ours were placed top row first, so the bottom rows found none (579
  placements short, up to 9 sprites). Now a cell with under 6 pixels of the other palette draws them in its own (skin
  and blue as greys of their brightness on a bike cell, greys as black on a rider's: one sprite, not two), and the
  sprites go in most drawn pixels first: 15-24 a pose; short 90 times, at most 4 sprites — the sparsest (a gun's tip,
  an edge), seen at the gates 9 639, 10 123, 10 531, 11 017; frames sent with a line over 8 sprites 332 (the game's 316).

## 50. A piece of the wrist on the head after level 3 (2026-11-20)

The user: after level 3 ("COME WITH ME, IF YOU WANT TO LIVE", the head on nametable 1 with banks $50/$52 from 17 461)
red pieces left of the head. They were §49's wrist sprites of the hand (palette 3, tiles C5-CE at x 40-88): on the
frame or two the head's screen is set up the banks are $50/$52 already, $78 still nametable 0, whose last rectangle
is the hand's $AE80 from long before — taken for the hand, its sprites were put into the game's slots; the head's
screen lays fewer sprites, and the game leaves unused OAM entries as they were, so they stayed. Now every OAM entry the
script writes (the screens' moved sprites as the bike's) is hidden at the next DMA unless the game or the script wrote
it again (Lua `bike_wrote`, title-anim.ts `hookHideSprites`). src/screen/scene-check.ts (FROM / TAS / DUMP added):
after level 3 left alone from 17 455, at 17 600 no sprite left of x 96, the head clean; the dialogue after level 2
still 3 213 frames of John the game's to the pixel, head and hand as before. Not in FCEUX yet.

## 51. Level 3: no punch at the elevator's door (2026-11-20)

The user: Up at the elevator opens it, but the boss punches. At a door the game holds `$E8` = $0E (the TAS: 13 382-
13 419, 13 938-13 975, the T-800's frame $0DE) — the value §31 took for a shot ($0E for 2 frames), so for the ~40
frames there the boss stood as his blow `$08F`. Now the shot's pose wants B down in the last 3 frames as well (Lua
`joypad.get(1).B` → `last_b`, `SHOT_B`; skin-hook.ts by the run's pads). Headless (skin-hook.ts FROM=13300): at the
door 13 382-13 424 he stands (`$08D`); shooting in the hospital (15 750-15 860) the blow pose still comes (3 frames).
Not in FCEUX yet.
- **The T-800's sheet** (the user, for a naked T-800 from ChatGPT — the film's arrival at the bar): the 16 frames the
  bar's boss is drawn with (§44's FOE: walk $002-$009, punch $00B-$00D, stagger $01A, rest $01B, thrown / flying /
  lying $0E0-$0E2), forced in slot 0 in the bar (pose-sheets.ts FORCE takes a list now) → art/sprites/t800.png,
  -labelled.png and art/sprites/t800/. Its colours there: palette 2 0F 00 0C (black, #545454, #00323C), palette 3
  0F 26 20 (black, #FF7561, #FFFFFF).

## 52. The text page: the game's text edited into the script (2026-11-20)

The user: a page with all the game's text on the left and an editable copy on the right, Save → into the script.
- **src/text/editor.ts** (http://localhost:4341, launch entry `t2-texts`) + editor.html: §41's lines (texts.json) —
  the scripts', the first lines, and (a switch) the loose runs; each with its place (file offset, col,row), the
  game's text, an input upper-casing as typed, its room (the line's characters; a wait's `8D n` inside stays), the
  count, a red note for a character not in the font or a line too long, ↺ back to the game's; search, "only changed".
- **Save** → src/text/edits.json and fceux/boss-skin.lua's `-- TEXTS BEGIN/END` block (src/text/apply.ts: `encode`
  by the font, `{hh}` any tile; shorter lines padded with spaces; runs { offset, ours, the game's }); the script puts
  them into the ROM when it starts (only if every byte is the game's or ours) and back when it stops.
- Tried: "TARGET ACQUIRED." → "TARGET ACQUIRED!" saved from the page, the block written (03 → 59, the wait 8D C0
  kept), the dialogue after level 2 on the headless NES shows "TARGET ACQUIRED !"; then put back (edits {}, block empty).
- The stop-hand's lines (§41's queue): `"I SWEAR` (10) and `I WILL NOT KILL ANYBODY."` (27) — `YOU FORGOT TO SAY
  "PLEASE"` (26) fits the second whole; there is also the earlier `"SWEAR."` / `"JUST SAY, I SWEAR I WILL NOT` /
  `KILL ANYBODY."` of the dialogue before it.

## 53. The bar's boss: the naked T-800 (2026-11-20)

The user's art/naked.png (ChatGPT over art/sprites/t800.png, the same canvas: the 16 frames where they were, the
T-800 bare, non-explicit) drawn for the bar's boss (§44's FOE frames).
- **tools/foe-skin.py**: each frame read on its own 6-pixel grid (pose-sheet.py's geometry over runs/poses/t800, a
  margin of 4 round it), colours to black / $26 / $20 (sprite palette 3 in the bar: 0F 26 20; the hair black), 8 x 8
  cells (origin of 64, fewest sprites), most pixels first: 5-11 sprites a frame (the game's 9-14), placed against the
  game picture's top-left (runs/poses/t800/layout.json — pose-sheets.ts writes it now). Tiles in banks 64 65 67 (never
  shown in the bar: level2-banks.ts 8400 9004), tile 0 kept as bank $69's (the player lays it). → runs/foe-skin.json,
  out/foe-skin.png, the script's NAKED block.
- **The script** (skin-hook.ts alike, NAKED=0 to leave out): while the bar is on (R3-R5 = 7B 7C 7D) the banks are ours;
  the foe's T-800 frame takes its naked frame; before the OAM DMA ($C0DD) ours go where the game laid the foe's —
  against their top-left, mirrored with H-flip when the game's are flipped (it faces left) — into its entries and
  free ones, the rest hidden, and ours not rewritten hidden at the next DMA. R2 takes `$B3` mid-frame (`$C46A` copies it
  to `$07A7` on line ~19, the `$071E` event at ~128 puts it in R2) while the game may have laid again (`$803A` STA `$B3`
  ~line 80): so the pose's bank is latched at the DMA into `$B3` and `$803A`'s store keeps it (`naked_bank`).
- **Checked** (skin-hook.ts FROM=8500; the DMA's NMI comes at the end of a step here — what it places is drawn on the
  next, so the check pairs them so): the TAS's fight 165 frames and left alone from 8 515 242 frames, every line of
  ours in the pose's bank; frame $008 placed flipped drawn alone from CHR (NAKED_AT) = the art mirrored. On the bar's
  dark the art's black outline and shades vanish: it reads thinner than on the sheet. Not in FCEUX yet.

## 55. No knock-down on touch; every blow on the bar's boss hurts (2026-11-20)

- The user: with §45 the bikers went down before a blow could reach them (state $0C / $11 takes no blows) — taken out
  of the script (src/experiments/knock-down.ts stays as the record).
- The bar's boss still hard to hit. In the game a blow that reaches it only stuns it (`$E1B7`: state 7, its picture
  `$095` ~15 frames); a blow while stunned hurts (`$E1BD`: `DEC $04E7,X`, knocked back) — two punches chained fast
  (the TAS's combos, `$E3` $16-$1E). One punch at a time never lands in that window: src/experiments/boss-reach.ts
  (EVERY / BLOW added), a bot 14 or 22 px off, B every 8 frames: 95 presses, 6-7 stuns, one point off in 780 frames.
  Now (Lua `BOSS_ANY_BLOW`, skin-hook.ts alike) at `$E1A6` a state other than 5 / 6 / 7 reads as 7: every blow that
  reaches it hurts, and on it a blow is worth 2 (`BOSS_BLOW`; health 6: four blows, the bot ~100 frames; BLOW_POWER 5
  stays for the bikers). The TAS's fight (skin-hook.ts FROM=8500): 6 → 4 → 2 → 0 → dead on 8 587, as the game's.
  The reach (§46, +9 px) stays. Not in FCEUX yet.

## 54. The text page by scene; lines the dump had missed (2026-11-20)

- **src/text/scenes.ts** → src/text/scenes.json: when each line is first read by the CPU (a read hook, `prgOffset`):
  the attract left alone from power-on, then the TAS — and wherever it meets new text a branch with no pad from there
  (saveState / loadState; the TAS skips dialogues with Start) until no new line comes for 900 frames — then the TAS's
  end played out 8 000 frames more (the ending's text). Scenes: a script line more than 240 frames after the last
  starts one (loose runs join the one they come in), named by `$06F8`'s level (between levels the next one already —
  the dialogues are filed under the level they lead to) and its first line. ~4.5 minutes. The page (editor.ts serves
  it) shows them in order with their titles; "по сценам" off: by place in the ROM as before.
- **The user could not find `"...MODEL 101, NO WAY."`** (the dialogue after level 2): it starts right after commands
  `8D 0A 90 91`, not `81 col row`, and is mostly dots, digits and a comma — dump.ts's loose scan wanted 60 % letters, and
  its "first line" wanted a command 2 bytes before. Now a run right after a command byte is a first line, three letters
  in a row enough: 7 new lines (`"...MODEL 101, NO WAY."`, `"THE T-1000'S HIGHEST`, `"WHAT?"` and four tables) and 37
  loose runs now first lines (shown by default) — dialogue among them (`"SO THIS OTHER GUY? IS HE A`, `"IT CAN IMITATE
  ANYTHING IT`, `"LOOK, I'M GONNA GO GET MY MOM.`, `TEN YEARS AGO` …) and the missions' words. The offsets of all the
  old lines are the same (the user's edits.json keeps).
- **The biker's voice** (the user: the rest in his venomous-sarcastic style, as the alcoholic biker): 95 lines written
  (src/text/biker.json — the intro, the boot screen, the missions, the results, the dialogue after level 2, the ending,
  game over / continue), each within its room and the font, merged into edits.json under the user's own (his 15 win),
  written into the script (110 runs). The HUD words, the missions' on-screen words and the copyrights left as the game's.
  The dialogue after level 2 on the headless NES with them: every line shown whole. scenes.json made anew with the new
  dump (the new lines placed; the ending's text from the TAS's end played out).

## 56. The ending's red picture, for a new face (2026-11-21)

The user: the ending (the T-800 lowered on the chain into the steel — with the biker's lines it means a lot) needs the
boss's face; the picture for ChatGPT. It shows from 45 799 (the TAS to its end, then no pad): background only (no
sprites but the text's cursor), banks R0 $5E-$5F / R1 $60-$61 (R0's are the title's lent ones — lent only while the
title shows, so the game's here), nametable 0 (nametable 2 its mirror), one palette: 0F 06 17 38 (black, dark red,
brown, cream); the sinking is the vertical scroll (lines 0-196; the cream below from line 197 its own), and rows 28-29
hold the chain's upper links (02-08), shown at the top as it scrolls — no thumbs-up in the game: he sinks to the head, the fist on the chain, and the screen cuts (46 880). The picture: columns 6-26, rows 0-22 (x 48-215, y 0-183) → art/sprites/ending-1x.png
(168 x 184) and ending.png (6x). To put back: a still screen of the screen swap (its banks, nametable 0), the face's
area only.

## §57 Финальная заставка: лицо босса (art/final.png)

- Экран `ending` (t2-screens.ts, кадр 45 840, прямоугольник $B661 21×23, банки R0 $5E, R1 $60) и рецепт в build-edits.ts (собирается до титула: $5E/$5F титул одалживает). Область лица 96–176 × 16–104, art/edits/ending.json + ending-layer.png из art/final.png.
- Свободные номера — src/experiments/ending-free.ts → runs/ending-free.json (27). Смотреть все ЧЕТЫРЕ экранные таблицы: расплавленная сталь лежит в NT1 ($DC–$E7, показывается после сплита), подсчёт по NT0/NT2 однажды отдал её номера лицу — сталь стала мусором.
- Все 101 клетка лица получили тайлы (81 сразу, остальные после слияния одинаковых тайлов). Вне лица кадр 45 840 совпадает с игрой пиксель в пиксель; кадр 46 700 («GOODBYE.», тонет) — отличается только лицо.
- Большого пальца в игре НЕТ (проверено 46 000–46 880): он уходит в сталь по голову, кулак на цепи, потом экран сменяется. Строки 28–29 NT0 — верх цепи, видный при прокрутке. Средний палец — только как новый кадр, которого в игре не было.

## §58 Three screens fixed, cheat switches, the script for players (2026-11-21)

- **John's eyes and mouth after level 2.** The ending's new face had taken tile numbers in bank $61 (counted free on
  its own screen); $61 is also John's sprite bank. The ending now lends $61 only while it shows (t2-screens.ts
  `lend`, the Lua's SPLITS entry with no line), the game's bytes back otherwise. The script also gives every lent
  bank back as it starts: a script reloaded without its stop having run left another version's bytes there.
- **The bike screen's hands grey.** Its skin sprites were put in, then hidden on the next frame as "ours, stale":
  the game lays a still picture's sprites once, so they were never written over (the §50 rule for the wrist). Now
  ours stay while their picture is on (Lua bike_wrote entries carry the screen and the sprite's index; TS
  hookHideSprites alike). And a screen's blanking of its old sprites never blanks a tile a screen built before it drew.
- **The finger's grey patches.** The wrist's skin sprites were made from the fist only; the finger's frames put skin
  in other grey blocks. mixSprites now takes every frame of the animation, and animate() draws the skin sprites'
  tiles per frame (they go in the frames' changing tiles).
- **For players:** the two debug lines at the bottom and the N/M/G keys are gone; `CHEATS` at the top switches each
  cheat (immortal, unlock, noclip, jump_far, high_jump, hard_fists, ammo, elevator, bombs, lava); with hard_fists
  off a blow is the game's own (the hook left the health alone only with it on — off, it still changed a thug's 0 to
  1). The log file opens only where its folder is.
- **Text:** "T-1000 NEUTRALIZED." (`80 8C 09 0A` before it, a cursor put by two arguments) is a first line now on
  the text page; edited to "COP MELTED. CHEERS.".
- **Checked headless:** scene-check (idle and Start every 60) — John the game's in every frame, the head, the fist
  and the finger; the bike screen through the script's hooks — the hands red.
- **Clips for Reddit/TikTok:** scratchpad cap/capture-boss.lua runs FCEUX unattended (its own home, no sound) with
  boss-skin.lua loaded shortly before each clip: with it on from the start the TAS parts at 2548 (a Start that
  pauses the game). Pads go in by the game's reads; stopping a movie printed "Movie playback stopped." on the
  frames.

## §59 Level 5's jumps, BOOZER DAY, NOT TODAY (2026-11-21)

- **The steel mill's field jumped for a frame** (the user, in play; also in our clips: 9 in 1201 frames, none in the
  game as it is). Cause: our raster event for his lower half (type $0B at his lower rows' line, ~124). Its IRQ took
  ~1.5 lines from the main loop while it was still at work (at line 200 or 230: no jumps); in a heavy frame the loop
  then missed the NMI, the next NMI did two frames of VRAM and set the scroll at line 3 of the next frame (headless
  PPU-write log, src/experiments/skin-jumps.ts `PPUREG`). Fix: the NMI puts R2-R5 from $B3-$B6 ($D01D/$D028/$D033/
  $D03E); when one of R3-R5 draws no other sprite that frame (decided at $809E, every slot laid), his lower rows'
  tiles go to its range and the NMI puts his lower bank there — no event. All three busy: the event as before.
  Headless (`ALT=1`) and FCEUX: 0 jumps on the same stretch; level 1 drawn the same.
- **The MMC3 select race** the profiler found on the way (FIXED lines): the IRQ exit ($C244) puts back $8000 from $7A,
  wrong when interrupted code wrote $8000 but not yet $7A. The script puts back the select the interrupted code last
  wrote — on a stack: the line-17 handler ($C461) does CLI and long work and the next IRQ comes inside it (one kept
  value gave the rings of level 5 the wrong colours until it was a stack). Not the jumps' cause, kept as a fix.
- **The level 5 profiler** (PROFILE_JUMPS, off): one line a frame on level 5 into fceux/jumps-profile.txt.
- **Title:** "BOOZER DAY" (src/screen/title-text.ts; Z drawn to match, the rest JUDGMENT's own or §40's letters).
- **The bike intro:** "THE BATTLE FOR / TOMORROW BEGINS / NOT TODAY" — the three lines and the commands between them
  rewritten as one block (src/text/blocks.json), the two 40-frame waits between the lines given up for 4 letters.
  The hand's "YOU FORGOT TO SAY / "PLEASE"" the same way.
- **The script for players** (2026-11-21, later): a header (what it is, how to run, the parts in order), CHEATS right
  under it, PART 1-8 banners (the hero, the bar, the bike, drawing, text and screens, raster, gameplay, start/stop);
  DEV_LOG off (the boss profiler wrote runs/boss-log.txt on the user's machine only). Level 5's jump: the first speed
  is two bytes ($F2 the whole pixels, $F1 the fraction: `LDA #$FC / STA $F1 / STA $F2`); #$F9.$F9 (113 px) took him
  over the lower platforms — now $FA.$80 (5.5 px a frame, ~94 px). On xrom as `boozer-day.lua` (queued, not pushed).

## §60 Boozer's Day: the Corral screens, every CHR lent, the kick, the steel mill's last words (2026-11-21)

- **Name:** BOOZER'S DAY on the title (src/screen/title-text.ts; an apostrophe drawn, the word right-aligned to keep
  the gap before DAY; for a few hours HANGOVER DAY — the user's last word: one boozer's day, as Mother's Day) and in
  the script's header, which now opens with
  "Made by xrom - https://xrom.dev" and the link to xrom.dev/mods; on start the script prints the same line to
  FCEUX's Lua console (never on the game's screen). The dev log's path no longer names the user's home folder.
- **The robot screens between the levels** (the blue story screen and the orange mission screens) show the bar's
  sign "THE CORRAL open" (art/corral.png → art/edits/story.json). The mission screen is derived from the story one
  (t2-screens.ts `from`); `halfRows` keeps rows 12-23 on tiles 00-7F, and tile sharing is allowed with it (a freed
  tile goes only to a cell that may take it).
- **Every screen's CHR is lent, none changed for good** (Sarah missing at the hospital's end: the hand screen's tiles
  had gone into bank $53, hers, and 45/46/51/52 are drawn elsewhere too). build-edits.ts `lentRanges` writes, per
  screen, its split banks plus every CHR bank it changed (lent.json `ranges`); the Lua puts them in while the
  picture shows and back after. Build check: "CHR changed for good: []". FCEUX: Sarah at 17330-17430 as in the
  game, John's eyes and teeth after level 2.
- **The kick:** Down + B (fists only, $E9 = 0), made in the game's pad bytes at $D471 (the RTS of $D45D): B with
  Down held gives a frame of neither, then B as a new press — a standing punch drawn with the KICK frames — and
  Down kept off. $F6 (the pose timer) is held KICK_HOLD = 10 frames more at the leg out, the reach KICK_REACH = 10
  px longer. With B let go and Down still held the game crouched at the kick's second frame ($011) and cut it (the
  user: "only with B held"); Down now stays off until the kick is over. FCEUX: 26 frames of kick from a 3-frame tap.
- **Level 5's jump:** $FB.$80 (4.5 px a frame, ~63 px up; the user could not land by the boss with ~94).
- **"T-1000 DESTROYED."** ($45F6, after the last mill fight): the text dump dropped it — its first line comes after
  `89 01 82 01` and has 10 letters in 17 — now a first line passes the wordy test on its own (src/text/dump.ts; it
  added only this one). Scene 32 "Уровень 5 · литейка". Edited to "PIG'S IN THE POT." (FCEUX: typed under the
  T-1000's portrait).
- **Not ours:** the steel mill T-1000's dark sparse silhouette with a few white sparks for a head is the game's own
  look after he is shot — the same frames with the script off (38660-38900).
- **FCEUX captures from saves** (scratchpad cap: CAP_SAVE=n / CAP_LOAD=n with CAP_HOME): runs from frame 0 kept
  dying in FCEUX's Qt window (SIGILL) at random; a save chained from an earlier save gets there in one short pass.
- **xrom:** the mod is `boozers-day.lua` in a Mods section (xrom.dev/mods, the chapter /games/terminator-2-judgment-day/
  boozers-day); the Text chapter got the line, and "T-1000 NEUTRALIZED." moved from after level 4 to the ending,
  where the game shows it. Queued, not pushed.

## §61 Levels 3 and 4 in 3D around the game being played (`src/world.ts` → `world.json`, 2026-12-07)

The user's "augmented reality" (the browser player `~/xrom-libs/player`, its `src/scene3d.ts`): the live
game in its window, the hospital and Cyberdyne around it as a building whose walls and floors are pieces
of out/levels/2.png, 1.png, 4.png, 7.png. `node --experimental-strip-types --no-warnings src/world.ts`.
- Six floors each, a floor 96 px: the corridors' wall at z 0, the rooms' (offices, labs) at z −128 (a
  door keeps x and y, §11, §13), the slab under the feet laid flat from z +64 to −128, the shaft a column
  (hospital x 330-406, Cyberdyne 498-562) with the slabs crossing it as beams.
- Where the picture stands by `$D1`: 3/5 the corridors' wall, 2/7 the rooms' (the corridors faded), 4 the
  hospital's shaft (black see-through, the lines above 32 cut, the corridors dimmed). The shaft's player Y
  starts at the floor's feet and goes 48 px a floor: world y = E − 2 (E − s), E the Y the ride began at
  (with the elevator cheat the car goes on up floor after floor; the top floor's feet 96).
- Found while playing it (`$E8`): 14 at a Cyberdyne lab's door is a red screen (SEARCH PROGRAM, LOCATE AND
  DEPOSIT 10 BARRELS; A goes in), 16 is the Cyberdyne elevator — a red screen with the floor, the bombs
  held and left; Up/Down ride, the camera following through the corridors themselves (no area of its own).
  Both keep the picture on the corridors' wall.
- Marks: the hospital's elevator doors, the five card offices of the TAS (gone as `$0736` reaches each),
  the way out; Cyberdyne's ten bombs (bombs.json, gone when touched), the deposit, the way out. A mark
  behind the corridors' wall shows on it dashed.
- Walls between rooms (the user: "внутри должны быть перегородки"): found on the rooms' plans by
  `roomWalls` — columns that differ from their rows' commonest colour on ≥ 85 % of a floor's rows, runs
  5-8 px (the offices' dark pillars: 2-6 a floor) or 10-14 px (the labs' light walls: 2 in all — the labs
  are halls); stood from the corridors' wall back to the rooms', the floor's barest 24 px of wall their
  picture, plus the building's two ends. In a room the ones within the picture's width fade (`clip`).
- The hospital shows the same red screen at an office's door (`$E8` = 14) as Cyberdyne: kept in 3D.
- Through a door or a lift the level cell changes, and the player's 2D check starts over (the map hidden
  until the field agrees); the 3D scene used to go with it — the whole building black through every door
  (the user). Now it stays up while the level cell stays in the same scene and the field has not yet had its
  say (`judged` in world.ts: agreed, or disagreed for a second). Sampled every 20 ms through an office's door,
  back and the elevator: never hidden.
- Checked in the browser on the live game (start cheats): corridor, office, elevator ride, Cyberdyne's
  corridor, a lab, its elevator; Alien 3's 2D unchanged. Not committed.

## §62 Level 2 in 3D: the flood channel laid flat (`src/world.ts` `channel()`, 2026-12-07)

The user: "сделай так же уровень 4 и 2" (level 4 had its scene; its doors and lift checked again, never hidden).
The game draws the channel at an angle: along it 2 px right for 1 up, across it 2 right for 1 down, height
straight up. The inverse lays the corridor's map flat: map (x, y) → floor (x/2 − y, x/2 + y) (`ground` of the
scene, a CSS matrix under a rotateX(90°)), along the channel the floor's x. Seen from 45° round and 30° down,
×√2, it is the game's own picture — the live one lies on it with no seam (its black clear, the same map under
it); turned 90° the channel runs off ahead of the bike. The map (12 056 × 6 144) is cut into 46 tiles of 512
px (out/levels/channel/, its black outside the band — reached from the edges — clear). Level cell `$D1` = 1,
no flat map (too large for the player's per-pixel check): its place is shown while `$A6` = $A1 (the channel's
tile tables; the mission's screens before and after have others). Camera = `$C4-$C7` + (16 − 416, 0) (the
corridor's map starts at the world's x 416). Checked on the live game (start on the bike): the picture on the
channel, the scene following 960 px along in 4 s.
- **The walls stood up** (the user, same day). Unsheared, the cross-section is one all along: the fence
  (rows 5872-5932 of the floor's fy, standing on 5932, 60 px high), the rail and the walkway on the ground,
  the trough from 6017 to 6174 in five lengths ([-6017, -5124] … [419, 6038] of fy's fx; 114 px of ground
  between two, found by the far bank's white panels). The banks slope: their joints, square to the channel,
  lean 23 px in 56 rows unsheared — 2/3 across a px down; the trough is 67 / (5/3) ≈ 40 px deep. A px of
  height in the drawing is K = 1 / (cos 30° · √2) of the scene (so the default view stays the game's
  picture). Textures in the floor's space (out/levels/channel/wall-, floor-, fence-*.png: the banks with
  their joints square, the floor where the drawing hides it under the near bank going on from its last
  row, the fence's holes clear), each plane by its own matrix3d; what stands or sinks cut out of the ground
  tiles. The near bank, never drawn, takes the far one's picture; the lengths' ends are plain.
- The live picture there is the PPU's sprite layer only (`sprites` of the place; the player's World.after
  gets `m.ppu.sprites`): the bike, the trucks, the bikers, laid on the trough's floor (the map shifted
  DROP up and DROP·K down), the energy bar (above line 32) left out. Checked riding: the bike on the
  floor between the banks; turned 90°, the trough runs ahead with its ends and the fence beside it.
- **The gates** (the user: "самих ворот нет, створок с решёткой"). A length's far end is a bridge's face: in
  the map a wall with two grilles and the way through (out/levels/channel/gate-0.png, unsheared, clear outside
  the trough's cross-section) — now on both ends of every length (the first were plain grey), the trough going
  on dark under the bridges. The leaves are sprites (`$34`, §22's "grate"), drawn on that face with black sprites
  over the way through (to hide the bike passing behind the bridge). Laid on the trough's floor with the other
  sprites they went behind the end wall, under the bridge's deck: now the place's `decals` (the player's
  scene3d.ts) take the sprite pixels falling in each gate's face (fx b − 44 … b + 14 of the drawing's floor
  coordinates) onto that wall's plane (scene x = X, y = X/2 − b, z = K (X/2 − Y − b)), the black ones dropped
  (the bridge itself hides the bike here). Checked at the first gate (fx −5 124): grille, leaves, grille, as the
  game's frame 9 639 shows them; turned, the gate stands ahead under the bridge.

## §63 Level 1 in 3D: the bar turned 90° behind its door (`src/world.ts` `roadhouse()`, 2026-12-07)

The user: as the T-800 reaches the bar's door the game should turn 90°, the bar not just lying on after the truck
stop but entered through the door. The truck stop (`$D1` 6, 5.png) a wall with its road laid flat before it; the
bar (`$D1` 8, 8.png) its back wall standing square to the street at the door (x 2 512: the door takes the T-800 at
x $09C0-$09CF, §31), running in (−z), at 74/112 with its top at 128 − 66·74/112 (§10: its ceiling and floor on the
porch's), its floor laid toward the room's open side. In the bar the picture goes onto that wall (the place's
`frame`: the bar's pixel (s, t) → (2 512, DY + K t, −K s)), and the camera turns 68° more round (−22° − 68° = −90°:
the wall faced) and comes 112/74 closer, eased over a second (the place's `turn`, `zoom`; the player's scene3d.ts).
Both levels have their flat maps too (shift 16, 0). Checked on the live game (immortal, unlock, walk-fast): the
truck stop in 3D with the live picture on it; up on the step at x 2 456→ the bar (frame 1 626), the scene turned,
the picture on the bar's wall with no seam, the truck stop off to the side behind it.
- The user, same day: in the game the truck stop is strictly level and not turned by hand — the scene's
  `locked` (the player only: no drag-turn, no Shift/Space move, the wheel still zooms, Space left to the page's
  pause) and its view 0°, 0°; only the scene turns, 90° at the bar's door. The scene itself stays as it is: a
  page of the site may let it be turned. Checked: a drag leaves rotateX/Y at 0; at the door the turn eases in.
- Then: no road laid out before the truck stop nor a floor before the bar's wall (seen level they lay over the
  picture's own road: two floors), and no mark on the bar's door (plain where to go).

## §64 The elevator's key card: where it is (2026-12-07)

The user: the doors lit on level 3 hid no card (they were the TAS's). The card is object `$2D`, made as the player
goes into any office by `$FC87` (fixed bank): with `$0736` cards held (0-4: the floor the next lies on, from the
bottom) its x is the word at `$FCC7 + 8·$0736 + $072F`, its y `$FCEF/$FCF4,$0736` (560, 480, 392, 296, 200);
`$072F` = (RNG & 3) × 2 (`$FC7E`, at the elevator). So each floor has four places — x 400 656 896 1321 / 640 832
1236 1477 / 456 880 1146 1304 / 232 664 924 1428 / 32 970 1032 1328 — drawn anew each game: the TAS's 0 0 6 0 4
(doors 224, 480, 1232, 272, 1072, every one as it went); a game from the hospital cheat had 2 on the first floor.
world.json's hospital marks: per place the office's door (between the offices' walls) and the card in the
office, each shown only while `$0736` and `$072F` (the mark's `when`) say it is that one. Checked live: `$072F`
2 → the door at 544 lit; in that office the object `$2D` at 656, 560; taken, the light went to floor 2's place.
- The roll (2026-12-08, for the short's caption): `$FC7D` is `JSR $C76E / AND #$03 / ASL A / STA $072F` — the
  office is the random routine's two low bits. Two callers: `$B57F` in the level's setup (frame 12 663, the first
  floor's) and `$A8AE` right after `STA $0737` in the ride (`src/who-writes.ts 12600 17442 72F`: 13 382, 13 938,
  15 174, 15 562, 16 587 — each ride the TAS takes). `$C76E` adds and XORs `$06FC/$06FD` (seeded at power-on,
  above); between 13 200 and 13 382 it ran only on frames 13 218, 13 250, 13 282 (every 32 frames) and at the
  ride — so where a card lies hangs on the power-on seed and on how long and how the floor was played: random
  to a player, not to a TAS. Of the 20 places, 6 are seen in the game (the TAS's 5, `$072F` 2 on floor 1);
  the other 14 doors are put by the offices' walls read off 1.png (roomWalls).
- Also (§61): the scene stays up within its scene while the field is against the map for under 5 s (100 checks):
  through the bar's "GET READY" it never went out (sampled every 20 ms, 7 s).

## §65 The 3D chapter on xrom (`src/public-3d.ts`, `src/play/t2-3d.*`, `src/ram3d.ts`, 2026-12-07)

The user: the 3D scenes as a chapter of their own on xrom, the run going through them, as for The Terminator and
Dirty Harry (the Run chapter stays flat). xrom has no ROM: the page draws each frame from the take (take.pack.gz
and cart.bin.gz of the maps folder, as src/play/player.js draws it, its sprites apart for the channel) and
reads the RAM the scenes need from `src/ram3d.ts`'s track (out/levels/ram3d.bin.gz: 13 cells a frame — `$D1`,
the camera, the player, `$E8`, `$A6`, `$0736`, `$072F` — 140 KB). The field is laid at the take's own place
(its maps' place) but in the bar and on a ride (the camera cells there). The scenes are the player's scene3d.ts
bundled by esbuild; on the site the truck stop may be turned (`locked` dropped). Levels 1-4 (STATUS §12's
stretches), buttons per level, play/pause, seek. `node … src/public-3d.ts ~/xrom/public/maps/terminator-2-judgment-day`
→ 3d/ (1.3 MB); xrom's games.ts chapter `3d` (maps 'maps/terminator-2-judgment-day/3d', preview art/…/3d.webp),
its ru/es words. Checked on the local xrom: each level plays, the bar turns, the channel's bike on its floor, the
hospital's card door lit as the TAS's.
- Redone 2026-12-08 (the user: "ты просто ран засунул в 3D-сцены"): as The Terminator's. The 3D chapter opens on
  the scenes' pictures (3d/: out/levels/3d-thumbs, shot from each scene's still view); a scene (3d/?s=roadhouse,
  channel, hospital, cyberdyne) opens still, turned by hand, its views as buttons (world.json `views`, the
  engine's `still`); ▶ Run loads the take and plays that level's stretch through it, only when pressed. The Run
  chapter got the "3D" switch beside its levels (src/play/player.js, xrom only): on levels 1-4 the scene's page
  in a frame over the map (3d/?s=…&remote) fed each drawn frame (postMessage xromFrame), as terminator-the's.
  The engine (scene3d.ts): a mark with `when` starts hidden (a still scene showed all twenty card places).

## §66 The hospital's short (`src/play/hospital-story.*`, `src/hospital-story.ts`, 2026-12-08)

A vertical short (YouTube Shorts + TikTok, the xrom channel) of level 3 on the 3D scene, made with the user
the way The Terminator's police station was. `node --experimental-strip-types --no-warnings src/hospital-story.ts`
bundles the page's module with the player's scene3d.ts into out/levels/hospital-story/ (with the take and CHR
from xrom's maps folder, world.json, and the workshop's /music/terminator2 #05 as music.json); the page is
`/src/play/hospital-story.html` on src/play/server.ts (`?t=`, `?clean`, `?short` for the workshop's
render-short.mjs and short-thumb.mjs). Rendered 2026-12-08: 75 s, files in the workshop's
youtube/terminator-2-hospital/short.
- The story: inside the elevator shaft looking up, out of it, the offices then the corridors put together a floor
  at a time, every office door outlined, the TAS's five lit; then goofydylan8's TAS (frames 12 989-17 442; the
  corridors ×2.5, the offices ×1.5, the rides ×2.5, a door or a card at the game's speed) and an end card.
- Seamless: in the corridors and offices only the game's sprites are laid on the scene (places 2 and 3 get
  `sprites: true, top: 32` in the page), so the T-800 walks on the map itself.
- An office (the user's idea): its wall with the door is the corridor's wall, so while `$D1` = 2 the office's
  picture (1.png between that floor's partitions) is laid just behind the corridors' wall (z −2, the door on the
  door), that floor's corridor wall goes see-through at once and every mark is hidden. (A mirrored room with
  the camera turning round inside was tried first and turned down.)
- The card's mark was a card's width left of the game's own card (world.json in the camera's pixels, the map
  14-16 px right of them): now at x + 8, y − 15 of the table's place (OAM of frames 13 180 and 13 760).
