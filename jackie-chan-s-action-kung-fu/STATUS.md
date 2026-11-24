# Jackie Chan's Action Kung Fu (USA) — what is known, and the experiment behind each claim

Cartridge: `Jackie Chan's Action Kung Fu (USA)` (Hudson Soft, 1990), mapper 4 (MMC3), 128 KB PRG
(16 × 8 KB), 128 KB CHR (128 × 1 KB), read in place from `~/roms/dendy/nes` (`src/rom.ts`,
`JACKIE_CHAN_ROM=` to change it; never copied here). The speedrun is DreamYao's TAS, TASVideos
publication 4632M (16:28.82, FCEUX 2.2.3, 64 521 rerecords),
`fceux/dreamyao-jackie-chan-s-action-kung-fu.fm2`. It is used only for where a player goes.

## 1. The cartridge and the TAS

- **The slug.** xrom (`~/xrom/src/content/games.ts`) had no entry for the game on 2026-11-22; the
  workshop's slug is `jackie-chan`. The folder and the xrom entry take the full name,
  `jackie-chan-s-action-kung-fu`.
- Our `~/roms/dendy/nes` file: SHA-1 `ec54d08c911e81313de9514fb4f2a5ea270ee35b`, MD5
  `f4c3276f32281b534356ccc193fbe08d`; a NES 2.0 header `4E 45 53 1A 08 10 40 08 00 … 01` (mapper 4,
  8 × 16 KB PRG, 16 × 8 KB CHR; the MMC3 sets mirroring itself).
- PRG+CHR (past the header): SHA-1 `a602168cd5e0143f28ebc59b914f84c0aba352c2`, MD5
  `4228196e1d200db26ac7bce4f55cdd5b`.
- **Which TAS.** The TASVideos API (`/api/v1/Publications?Systems=NES`, every page) has one current
  publication of the game: **4632M**, DreamYao, FCEUX 2.2.3.3256, 59 427 frames, "Forgoes intentional
  damage"; it obsoletes Baxter, Randil & Alyosha's 16:32.75. Downloaded from
  `https://tasvideos.org/4632M?handler=Download` (zip holding `dreamyao-jackiechansactionkungfu.fm2`).
- The movie: pad 1 only (`port1 0`), no four score, no reset or power command after frame 1,
  `romFilename Jackie Chan's Action Kung Fu (U) [!]`, `romChecksum base64:QigZbh0gDbJqx7zk9VzdWw==`
  = `4228196e1d200db26ac7bce4f55cdd5b`, our PRG+CHR's MD5. The page lists the game version as
  `Jackie Chan's Action Kung Fu (USA).nes`.
- FCEUX gets the PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 40 00` and zeros), written
  outside every repo as `~/roms/tas/Jackie Chan's Action Kung Fu (USA) (iNES).nes` (MD5 of the file
  `3de761689d6d745f0d777bf7c86fb406`). The original is not changed.

## 2. FCEUX plays the movie to the end

- `capture.sh` (FCEUX 2.6.6, mute, own settings folder, 2026-11-22) played all 59 427 frames in about
  a minute: `fceux/capture_auto.log` "captured frames 1..59427; log: done", and the capture's last `f`
  line is `f 59427`. `fceux/movie_capture.play.txt` is 73 MB (gitignored).
- The area cell `$C5` (named "Level Modifier" by GameHacking.org, proved here) counts up through the
  run: 0 on the title, then 1, 2, … `$1C` (frames 42, 708, 4052, 5066, 6501, 9802, 10084, 10756,
  11842, 11966, 18384, 21414, 22543, 26057, 32181, 33324, 34477, 35833, 36409, 36704, 41067, 44001,
  44328, 45503, 45742), skipping `$0D`, `$15` and `$17` (`src/experiments/capture-areas.ts`).
  The rarely-written cells over the capture are in `runs/capture-rare.txt`
  (`src/experiments/capture-rare-cells.ts`).

## 3. The run on the headless NES in step with FCEUX

- `src/machine.ts` is Tiny Toon Adventures' (itself TMNT's: FCEUX's power-on RAM and line 240 start,
  FCEUX's dot clock for the NMI, the MMC3 and `$2002`, the DMC's stalls), unchanged.
- `sync.ts --off 0` (`runs/sync-full.txt`, `ALL=1`): **91 of 59 425 frames** differ from FCEUX's
  RAM, by 1-5 cells each, 26 times two frames in a row, never more. The cells are the PPU upload
  buffer (`$0300-$03xx`), `$15`, `$10` and a few object cells that come back the next frame. The
  area cell `$C5` never differs, so every area change falls on FCEUX's frame.
- From here `new Run(); run.to(f)` (`src/run.ts`) is the game as FCEUX had it after movie frame f;
  `src/state-cache.ts --all` keeps states along it in `runs/states/`.

## 4. Where an area lies in the cartridge (`src/level.ts`, `src/render.ts`)

- **Area → table entry.** The area cell `$C5` picks `$F220 + $C5` (fixed bank, `$D13F`), an entry
  of the area table at bank 11's `$BF90`: [bank `$87` put at `$8000`, header index i], and the
  header is the word at `$8003 + 2i` of that bank (`$B892`-`$B8C7`, read while the loader `$B846`
  runs). Every one of the run's 33 area loads (`src/experiments/area-headers.ts` →
  `runs/area-headers.txt`) is that table's header; the loader is called with A = `$F220[$C5]`
  (`$D13F` → `$C101`) or with `$22` (the stage card between areas, `$D09B`).
- **The header** (`$B8D4`-`$B9AE`): 0-1 the layout (`$21/$22`), 2-3 `$7D/$7E`, 4-5 the blocks'
  attribute bytes (`$81/$82`), 6-7 the blocks' tiles (`$7F/$80`), 8-9 `$8A/$8B`, 10-11 `$AC/$AD`,
  12 `$7C`, 13 the first solid tile (`$B3`, compared at `$F943`), 14 `$B4`, 15-16 `$59/$5A` (bytes
  per page and blocks per column), 17 flags (bit 7 vertical), six bytes (horizontal: `$B0`+1, `$C3`,
  `$B1`, `$78` the last page, `$7A` the start page, `$62` the start x; vertical: `$B0`, `$C3`, `$B1`,
  `$79`, `$7B`, `$63`), then 24 the CHR set (`$BDEF + 2n` → 3 bytes to `$07E0-$07E2`: R0, R1, R2,
  `$BA06`), 25-28 `$74/$DD`, `$DA`, `$5C`, `$C7`, 29 the palette (`$C1`, `$BA91`).
- **The layout** (the collision lookup `$F8A9` and the column writer `$B617`): a horizontal page is
  `$59` bytes, 8 columns of `$5A` blocks (6 under the status bar; 8 in the bonus stages, the title
  and the stage card), column by column, top to bottom. A vertical area is rows of 8 blocks, 8 bytes
  a row, 8 rows a 256-px page (`runs/vblocks.ts` matched the nametable's blocks to page 1's bytes row
  by row). A block is 32 × 32 px: 16 tile numbers, row by row, at `blocks + 16 b` (`$B6D2`-`$B71D`
  write them four at a time), and one attribute byte at `attrs + b` (`$B633`), the nametable's own.
- **The background CHR**: tiles `$00-$7F` from R0 (`$07E0`), `$80-$FF` from R1 (`$07E1`), 2-KB banks.
  The waterfall areas step R0 through 6/8/A every 5 frames (`cells-track.ts 7e0`); the map uses the
  header's.
- **The palette**: `$C1` → bank 7's word `$977E + 2·$C1` → bytes 1-32 copied to `$0180` (`$9434`);
  the background is bytes 1-16 (`runs/pal-check.ts`: equal to the run's `$0180-$018F` in areas 2, 3,
  `$0A`, `$0F`).
- **Sections.** In five areas the game switches the layout midway (`$F2B8`): `$0732` counts up and
  the header index (1, `$0D` in area `$16`) + `$0732` of the same bank gives a 19-byte section header
  read at `$F2F5`: 0-1 the layout, 2-3 `$7D`, 4-5 `$8A`, 6-7 `$AC`, 8 `$AB` (bit 7 vertical), 9 `$B0`,
  10 `$B2`, 11 `$B1`, 12 `$78`, 13 `$7A`, 14 `$79`, 15 `$7B`, 16 `$74`; the list ends at a word
  `$FFxx`. `src/experiments/sections-run.ts`: the run makes 29 switches (area `$0A` 3, `$0E` 12,
  `$0F` 10, `$16` 2, `$1D` 2), each the header the cartridge's list gives (`level.ts sections`).
- **The camera**: horizontal `$7A:$5F` (page, x of the next frame's picture; `camera-cells.ts`,
  `runs/cam-peek.ts`), vertical `$7B:$63` (256-px pages). Jackie is object slot 0: screen x `$0610`,
  y `$0620`, frame `$0630` (the sprite drawer `$C353` reads them).
- `src/render.ts` draws every piece (an area's own layout or a section) to `out/levels/<id>.png`:
  60 pieces with a layout of their own; areas `$23`-`$28` (restart areas) reuse earlier layouts and
  are not drawn twice. Entry `$10` (area `$2C`) has no header (its word is 0).

## 5. The maps against the game (`src/check.ts`, `src/experiments/vertical-match.ts`)

- `check.ts 5` (every 5th frame of the whole run, `runs/check-5.txt`): on each frame the piece is
  the one whose layout the RAM holds (`$21/$22`, `$87`, `$7F/$80`), and every 8 × 8 tile of the
  field (lines 0-191) is looked up in the nametable the PPU drew it from and compared with the map.
  **30 pieces match on every frame, tile for tile** (01, 03, 04, 05, 08, 09, 0b, 0b-2, 15, 16, 16-2,
  16-4, 16-6, 16-8, 16-10, 17, 17-2, 17-4, 17-6, 17-8, 17-10, 18, 1a, 1b, 1c, 20, 24, 27-1, 29, 2a:
  about 5.5 million tiles).
- The horizontal pieces that differ (06, 1f, 26, 28: 0.3-2.4 % of their tiles) differ only where one
  routine of the game, `$9B6B`, wrote over the map (the check tags each nametable byte with the
  instruction that wrote it): bridges and gates changed in play. Piece `0b-3` (area `$0A`'s last
  section, the climb with the rising lava) differs where `$9B6B` draws the lava over it.
- **The vertical fold** (2026-11-24; it was the debt): a vertical layout page is 32 tile rows (8 rows of
  32-px blocks), the nametable's 30, and the camera `$7B:$63` counts 240-px pages (`$63` runs 0-239).
  The game shows 30 of each page's rows: world row w is the layout's row floor(w/30)·32 + k + w mod 30,
  k = 0 everywhere (rows 30-31 never on screen) but area `$0A`'s climb, 0b-3, where k = 4 (rows 2-3
  of the next page left out). `src/experiments/vertical-fold.ts` (`runs/vertical-fold.txt`) tried
  every k on 24 frames of each vertical piece: k 0 at 82-100 %, 0b-3 k 4 at 87 % against 56 %.
  `decodeMap` folds vertical pieces so (level.ts `FOLD_FROM`, `foldRow`) and ends them where the
  screen can show: the camera stops at the last page's top (`$79`·240), every vertical piece's run
  reaching that + 192 and no further (visits.ts `reach`: 07 672 of 720, 0b-3 2 112 of 2 144…), so
  the last page's lowest 48 px are left out (they drew black under area $0A part 2's lava, and were
  most of the never-seen boxes of stages 1-3); the field's top line is at
  `$7B`·240 + `$63` moved to the scroll the PPU drew line 0 with (`verticalTop`: the picture lags the
  camera by a line or so). check.ts by line (`runs/check-fold.txt`, every 20th frame): 07, 0b-1, 1d,
  25, 27-2, 29, the sky ride's vertical steps none of their tiles differ; 0b-3 differs only under the
  rising lava (`$B6D4-$B6E9` redraw the field's lower rows: frame 15 300, before the lava, 0 of 736),
  1f-1 / 1f-2 where the boss is drawn in the background. Before the fold, 40 s of stage 2's run (the
  climb, frames 16 036-18 415) were shown on no map: take-pack.ts matched the field at 256-px pages
  and the lava, under half; it now matches a vertical piece's top half (lines 4-100).

## 6. The maps' page (`src/maps.ts`, `src/take-pack.ts`, `src/play/`)

- `maps.ts`: one page level per stage as the game counts them (`$9B5D` compares `$C5` with `$03`,
  `$0A`, `$0E`, `$11`, `$18`: stages 1-5 are areas 1-9, `$0A`-`$0D`, `$0E`-`$10`, `$11`-`$17`,
  `$18`-`$21`), then the bonus stages. The screens between areas (title, the stage card `$22`, the
  starfield `$29`, the score `$2F`, `$30`) are not drawn.
- **A stage's maps are glued as the run goes through them** (2026-11-23). `src/experiments/visits.ts`
  → `out/levels/visits.json`: the run's 61 stays in a piece (area `$C5` whose header `$75/$76` holds,
  section `$0732`), each with Jackie's place and the camera on entering (3 frames in: 1f-1's first
  frames still hold area `$16`'s camera) and on leaving. `$0732` counts on past an area's last section
  without a new layout (16-13, 17-11, 27-3 are 16-12, 17-10, 27-2 still).
  - A section switch keeps the screen: Jackie stands on the last screen of a section where he stands
    on the next section's first (0b → 0b-1: camera 510,0 with Jackie at screen 80,34; camera 0,0 with
    him at 84,29; 16 → 16-1, 1f → 1f-1 alike). So the next section is laid with its first camera
    place on the last one of the section before.
  - The next area (after the stage card) goes against the edge Jackie left by (his last place within
    160 px of it). Side by side the floors meet at the seam (2026-11-23; the user saw areas 1|2 and
    3|4 out of step): in A's last tile column and B's first, the first solid tile (≥ the header's
    `$B3`, `$F943`) from 16 px above Jackie's feet `$0620` where he leaves A and where he comes into
    B, down; where that column has nothing solid below him, the column under him. Two rules tried
    first and dropped: the top of the solid run reaching the map's bottom (none at 04|05's spikes,
    and a wall of crates at 05's end), and where Jackie stands still (the TAS hardly ever does). All 17
    side-by-side seams were looked at in crops: the floors meet at 01|03, 03|04, 04|05, 05|06, 07|08,
    08|09, 09|0a, 0b-3|15, 15|2a, 16-12|17, 17-10|18, 1a|1b, 1b|1c; 06|07 meets the platform at 06's
    edge Jackie jumps from.
  - Where that would lie over a map already placed, or no edge was left by, the step is a link (a blue
    line on the page, with the names) and the map goes below. "Over" leaves 32 px of slack each way
    (maps.ts `SLACK`): a vertical piece's map runs past what the camera shows of it (the sky ride's
    steps enter at y 240 of 480, the field 192 lines), and with the fold (§5) 9 px over the step
    before unglued them. Since the fold (2026-11-24) stages 1, 2, 3 and 5 glue with no link (the sky
    ride's 5 links are gone), stage 4 has one (1f-1 → 1f-2, the boss's room). The river's shaft
    (17-1) is laid at each of its five uses.
  - Area 8's camera reaching x 765 (512 drawn) is the shake after the boss: it flips between 257 and
    509, and a third page matches 163 of 768 tiles (`runs/wide09.ts`): area 8 has two pages.
- `take-pack.ts` (Tiny Toon's, the place from this game's cells): per movie frame the frame's state
  (nametables, CHR banks by line, sprites, palette, scroll by line) and the sound-chip writes;
  **57 894 of 59 427 frames** are laid on the glued maps (stage 1 11 541, 2 10 341, 3 10 524, 4 7 467,
  5 18 021; 2026-11-24). Where the field does not match a horizontal piece at the camera, the
  camera's other readings are tried (a page over or under: area 09's boss shakes `$5F` 1 → 253 with
  no borrow from `$7A`, and the frame went dark every 4th frame). A horizontal piece's field y is the nametable's y, or that less 240 when the
  game shakes the screen up (area $0A part 2's quakes scroll to y 237-239: taken as 237, no tile
  matched and stage 2 went dark in 1-s stretches at 0:23-0:33; `fieldY`,
  src/experiments/dark-frames.ts). The frames left off the maps inside a stage (the 30-35-frame fade
  at each change of area, stage 1's screen at frames 708-881) keep the last place the field had on
  the maps (take-pack.ts writes it into the take, so a seek lands there too) and are drawn as the
  game shows them. A background the game leaves black over 85 % (or not drawn: rendering off mid-
  fade) is drawn clear, the map showing through, the sprites over it: the fades, stage 1's walk off
  after the boss, area $20's dark rooms. Checked 2026-11-24 on every frame of every stage: no frame
  left more than 85 % black.
- Stage 4's end (2026-11-24): Jackie walks the clouds of area $16 (`1f`) to the statue, the boss
  wakes there, and after it he walks on right into the cave. Part 3 (`1f-2`) begins with area $16's
  last screen tile for tile (371 of 371, src/experiments/align-pieces.ts) and adds the cave's screen:
  it lies there (`data/joins-user.json` `1f-2` +1: the camera ends at 4607). Part 2 (`1f-1`, the
  arena, 256 × 432) lies with its bottom page on that same screen: the fight is shown there with the
  camera at 0:0, and after the fight the game scrolls the page down under a fixed floor band (line
  191 from the other nametable) — the statue sinks into the ground, Jackie standing; the camera
  counts that scroll (240 → 1). Read as the camera it was a lift up the arena's empty top page, and
  part 3 was glued at its top. level.ts `ARENAS`: such a piece's field is its bottom page throughout
  (take-pack.ts, visits.ts); its top page is marked never seen. A section switch may cover the
  area's other sections. Area $17 (`23`, the leg) is where a fall off area $16's clouds goes:
  `$DB37` (Jackie's `$0620` past `$BE`, off the bottom) in area $16 with life `$0702` left does
  `$DB8E INC $C5` (with none, `$CFD5` with 6: a death); in $17 Jackie falls down the sky, a giant foot
  comes up and kicks him back up, life − 1, and falling out of it (`$DB6B DEC $C5`) puts him at area
  $16's start (src/experiments/fall-try.ts 38000 600: from frame 38000 put past the bottom, $17 at
  +1, back in $16 at +165 with camera 0:0, life 6 → 5). Area $0E has a fall of its own (`$DB4E`). The
  TAS never falls, so $C5 skips $17 (§2). The leg stands under the clouds, right of area $14
  (`data/joins-user.json`). The web had nothing on it (TCRF and StrategyWiki refuse bots; TASVideos
  4632M's notes and HG101 say nothing of it).
- The game's end (2026-11-24): in area $1F (`29`) Jackie jumps on a small cloud and rides it down past
  the balcony and off to the right; area $20 (`0c`, 256 × 912) is the last boss fought falling: the
  sky's top page goes round under him (the camera 0 → ~170 and back), so its field stays at the top
  (level.ts `ARENAS`), not riding up and down the sky. The TAS ends on the last hit. Past it
  (src/experiments/fall-try.ts 59427 3000 --stay): the camera goes on down the whole sky, the sea and
  the shore at its bottom (3:3), then area $21 (`0d`, the cherry garden): the ending, its camera
  from 2:0 panning left to 0:7 (the master, then the girl, night). `0d` lies under the sky, its right
  screen under the sky's (`data/joins-user.json`; `0c` under `29` is the user's).
- **The ending is in the take** (2026-11-24): take-pack.ts plays on past the TAS's last frame with no
  pad for `ENDING_FRAMES` (10 045, level.ts) — the sky's last turn at frame 59599 (`ARENA_UNTIL`:
  then the field falls with the camera), the fall to the shore, the garden (+385), the credits (area
  `$22`, game mode 7, +3345: a scene of each stage over the names, "PRESENTED BY HUDSON"), to the frame
  before the title comes back (+10046, then the demos). 69 472 frames, 61 148 on the maps; stage 5
  runs to the end, no never-seen box left on it. The credits' frames are off the maps: take-pack.ts
  keeps them stage 5's (`$1` = 2, the spans in take-places.json) and the page draws them at the
  field's last place with lines 40-231 (the names are under the picture, past the field's 192).
- The seams editor: a map moved past the stage's top or left edge grows the stage that way (the
  page's maps.json moves with every arrow, `page.relayout`); it went off the page before.
  the 32-px blocks the camera's field covered.
- The page (`src/play/server.ts`, port 4385, launch.json `maps-jackie-chan-s-action-kung-fu`) is the
  shared maps-run page; checked in the browser on 2026-11-22: the camera window's frame sits on the
  map without a seam in area 2 at ×1, the route follows Jackie's jumps.

- **The background banks per column** (2026-11-23; the user saw broken tiles at area 2's end). An
  area can switch its background CHR midway: `$C7` (header byte 28) with bit 7 steps R0 through a
  list (the waterfalls' 6/8/A); an event (`$9E3A`: `$C7` = 1, 2, 4…) applies one entry of the table
  at bank 2's `$9F82` once (`$9F4B STA $07E0,Y`): at frame 3 784, area 2's temple gate, `$C7` = 2 puts
  `$0C` in R0. take-pack.ts counts, per piece and 32-px column (row, vertical), the R0,R1 the game
  draws it with (`out/levels/chr-columns.json`); render.ts draws each column with those, the header's
  where the run never was. Area 2's gate is now drawn as the game shows it (frame 3 990).
  The background palette is kept per column the same way (the PPU's 16 colours at line 140): area 2
  turns from snow (white, red rims, grey-boxed clouds) to grass from column 90 (x 2 880) and again
  at its gate, the header's palette knowing only the snow. `src/experiments/palette-columns.ts`
  lists every column whose colours differ from its header: real ones (area 2's grass, 1f-1's night
  sky, the sky ride's clouds, 27-1's blue pillars, bosses drawn in the background lit in colour
  during the fight: 09/0a, 1f-2) were each held against the game's frame; two kinds of moment are
  left out (render.ts `keepsColours`): a dark screen (area $20's lights out, every map colour `$0F`)
  and the header's colours turned round within their groups (area $24's cycling).
- **The seams by hand** (2026-11-23, after Cliffhanger's editor): on the workshop's page (:4385, not
  on xrom) the "seams" switch, a click picks a map, the arrows move it (8 px, Shift 1 px, Alt 64 px), buttons on its sides snap it to the next map that
  way (or the stage's edge) and on its corners against the nearest map there, tops or bottoms even; all with the
  maps glued after it (maps.json `gluedTo`); Save posts to the server's `/joins`:
  `data/joins-user.json` ({ "<piece id>": { dx, dy } }), maps.ts lays the stages anew at once, and
  take-pack.ts re-packs the run in the background. The page takes the new maps.json in place, no reload
  (run-page.js `relayout`, `reloadTrail`: the stage, zoom, scroll, the run's frame and the map picked
  stay; the stage is also kept in the address, `#level=n`). The run's frames and
  path keep where the maps stood when packed (the first save left the game's frame 64 px off moved
  area $06 for the 4 minutes of the re-pack), so take-pack.ts writes `out/levels/take-places.json`
  (from which frame the field lies on which map, and where that map stood); the page moves the frame
  by the map's shift since (also while a map is moved and not saved), the server serves `tas.json`
  shifted the same way. The run's slider has a mark where the run comes into each area, the area's
  number under it, a click takes the run there (after Cliffhanger's sections). maps.ts adds a
  map's shift where the gluing put it, and keeps a shifted map where the user put it even over
  another. Tried in the browser: area 2 moved 16 px down took 04, 05, 06 along; reset; an empty save
  wrote `{}` and re-packed.

## 7. What a player never sees; the bonus stages (`src/maps.ts`, `src/experiments/bonus-*.ts`)

- The "never seen" layer: per piece, the 32-px blocks the camera's field never covered during the
  TAS (`out/levels/seen.json`, take-pack.ts), the pieces the run never enters, and the bonus stages.
  Pieces the TAS never enters: area `$17` (stage 4, a pink tentacle; the TAS goes from `$16` to
  `$18`), area `$21` (cherry trees, 3 pages), the bonus stages.
- **The bonus stages are reached from a bell.** The pickup routine `$DD0E` stores the taken
  object's `$05B0` in the area's list `$073A-$073F`; for a bell (kind `$3A`, `$DDBA`) a `$05B0` of
  5, 6 or 7 picks the 1st, 2nd or 3rd set bit of the area's mask `$DFDE + $C5`, the bonus stage is
  `$2A` + that bit (`$E0`), and the game mode `$71` becomes 4 (`$FC5E`: the starfield `$29`, then
  the stage; after it, mode 5 `$FCBE` shows the score screen `$2F` and returns to `$E0`'s area).
  The masks give: areas 0, 1, 4, `$16` → `$2B`; 2, `$12`, `$1D` → `$2A`; `$0A` → `$2D`, `$2E`;
  `$0B` → `$2E`; `$0F` → `$2B`, `$2D`, `$2E`; `$18` → `$2D`. Entry `$10` (`$2C`) has no header.
  The run takes no bell into a bonus stage (`$71` is only 1, 2, 3 over the run: `cells-track 71`).
- `src/experiments/bonus-try.ts <stage>`: from frame 2000 of the run, `$71` = 4 and `$E0` = the
  stage, right held: the starfield, then "WELCOME SPECIAL STAGE" (`runs/bonus-2a/`), the stage's
  header loaded (`$75` = `$92C5` for `$2A`), a timer counting down. Each stage's layout was then
  checked by `bonus-check.ts`: **`$2D` 100 % of 498 046 tiles**, `$2E` 92.5 % (the ball breaks the
  coloured blocks). The two that scroll (`$2A` clouds, `$2B` pipes) say 16 pages but match best
  read as 2 and 1 pages looped (95.6 %, 86.6 %): drawn that long (`level.ts LOOP_PAGES`), the
  loop in the debt.

## 8. The objects (`src/objects-table.ts`, `src/kind-names.ts`, `src/objects-preview.ts`)

- 16 slots, arrays at `$05B0 + $10·field` (`$0600` flags, `$0610` x, `$0620` y, `$0630` frame,
  `$0640` sprite set, `$0650` kind, `$05B0` what it carries). The spawner `$F4C9` sets the kind from
  `$11` at `$F5CE`, the same number picking the kind's record in bank 8 (`$8003 + 2k`, `$F540`);
  a kicked frog's drop is a new slot (`$B7F5`). Slot 0 is Jackie.
- `objects-table.ts 2` (every 2nd frame, `runs/objects.log`): the drawer `$C353` (X = the slot)
  owns the sprites it writes to `$0200`; the page is taken at the `$4014` DMA, with the CHR shadows
  `$07E0-$07E5`. **105 kinds** (+ Jackie), 101 drawn (`$08`, `$09`, `$36`, `$74` never drawn);
  `out/levels/kinds.json` names and groups them (bosses: the kinds met where `$39` runs, areas `$08`,
  `$0C`, `$10`, `$16`, `$1E`, `$20`, `cells-track 39,c5`).

## 9. The items: frogs, special moves, bowls, orbs, bells (`$DD0E`)

- **Frogs** (kinds `$57`-`$5A`) drop an item when kicked (`$B7F5`): `$B880 + 8·(kind − $57) +
  ($33 & 7)` (bank 9; `$33` random): `$57`: 42 3D 43 44 3D 42 41 3D; `$58`: eight `$3D`; `$59`: 44 42
  43 43 42 44 43 42; `$5A`: 43 42 43 42 43 42 41 43.
- **Special moves** (kinds `$41`-`$44`, `$DD75`): `$0706` = kind − `$40`, its uses `$0705` =
  `$DFD3 + n`: `$41` 7, `$42` 9, `$43` 7, `$44` 7 (`$DFD4-$DFD7`); a use is `$CAD8 DEC $0705`. The
  names are the Galoob code book's for those four bytes (fceux/KNOWN-CODES.md): `$DFD4` Tornado
  Attack, `$DFD5` 180° Spin Kick, `$DFD6` 360° Spin Kick, `$DFD7` Sky Attack. The run takes `$41`
  (7 uses at frame 1169) and `$42` (9 at 7364) (`cells-track 705,706`).
- **The energy bowl** (kind `$3D`, `$CA61`): life `$0702` + 2, at most 6 (`$CA7C`). The TAS is never
  hurt: `$0702` stays 6.
- **Jade orbs** (kind `$3F`, `$CB89`): `$0704` + 1; at 30 it goes back to 0 (`$CBAA`), the five
  balls `$0703` go up 5 (`$CA0E`, at most 5) and life is refilled (`$CA5D`, + 6). The run's `$0704` goes up to `$1D` = 29 and never reaches 30; `$0703` is 5 from the start (`cells-track 704,703`).
- **Bells** (kind `$3A`): §7. The other kinds `$3B`, `$3C`, `$3E`, `$40` of the table at `$DD99` do
  nothing when taken (`$DDB9 RTS`).

## 10. The known codes (fceux/KNOWN-CODES.md, `src/known-codes.ts`, `src/experiments/hack-try.ts`)

- Gathered from GameHacking.org's page for this cartridge (https://gamehacking.org/game/29935, read
  in the app's browser on 2026-11-22; scripts get a bot check): 41 entries, 21 Game Genie codes.
  TCRF and Data Crystal answer scripts with a bot check: not read.
- `known-codes.ts`: 20 of the 21 Genie codes take on this cartridge (their compare byte is the fixed
  bank's, bank 6's or, for the six-letter ones, there is none); **`SZUAOAAX` (Infinite Time,
  Whipon) matches no bank** (`$8831` is never `$20`): it is for another cartridge. The game has no
  clock in play.
- Measured on the run (`hack-try.ts <set> <from> <to>`, the game beside the game with the code):
  - `SXSKEXVK` (Galoob): the uses `$0705` stay 9 through stage 1's boss (11 300-11 480: the game
    9 → 6). **Works.**
  - `PESIKYYE`, `AESISNPA` (Galoob): the frog's Tornado Attack at frame 1 169 comes with 9 uses (the
    game 7); the 180° Spin Kick at 7 364 with 0 (the game 9). The other five of the set change the
    bytes beside them (`$DFD4-$DFD7`, §9). **Work.**
  - `LEEKXLPA` (Letzter_wunsch): the orb at 12 870 makes `$0704` 4 → 7 (the game 4 → 5). **Works.**
  - Bowls (`bowl-try.ts`, an orb turned into a bowl at the pickup routine, life 2): the game 2 → 4,
    `PAVGXZZA` 2 → 3, `TAVGXZZA` 2 → 6, `VXEGXXSE` 2 → 2. **Work.**
  - Standing still in area `$05` from frame 6 700 (life 6 → 0 by 7 100 in the game):
    `VXEGXXSE` (electric_jimi) life stays 6; `ESSINLEY` (VisitntX) stays 6; RAM `0660:00` stays 6;
    `PTYSEK` (Horacioatlanta) takes the first point and then nothing (5 to the end): **works
    differently** from its name; `STLLXN` ("Fake infinite energy", BigBossman) changes nothing.
  - `AEOTTIGA` (nolberto82): a second A in the air at frame 1 526 lifts Jackie from y 42 to 5 and out
    of the top of the screen (the game falls back to 96). RAM `00AA:00` does the same and also stops
    the camera. **Works.**
  - `GKKEAZSK OVKEPXPA XEKEZZEP` (nolberto82): punches tapped at the foot of stage 1's boss from
    11 250: its life `$39` 9 → 0 by 11 900 (the game keeps 9). **Works.**
  - RAM `0039:00` (Rune): stage 1's boss falls at the run's next blow; area 9 starts at 11 650 (the
    game 11 842). **Works.**
  - `YUZELK` (Brian Johnson, six letters at `$84AB`): lives `$5C` and continues `$0701` unchanged
    after a new game (40-900). The new game sets `$0701` = 5 at `$D033`; lives are `$5C`, 0 on the
    last (a death at 7 100 with `$5C` = 0 is the game over, mode `$71` = 6).
- In cheats.json the ones that work: Invincibility, Life never changes, One hit then no more,
  Special moves never run out, Tornado / 360° / Sky with 9 uses, Three jade orbs, A bowl fills the
  life, Jump in midair, Hit anywhere, Bosses without life (RAM).

## 11. Our own hacks (`src/hack-sets.ts`, `cheats.json`, `src/hacks.ts`)

- **Start at any stage** (`PAEIGAAE`, `IAEIGAAE`, `APEIGAAA`, `YPEIGAAA`): a new game's area is
  `$D003 LDX #$00` + `$D011 INX` → `$D042 STX $C5`; the operand `$D004` (fixed bank, compare 00) =
  the stage's first area − 1. `hack-try.ts stage3 30 900`: area `$0E` at frame 610 (the game `$01`),
  likewise `$0A`, `$11`, `$18`. No known code did it (GameHacking.org's "Level Select" is the RAM cell
  `$5F`, which is not the area here: it counts up on the title, §2).
- **Every frog gives the same move** (`OZSUXEOU GGSUUAEA XTSUKEEU`; `LGSUUAEA` for the 360° Spin
  Kick): bank 9's `$B85A LDA $B880,Y` → `LDA #$44 / NOP`; the three compare bytes are bank 9's alone
  at their addresses. `hack-try.ts frogSky 1000 1180`: the frog at 1 169 gives move 4 × 7 (the game
  1 × 7); at 7 364 4 × 7 (the game 2 × 9).
- `src/hacks.ts out/hacks` (→ xrom): 12 hacks, 11 with a clip (the bowl has none: the run takes no
  bowl), every clip the headless NES from a frame of the run with the codes through the player's
  Cheats; posters checked by eye on 2026-11-22.

## 12. On the local xrom (not committed there)

- `~/xrom/src/content/games.ts`: the entry `jackie-chan-s-action-kung-fu` (before `tiny-toon-adventures`)
  with Run, Maps, Hacks and Objects; `src/components/site/model.ts` a RELEASES row (2026-11-22). The
  Hudson Soft bio was already there. No `art` yet (debt).
- Files: `src/public.ts` → `public/maps/jackie-chan-s-action-kung-fu` (then `scripts/repack-maps-png.mjs`:
  854 KB → 362 KB; `cart.bin.gz` 102 of 128 CHR banks, no PRG), `src/previews.ts` →
  `public/art/jackie-chan-s-action-kung-fu` (run.mp4, maps.webp) + objects.webp, `src/hacks.ts` →
  `public/hacks/jackie-chan-s-action-kung-fu`; `scripts/tile-media.mjs` made `run.tile.mp4`.
- Checked in the browser on :4100 (2026-11-22): the game page, Run (plays, the camera window on the
  maps, stages 1 and 3 looked at), Hacks (three groups, clips play), Objects (groups and pictures).
  Prettier (my entry's lines), eslint and tsc clean on games.ts and model.ts.

## Debt

- **The climb's k = 4** (§5): measured, not found in the code; which header byte (or the section's
  start `$7B:$63`) sets where the game starts a page's rows is not read.
- **The two scrolling bonus stages** (`$2A`, `$2B`): how the game loops their layout (drawn 2 and 1
  pages, 95.6 % / 86.6 % matched).
- **The seams set by hand before the fold** (`data/joins-user.json`: 1a, 1c, 1d, 1f, 21) were set
  against the stages as they were laid with 256-px vertical pages; stage 5 is laid anew since (§6),
  the user to look at them again.
- **The spawn lists** (`$8A/$8B`, `$AC/$AD` of the header are likely them): not decoded; the objects
  table is read off the run, so kinds the run never meets (e.g. the bowl `$3D`, area `$17`'s) are not
  in it.
- **Area `$17`** (stage 4, skipped by the TAS) and **area `$21`** (cherry trees): drawn, never visited;
  what reaches them is not known. Entry `$10` (area `$2C`) has no header.
- **Sound**: music and effects not told apart on the page (owner 0).
- **Art** for xrom (logo, cover, font, title animation): not made.
- The known code `YUZELK` measured no change; `STLLXN` neither; `SZUAOAAX` is for another cartridge.
- A short about the cheats (cheat-short skill): not made.
