# Chip 'n Dale Rescue Rangers 2 (USA) — what is known, and the experiment behind each claim

Cartridge: `Chip 'n Dale - Rescue Rangers 2 (USA)` (Capcom, 1993), mapper 1 (MMC1), 128 KB PRG, 128 KB
CHR, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `CHIPNDALE2_ROM=` to change it; never copied
here). The speedrun is feos's one-player TAS (Chip only), TASVideos publication **2044M** (submission 3597S,
15:13.80, FCEUX 2.1.6, 64 394 rerecords), `fceux/feos-chipndale2-1player.fm2`, 54 918 frames, pad 1
only, no four score. It is used only for where a player goes.

**Why this run** (decided alone, 2026-11-22, the user away): the current one-player publication is
Tegron & feos's **6418M** (12:40.48, BizHawk 2.10 NesHawk, `.bk2`), which obsoletes 2044M. Converted to
`.fm2` (`src/bk2-to-fm2.ts`, kept as `fceux/tegron-feos-chipndalerescuerangers2-1p.fm2`) it does not
play to the end in FCEUX (§2), so the older run, made on FCEUX itself, is the one on the maps. The
current two-player run (3942M, FCEUX) would put two heroes on the maps.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `f3be7e53547087ca2a7b0f9040a2bb5e8e773bd0`, MD5
  `e3200570577098ac9a77a8023736b711`; a NES 2.0 header `4E 45 53 1A 08 10 10 08 00 … 01` (mapper 1,
  8 × 16 KB PRG, 16 × 8 KB CHR, default expansion device 1 = standard pads).
- PRG+CHR (past the header): SHA-1 `62298489faf7a482af33be307631d7ff5d9003f6`, MD5
  `71e7ef754a716ced5b306a1e5b6e93c1`.
- TASVideos lists the run's ROM as `Chip 'n Dale Rescue Rangers 2 (U) [!]`, SHA-1
  `A60BA28ACA558FE3527D46B0DF33BDD038D4C635`, MD5 `E78EB3226A9E09113BE319FEE1A84F4D`; the bk2's header
  names the same SHA-1. Our PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 10 00` and zeros)
  hashes to exactly these: that file is written outside every repo as
  `~/roms/tas/Chip 'n Dale - Rescue Rangers 2 (USA) (iNES).nes`, and FCEUX gets it.
- feos's older `.fm2` (2044M) has `romChecksum base64:cefvdUpxbO1bMGoeW26TwQ==` = `71e7ef75…`, our
  PRG+CHR.

## 2. FCEUX plays the movie to the end

- **6418M, converted, desyncs.** The bk2 holds 45 704 rows of pad 1 (`|..|UDLRSsBA|`). With one empty
  frame in front, as Bart vs. the World needed, the game parts from the run in the first stage's
  cut-scene: the bomb's wires are not cut, the scene waits 6 000 frames, and Chip dies in the sewer
  (GAME OVER on frame 16 393; `runs/stills/` of that capture, `fceux/m6418/`). The game's state `$40`
  (§3) per shift of the whole movie (`src/experiments/shift-try.ts 17000 -2 3`): with no lead frame
  (shift −1) seven stages are cleared (`$40` = 5 on 4 626 … 29 432), then the crane-tank boss is
  fought for 11 000 frames and GAME OVER comes on 44 191. Shifting the rows from that stage on by
  −2 … +2 (`src/experiments/tail-shift.ts 30200 k`) never clears it before the movie ends. A NesHawk
  movie that parts from FCEUX this late is not repaired by shifts; it was left.
- **2044M plays to the end.** `capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended) played all 54 918
  frames: the last `f` line is 54 918; 901 frames lagged.
- **The game's state is `$40`** (the main loop `$D07C LDA $40 / JSR $C54E`, a jump table): 0-2 the
  title and the player select, 3 an area loading, 4 play, 5 STAGE CLEAR, 6 the bonus game, 7 GAME
  OVER, 8 CONTINUE/END. `src/experiments/capture-states.ts`: in 2044M nine STAGE CLEARs (frames
  4 829, 9 341, 13 334, 15 761, 21 345, 27 685, 32 979, 38 646, 54 371) and never 7 or 8.
- **`$0072` counts the stages cleared** (1 … 8, then 0 after the last, on 54 371), and the last
  stage is the robot (`runs/stills/f-49500.png` …); the movie ends in the bonus game after it.
- **The ending.** The movie's last input is in that bonus game: the ending's own screen comes after
  the movie, not in it.

## 3. The run in step with FCEUX on the headless NES

`src/sync.ts --off 0 --at240` (`IGNORE` = the sprite page `$0600-$06FF`) plays the movie's pads here and
compares `$0010-$07FF` but the stack page as each FCEUX frame ends: **28 frames of 54 916 differ, one
cell each, and the next frame is the same again** (`runs/sync-at240.txt`: `$05E3`, `$05DD`, `$0033`,
… — never the state, the stage or the area). `new Run(); run.to(f)` is the game as FCEUX had it after
movie frame f.

- **What stands**: part 1's `src/machine.ts` (TMNT III's: FCEUX's power-on, the CPU starting at its
  line 240, the PPU dead for two frames, the NMI and `$2002` from FCEUX's dot clock), `run.ts`,
  `sync.ts`, unchanged but for the movie's name. The game clears its RAM at power-on (`$C13C-$C157`),
  so FCEUX's power-on RAM pattern does not matter.
- **The sprite page is `$0600`** (the NMI's `$C012 LDA #$06 / STA $4014`), not `$0200` as in part 1.
- **The engine is not part 1's**: of part 1's fixed bank (`$C000-$FFFF`) cut in 1 024 pieces of 16
  bytes only 2 are found anywhere in part 2's PRG; none of part 1's routines (the screen builder
  `$DF8A`, the scheduler `$FE90`, the zone tables `$E096`, the step `$C909`) is there
  (`src/experiments/engine-compare.ts`). Everything below is found again on this cartridge.
- Stills of every state change + 90 frames and every 1 500th frame:
  `AFTER=90 EVERY=1500 src/experiments/run-stills.ts` (`runs/stills/`).

## 4. Where an area lies in the cartridge (`src/level.ts`)

- **The game's state** `$40` = 3 loads an area; the stage `$0072` (the count of stages cleared) and
  the part `$0073` pick an entry of the stage lists: `$D8B2-$D8CD` reads `$DA46 + $DAAC[$72] + 2 $73`.
  An entry below `$8000` is a story scene (`$71` = it, the scene's header at `$DAC7 + 2 $71`); one
  above is an area header, loaded by `$D903` (`$D8D5`). The bonus game's header is `$BD07` (`$D8DE`).
  `src/experiments/header-loads.ts` (`runs/header-loads.txt`) lists every header the run loads, with
  the stage and part: 61 loads, the stage lists branching (stage 8 goes from part 1 to part 3).
- **The header** (25 bytes, PRG bank 2, `$D903-$D9F1`): background CHR (`$1D`, NMI `$C046 → $C298`:
  4 KB at PPU `$0000`, the background's since `$2000` = `$08`), sprite CHR (`$1E`), the first grid
  column and row (`$13/$19`), flags `$74`, the screen grid (`$7B/$7C`), the block set (`$80/$81`), the
  block list (`$77/$78`), the spawn list (`$79/$7A`), the MMC1 control (`$C27C`: `$1E` vertical,
  `$1F` horizontal mirroring), the music (`$CE20`), the background palette (16 bytes of bank 3 to
  `$05AE`) and the sprite colours (`$DA0B`). Field by field in `src/level.ts`.
- **The play areas** are 34 headers from `$B9B5` to the bonus game's, 25 bytes apart, and `$BD20`,
  `$BD39`, `$BD52` (`src/experiments/areas.ts`). **A stage's areas share one grid**: nine grids for 37
  areas, which differ in their first cell, block set, CHR and palette (`$B9B5`, `$B9CE`, `$B9E7`,
  `$BA00`, `$BA19` and the eighth stage's crane room `$BC58` all lie on grid `$9E6A`).
- **The screen builder** (found by `src/vram-origins.ts 5397 5470` and
  `src/experiments/rom-readers.ts 5397 5470`): `$CA31` takes a place in 16-px units (`$0A` across,
  `$0C` down: 16 a grid row, block rows 0-14), the grid's cell `(x >> 4 & 7) | (y >> 4 & 7) << 3`
  holds a screen number + 1 (0 = none); `$CA66-$CA7F` find screen s at bank 0's `$8000 + s` /
  `$8100 + s` (the high byte's top two bits are its 16 KB bank); a screen is 16 × 15 block numbers.
  A block's four tiles are at the set's `+0`, `+$100`, `+$200`, `+$300` (`$CA1A`, `$CC21`, `$CC44`),
  its palette two bits of `set + $400 + (b >> 2)` (`$CA86`).
- **The block list** (`$77`, bank 3, two bytes an entry) puts blocks `$F0-$FF` (the crates and other
  things to lift) on the screens: an entry below `$80` is a column (16 px) whose row `v & 15` gets
  block `$F0 | v >> 4` when the column builder `$CBA7-$CBCD` builds it — in the grid row the camera
  is on then; an entry `$80 | row` is laid by the row builder `$CCB5-$CCD7` in the column of the
  camera's screen, at `v & 15`. So where an entry lands depends on the way the camera went:
  `src/experiments/list-places.ts` records every placement of the run (`out/levels/list-places.json`,
  22 areas, 20-131 places each) and the maps use them; an area the run never plays gets its column
  entries in its first row.
- **The spawn list** (`$79`, three bytes an entry) is read the same way (`$CBD7`, `$CCF1`) and handed
  to `$A2EA` (§7).

## 5. The areas against the game, every 10th frame of the run (`src/check.ts 10`)

- **The camera**: x = `$13` × 256 + `$10`, y = `$19` × 240 + `$16` (the NMI writes `$10/$16` to `$2005`,
  `$C2E5`; `src/experiments/cells-over.ts 23620 25220 100 10 13 16 19`: in the clock tower `$16`
  runs below `$F0` and `$19` counts the screens up — screens are 240 px high), set to the first
  line's scroll as in part 1 (`src/camera.ts`).
- **The check** (`runs/check-10.txt`): every frame the game plays an area (`$40` = 4, the last `$D903`
  header) every tile wholly in view, tile and palette at two points, against the decoded area with
  the block list where the run laid it:

  | areas | tiles differ | who wrote them |
  |---|---|---|
  | `$B9B5`, `$BA00`, `$BA19`, `$BA64`, `$BAAF`, `$BAE1`, `$BBF4`, `$BC3F` (8 areas) | 0 | — |
  | the other 12 played areas | 8-3 136 of 49 000-204 000 each | `$C384` (the NMI's copy of the block buffer `$05CE`): crates lifted, blocks the game redraws |
  | `$BC58` (the crane) | 3 405 of 193 200 | `$C384`: the chain's two tiles swapping |
  | `$BB5E` (the mansion's boss), `$BCEE` (the robot) | all | `$C3C4`: the boss is drawn in the background, and the scroll is the boss's, not the camera's |

- **The looks** (`src/looks.ts` → `out/levels/looks.json`): each cell of a grid is drawn with the
  area whose camera showed it in the run (cells joined to the area's first cell), an unplayed area's
  first cell with that area, the rest from the neighbours (a boss room's look is not spread). The
  background palette changes only when an area loads (`$05AE-$05BD` over the capture: but for the
  mansion's lightning, 18 188-18 691, and the robot's fade), so the header's palette is the area's.
- `src/render.ts` → `out/levels/<n>.png`: the nine grids cut to the cells with a screen (`src/maps.ts`).

## 6. The run on the maps (`src/take-pack.ts`, `src/maps.ts`, `src/play/`, port 4353)

- `src/maps.ts` → `out/levels/maps.json`: the page's levels are the nine grids in the run's order; the
  names are read off the maps (the game shows none).
- `src/take-pack.ts` → `out/levels/take.bin.gz`, `tas.json`: as part 1's, the place being the camera
  less the level's cut. A frame is shown while the game plays a play area and more than half of its
  tiles agree with the area: **45 943 of 54 918 frames** (by grid: stage 1 7 099, 2 3 792, 3 3 351,
  4 1 528, 5 4 856, 6 4 053, 7 4 281, 8 2 562, 9 14 421). The two fights drawn in the background
  (§5: the mansion's boss `$BB5E`, the robot `$BCEE`) have the boss's scroll, not the camera: their
  frames are laid on the boss room's cell while the picture is on (Chip's route from that place
  too). First they were left off, and the shared page played the mansion's fight (frames
  18 837-21 344, after stage 5's last frame on the map) as a cutscene at the start of stage 6 (the
  user, 2026-12-11: "А чего босса из этого уровня ты рендеришь только в следующем уровне, в
  начале?"); now stage 5's frames run to 21 344 and stage 6 starts at 21 345, the robot's 10 390
  frames at the end of stage 9 in its room (checked on the page on port 4353).
- **The objects' slots** (`src/experiments/oam-writers.ts 600 601`: the sprite drawer `$F191-$F25E`):
  12, arrays 12 bytes apart from `$02FC` — `$02FC/$0308` the y on the screen (low/high), `$0314/$0320`
  the x, `$032C` the animation, `$0338` its frame, `$0344` the attributes. Slot 0 is Chip (the header's
  bytes 4 and 5 are his first x and y): his place on the map is the camera plus `$0320:$0314`,
  `$0308:$02FC` (`src/experiments/cells-over.ts 400 1400 100 314 320 2fc 308`: x stays `$7E` while the
  camera scrolls).
- `src/play/server.ts` (port 4353, launch.json `maps-chip-n-dale-s-rescue-rangers-2`) serves the
  shared page (`libs/maps-run` at `c155ca6`, cloned from part 1's) with `src/play/player.js`. Seen in
  the app's browser: stage 1 with the route and the camera window playing.

## 7. What the areas place (`src/objects.ts`)

- **The spawn list** (the header's bytes 15-16, `$79/$7A`, PRG bank 3): three bytes an entry —
  column, row, kind, in 16-px units across the area's grid; a first byte with bit 7 is a row entry
  (`$CCF1-$CD1D`, read when the row builder builds that row), one without a column entry
  (`$CBD7-$CBF9`, when the column builder builds that column), `$FF` the end. Each goes to `$A2EA`
  (bank 3) as `$95/$96/$97`: kind `$19` sets the sprite CHR bank `$1E` to the row byte, `$1A` loads
  sprite colours (`$DA2D`), any other runs the handler at `$A363 + 2 kind` (`$A300-$A360`), which
  takes a free slot (`$EFEE`: `$02F0,X` low nibble 0) with its place on the screen (`$F010-$F05E`;
  the slot keeps the handler's address at `$0284/$0290` and its bank | `$80` at `$02F0`).
- **Against the run** (`src/experiments/spawns-check.ts`): `$A2EA` is called 277 times, and all 277
  are entries of the list of the area last loaded, at the entry's own column, row and kind
  (`runs/spawns.json` has the slot each took). 70 kinds in the lists, `$01-$46`.

## 8. The objects table (`src/objects-table.ts` → `out/levels/kinds-raw.json`, `src/kinds.ts` → `kinds.json`)

- The sprite drawer `$F191` draws slot `$33` and writes its sprites at `$F24B-$F25E`: a sprite belongs
  to the slot `$33` names when its tile is written. A slot is keyed by the kind of the list entry
  that filled it (`$A2EA`, then `$F013` with the slot in X), or by the handler it was given when
  another object filled it (`h` + the address). The page is taken as the NMI sends it (`$4014` = 6).
- **Chip is `hB670`**: every area re-creates slot 0 with the handler `$B670` (621 looks, every stage).
  The hearts at the bottom left are sprites too, a handler of each stage's (`$B860`, `$BB25`, …).
- The run draws 54 of the lists' kinds and 77 things sent by others. **Fifteen kinds of the lists are
  never drawn** in the run: `$01`, `$02`, `$03`, `$0E` are never met (no list entry of theirs is
  reached), `$06`, `$0D`, `$20`, `$21` (22 entries), `$22`, `$23`, `$2E`, `$32`, `$35`, `$36`, `$3E`
  are spawned but draw nothing (debt: what they do).
- Names (`src/kind-names.ts`) read off the pictures; duplicates and the per-stage hearts are folded:
  **94 rows** — Chip ×2, 10 bosses, 25 enemies, 13 hazards, 3 things to pick up and throw (the star,
  the red ball, a crate lifted off the map), 26 shots, 15 others.
- `src/objects-preview.ts` → `objects.webp`, the chapter's card (21 kinds).

## 9. The items on the maps (`src/items.ts` → `out/levels/items.json`, the page's layer)

- The lists' only things to pick up are two stars (`$1F`: stage 1 at 1 992, 1 489 of its map; stage 8
  at 936, 81); the run meets both (frames 2 471 and 35 934) and takes neither. **The crates are blocks
  of the map**, put there by the block list (§4); lifted, a crate becomes an object (`hA602`, `h8F8F`,
  `h92E0`). What a crate gives is not in the lists (debt).

## 10. The known codes (`fceux/KNOWN-CODES.md`, `src/known-codes.ts`, `src/experiments/hack-try.ts`)

- **Gathered** from GameHacking.org's page for this cartridge (https://gamehacking.org/game/29238,
  CRC32 `FC5783A7` = our PRG+CHR's): 63 entries (55 Game Genie codes, the rest RAM values), read in
  the app's browser pane. The page's notes were not opened; the Galoob book scans, TASVideos'
  resources, Data Crystal and TCRF were not read (debt).
- **Against the cartridge** (`src/known-codes.ts`, `runs/known-codes.txt`): all 55 Game Genie codes
  have their compare byte at their address in exactly one bank — the fixed bank for `$C000-$FFFF`,
  bank 2 for every one at `$8000-$BFFF` — so none takes anywhere but where it is meant.
- **Measured** on the headless NES (`src/experiments/hack-try.ts <set> …`; hearts `$03D4` — the slots'
  hit points, Chip's slot 0 — lives `$A7`; the run's hits are on frames 1 211 and 2 367, `$03D4`
  3 → 2 → 1, each followed by 64 frames of blinking, `$D8`):

  | code | by | patch | measured |
  |---|---|---|---|
  | SUXLLEVS | Letzter_wunsch | bank 2 `$B0A3 DEC $03D4,X` → `LDA $03D4,X` | run 1 150-2 500: the game 3 → 2 → 1 hearts, with it 3 and 3 lives |
  | OUXLLEVS | Galoob | the same byte → `LDA $03D4,Y` | 3 hearts kept, but the lives go 3 → 2 → 1: Y reads a 0, the `BNE` after it falls through to the death's `DEC $A7,X` at `$B0A8` — **works differently** |
  | SSXLLEVS | VisitntX | the same byte → `CMP $03D4,X` | as Galoob's: a life lost at every hit |
  | NXKZKTVI | Fender_178 | bank 2 `$AEC4 DEC $A7,X` | one heart left (`--poke 3d4:1`), the hit on 1 211: lives 3 → 2 with it too — the death by hearts is `$B0A8`, not `$AEC4` |
  | SXKZKTVI SXXUAAVI OUKIPSOO | Ramdemann | `$AEC4`, `$B0A8` (bank 2), `$D5C1` | the same death: lives stay 3 |
  | ESXZXAEY | Ugetab | bank 2 `$A8A2 BEQ` → `BNE` (a hit's damage `$03C8,Y`) | run 1 150-1 300: 3 hearts and no knock-back for 2; the run then parts (Chip falls into a pit on ~2 000) |
  | LANLPATA | Cyperium | bank 2 `$B070 ADC #$06` → `#$03` (the pull on the y speed `$035C`) | stage 1's start, A held 30 frames: up 124 px for 67, 55 frames in the air for 40 |
  | GUELAEEK PEELZAAZ PEELTAPO | Cyperium | bank 2 `$B080-$B086` | A tapped three times: the jumps add up, up 100 px |
  | EYUKSAEI | Mezmorize | `$C83D BNE` → `BEQ` | Right held at stage 1's start: through the wall at x 58 to 104 — and through the floor: a life lost on frame ~480 (left out of the cheats) |
  | XTKVVVON OZKVNVEK AASTETLA | Letzter_wunsch | `$EE4B-$EE51`: a hit leaves 0 | stage 2's boss falls by frame 8 100 (STAGE CLEAR, `$40` = 5), in the game on 9 341; the cook of stage 1 falls on the same frame either way |

- The other 45 known codes are bank-checked only (`runs/known-codes.txt`), not measured.

## 11. Our own hacks (`src/hack-sets.ts`, `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)

- **Start on any stage**: a new game sets the branch bits `$E4`, the scene `$71` and the stage `$72`
  with `$F580 LDA #$00 / STA $E4 / STA $71 / STA $72` (`src/who-writes.ts 180 300 72 72`: frame 214,
  `$F586`). The value at `$F581` (compare `$00`) is the stage: `src/experiments/stage-start.ts 0 … 8`
  loads each stage's own first area after its story scene (`runs/stage-start/`: `$BD9D` then `$BA32`
  for stage 2 … `$BE33` then `$BC71` for stage 9). GameHacking.org's "Level Modifier" is `$0072` held
  in RAM; this is the Genie form.
- `src/cheats.ts` → `cheats.json`: 14 cheats, 20 codes, ROM `62298489…`; every code is in
  `fceux/GAME-GENIE.md` (the build fails otherwise).
- `src/hacks.ts <dir>` → the Hacks chapter: 6 hacks, 4 clips (hearts, invincible, jumps ×3 side by
  side, one-hit on stage 2's boss) and eight stills of the stage starts. The clips are not yet seen
  by the user.

## 12. On the local xrom (not pushed, not committed)

- `~/xrom/src/content/games.ts`: the game with Run, Maps, Hacks and Objects chapters (credit: feos,
  TASVideos 2044M), `art` (cover and hero from `~/xrom-art-prep/out/chip-n-dale-2`, the recipe
  `chip-n-dale-2.json`; the logo cut from its title shot; the font from the cartridge by
  `src/xrom-art.ts`: the STAGE CLEAR card's sprites, ASCII in CHR bank `$1F`, ink colour 3); a
  `RELEASES` row (2026-11-22) in `src/components/site/model.ts`. Capcom's bio was there already
  (part 1's, `checked: false`).
- Files: `public/maps/chip-n-dale-s-rescue-rangers-2` (`src/public.ts`, then `repack-maps-png.mjs`:
  1 248 KB → 558 KB of pictures; the CHR packed to 108 of 128 banks, the run to 702 KB),
  `public/art/chip-n-dale-s-rescue-rangers-2` (`src/previews.ts`, `src/objects-preview.ts`,
  `src/xrom-art.ts`, `tile-media.mjs`), `public/hacks/chip-n-dale-s-rescue-rangers-2` (`src/hacks.ts`).
- Checked on :4100 (2026-11-22): the game page with its four cards, Run playing with the route and
  the camera window, Hacks (6 hacks in 3 groups, the stage stills), the Objects table. Prettier has
  nothing on the entry's lines, eslint and tsc nothing at all.

## 13. The stages joined as a player walks them (`src/compose.ts`, the page's "parts joined" switch)

A stage's parts (its area headers, §4) lie on one grid of 8 × 8 screens wherever the cartridge put
them: stage 1's diner on row 2, its first kitchen on rows 6-7, the second on row 5, the crane of
stage 8 on stage 1's grid. The page now shows either the grids (as before) or each stage joined —
its parts one after another as the run walks them (the user, 2026-12-11: "посмотри как мы делали в
первой части … нужно посклеивать уровни правильно"; part 1's §13).

- **A part's screens, from the camera's own tests** (bank 2): a second 8 × 8 table beside the grid
  (header bytes 9-10, `$7D/$7E`, read by `$C8AC` for the cell `$AF`, `$B3`): `$B540` lets the camera
  on right only into a cell after one whose byte has bit 7, `$B572` left only into a cell whose byte
  has bit 6, `$B5BA` up only out of a cell whose byte has bit 4; nothing takes it down. So a part is
  its start cell (header bytes 2, 3) and what those bits reach through cells holding a screen —
  e.g. stage 1's second part: row 7 right to cell 5 (`$80`s), up (`$10`) to row 6, right to cell 7.
  A boss's part (flags bit 7) has the fight's camera: its start cell and the cells the run's camera
  showed (`looks.json`; the crane's room is cells 14 and 15), the two drawn in the background
  (§5) their start cell.
- **Against the run** (`src/experiments/rooms-check.ts` → `runs/rooms-check.txt`, the FCEUX capture,
  every frame a part plays, every cell with 16 × 16 px or more in view): the 24 parts that are no
  boss — 0 frames with a cell not the part's, and every cell of every part shown. Of the bosses,
  five 0; the crane's camera runs over the empty cell 13 (969 frames); the mansion's and the robot's
  are their fights' scroll (§5).
- **The order**: the stage lists (`$DA46 + $DAAC[stage]`, §4) are walked by `$D5E1` (a part ends:
  `$73` + 1), but an object skips one (`$EC84`: `INC $73`), and the lists name parts the run never
  plays (stage 2 after its boss `$BD39 $BD52 $BA4B $BA64`, stage 3 `$BA00 $BA96`, stage 5 five,
  stage 8 the common room `$BA00` between parts 1 and 3). The joined map lays the run's parts in the
  run's order (`src/experiments/part-joins.ts` → `out/levels/exits.json`, `runs/part-joins.txt`) and
  the list's others by the ways §14 found (the ways and their layout: §14).
- **The joins**: each next part's start cell beside the cell the last part was left from (the
  part's cell nearest Chip's last place before his slot is let go), on that side — right everywhere
  but the ship (stage 3), which Chip leaves going left out of cell 0,4 — and moved by pixels so that
  his way in (header bytes 4, 5: his first `$0314`, `$02FC`; equal to the run's first place in all
  31 parts it plays) lies level with his way out. Where the part's screens go on past his way out
  in the same row, the way he went, the next part comes after the last of them: stage 8's second
  part `$BC26` — the run leaves it at the mouth of the corridor of white columns (cell 37, x 236,
  y 96: on frame 35 496 `$73` goes 1 → 3, the common room `$BA00` skipped, and the part ends), while
  the corridor runs on through cell 38; `$BC3F` first stood beside cell 37, under the corridor, two
  screens down, and the user put it after the corridor (2026-12-11, "это поставь после этого"): its
  floor now goes on from the corridor's. No other join moved. A part that would lie over another
  goes down a screen at a time (now none has to).
- **Out**: `out/levels/compose.json` (per stage its parts, cells and moves), `out/levels/<n>-joined.png`;
  `maps.json` gives each stage's `joined` picture; the take has the frame's stage at byte 14 and its
  place on the joined map at bytes 92-95 (`take-pack-layout.ts` `JOINED_LEVEL`, `JOINED`);
  `out/levels/tas-joined.json` the route per stage; `items.json` `joined` ([stage, x, y] for every
  stage that lays the item's part) and `jn`.
- **The page** (`src/play/player.js`): the switch "parts joined" (on when the page opens, the
  viewer's choice kept in the browser) swaps the picture, the route, the items and the frame's place.
  A frame's level is not the same in the two (the crane's fight is stage 1's grid but stage 8; the
  common room `$BA00` in stage 9), so the switch loads the page anew on the level and the frame it
  stood at.

## 14. The parts the run never plays: bonus games, the rooftop, the other ways (`src/experiments/part-visit.ts`)

The user asked what the rooms laid below the joined stages are (2026-12-11: "Это что, бонусные
комнаты?"). `part-visit.ts <stage> <part>` starts a stage from the title (stage-start.ts) and sets
`$73` on the read that loads its first area (`$D8B6`), so the game loads that entry of the list
as it would after the one before; Chip then stands (`runs/part-visit-*.txt`, pictures in
`runs/part-visit/`).

- **Three bonus games**, one screen each, flags `$0D`, the same music `$1C`, one object each that
  is never drawn (§8's `$01`, `$02`, `$03` — their controllers):
  - `$BD39` (stage 2, entry 3): basketball, "CHIP vs DALE", a score for each and TIME 59 (object
    `$03`); standing, it does not end in 3 000 frames.
  - `$BD52` (stage 2 entry 4, stage 5 entry 5): "choose a box", a row of boxes on a green field
    (object `$01`); standing, it ends after 1 587 frames and the list goes on (stage 2: to `$BA4B`,
    the pipes' second part again, then the boss).
  - `$BD20` (stage 5, entry 4): a timed climb over four rails with a counter (26 on the picture;
    object `$02`); standing, it ends after 2 068 frames and goes on to `$BD52`.
- **The rooftop in the rain** `$BA00` (one screen, `$1B` "the cook" in its list, music `$03`): an
  encounter that ends by itself — standing, 418 frames — and goes on with the list. Stages 1 and 9
  always pass it (the run: entry 3 and 2); stage 8 has it between its second and third parts, stage 3
  before `$BA96`, stage 5 before `$BB45`.
- **Exits**, objects of the spawn lists: `$21` (handler `$A17E`) ends a part at its far end (every
  part with an exit has one); `$20` (`$A177`) the ship's, at its left end; `$22` and `$23` (one
  handler, `$A182`) a second exit that skips — the object's script steps `$73` on (`$EC84`: `INC
  $73`) before the part ends (`$D5E1`). In the run: stage 8's second part has `$22` at the mouth of
  the corridor (x 1 520) and `$21` at its end (x 1 776); the run takes `$22` (frame 35 495) and
  skips the rooftop; through `$21` the list gives the rooftop, then `$BC3F` (part-visit 7 2: the
  rooftop, 418 frames, then `$BC3F`). The mansion's second part `$BB13` has `$21` at the top right
  (cell 7,4: the boss) and `$23` at the bottom right (cell 7,5): it leads to the portrait room
  `$BB2C` (entry 3), and from there the list has two ways — the bonus games `$BD20`, `$BD52`, then
  `$BB45` and the boss, or the rooftop, `$BB45` and the boss (entries 8-10). Started from the title,
  the portrait room's object `$0E` steps `$73` five times in its first 7 frames (3 → 8): the
  rooftop's way. What makes it choose the bonus games is not found yet.
- **Not known yet**: how stage 2's bonus games (entries 3-6, after its boss) and stage 3's rooftop
  and `$BA96` (entries 2-3: the ship's part laid again from cell 7,5) are reached — none of their
  stages' parts has a `$22`/`$23`; perhaps the two-player game (the basketball scores Chip and
  Dale), not tried.
- **On the joined maps, the ways** (`compose.ts` `edgesOf`, `links`; the page's "ways" switch, as
  TMNT's passages; the user, 2026-12-11: "линк типа точка входа и путь, как мы делали в Терминатор
  1 или в Ниндзя Черепашки 1"): every edge of a stage's list — a play area that does not end the
  stage to the next area entry, by its exit `$21`/`$20` (the part's last screen where it has none,
  the portrait's floor in the portrait room); a part with `$22`/`$23` to the area entry after; the
  portrait room to entry 8. A ring where Chip goes out (the run's place, else the exit object's,
  else the run's in another stage — the rooftop's, x 190 — else the last screen's right edge), a
  line to the yellow dot where he comes in (header bytes 4, 5), labelled with the part it leads to;
  blue the run's ways where the two parts do not touch, orange dashed every way the run never
  takes. The parts the run never plays are laid beside the way out that leads to them, in a band a
  screen under the run's parts, 96 px from the rest, moved right where they would come nearer and a
  second way from one part in a row under the first; a part no known way leads to (stage 2's
  basketball, stage 3's rooftop) below everything, captioned "the way in is not known". 13 ways:
  stage 2 basketball → choose a box → the pipes' part 2; stage 3 rooftop → the ship the other way
  → the boss; stage 5 the lower exit → the portrait room → the timed climb → choose a box → the
  mansion the other way → the boss, and the portrait room → the rooftop → the mansion the other way;
  stage 8 the corridor's end → the rooftop → part 3. Seen on local xrom (stages 5 and 8).

## Debt (2026-11-22)

- **The current TAS**: Tegron & feos's 6418M (BizHawk) desyncs in FCEUX after conversion (§2); the
  maps carry the older 2044M. To try: the NesHawk lag frames against FCEUX's around the crane boss.
- **The two bosses drawn in the background** (`$BB5E`, `$BCEE`): their fights play in a window
  fixed on the boss room (§6), not where the boss's scroll would put the picture; the room's map
  is the empty arena, not the boss.
- **Music and effects apart** on the maps page: the sound's writes are not tagged by the driver's
  slot yet (both switches play the same).
- **Objects**: 15 kinds of the lists draw nothing in the run (§8); `$01`, `$02`, `$03`, `$0E` were
  never put in a slot to be drawn. What a crate gives is not read.
- **Known codes**: the notes on GameHacking.org, the Galoob book, TCRF and Data Crystal not read; 45
  codes bank-checked only. The "Lives" hack has no clip (it needs a death in the run).
- **Our own hacks**: only the stage select; a faster run, no-clip and the like are not found yet.
- **Story scenes** (`$BD6B-$BF14`, the scene headers): not drawn.
- **The clips are not yet seen by the user**; the stage names on the maps are read off the pictures.
- **xrom**: the logo keeps the title's backdrop (not cut out); no title animation (`art.title`), no
  share image for the maps.
