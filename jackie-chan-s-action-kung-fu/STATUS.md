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
- The vertical pieces differ only in the 30th-31st tile rows of a 256-px page (rows 30, 31, 62, 63…):
  the nametable has 30 rows, the page 32. `vertical-match.ts 4` (`runs/vertical-match.txt`) looks for
  the picture's 20 tile rows in the decoded map on every 4th frame: piece 29 all 32 frames at 640 of
  640 tiles; 07 50 of 76; 0a 25 of 36 (all ≥ 90 %); 1d 47 of 80; 21 53 of 88; 25 50 of 66; the best
  match lies at `$7B·256 + scroll y` + 16 when the scroll is in the page's lower part. How the game
  folds the page into 240 rows is in the debt.

## 6. The maps' page (`src/maps.ts`, `src/take-pack.ts`, `src/play/`)

- `maps.ts`: one page level per stage as the game counts them (`$9B5D` compares `$C5` with `$03`,
  `$0A`, `$0E`, `$11`, `$18`: stages 1-5 are areas 1-9, `$0A`-`$0D`, `$0E`-`$10`, `$11`-`$17`,
  `$18`-`$21`), then the bonus stages; each piece left to right in the game's order, a new row past
  5 200 px. The screens between areas (title, the stage card `$22`, the starfield `$29`, the score
  `$2F`, `$30`) are not drawn.
- `take-pack.ts` (Tiny Toon's, the place from this game's cells): per movie frame the frame's state
  (nametables, CHR banks by line, sprites, palette, scroll by line) and the sound-chip writes;
  **55 211 of 59 427 frames** are laid on the maps (stage 1 11 646, 2 7 423, 3 10 560, 4 7 549,
  5 18 033). Jackie's path is slot 0's `$0610/$0620` on the field's place. `out/levels/seen.json`:
  the 32-px blocks the camera's field covered.
- The page (`src/play/server.ts`, port 4385, launch.json `maps-jackie-chan-s-action-kung-fu`) is the
  shared maps-run page; checked in the browser on 2026-11-22: the camera window's frame sits on the
  map without a seam in area 2 at ×1, the route follows Jackie's jumps.
