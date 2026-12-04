# Total Recall (USA) — status

Every claim here is from the cartridge, with the experiment that shows it.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Total Recall (USA).nes`: Acclaim (developed by Interplay), mapper 2 (UxROM),
  PRG 128 KB (eight 16 KB banks, the last fixed at `$C000`), no CHR ROM (8 KB of CHR RAM), vertical
  mirroring, an NES 2.0 header (`4E 45 53 1A 08 00 21 08 20 00 00 07 00 00 00 01`).
  - Whole file SHA-1 `fabbb3de50a9dfe49d657a9d1746fc0f8034925c`, MD5 `f7636e694eaa0b8c5c99b6bce29a76e1`.
  - PRG+CHR SHA-1 `7a546cf7779765aa4cb2a76cdfb3cbaf7f804612`, MD5 `ebc2dd139240c6a138eb466e4d88c05d`.
- **The TAS.** TASVideos publication 2476M, "NES Total Recall by MESHUGGAH in 04:46.11", the game's
  only publication (it obsoletes an earlier one; 6 submissions in all), https://tasvideos.org/2476M.
  FCEUX 2.2.2 (`emuVersion 22020`, old PPU), `fceux/meshuggah-total-recall.fm2` as downloaded
  (`meshuggahv1-totalrecall.fm2`): 17 195 frames, 62 335 rerecords, one pad, no four score, no reset.
  It names "Total Recall (U)" with `romChecksum base64:68LdE5JAxqE460ZuTYjAXQ==` = MD5
  `ebc2dd139240c6a138eb466e4d88c05d` — FCEUX's checksum is the MD5 of PRG+CHR, so it is this dump.
- FCEUX gets the same PRG under a plain iNES 1 header (`4E 45 53 1A 08 00 21 00` and zeros), written
  outside every repo: `~/roms/tas/Total Recall (USA) (iNES).nes`.

## 2. The capture — FCEUX, unattended

    capture.sh ~/roms/tas/"Total Recall (USA) (iNES).nes" fceux/meshuggah-total-recall.fm2 fceux 15

- About a minute and a half; `fceux/movie_capture.play.txt` (30 MB, gitignored) holds frames
  1..17 195, the movie's length: the last line is `f 17195`.
- The movie plays the whole game in FCEUX: the city (Quaid's flat, the Rekall office), the subway
  station, the mine, the top-down Mars maze, Mars city, the caves and the reactor, then the ending
  (the news report, the sky turning blue, the closing text) — `src/experiments/run-strip.ts`
  (frames every 500 on the headless NES, which plays it in step, §3) and the frames after the
  movie's end, with no pad (16 700..19 200).
- The game's area is `$A6` (§4; `src/experiments/level-cell-search.ts`, looking for a small rising
  counter, finds only the score's digits `$DB`/`$E1`). `src/experiments/capture-areas.ts`: the run
  goes through areas 0 (title), 12, 1, 3, 4, 5, 6, 7, 8, 15, 22, 9, 10, 18, 11, 16, 19, 14 in that
  order; 0, 12, 4, 6, 8, 22 and 9 are the title and the scenes between levels (dialogue the TAS
  presses through).

## 3. The run in step on the headless NES (`src/sync.ts`, `src/run.ts`)

Predator's `machine.ts` (FCEUX's power-on RAM and timing, the lazy vblank flag, no open bus) plays
the movie as FCEUX does with no change for this game: no random seed to put in place, no reset.

- `sync.ts --off 0 --at240` (RAM compared as line 240 starts, where FCEUX's frame ends): **46 of
  17 193 frames differ, one cell each** (`$41`, `$48`, `$3F`, `$44`, `$27`, `$26`, `$4F`), and every
  one is back the next frame. The first is frame 34; the last-but-few 1 954; 43 by frame 15 000.
- At line 241 instead (`--off 0`): 1 063 frames differ, at most 11 cells, almost all in the same
  scratch cells (`$41` 755 frames, `$3F` 677, `$48` 572, `$4D` 456, `$4B` 434, `$44` 314): the game
  writes them during line 240, which FCEUX's frame ends before. None of the runs of differing frames
  lasts more than 57 frames, and none grows.
- `--off 2` (T2's offset) is wrong for this game: 17 191 of 17 193 frames differ.

From here `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f.

## 4. The areas in the cartridge (`src/level.ts`, `src/columns.ts`)

Found from the nametable writes back (`src/vram-origins.ts 0 1500`, `src/who-writes.ts`,
`src/experiments/stream-inits.ts`, `area-record.ts`, `area-columns.ts`).

- **The field is columns of blocks.** The NMI's `$F6BF-$F6EE` writes a column of 13 bytes from
  `$01A4` down the nametable (PPUCTRL +32): block byte `b` is four tiles of the `$1000` table,
  `b & $FC` (top left), `+1` (bottom left), `+2` (top right), `+3` (bottom right); 13 blocks are
  nametable rows 0-25, 208 px. `$F6F5-$F70F` writes 8 attribute bytes from `$019C`, which
  `$CCAB-$CCD4` packs from the column's blocks: **a block's sub-palette is `b & 3`** (two blocks a
  byte, the 14th from `$C74E,X & 3`). The status bar is nametable rows 26-29, shown on lines 0-38;
  the NMI's split (`$C042-$C070`) points the PPU at row 0 with the scroll `$10` and `$11 & 1`, so
  **the camera is `$11:$10`** (`$CD61-$CDAF` moves it, `$CDA3` stops it at the column `$B2`).
- **The area is `$A6`** (23 of them, tables `$C6C4…$C737,X`). `$C7D0` sets one up:
  - `$C6F2,X` → `$A7`: the background tiles, unpacked (`$CA96` + `$C9EE`) into the CHR RAM's
    `$1000` table, ending at `$1FFF`; `$C6DB,X` → `$A9`: the sprite tiles, into `$0000`/`$0600`;
  - `$C720,X` → `$A8`: the area's record — 25 bytes into `$8C-$A4` (**the background palette is
    the first 13**: colour 0 and four sub-palettes of three), `$B3`, the section list (column
    numbers, ascending, ended by `$80`: the camera's bounds `$B1/$B2` are the section holding the
    progress `$AD`, `$C89A-$C8AB`), lists `$C8BE-$C8F3` skips, then the block stream (`$C8F4`).
  - A resource id is a 16 KB PRG bank << 5 | an entry (`$CA21`: the bank switched by `$C652`'s
    bus-conflict table, the entry a word offset in a table whose address is at `$8000`).
- **The block stream is decoded by the game itself, on this NES's CPU** (`src/columns.ts`).
  `$CA96` (X:Y = the stream) builds a dictionary in RAM `$0300/$0400` from the stream's head
  (`$CB68`) and reads the first state; `$CABB` (A = 13, output at `($4D)`) then decodes one column:
  each block is picked by the previous one (`$48`), either fixed (`$0400,Y` bit 7 clear) or by a
  bit-tree walk in the ROM list `$0300/$0400,Y` points at. The run is stopped at `$C8F7` (the area's
  stream just initialised) and `$CABB` called 128 times; the camera's column builders
  `$CEA1`/`$CF74` call it the same way. Areas 4 and 6, 8 and 22, 0 and 12 share their records.
- **Every area is 128 columns (2 048 px).** The section lists end at 128, and every stream ends
  where its bank's next resource begins exactly at its 128th column (the decoder reads one byte
  ahead): `render.ts` prints each record's span. Not all of it is played: area 5's right part is
  a patterned wall the player never reaches (its camera stops at 613, a wall), area 7's past
  column 79 (the subway's stairs are its right end; the run comes down them, camera 1008).
  **The streams' tails are not the areas'**: past an area's last column holding a block other than
  0, every column is block 0 (whose tiles the area never loads: the CHR RAM keeps other tiles
  there, a pattern of noise on the old maps). Areas 3 (the office) 16 columns, 2, 5 and 19 64,
  7 79 (its column 79 is one block, `$33`, found nowhere else in it). `level.ts` `usedColumns`
  cuts them; the maps end there. The subway's end, frames 4 170-4 219: the camera runs on to
  1 232 as the picture fades and no columns are built past the stairs: the nametable's stale
  columns, not the map, so the page counts those frames off the map (player.js `rowEnd`).
  Area 1's street goes on past the run's camera (870): walking right from frame 1 100
  (`src/experiments/walk-right.ts`) takes the camera to 995, where a car runs the hero over
  (area 20 is the "you have lost a life" screen).
- Area 15 (the building with ladders) is eight rooms of 16 columns, its sections 0, 16 … 112: the
  camera's bounds are one room, and a ladder or a door switches rooms through a black screen (its
  "vertical scroll" in `src/experiments/area-scroll.ts` is that switch).
- Areas the run never visits: 2 (`$C720` → bank 1 entry 1, `$B0FF`, between areas 1 and 3), 13,
  17 (area 9's record), 20 (the title's record; the lost-life screen), 21.
- `src/render.ts` → `out/levels/a<n>.png`: each area's used columns, the CHR RAM as its set-up left
  it, the header's palette.

## 5. The maps against the game (`src/check.ts 10` → `runs/check-10.txt`)

Every 10th frame of the run in an area (from 2 frames after its set-up, no fades: more than 6 of
the 12 background colours off the area's), every field tile drawn on lines 39-239 at two points,
its tile and sub-palette against the map at the camera (the line's plane x unrolled by `$11:$10`);
a mismatch is tagged with the instruction that last wrote that nametable byte.

| area | frames | tiles | tile differs | palette differs | who wrote them |
|---|---|---|---|---|---|
| 1 | 66 | 105 600 | 0 | 0 | |
| 3 | 54 | 86 400 | 2 718 | 0 | `$FCA9` |
| 5 | 11 | 17 600 | 0 | 0 | (with fades, 76 frames: 432, `$FCA9`) |
| 7 | 130 | 208 000 | 7 442 | 0 | the column copy (frames 2 860-2 920), `$FCA9`, `$FB6D-$FBA8`, `$87xx-$88xx` |
| 15 | 216 | 345 600 | 0 | 0 | |
| 10 | 235 | 376 000 | 6 498 | 0 | `$8375-$83B6` (bank 3) |
| 18 | 188 | 300 800 | 0 | 0 | |
| 11 | 141 | 225 600 | 192 | 0 | `$FCA9` |
| 16 | 57 | 91 200 | 0 | 0 | |
| 19 | 80 | 128 000 | 0 | 0 | |
| 14 | 114 | 182 400 | 0 | 0 | |

- `$FC8E-$FCB4` draws patches over the background: (address, tiles…, `$FE`) records, `$FF`+ a new
  address — the game's own drawing on the field (area 3's columns 5-8, area 5's 43-44, area 11's
  56-57, the scenes between levels).
- Area 10: bank 3's `$8360-$83B6` animates rows of six tiles (`$A4/$A6` ↔ `$88`) at the places of
  its table `$83C4` (columns 23-24, 55-56, 87-88, 118-120).
- Area 7, frames 2 860-2 920: the escalator Quaid comes down moves — the column buffer holds
  blocks `$BC-$BF` there instead of the map's `$7B`/`$7F`/`$FF` while it runs, then the map's.
- Areas 5, 11, 14 cycle one or two sub-palettes while played; area 5 almost all of them, so few of
  its frames pass the fade filter.
- The maps show the cartridge's blocks: none of the game's drawing over them.

## 6. The run on the maps (`src/take-pack.ts`, `src/maps.ts`, `src/play/`, port 4393)

- `src/maps.ts` → `out/levels/maps.json`: the page's levels are the eleven areas the run plays, in
  its order (1, 3, 5, 7, 15, 10, 18, 11, 16, 19, 14), each its 128 columns. **No names yet**: the
  run shows no level card, name or number, and the game's words are packed (no ASCII in the ROM);
  a level is labelled "Area `$A6`" and what it shows until the game's own text is read.
- **The hero** (`src/experiments/hero-cells.ts`, by hand over area 1's frames 700-1 100): the
  camera keeps him at screen x ≈ 150; `$0270` × 2 + (`$02E0` & 1) is his x on screen (158 against
  his sprites at 147-163), `$0250` × 2 + 39 his feet's line (197, 101, 57 against his lowest
  sprite's line + 8 on frames 700, 1 050, 1 100). Object slots are 16-byte arrays from `$0200`
  (`$C90F-$C924` clears `$0280/$0290/$02D0/$02F0` at an area's set-up).
- `src/take-pack.ts` → `out/levels/take.bin.gz` (1.2 MB), `tas.json`: per movie frame the page
  level, the field's place on the map (line 39's plane x unrolled by `$11:$10`, its nametable y),
  PPUCTRL/PPUMASK, the field's scroll by lines, the sprite memory, the palette, the two nametables,
  the 8 KB of CHR RAM, the sound chip's writes. A frame is shown when its area is one of the page's
  and set up (`$C8F7` passed), the background is on and more than half of the field's tiles are
  the map's there: **15 569 of 17 195 frames** (the rest: the title, the scenes between levels,
  fades).
- `src/play/server.ts` (port 4393, launch.json `maps-total-recall`) serves the shared page
  (`libs/maps-run`) with `src/play/player.js` (after DuckTales': the CHR RAM in the pack): the field
  from line 39 drawn as the PPU draws it. Every file it needs answers (curl); not yet looked at in
  the browser.

## 7. Areas laid as the world stands (`src/experiments/camera-jumps.ts`, `src/maps.ts`)

The game keeps an area's 128 columns in one row, but in two areas the player does not walk along
it: the camera `$11:$10` jumps (more than 32 px in a frame, the area the same) where the hero climbs
out of the top of the field, drops out of its bottom, or goes through a door. `camera-jumps.ts`
lists every jump with the hero before and after, and the camera's range between them:

- Area 11 (the city): columns 0-15 → up → 63-94 → down → 16-46 → up → 95-127 → down → 47-62. The
  street (columns 0-62, the ground, ladders up) and the roofs (63-127, walkways, ladders down): two
  rows, the roofs over the street. The ladders do not meet at one horizontal shift (the hero's x
  before and after differs by -15, +199, +52, +128 px from piece to piece): laid left-aligned, the
  first ladder meets; the rest by eye.
- Area 15 (the building): eight rooms of 16 columns, one screen each (the camera stands at 256 × k).
  0 up 1 up 2, 2 door → 4, 4 down 5 down 6, 4 up 7, 7 door ← 3, and back the same ways: rooms 0-3 the
  left column bottom to top, 6, 5, 4, 7 the right one. 512 × 832.
- Area 16 (the caves): one door, columns 0-35 → 60-94, at the same height; kept as one row.
- Area 18 (the maze): the camera goes 0 → ~1547 three times, back to 0 each time: a loop, one row.

`maps.ts` writes each laid area's pieces (`a<n>-<k>.png`) and their places in `maps.json`; the run
stays packed on the areas' rows and `src/play/places.js` puts a place on the piece whose columns
hold its x (the page's frames, the server's route). The page's "seams" switch (after Mighty Final
Fight's) moves a piece by eye; Save → `data/joins-user.json` (`{ "<area>-<k>": { dx, dy } }`) and
`maps.ts` lays the areas anew — no re-pack needed.

## 8. The story scenes between the areas (`src/experiments/scene-rows.ts`, `src/play/player.js`)

Between the areas the run plays, the game shows scenes that lie on no map: the title and Rekall's
ad ("REKALL INC. PROMISED YO…", area 12) before the street; a man at a screen with a map (area 6,
frame 2790) before the subway; a subway train (frame 4170) and Quaid with a video screen (area 8,
frame 4314) before the building; the stars over Mars, "QUAID GOES TO MARS..." (area 9, frame 7830),
before the pipes. `scene-rows.ts` finds their picture in lines 51-239 (the title from 24): the
camera window's lines 39-239 hold them whole but the title's top. The pack already keeps every
frame's nametables, palette, sprites and CHR RAM, so the page draws them without a re-pack: a
level's span reaches back to the frame after the level before it ends (the first from power-on),
and its frames before its first one on the map are drawn as the game draws them, the window at the
place the level starts. Inside a level the dark frames stay dark: there the game turns its picture
off (`$32` = 0) for 6-14 frames as the camera jumps (§7), e.g. frames 5023-5032 and 12621-12631.

## 9. Every area, the run's or not; the sewer (`src/render.ts`, `src/experiments/{doors,street-walk,sewer-check}.ts`)

How the game changes areas. `$C7CE` sets up the area `$AC` holds ("the next area": `$A6` ← `$AC`).
`$AC` is written by the scripts the objects and areas run (pointer `$6D`): their command `$45` is
`45 <area> <$AD> <$AE>` (the place in it), read at `$E651-$E65D`. Every area change of the run goes
through it (street → office from `$9173`: `45 03 06 32`). The ladders and doors inside an area are a
second list at `($7D)` (`$E615-$E647`: 7 bytes, the hero's box x from/to, y from/to, then the area
and the place): only the city (11) and the building (15) have one — the camera's jumps (§7).

The areas the run never visits are set up here by giving `$AC` another value as the street's way
out to the office is set up (`decodeArea(area, from, true)`): 2, 13, 17, 20, 21.
- **2, the sewer** (record `$B0FF-$B40D`, sections 0 17 33 58): the street's scripts in bank 1
  take Quaid there in three places, picked by `$E6` (0, 1, 2): `$8C14` `45 02 19 47`, `$8C1B`
  `45 02 29 47`, `$8C22` `45 02 19 47`; three ways back up (`$96D0`): `45 01 57 46`, `45 01 2E 46`,
  `45 01 0D 46`. `street-walk.ts 560 2400 right`: walked (not run), the hero is hit by a car
  (area 20, the lost life, script `$8CDF`), starts the street again and the man at its start drags
  him down at hero x 197 (script `$8C15`, frame 2219 of that walk). `sewer-check.ts`: on in the
  sewer with the health `$02C0` held at 113 and the camera's bound `$B2` held at 46 (the camera
  moves only while its column is below `$B2`, `$CDA3`; the scripts raise it as each screen is
  cleared, `$E074`): the camera 272-735, columns 13-61 on screen, **7 160 704 tile points against
  the decoded map, 0 off**. Its own columns are 16-61 (the camera starts at 272 and stops at the
  wall at column 62; column 0-15 hold the theatre with "TOTAL RECALL" on its curtain, past 62 the
  bank's next resource). Its way out was not reached (the hero stands at the wall: the exit waits
  for the screens the script counts).
- **13 and 17** are scenes (a man's face and Quaid over a body; a ground under a blue sky), **20**
  the lost-life screen, **21** dark: no area to walk.

So the page shows the sewer after the street, its map alone (maps.json `offRun`): every area a
player can walk is on it.
