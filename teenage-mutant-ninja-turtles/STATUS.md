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
frame's work moves the camera). Result per map the run shows (`runs/check-all-2.txt`, all fixes
below in):

```
top-1    501 frames,   5 differ,  2 732 of   340 115 tiles   in-1-1   550 frames, 0 differ
in-1-3   428 frames,   0 differ                              in-1-5  1110 frames, 0 differ
top-2    305 frames,   0 differ                              in-2-0  1435 frames, 3 differ, 46 tiles
in-2-1  3139 frames,  13 differ,  6 298 of 2 089 050 tiles   (the dam)
top-3   2224 frames,   6 differ,     77 tiles                in-3-0   696 frames, 4 differ
in-3-5  1012 frames,   0 differ                              in-3-6  1746 frames, 221 differ (row 60)
top-4   1313 frames,   9 differ,     86 tiles                in-4-0  2059 frames, 202 differ, 8 979 tiles (row 18)
in-4-1, -2, -5, -7, -8, -11, -14, -16: 0 differ              in-4-17  639 frames, 390 differ (one 4 × 2-tile spot)
top-5    111 frames,  50 differ (one 4 × 2-tile spot)        in-5-2   432 frames, 0 differ
in-6-0  1253 frames,  62 differ (column 69)                  in-6-1   916 frames, 6 differ
in-6-2, in-6-3: 0 differ
```

- The frames that differ whole are the ones where the screen is being built anew (the fill
  routines `$C9E5`/`$C9C8` write those tiles: the area's first frames, a fade).
- Row 60 of area 3's interior 6, row 18 (x tiles 136-143) of area 4's interior 0, a 4 × 2-tile spot
  of area 4's interior `$11` and of area 5's overhead map, column 69 of area 6's interior 0: tiles the
  game rewrites as the run goes (`CA94`, the buffer's writer, or `$C2F7`), all inside one spot each:
  things in the background that change (debt: which).
- Area 4's interior 0 uses tile set 0 (the sewers' of area 1): `$D375` takes `$5D` itself when it is
  0. With set 3 every frame differed (1 228 422 of 1 375 992 tiles); with set 0, as above.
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
  The maps draw that one as a passage of its own (`maps.ts`, 2026-12-11): interior 2's record into
  room 5 also leads to room 6, the run's `$55` being 2 — before it room 6 had no way in at all, and
  the 3D scene set it aside; there it stands behind the same door, a step further back than room 5.

## 8. The objects (`src/objects-table.ts`, `src/kind-names.ts`)

- **Slots.** 16 slots, the fields in arrays `$0400 + $10·field + slot` (`src/who-writes.ts 2657 2658
  400 5ff`: a new enemy's slot 5 is cleared at `$EF48` field by field — `$0405`, `$0445`, `$0455`,
  `$0515`, `$0435`, `$0465`, … — then filled). Slot 0 is the turtle, slot 1 its blow or thrown weapon.
  y is `$0460,X` and x `$0480,X` (the sprite drawer `$C0C3`: `$0200,X` = y + `$0460`, `$0203,X` = x +
  `$0480`), the health `$0560,X` (the known RAM codes `0565`, `0566-056F`), the sprite list `$0400,X`,
  drawn when `$0450,X` bit 1 is set.
- **The spawner** (bank 6 `$81EF-$82E5`, found by `who-writes` at the frame slot 5 is born, 2 658): a
  map's list (`$82EB[$48]` → `[$5D]`, then by `$0614`) of 3-byte records, y, x and a kind byte
  (frame 2 658: `D0 60 9B` at PRG `$19E9A`). The kind byte goes to `$0540,X`; below `$10` it is the
  kind `$0440,X` itself, else its low 3 bits pick the kind from `$86E9[$0604]` (`$0604`: the map's
  sprite set). The health comes from `$8749`/`$883D` by the kind.
- **The dam's eight bombs** are made by `$B9A3-$B9DC` (bank 4) from 5-byte templates at `$B9E5`
  (kind, `$0570`, `$0560`, `$0450`, `$0420`): the bomb is kind `$09`, its `$0560` its bit in the
  defused mask `$7D` (`$01` … `$80`; `$7D` steps 1, `$81`, `$89`, `$8B`, `$8F`, `$9F`, `$BF`, `$FF` in
  the capture, frames 9 299-14 806).
- **The table** (`objects-table.ts`, the whole run): a kind is `$0440,X`; a sprite belongs to the slot
  in `$0C` when the drawer (`$C0F2-$C1B0`) writes it, and lies within 48 × 64 px of the slot's place
  (the status bar's icons are drawn by the same routine with `$0C` left over); the page is taken as
  the NMI sends it (`$4014`), in play only (`$34` = 6 and the map's background CHR in `$28`), with the
  look of the most sprites up to 12. **101 kinds** in the run (+ the turtle, drawn on frame 1 200):
  33 enemies, 8 bosses, 22 shots, 18 hazards, 6 pick-ups, 10 effects, 3 others. The bosses by their
  spawn bytes: `$B0` → kind `$70` (frame 1 400, area 1's first sewer: Bebop), `$B9` → `$71` (4 240,
  area 1's last room: Rocksteady), `$C2` → `$72` (29 007, area 3), `$CB` → `$74` (45 187, area 4's
  room `$11`, the robot drawn as background), `$D4` → `$75`/`$76` (49 214, the Technodrome),
  `$DD` → `$79` (58 777, Shredder).
- Slot 1 (kind `$00`) also holds April, tied up in area 1's last room (frame 4 241).
- The names (`kind-names.ts`) say what the pictures show; Bebop, Rocksteady, Shredder, the Foot
  soldier and the Technodrome are the cartoon's names for what the pictures plainly are.

## 9. The known codes (fceux/KNOWN-CODES.md, `src/known-codes.ts`, `src/experiments/hack-try.ts`)

GameHacking.org's page for the USA cartridge (read in the app's browser pane, 2026-11-22): 72 codes,
56 Game Genie codes among them. `known-codes.ts` decodes each and finds the 16 KB banks whose byte at
the address is the compare: **every 8-letter code's compare byte is in exactly one bank** but
`SXEZISVK` ($A585, banks 3 and 4) and `APVLNAEI` ($B867, banks 4 and 5); none misses this
cartridge. Tried on the run from a frame of it (`hack-try.ts <set> <from> <to>`, the game beside the
game with the set, `src/hack-sets.ts`):

| Set | Codes | Result |
| --- | --- | --- |
| noDamage (Galoob) | `GXSOUAST` | works: frames 600-1 530, the health `$7A` stays `$80` (the game: `$6C` at 750, `$46` at 1 500) |
| oneHit (Abystus) | `AOXPSPEY` | works: frames 1 380-1 520 the enemies fall at the first blow (score 4 300 for 300 at 1 525) |
| frozen (Mezmorize) | `EIEVEYEY` | works: the enemies' places stop changing but by the camera's moves |
| missiles20 (Galoob) | `GPUOLNZA` | works: frame 20 573's pick-up, `$BF` = `$14` (the game `$0A`) |
| rope2 (Galoob) | `TAKOPYLA` | works: frame 31 265's pick-up, `$A7` = 6 (the game 3) |
| ropeKeep (Galoob) | `SXVXTLVG` | works: frame 32 959's rope used, `$A7` stays 3 (the game 2) |
| subWeapons (Ramdemann) | `AAEYUTPA` `SZNVZAVI` | works: frames 25 200-25 300 `$AB` stays `$13` (the game `$11`) |
| weapons50 (Galoob) | `ZUNOATGP` | works differently: frame 36 530's pick-up of the same kind of weapon adds 20 both ways (`$AB` 5 → `$19`); the code patches `$96F7 LDA #$14`, the path of a NEW kind (`$96EC CMP $0073,Y / BEQ $96FB`) |
| damTime (Ramdemann) | `SZSXXPVG` | works: the dam's clock `$BB` stays `$8C` (the game `$85` by 9 800) |
| oneBomb (Ramdemann) | `NYKUUZPE` | works: from 9 100 (before the bombs are made), the first bomb defused (9 299) sets `$7D` = `$FF` (the game 1) |
| shredder (Ramdemann) | `EYNUKLEI` | works: frame 59 080 on, his x `$0485` stays `$60` (the game moves him to `$72`, `$80`) |
| technodrome (Ramdemann) | `EAKVLYEI` | not shown by the run: its sewer (2) is the Technodrome's anyway (`$55` = 2) |
| pizzaFull (Galoob) | `AEOOGTZA` | the patch read (`$969B BCC` past the full health); the run takes whole pizzas only |
| area (Rune, RAM) | `0048:0n` | works: held from frame 100, a new game begins in area n + 1, the six stills in out/hacks |

Not tried: the rest of KNOWN-CODES.md (the auto-attacks, lava, colours, scores, sound, the intro and
ending codes, "no enemies", "hit anywhere").

## 10. Our own hacks (`src/hack-sets.ts`, `cheats.json`, `src/hacks.ts`)

- **Walks faster** (`walk3`: `LANXYYZA` `KNEZPNSN`; `walk4`: `GANXYYZA` `UNEZPNSN`). In an interior
  the turtle's speed `$04E0:$04F0` (px:fraction a frame) comes from the table at `$A77D` (bank 4,
  `$A764-$A77C`, `src/who-reads.ts 1100 1104 12770 12790`): by the direction (1 right, 2 left; + 2
  rolling, `$0540` bit 4) `02.40` and `FD.C0`, 2.25 px. The whole parts → 3 / `FC` or 4 / `FB`. The
  compare bytes are bank 4's alone at those addresses. Measured from frame 3 345, Right held: 24 px in
  30 frames, 46 with `walk4`.
- `cheats.json`: 19 cheats (the known codes that work, ours, the six areas), by the PRG+CHR SHA-1.
- `src/hacks.ts out/hacks` → the Hacks chapter: 7 clips (no-damage, one-hit, frozen, sub-weapons,
  dam-time, shredder, walk), the six areas' starts as stills; checked by eye (the walk clip's first
  try stood the turtle on a ladder: moved to area 1's last room, where the camera stands).

## 11. On the local xrom (not committed there)

`~/xrom`: `src/content/games.ts` (the entry before TMNT III: Run, Maps, Hacks, Objects), a RELEASES
row in `src/components/site/model.ts`, `public/maps/teenage-mutant-ninja-turtles` (`src/public.ts`,
then `scripts/repack-maps-png.mjs`), `public/art/teenage-mutant-ninja-turtles` (`previews.ts`,
`objects-preview.ts`, `scripts/tile-media.mjs`), `public/hacks/teenage-mutant-ninja-turtles`.
Checked on :4100: the game's page, the run playing on the public maps page (no console errors), the
Hacks chapter's groups and its first clip, the Objects table. `tsc` clean; eslint clean on the two
files; prettier: the new entry is clean (the file's other warnings are other games').

The game's art (`scripts/game-art.mjs`, recipe `teenage-mutant-ninja-turtles`): the legal screen at
frame 100 reads "TM AND © 1989 KONAMI INDUSTRY CO., LTD." and "ULTRA GAMES …" (the year and the
developer on the page); Start as the TAS presses it (frames 2-7, 17 on) reaches the title, Start again
the first overhead map (cover and hero). The font: the legal screen's letters, A-Z from tile `$10`,
1-9 from `$01` (`$00` is the space: no 0), the full stop `$0B`, from the background's 4 KB CHR bank
`$0F` (`src/shots.ts` and a nametable read at frame 100). The tool's logo came out empty (its frame
169 has nothing in the box); `logo.png` is cut from this repo's NES on the same presses
(`runs/art2/title.png`, `src/shots.ts`), the backdrop made clear.

## Debt

- **The last 300 frames** (from 58 999, the fight with Shredder) part from FCEUX by a few object cells
  (`$0635`, then slot fields at 59 043): not looked into. Frames 21 266 and 55 791 differ by a cell
  for one frame.
- **Music and effects** are not told apart in the packed run (owner 0): the sound driver's slots not
  read.
- **xrom-libs' PPU and a Y scroll past 239.** `ppu.ts` keeps the vertical place as a row 0-479 and
  clamps a coarse Y of 30-31 to 29 (`rowOf`), so a game that scrolls to `$F0-$FF` (TMNT does, §3) is
  drawn from the wrong nametable; this repo's `machine.ts` (`loopyY`) works round it, xrom-libs is not
  changed (other sessions use it today). The game-art tool's empty logo may be the same thing: not
  checked.
- The spots the game rewrites (§5: area 3's interior 6 row 60, area 4's interior 0 row 18, its boss
  room, area 5's overhead spot, area 6's interior 0 column 69): which objects of the background they
  are.
- Objects never met by the run (the lists' kinds the TAS passes by) are not drawn; the lists are not
  decoded whole (`$82EB`).
- Known codes not tried (§9), and a level select by Game Genie (the area is set by the new game's
  fill of `$30-$DF`, `$C6D2`, then `$D332`).
- `fceux/movie_capture.play.txt` (28 MB) for the `recordings` release: at the user's word.
