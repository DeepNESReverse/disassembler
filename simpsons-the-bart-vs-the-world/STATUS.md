# The Simpsons: Bart vs. the World (USA) — what is known, and the experiment behind each claim

Cartridge: `Simpsons, The - Bart vs. the World (USA)`, mapper 4 (MMC3; Acclaim's MC-ACC by its NES 2.0
submapper 3), 256 KB PRG, 128 KB CHR, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `BART_ROM=` to
change it; never copied here). The speedrun is ktwo's "best ending" TAS, TASVideos publication 6760M
(submission 9902S, 10:03.756, BizHawk 2.10 NesHawk, 53 902 rerecords): it takes every one of the game's
unique Krusty collectibles. Converted to `fceux/ktwo-simpsons-the-bart-vs-the-world.fm2`, 36 286 frames
(§2), pad 1 only. It is used only for where a player goes.

## 1. The cartridge is the TAS's

- TASVideos lists the run's ROM as `Simpsons, The - Bart vs. the World (USA).nes`, SHA-1 of the whole
  file `c28043255655d32e2347be85b834bfaf801b9220`, MD5 `ddbf9726e9ef8ee1e976d6954e9282d3`. That is our
  `~/roms/dendy/nes` file byte for byte: a NES 2.0 header (`4E 45 53 1A 10 10 40 08 30 00 … 01`: mapper 4,
  submapper 3, 16 × 16 KB PRG, 16 × 8 KB CHR, vertical mirroring off / MMC3 sets it).
- PRG+CHR (past the header): SHA-1 `fe90ed67291b405970e911b0aa0fc489f1c9253f`, MD5
  `c510177d6bde87f2aa00dfcc3de9f825`. PRG alone `6610068871ee…`, CHR alone `a92954908050…`.
- The movie's own header has SHA1 `A43D014A4706509C3F8093E61F9040B57D9BCA4E`: the same PRG+CHR with a
  plain iNES 1 header `4E 45 53 1A 10 10 40 00` and zeros (found by hashing header variants,
  2026-11-17). That file was written outside every repo as
  `~/roms/tas/Simpsons, The - Bart vs. the World (USA) (iNES).nes`, and **FCEUX gets that file**, as
  with Terminator 2 (another Acclaim MMC3): the emulators the TAS knew read no submapper.

## 2. The BizHawk movie in FCEUX: one frame in front

The publication is a `.bk2` (a zip; its `Input Log.txt` has rows `|PR|UDLRSsBA|UDLRSsBA|`).
`src/bk2-to-fm2.ts` writes it as FCEUX's `.fm2` (`|c|RLDUTSBA|RLDUTSBA||`), with FCEUX's
`romChecksum` (MD5 of PRG+CHR). No Power/Reset cell is ever set; pad 2 is plugged but never pressed.

- **As is, it does not play.** The first capture (2026-11-17) and this NES agree with each other (0 RAM
  cells apart over 14 267 frames, `src/sync.ts --off 2`), but the game never leaves its attract loop:
  the licence screen stays to frame 300 and the loop repeats every ~4 488 frames (`$049A` toggles,
  `src/experiments/rare-cells.ts`). The Starts on movie rows 10, 43, 54 and 63-71 are lost. (That FCEUX
  died of SIGILL at frame 14 269, inside the loop; the corrected movie below played to its end.)
- **One empty frame in front makes it play** (`src/experiments/shift-try.ts 1500 -8 8`): of the shifts
  -8…+8 only +1 leaves the licence screen (frame 38) and the title (43). NesHawk's power-on reaches the
  game's first pad read a frame earlier than FCEUX's. The converter puts the frame in (`LEAD=1`): the
  `.fm2` has 36 286 rows, the bk2 36 285.

## 3. The TAS plays on the headless NES in step with FCEUX

The FCEUX capture (`fceux/movie_capture.lua`, FCEUX 2.6.6 through `capture.sh`, iNES file, mute, its
own settings, 2026-11-17): **36 286 frames, 116 lagged**, the movie's last frame logged. Nothing had to
be added to `src/machine.ts` beyond what Terminator 2 and Cliffhanger left there (FCEUX's power-on RAM
`00 00 00 00 FF FF FF FF`, the PPU's open bus). **No random seed is needed** (`Machine.seed` stays
`null`): the run did not part where T2's did.

`src/sync.ts --off 2` (all of `$0010-$07FF` but the stack page; the sprite page is not left out):
**152 of 36 284 frames differ, in 121 runs, the longest 4 frames, at most 20 cells, and every one comes
back.** The most frequent cells are `$06DB` (38 frames), `$0011`/`$0010` and `$042B`. `Run` (`src/run.ts`,
`FIRST = 2`) is therefore "the game as FCEUX had it after movie frame f".

The area cell `$06CD` (`src/experiments/capture-areas.ts` on the capture, `src/replay.ts` here) changes
on the same 19 frames in both, with a picture of each 90 frames later (`runs/replay/w-*.png`):

| Frame | `$06CD` | What the picture shows |
| ---: | :---: | --- |
| 138 | `0D` | a junk on the water, a dragon at the bow — China begins |
| 1 124 | `0E` | the Great Wall, Bart on a skateboard |
| 2 532 | `0F` | the Great Wall further on |
| 4 898 | `15` | the Wall's end, a fight |
| 5 261 | `0C` | green caves with icicles |
| 9 091 | `0B` | green ledges in a shaft |
| 14 184 | `00` | a pyramid's steps, a mummy |
| 18 231 | `01` | the desert, a tornado |
| 21 057 | `02` | dark, a sand floor (inside a tomb) |
| 22 472 | `12` | a fakir on a carpet |
| 23 051 | `04` | inside a ship |
| 25 098 | `03` | the ship's rigging |
| 27 918 | `04` | the card "Hollywood soundstage 2" |
| 28 013 | `05` | a lake at night |
| 29 627 | `06` | a brown cave with chests |
| 30 552 | `07` | a grey wall of "RIP" stones |
| 33 986 | `08` | a room seen from above, a bomb |
| 35 008 | `09` | film frames, palms, a studio at night — the last stage |

At the movie's end the camera crane of the last stage is on screen; 900 frames after it the game shows
Krusty's count of the level's collectibles (`runs/end-*.png`). The publication's "Extended Ending
Input" (a separate download, not fetched) plays the ending itself. The names of the areas above are
only what the pictures show; which header each loads is for the maps (next).

## 4. Where a map lies in the cartridge (`src/level.ts`)

Found by following the nametable writes of the junk (movie frames 100-1000, `src/vram-origins.ts`) to
the NMI's column writer (`$CB65`: 30 tiles from `$CA-$E7` down a column; `$CC17`: 8 attribute bytes
from `$06DF`), then to the column builders `$C900` (left tiles) / `$C960` (right tiles) and the
attribute builder `$CA97`, and to the loader `$C021` that sets their pointers (`src/who-writes.ts 130
145 b0 c1`). 23 maps, `$0692`/`$06CD` = 0-$16; per map, tables in the fixed bank:

- `$C133,X & $1F` × 4: the background's four 1 KB CHR banks (`$C009` = `$D3F0` → `$042E-$0431`);
- `$C14A,X`: the 16 KB PRG bank at $8000-$BFFF holding the data (`$CC4F` → `$C006` = `$D40D`: R6 = 2n,
  R7 = 2n + 1);
- `$C161,X` → `$06F6`, bit 7 "wide": a screen's column numbers are two bytes (`$C8B3`: a high byte
  ≠ 0 adds 256 columns, `$0F00` = 256 × 15 to the pointer) — maps 1, 4 and $F;
- `$C178,X` / `$C18F,X`: the data block's CPU address.

The block: n - 1, then five tables of n bytes — top-left, top-right, bottom-left, bottom-right tiles
of each 16 × 16 metatile (`$B0`, `$B2`, `$B4`, `$B6`) and its attribute (`$B8`, the palette in bits
6-7: `$CA97` takes `(v >> 4) & $0C` and `v & $C0` for the two quadrants) — 16 bytes of palette (`$BA`,
copied to `$0400`), a word to the columns, a word not read (`$0F10` in every map but $A), the screens
(16 column numbers each, `$CE5A`/`$CF5A` = × 16), the columns (15 metatiles each, `$CC5A`/`$CD5A` =
× 15) and last the width and height in screens (`$06D4`, `$06D5`) and the screen map. A screen is
256 × 240: the camera's y is `$0508` screens and `$0507` lines (`$C900`: the first tile row is
`$0507 >> 3`), the same as `$06CF:$06CE` in pixels.

`src/render.ts` draws all 23 (`out/levels/<map>.png`). Map $A is noise: its unread word is `$A50D`
(§6).

## 5. The maps against the game, every frame of the run (`src/check.ts`)

The camera: `$06D1:$06D0` (x) and `$06CF:$06CE` (y), as the NMI has them when it sets the scroll
(`src/experiments/camera-cells.ts 400 1000 x`: `$06D0` minus line 120's scroll is 0 mod 256 with the
scroll a frame later). With **no offset** the map fits the frame to the pixel (`PROBE=…`: 0 tiles
apart on 13 of 15 probes across the run; a tile's two corner points must both agree, so 1 px off
fails). Every frame of the run, all 240 lines (one scroll; the lives and counters are sprites):

| Map | Frames | Tiles looked at | Apart | Of them inside the field |
| :---: | ---: | ---: | ---: | --- |
| `0D` junk | 973 | 796 506 | 10 963 | 27 palettes |
| `0E` Great Wall | 1 406 | 1 295 836 | 11 609 | 102 palettes |
| `0F` Great Wall | 2 358 | 2 109 870 | 38 404 | 0 |
| `15` Wall's end | 346 | 258 240 | 0 | — |
| `0C` ice caves | 3 826 | 3 475 465 | 100 | 0 |
| `0B` shaft, igloos | 5 056 | 3 912 795 | 3 314 | 3 234 tiles by `$D26E` |
| `00` pyramid | 4 068 | 3 630 604 | 53 909 | 17 890 tiles by `$D26E`, 29 palettes |
| `01` desert | 2 808 | 2 473 833 | 17 599 | 218 palettes |
| `02` Sphinx | 1 405 | 1 233 132 | 3 198 | 0 |
| `12` fakir | 562 | 454 080 | 0 | — |
| `04` ship | 2 132 | 1 926 409 | 6 828 | 0 |
| `03` rigging | 2 820 | 2 554 773 | 8 642 | 33 palettes |
| `05` lake | 1 612 | 1 491 685 | 15 276 | 0 |
| `06` cave | 907 | 824 311 | 6 299 | 33 palettes |
| `07` tombstones | 3 422 | 3 089 471 | 2 406 | 0 |
| `08` room | 1 020 | 953 730 | 0 | — |
| `09` studio | 1 262 | 1 032 255 | 64 614 | 51 683 tiles by RAM code `$026C/$02A1/$02C0` |

- **At the edge** (the outer 8 px and the bottom 16 lines): the row or column the game has not
  written yet as it scrolls, mostly attributes (`$CB57` the queue, `$CC3D` the attribute column).
- **`$D26E`** is the NMI's general VRAM queue (`$D23A`: entries in the page `$0200`, ring `$26/$27`;
  so the page `$0200` is not the sprite page here). The game puts tiles there over the map: in the
  pyramid tile row 70 (x 310-319) shows tile 0 where the map has bricks; at the igloos `$AC` over
  (652-657, 16-17). Not followed yet — game events, not the map.
- **The studio's last boss** (frames 35 964 to the end): the crane is drawn in the background by
  code in RAM, with its own CHR banks `$58-$5B` — not the map.
- **"Exact only shifted"** by 1-3 px in x on 248 frames (maps 0, 1, 2, $B): the picture sits 1-3 px
  right of the RAM's camera — a shake (not followed).

## 6. The run's palettes, the maps it never enters

- **A map's palette is not one** (`src/looks.ts` → `out/levels/looks.json`): the 16 bytes in its block
  are where it starts. Map $B (the shaft, green) fades out at frame 9 968 and loads the igloos' blue
  from PRG `$0B4A8` (`$0237`, frame 9 985), the map cell staying $B; water and skies cycle colours
  (`$A10C`). Each screen is drawn with the palette the run showed it with most, on frames with the
  map's own CHR banks (the end-of-level card, banks 0/`$1D-$1F`, and the last boss are left out); a
  screen never shown takes the nearest shown screen's.
- **The entries** (`src/experiments/enter-map.ts`): `$F1F2` copies 11 bytes of an entry — 6 to
  `$54-$59`, then the map and the camera's y and x to `$06CD-$06D1`. The table at PRG `$2ED89` holds
  37 entries (maps 0-$D, $12, $13, $15, $16; `$2EF2B` is a gap of `$FF`); others come from tables at
  `$049B7`, `$098B5`, `$07E46`, `$12113`, `$02FD1` (`src/who-writes.ts 100 36286 6cd`). Moving the
  junk's entry pointer (frame 138) to another entry: map $13 (a cave with webs and two crates) and
  $16 (a jungle) are drawn by the game as decoded; map $A is noise in the game too.
- Maps $10, $11 and $14 the run never enters, and no entry of the first table names them: drawn
  from the cartridge with their own palette, not checked against the game yet.

## 7. The run on the maps (`src/take-pack.ts`, `src/play/`)

- **Bart**: x `$057C:$057B`, y `$057E:$057D` (`src/experiments/player-cells.ts`: on screen against
  the camera on every frame; the camera is also copied to `$56/$57`, `$58/$59`).
- **The sound driver** is PRG bank `$28000` at $8000, entered by its jump table: `$80B0` steps the
  music (skipping the channels effects hold, `$047B`), `$8050` starts a song, `$863A`/`$8666` the
  effects, `$801D` silences (`src/experiments/sound-owners.ts`: 225 999 writes under the music's
  entries, 57 000 under the effects', 187 under neither).
- `src/take-pack.ts` packs, per frame, the PPU's state, the map, the camera and the sound writes with
  their owner: 34 835 of 36 286 frames lie on a map (the camera read signed: the junk's goes to x −1).
  `src/maps.ts` orders the page's levels as the run enters the maps, then the five it never enters
  (three levels are two maps glued: §10). `src/play/server.ts` (port 4331, launch.json
  `maps-simpsons-the-bart-vs-the-world`) serves the shared page (`libs/maps-run`).

## 8. The items (`src/items.ts` → `out/levels/items.json`, `out/levels/items/`)

- **Not objects.** The objects of the game's 15 slots (`$83,X` the kind, x `$061D,X`/`$062C,X`, y
  `$063B,X`/`$064A,X`; Bart is apart, `$057B`, `$057D`) are made by `$E76F`, which reads its arguments
  inline after the caller's `JSR $E737` (src/experiments/object-census.ts: 392 spawns of 26 kinds in
  the run). What Bart takes is not among them: on the pyramid's frame 17 904 the three blue Krusty
  faces on screen are single sprites of tile `$8B` that no slot holds.
- **A list per level.** The sprite master (`$E2F9`-`$E43F`) draws, besides the slots (entries ≥ $21),
  up to 32 entries of a list (`$0694` of them) whose arrays are pointed at by `$0E`/`$10` (x), `$16`/
  `$1A` (y), `$12` (the picture) and `$14` (the attributes); an entry is drawn while its bit in
  `$05CB-$05CE` is set (mask `$E18C,Y`). A world's own code copies the list's 13 bytes to
  `$0694-$06A0` as a level starts (Egypt's `$8257-$8270`: `$BDD0`'s 8 bytes, then the record
  `$BDD8 + 19 × $051A`; China's, the North Pole's and Hollywood's elsewhere). The run loads 14 lists,
  386 entries (`src/items.ts`).
- **Places.** An entry's x, y is the top-left of its sprites in the world's coordinates: the drawer
  takes off `$56/$57`, `$58/$59`, the map's camera plus where the map lies in its world
  (`src/experiments/world-offsets.ts`): (0, 0), but map $F (4608, 480), map 4 (0, 1440), map 6
  (3072, 480). So the Great Wall's two maps, the rigging and the ship, the lake and the cave are each
  one world to the game. On frame 17 904 the three Krusty faces lie at the list's places to the pixel.
- **Taken**: the entry's bit cleared with Bart within 40 px — 53 takes. (The North Pole's list clears
  bits as screens go by, far from Bart: not takes.)
- **What they are** (`src/experiments/item-effects.ts`, the cells every take of a picture changes):
  the pictures 0-6 are the same things in every world — 0 a small Krusty face and 2 a Krusty cup
  (points: the score's digits `$06B3-$06B7`, 91 000 at the run's end), 1 a Krusty head (`$04E7`
  counts them: the number Krusty's card shows at a level's end), 3 Bartman (Bart flies), 4 an extra
  life (`$06C1`, 3 → 5; the last card says LIVES 05), 5 a Krusty bust (none taken), 6 a rocket pack
  (`$06BE` the shots' tens + 1). The others are a world's own: MAP signs, the studio's EXIT, Homer,
  Krusty in a block of ice, a green bottle, a statue. The HUD's red count `$06BE/$06BF` is the shots
  (10 a level, 60 at the igloos), not items.
- **Pictures**: per picture number and list, the frame an entry is well inside the camera with Bart
  away is played twice from the state before it, as it is and with the entry's bit cleared; the
  sprites of the page `$0300` only the first has are the entry's. 58 of 85 pictured; the rest take the
  same number's picture of the same world (8 entries of the lake's $63/$64 have none).
- **The page** (`src/play/player.js`): each map's items drawn as the game draws them, a ring with the
  take's number on the "items" switch (gold the Krusty heads, blue points, pink power, green the
  rest); taken ones leave the map as the run plays. Checked in the browser on the junk (frame 655):
  the next Krusty head of the sail's column is in the game's frame where its ring is.

## 9. The objects table (`src/objects-table.ts` → `out/levels/kinds.json`, `out/levels/kinds/`)

One row a picture: Bart; each slot kind with the picture it has in a world (the spawn's `$060E` byte),
pictured the items' way with `$83,X` cleared (the drawer skips a free slot, `$E354`); and the items'
pictures. Same pictures are one row. 84 rows: Bart, 2 bosses (the fakir, the abominable snowman), 21
enemies, 14 hazards, 8 shots (Bart's cherry bombs and bottle rockets among them), 5 of the family
(Homer, Lisa, Maggie), 8 items, 7 signs, 3 platforms, 4 sparkles, 11 others. 22 slot keys the run
never shows well inside the camera are left out. The names are by the pictures, seen in place. Needs
`runs/census.json` (`src/experiments/object-census.ts`) first. `src/play/server.ts` serves the table
at `/objects`.

## 10. Three levels are two maps of one world, glued (`src/maps.ts`)

- The sprite drawer's camera `$56-$59` less the map's camera `$06D0/$06CE` is where a map lies in
  its world (`src/experiments/world-offsets.ts`, §8): (0, 0) for every map but $F (4608, 480), 4
  (0, 1440) and 6 (3072, 480). Bart's `$057B-$057E` and the items' places are in the world's
  coordinates: at the run's step from map $E to map $F Bart goes on from x 4609 to 4613, y 701 with no
  jump (out/levels/tas.json, level 2), and every item of maps $F, 4, 6 lies at its map place plus that
  offset (items.json: `wx - x`, `wy - y` one value per map).
- So the page glues them as the game lays them: the Great Wall is maps $E + $F (12 800 × 1680), the
  ship and its rigging maps 3 + 4 (3584 × 2640, the ship under the rigging), the lake and the cave
  maps 5 + 6 (5120 × 1920, the cave under the lake's right part). 19 page levels.
- **The overlaps agree** (`src/experiments/glue-overlap.ts`): $E and $F share 6 screens, 3 and 4
  share 28, 5 and 6 none. A shared screen is the same picture to the pixel, or one of the two maps is
  blank there (1 colour), or differs where the run never shows that map: at (4864, 480) and
  (4864, 720) the run shows only $F, at (4608, 960) neither ($E has 5 colours, $F 3). The picture
  takes each shared screen from the map the run showed it in, else from the one with more colours.
- The take's camera on the page is the map's camera plus the map's offset; the path is Bart's place
  as it is (the world's); items are numbered in the run's order per glued level (the ship's take
  numbers go on through the rigging, the cave's after the lake's 1-5). Checked on the page: the
  game's frame sits on the Wall's seam at frame 2560, on the cave at 30 000, on the mast at 25 300.

## 11. On xrom.dev (`src/public.ts`, `src/previews.ts`, `src/objects-preview.ts`)

- `src/public.ts <dir>` writes the maps page without the ROM: the player bundled by esbuild, the
  levels' pictures, the take, the path, the items and the objects, and `cart.bin.gz` — the CHR with
  only the 82 of 128 1 KB banks the game's frame is drawn from on a shown frame, no PRG.
- `src/previews.ts`: the Run card (the Great Wall, frames 1260-1560), the Maps card (the Wall's
  battlements), the cover (frame 1300: the menu cannot be left without the run's presses, so the
  cover is the run's). `src/objects-preview.ts`: the Objects card, 21 kinds.
- The site's table (`kinds.json` `words.titles`) names the shots' group itself.
