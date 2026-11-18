# Teenage Mutant Ninja Turtles II: The Arcade Game (USA) — what is known, and the experiment behind each claim

Cartridge: `Teenage Mutant Ninja Turtles II - The Arcade Game (USA)`, mapper 4 (MMC3), 256 KB PRG,
256 KB CHR, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `TMNT2_ROM=` to change it; never
copied here). The speedrun is Baxter's one-player TAS, TASVideos publication 571M (27:03.42, FCEU
0.98.12, 45 800 rerecords; it obsoletes his 104M): the whole game, Donatello alone. It is used only for
where a player goes.

The other current publication is X2poet's two-player 1716M (30:20.92, FCEU 0.98.26, 109 255 frames,
95 356 rerecords). Both are old `.fcm` movies; 571M was taken as the faster complete game with one pad.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `78e552f3d881451cead6060e4bfa9211c070d281`, MD5
  `2805945f74fcd4fe068f29a6a2625eab`; a NES 2.0 header `4E 45 53 1A 10 20 40 08 00 … 01` (mapper 4,
  16 × 16 KB PRG, 32 × 8 KB CHR, default expansion device 1 = standard pads).
- PRG+CHR (past the header): SHA-1 `dee9cf8dcc91de3f9c65181a07e7e84f7570363d`, MD5
  `d39b6d82cd08ccb83f26a66499277ddc`.
- TASVideos lists the ROM as `Teenage Mutant Ninja Turtles II - The Arcade Game (U) [!]`, SHA-1
  `40FF068D2A7BE1202D843C2A9DC1220F087A094A`, MD5 `63D85DB88F52E9A1C3DA2E7813E5B0E1`. Both movies hold the
  MD5 FCEU took of the PRG+CHR it ran, `d39b6d82cd08ccb83f26a66499277ddc`: ours.
- FCEUX gets a copy with a plain iNES 1 header (`4E 45 53 1A 10 20 40 00` and zeros), written outside
  every repo as `~/roms/tas/Teenage Mutant Ninja Turtles II - The Arcade Game (USA) (iNES).nes`. Its
  SHA-1 and MD5 are exactly TASVideos' (above): the `[!]` dump is this file.

### The movie

`fceux/baxter-teenage-mutant-ninja-turtles-2.fcm` (FCM v2, 109 151 bytes, emulator version `0x2658`,
flags `0x12`: from reset; author `Baxter`, ROM name `Teenage Mutant Ninja Turtles II - The Arcade Game
(U) [!]`), 97 405 frames. `src/fcm-to-fm2.ts` (RoboCop 3's port of FCEUX's `convert_fcm`, now taking
the publication number) writes `fceux/baxter-teenage-mutant-ninja-turtles-2.fm2`: all 30 024 data bytes
read, a power command on frame 1.

- Pad 1 carries the run: 18 855 updates.
- Pad 2 presses Start once: on at 60 209, off at 60 210 (the deltas' frame count).
- Pad 3 presses A for six frames, 95 654-95 659: FCEU had no four score on, so the game never read it.
  The `.fm2` drops it (`fourscore 0`), with a warning from the converter.

## 2. FCEUX plays the movie to the end

`fceux/capture.sh` (FCEUX 2.6.6, 2026-11-18, unattended, mute, its own settings): all 97 405 frames
captured in about five minutes, the last `f` line is 97 405, 23 frames lagged. The capture is 171 MB
(`fceux/movie_capture.play.txt`, gitignored).

- `$0042` steps 0 → `$0B` through the run (`src/experiments/capture-areas.ts`): on frames 5 933, 7 884,
  15 490, 23 949, 32 786, 41 425, 48 610, 52 573, 64 535, 77 795 and 91 517 — twelve values, the last
  5 888 frames before the movie's end. Stills 300 frames after each (`src/experiments/run-stills.ts`,
  `runs/stills/`): the burning building, April's room, the street, the sewer, the snowy street, the
  car park, the highway, the bridge, the factory's gate, the dojo, the Technodrome's halls, Shredder.
  What each value is (a stage, a part of one) is for the maps.
- Pad 2's Start (§1) is read: `$0039` and `$003B` hold `$10` on frame 60 211 only. No second turtle
  comes in (the still at 60 300 has Donatello's panel alone).
- The movie's last frame is in Shredder's fight; played on with no pads (`src/experiments/after-end.ts`,
  `runs/after-end/`), the Technodrome blows up within 900 frames, the epilogue follows, then the
  staff roll. The run reaches the ending.

## 3. The run in step on the headless NES

TMNT III's `src/machine.ts` (the same maker's MMC3 game) is used as it is: FCEUX's power-on (the CPU
from FCEUX's line 240, the PPU dead two frames), the dot clock for the NMI, the MMC3 and `$2002`,
FCEUX's DMC stalls, the second pad. Nothing had to change.

- The main loop at `$FDE7` only spins a random number until the NMI: `INC $22; CLC; LDA $22;
  ADC $1B; STA $22; JMP $FDE7`, 19 cycles a turn, `$1B` the frame count. So every cycle shows.
- FCEUX's trace of frames 1-8 (`CAPTURE_TRACE=1:8 CAPTURE_TIMING=1`, `fceux/trace-boot/`, gitignored)
  beside this NES's (`src/experiments/trace-compare.ts`, `OFF=27280`): all 70 959 instructions agree,
  PC for PC, and here − FCEUX stays 27 280 cycles from the reset at `$FDA1` on — as on TMNT III.
- FCEUX's frame ends one line before this NES's line 241 (`src/experiments/frame-ends-boot.ts`: 111-114
  cycles later here, frame after frame), and in that line the loop turns six times. Compared at line
  241, `$22` differed on every frame; compared at line 240 (`sync.ts --off 0 --at240`) it differs on
  856 of the first 15 000 frames, always by one `INC` (1) or one whole turn (1 + `$1B`): the line-240
  snapshot falls a few cycles off FCEUX's own, within one turn of the loop. It never stays apart.
- With `$22` ignored (`IGNORE=22 sync.ts --off 0 --at240`, `runs/sync-at240-ign22.txt`): **one** frame
  of 97 403 differs, by one cell — `$075F` (`11` here, `00` in FCEUX) on 32 786, the frame `$0042`
  becomes 5. Every other cell of every other frame is FCEUX's.
- `new Run(); run.to(f)` is therefore the game as FCEUX had it after movie frame f (`Run.FIRST = 0`).

## 4. Where a scene lies in the cartridge (`src/level.ts`)

Found by following the nametable writes back (`src/vram-origins.ts 900 1300`, `src/who-reads.ts`,
`src/who-writes.ts`, `src/dis.ts`, scene 0):

| Cell / address | What |
| --- | --- |
| `$0042` | the scene, 0-11 (§2) |
| `$B4:$B1` | the camera x (screen : pixel); `$82`, `$81` the street's vertical camera (192 × `$82` + `$81`) |
| `$047E`, `$04A2` | the hero's x on the screen and the y of his feet on the ground (his shadow); `$047F`, `$04A3` the second player's |
| `$2A`, `$2B` | the background's two 2 KB CHR banks (`$2D`, `$2E` the copies the IRQs load) |
| `$0300` | the NMI's VRAM buffer (`$CCCB`-`$CD32`); `$0640` its attribute buffer (`$CD34`) |
| `$0200` | the sprite page (`$FE1F`: `$4014` ← 2) |
| `$FE0C` / `$FDA1` / `$0050` | NMI / reset / IRQ (a `JMP` in RAM, `$0051:$0052` the handler) |

- **The block builder** `$DE9D` (fixed bank) writes one 32 × 32 px block to the buffer: four rows of
  four tiles from the block's 16 at `$9A` + 16 × block (`$DF1D`), the block from the layout `($74)`
  at Y = 8 × `$9D` + `$9C` (8 blocks a row, 6 rows). The PPU address comes from `$E02A` + 4 ×
  (`$9D` + 6 × the nametable): nametable rows 6-29 — the field is y 48-239, under the status bar.
  `src/experiments/builder-log.ts`.
- **The attributes.** `($76)` + block is one byte a block (`$DF5A`-`$DF73`): its low nibble the block's
  top half's two palettes, its high nibble the bottom half's. The field starts half an attribute
  byte down (y 48), so the NMI (`$CD34`) merges them into the two attribute bytes the block straddles.
- **The scene's tables**, all in the fixed bank (`$DDBB`-`$DE4F`, `src/experiments/scene-tables.ts`):
  - `$ECE8` + 2 × scene → the header: three bytes (`$9E`, `$9F`, `$99` — the third the screens a row),
    then the screens, a byte each, row after row;
  - `$EDD6` + 2 × screen → the screen's layout (48 bytes); screen 0 is none;
  - `$EEB0` + scene → the block set k, `$EEBC` + 4 × k → the blocks' tiles (`$9A`) and attributes (`$76`).
  The layouts, tiles and attributes are in the 16 KB at `$8000`: PRG `$0C000` for scenes 0-3 and 5-7,
  `$1C000` for 4 and 8-11 (`builder-log.ts`, the PRG offsets of the pointers on every call).
- **The screen picked** (`$8484`-`$84A6`, PRG `$0C484`): Y = `$B4` + `$97` + 3 + row × `$99`, the row
  `$82` plus the carry of the block row (`$843B`-`$846C`). The list is a grid, `$99` screens a row;
  only the street (scene 2) uses more than its first row: it goes down 385 px in all
  (`src/experiments/capture-camera.ts` and the capture: 192 × `$82` + `$81`, 0-385), along a 45°
  street. Its field wraps: the IRQ `$FBAF` sets the PPU address `$49:$48` at the field's top, `$C300`
  steps it a tile row each 8 px and back from `$23C0` to `$20C0`.
- **The camera events** (`$80EA`-`$815E`, PRG `$0C0EA`; `src/experiments/scene-events.ts`):
  `$836F` + 2 × scene → 4-byte entries [screen, pixel, kind, argument], taken once the camera passes
  them. Kind 0 sets the background's banks from `$8357` (the street at 768: `$14`/`$16`, at 2049
  `$18`/`$1A`; the car park, the factory, the dojo, the Technodrome likewise), kind 1 loads a palette
  (`$D413`), 2 and 4 a block set, 3 others. They agree with the banks measured on every frame
  (`src/experiments/bg-banks.ts`).
- **Background animations** (`$F005`-`$F0BB`): four channels play scripts of background pieces, each
  piece a strip of tiles at a fixed nametable address (`$8846`/`$88B2`, PRG `$08846`, tables at
  `$8F02`-`$953A`): the doors, the burning floor's flames, the lights. They are not the map's: the
  map is the layout.

`src/render.ts` → `out/levels/<scene>.png`: each screen column with its palette and each tile row
with the CHR banks as the game shows them there (`src/looks.ts` → `out/levels/looks.json`, the one
seen most on the frames whose field is drawn with the camera's own scroll and whose tiles are the
map's; the burning floor's banks turn — an IRQ animation — and the map takes its first picture),
only the screens the field ever showed (`out/levels/seen.json`): the lists run on past the camera's
end on the snowy streets, the car park, the road and the highway, and the street's first row has
four screens the camera never reaches.

| page | scene (`$0042`) | screens | px |
| --- | --- | --- | --- |
| 1 | 0 the burning building | 7 | 1 792 × 192 |
| 2 | 1 April's apartment | 2 | 512 × 192 |
| 3 | 2 the streets | 11 × 3 (15 seen) | 2 816 × 576 |
| 4 | 3 the sewers | 6 | 1 536 × 192 |
| 5 | 4 the snowy streets | 10 of 14 | 2 560 × 192 |
| 6 | 5 the car park | 11 of 13 | 2 816 × 192 |
| 7 | 6 the road | 8 of 11 | 2 048 × 192 |
| 8 | 7 the highway (skateboard) | 35 of 39 | 8 960 × 192 |
| 9 | 8 the secret factory | 9 | 2 304 × 192 |
| 10 | 9 the dojo | 12 | 3 072 × 192 |
| 11 | 10 the Technodrome | 12 | 3 072 × 192 |
| 12 | 11 Shredder's room | 1 | 256 × 192 |

The scene numbers are the game's own: before a scene it shows a card (PRG `$25D52`-`$25EC0`, letters
= code − 54), "SCENE 1 / FIRE! WE GOTTA GET APRIL OUT !!" to "SCENE 7 / WE GOTTA FIND THE
TECHNODROME!!". The TAS presses through them; with the pads let go 30 frames before each change of
`$0042` (`src/experiments/scene-cards.ts`), cards 2-7 come before maps 2, 4, 6, 8, 9 and 10: Scene 1 is
maps 0-1, Scene 2 maps 2-3, Scene 3 maps 4-5, Scene 4 maps 6-7, Scene 5 map 8 ("C'MON LET'S BUST
THIS JOINT", the secret factory of card 4), Scene 6 map 9, Scene 7 maps 10-11. The words for each
map are from its pictures.

## 5. The maps against the game, every 10th frame of the run (`src/check.ts 10`)

On every 10th frame, every map tile wholly inside the field (the lines drawn with line 140's scroll;
the street's rows counted on mod 192 across its wrap) is looked up in the PPU's nametable and
compared with the decoded one, tile and palette. The place: x the camera `$B4:$B1` made to agree
with line 140's scroll (the frame is drawn with the scroll of the frame before: 1 px behind on a
moving camera), y the street's 192 × `$82` + `$81` made to agree with line 140's field row. A
nametable write that came through the NMI's buffer is tagged with the code that filled the buffer.

| scene | frames | something else | differ | tiles apart |
| --- | ---: | ---: | ---: | --- |
| 0 the burning building | 561 | 0 | 358 | 13 360 of 408 819 |
| 1 April's apartment | 189 | 20 | 143 | 9 746 of 123 664 |
| 2 the streets | 755 | 0 | 478 | 11 504 of 502 575 |
| 3 the sewers | 834 | 49 | 553 | 8 184 of 574 678 |
| 4 the snowy streets | 877 | 88 | 93 | 1 346 of 473 677 |
| 5 the car park | 859 | 57 | 507 | 39 993 of 574 931 |
| 6 the road | 713 | 0 | 144 | 11 058 of 440 832 |
| 7 the highway | 392 | 49 | 11 | 1 466 of 198 316 |
| 8 the secret factory | 1 191 | 17 | 808 | 18 767 of 864 478 |
| 9 the dojo | 1 320 | 53 | 799 | 30 529 of 927 769 |
| 10 the Technodrome | 1 367 | 0 | 587 | 39 312 of 992 036 |
| 11 Shredder's room | 584 | 0 | 273 | 66 033 of 448 512 |

- Nearly every tile apart is written by the background animations' piece copy (`$8902`, §4): doors,
  flames, lights at fixed places (scene 0's at x 1 568-1 592, the sewers' at 1 344, …).
- The street's few palettes apart are the block builder's attributes for the next rows (`$DF8E`,
  `$E18E`) while they are being drawn; the road's and the highway's tiles by `$DF1F` the same.
- The Technodrome and Shredder's room: tiles by PRG `$206FB` (a routine of its own, not read yet).
- "Something else": the screens after a scene's boss (another picture in the same nametables).

## 6. The run on the maps (`src/take-pack.ts`, `src/maps.ts`, `src/play/`, port 4339)

- `src/take-pack.ts` packs, per movie frame, the page level, the field's place on the map, the PPU's
  state at line 140, the field's scroll by lines (up to 6 runs: the street's wrap is two), the CHR
  banks line by line, the sprite page, the palette, the nametables, the field's first line, and the
  sound chip's writes with their owner (§7) → `out/levels/take.bin.gz` (17.2 MB raw). 92 885 of
  97 405 frames show the field on the map.
- The field's first line: the lines above it are drawn before the field's IRQ. On the street lines
  48-58 have the status bar's scroll and blank banks (`$7E`, `$FB9E`) — black under the status bar in
  the game; the page leaves them clear so the map shows through.
- `out/levels/tas.json`: Donatello's way, his screen x `$047E` (the sprites' middle) and the y of his
  feet on the ground `$04A2` (his shadow), on the map: frame 1 000 gives (358, 160) where his
  sprites are (359, 160); frame 1 400, in a jump, (404, 88) at his shadow.
- `src/play/server.ts` (port 4339, `.claude/launch.json` "maps-teenage-mutant-ninja-turtles-2"): the
  shared maps page (`libs/maps-run`) with `src/play/player.js`; the route starts off on every scene.

## 7. The sound: music and effects apart

- The driver (`$8000`-, the same code in PRG banks `$30000` and `$34000`, each with its own data)
  steps six slots, the one at work in `$EE`, the registers' offset in `$EF`. A request `$803B`: a
  number `$60` and up is a song (`$8074` → `$8001` clears every slot first), below `$60` an effect;
  `$010A` + slot holds the sound a slot plays.
- Slots 0-3 are the song's: pulse 1, pulse 2, the triangle, the noise and the samples (`$4010-$4013`).
  Slot 4 is an effect's on pulse 1, slot 5 an effect's on the noise; an effect can take slot 1 too.
  `$89D9` drops slot 0's writes while slot 4 plays (`$010E` ≠ 0).
- A write is its slot's sound's (`src/experiments/apu-slots.ts 20000`, frames 900-20 000: every slot-0-3 write while
  the slot's sound is ≥ `$60`, slot 4 and 5's while it is below): over the run 168 381 the music's,
  167 756 the effects', 7 370 a slot's whose sound had ended (both's).

## 8. What the scenes place (`src/objects.ts`, `src/experiments/spawns.ts`)

- **The slots**: 18, one byte each in arrays of `$12` from `$0400` (`src/experiments/slot-dump.ts`):
  `$0424` the kind (0 free), `$0412` its step, `$047E` x on the screen, `$04A2` the y of its feet,
  `$046C` the y it is drawn at, `$0400` its picture (the sprite drawer `$CED6`). Slot 0 is Donatello
  (his "kind" his state: `$39`-`$3D`, `$04`), slot 1 his shadow (`$0F`); the objects are slots 4-17:
  the loop `$F0CB` runs each kind's handler, `$F129` + 2 × kind (`$F229` for $80 and up), in the
  bank `$F0D4`-`$F108` picks by the kind's range.
- **The script** (`$A8D1`-`$A9D3`, PRG bank $12000 at $A000): `$A9D4` + 2 × scene → a list of words,
  each the address of a 7-byte entry, `$7E` the next. An entry is taken once the camera `$B4:$B1` is
  on its screen at or past its pixel: [screen | flags, pixel, flags, …, kind, x, y] (src/objects.ts
  has the bytes field by field). Bits 4-5 of byte 2 make it a **generator** (kind `$23`, handler
  `$803A`, bank $14000) that sends byte 4's kind, byte 3's high nibble of them, into free slots
  (`$812C`: `$0424` ← `$05D4`).
- **The skateboard** (scene 7) has a list of its own (`$A89D`): `$AFCE` + 2 × `$7E`, 5-byte entries
  (no screen or pixel), taken on a timer (`$F355`), `$A8C8` the ride's parts.
- **Checked over the run** (`spawns.ts`: every entry the runner places, at `$A9D1`, set beside the
  decoded one: kind, x, y and a generator's kind): **328 of 328** as decoded; every scene's every
  entry is taken (328 entries in all: 26, 4, 31, 26, 28, 38, 38, 6, 39, 35, 55, 2). The generators
  send 531 objects, the commonest the blue Foot soldier `$02` (230).
- **The game's own code makes the rest**: the hits' explosions (`$3A`, `$35`, `$5A`, `$61`), the
  shadows, the bosses' shots, the rubble — 96 kinds are drawn over the run (§9).

## 9. The objects table (`src/objects-table.ts` → `out/levels/kinds.json`, `kinds/`)

- **The pictures are the drawer's own**: the sprite loop `$CE07`-`$CE95` takes the slots in the order
  `$C6` and calls the drawer `$CED6` for each (at `$CE87`, the slot in `$0B`); a sprite of the page
  `$0200` (`$4014` = 2 in the NMI) belongs to whoever's drawer last wrote its tile.
- 96 kinds drawn over the run, named off the pictures: Donatello; the bosses (`$51` Rocksteady,
  `$53` Bebop, `$55` the sewers' man in a walking machine, `$75` the snowy streets' man in blue
  armour, `$57` the car park's mutant with a net, `$5E` the factory's soldier in green armour, `$3B` the
  dojo's white tiger, `$62` the Technodrome's red mutant, `$67` the muscle man and `$6D` Shredder
  with his "I'm invincible!" `$6B`); the Foot soldiers in their colours and with their loads (a
  hammer, a manhole cover, a tyre, a motorbike); the snowman `$49`; the shots; the pizza `$8B`; the
  hazards (the falling door, the Pizza Hut signs, the traffic cone, the steam); the explosions and
  the shadows. Not drawn: the generator `$23` and 31 others the scripts place (triggers, the
  background animations' starters `$B1`/`$B2`, …). `src/objects-preview.ts` → `out/art/objects.webp`,
  the chapter's card. Names not checked by the user yet.

## 10. The pizzas on the maps (`src/items.ts` → `out/levels/items.json`, the page's layer)

- The scripts place five (kind `$8B`): the streets at x 1 008, the car park at 2 520, the factory at
  1 832, the dojo at 2 664 and the Technodrome at 2 328. The run takes all five (frames 10 680,
  39 055, 63 023, 75 191, 86 256: the slot's kind leaves `$8B`).
- Taking one starts the effect `$92` (`$010E`, the driver's slot 4: §7). No cell of the RAM rises on
  all five frames but the sound driver's: the run's Donatello takes them with nothing to fill
  (the life cell not found yet).
- Their place: the camera at the placing + the slot's x and y, with the picture's offset from its
  slot (kind-boxes.json). The page shows each from the frame it is placed to the frame it is taken,
  numbered in the order taken (the switch "pizzas").

## 11. The Technodrome's escalator, laid out (`src/escalator.ts`, the page's switch)

- **Nothing scrolls.** From movie frame 85 100 to 86 250 the camera stands at x 2 304 and every line
  of the field keeps its scroll (`src/experiments/line-bands.ts`), while the turtles ride down a
  diagonal shaft: the game redraws its walls (`src/experiments/escalator-cycle.ts`: 117 pictures of
  the field's nametable, 370 cells that change).
- **The switch** is the invisible object `$9D` (scene 10's entry 36, at camera 2 304; handler
  `$9020`, PRG bank $00000 — `$DB11` with `$20`, the MMC3 keeping the bank's low five bits): once a
  turtle's x passes `$60` it sets `$DD` and calls the background effect `$C8` (`$EED4`) every frame
  until `$87` is 0. `$9B` (`$8EC0`) sends the eight black balls `$9C` down the ramp.
- **The ride** is the effect's script (`$882C`, PRG `$2082C`; the script at `$890A`): pairs of a wait
  and a piece of the walls, one piece a frame (`$8675`), `$87` the place, `$88` the wait; `$FE`
  repeats a stretch (`$0617` the count), `$FF` ends it. It speeds up (waits 32, 30, 26, 20, 12, 8,
  6, …), runs a stretch of 8 groups 11 times (waits 4 4 4 3 3 3 3 2), and slows down.
- **The way** (`escalator.ts`): after each group (pieces up to a wait) the walls stand slid up-left;
  over the cells the group changed, the shift that carries the picture before onto the one after:
  1 tile on the first 12 groups and the last 6, 2 tiles on the 101 between (fits 0.72-1.00); the
  shaft's top and bottom pieces carry nothing. In all 1 752 px (219 tiles) down and right, over 120
  groups, movie frames 85 067-86 177 → `out/levels/escalator.json` (the way per frame).
- **The map** `out/levels/10-unrolled.png` (4 824 × 1 944): the Technodrome to x 2 304 as it is; the
  shaft from there 1 752 px down and right; the rest of the scene 1 752 px on in both. The walls
  are layers that slide at speeds of their own and the shaft's shading stands with the turtles, so
  a point of the shaft takes the colour the 118 pictures between showed there most often; the
  ride's first and last pictures lie whole over its ends. Against the run (every 25th frame of the
  ride, the field's moving cells at the field's place on the laid-out map): 15 348 of 16 650 pixels
  agree. The shaft's edges are ragged where the field's border cut each picture.
- **The page**: the switch "escalator laid out" (on the Technodrome's scene only) swaps the map,
  and the field goes down the shaft with the walls, 1 752 px on after the ride (the pizza placed
  after it too).
- `src/state-cache.ts`: the run at a frame from a state kept on disk (`runs/states/`), checked
  against the FCEUX capture: from movie frame 84 900, 0 cells apart over 300 frames (taken at line
  240, as `sync.ts --at240`). `machine.ts` keeps the NMI's moved time and the flags before the last
  instruction as fields (they were closure variables a save state missed).
