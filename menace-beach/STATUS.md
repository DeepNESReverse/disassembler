# Menace Beach (USA) — status

Every claim here is from the cartridge, with the experiment that shows it.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Menace Beach (USA) (Unl).nes`: Color Dreams, mapper 11, PRG 64 KB (two 32 KB
  banks), CHR 64 KB (eight 8 KB banks), vertical mirroring, an NES 2.0 header.
  - Whole file SHA-1 `e4b93701781045f3a8bea1e79631763669987584`, MD5 `51b01aaee48e047c352474da0c2a2395`.
  - PRG+CHR SHA-1 `23670de9b3e5b6bee81f4515999cd13a2ffa02d0`.
- TASVideos lists "Menace Beach (Color Dreams) [!]", SHA-1 `E68F1AD1982E7419162D84564BFDF3D7C7BA2C10`:
  the same PRG+CHR under a plain iNES 1 header (`4E 45 53 1A 04 08 B1 00` and zeros). FCEUX gets that
  file, written outside every repo: `~/roms/tas/Menace Beach (USA) (Unl) (iNES).nes`.
- **The TAS.** TASVideos has no publication and no submission for the game. The only movie is a
  user file: Dimon12321, 2019-03-22, "Menace Beach - TASVideos (3/12)", BizHawk 2.3.0 (NesHawk),
  7 320 frames (2:01.80), 1 247 rerecords, one player, no reset
  (https://tasvideos.org/UserFiles/Info/54037473060767614). It plays worlds 1 to 3 of 12 and was
  given up ("the game is too complex"). The user chose it for the Run (2026-11-29).

## 2. The capture — FCEUX, unattended

- The download is gzip around the `.bk2` zip. `src/bk2-to-fm2.ts` (Bart vs. the World's converter)
  wrote `fceux/dimon12321-menace-beach.fm2` from its Input Log.
- **No empty frame in front.** With one (Bart's `LEAD=1`) or two, FCEUX missed the title's Start
  (bk2 frame 36) and sat in the attract loop to the end: the lives `$0176` stayed `$FF`. With none it
  is set to 4 on frame 36.
- `capture.sh` played it in about a minute: `fceux/movie_capture.play.txt`, frames 1-7 320.

## 3. The TAS plays on the headless NES in step with FCEUX

**Result.** `IGNORE=3dd,ea src/sync.ts --off 0 --at240`: **40 of 7 318 frames differ, one cell each,
and the next frame is the same again** (mostly the sound driver's `$03C4-$03E5`). It never parts.

How:
- **The main loop spins a counter until the NMI.** `$FF26` adds `$10` to `$F6` over and over while
  the game waits (`src/who-writes.ts 0 8 f6`), so every cycle counts. T2's plain machine parted on
  frame 4. Front Line's `src/machine.ts` (FCEUX's power-on, its dot clock, its `$2002`) held to
  frame 67.
- **Sprite 0.** On frame 67 the game polls `$2002` at `$83B3` for the sprite-0 hit to split the
  screen (`$83A3-$83BE`). This NES raised it 3 cycles before FCEUX did
  (`fceux/trace`, `src/experiments/trace-compare.ts`). Tiny Toon Adventures' `src/machine.ts`, which
  raises it where FCEUX's old PPU draws the background tile by tile (`sprite0Dot`), is used as is.
- `$03DD` and `$EA` are left out of the compare: `$8EAC TSX … STX $03DD` keeps the stack pointer the
  NMI found, which is one call deeper or shallower as the frame ends an instruction apart in the
  spin loop.
- `src/experiments/frame-ends.ts`: FCEUX's frame-end cycle wanders ±6 cycles about this NES's while
  the instruction traces of frames 17-22 agree cycle for cycle — where FCEUX samples its frame end,
  not where the CPU is.

`Run` (`src/run.ts`, `FIRST = 0`): `new Run(); run.to(f)` is the game as FCEUX had it after movie
frame f. `src/experiments/stills.ts`: world 1's street (to "WORLD COMPLETED!" at about 1 900), world
2's sewer from about 2 300 and its dark rooms from 2 600, "MEANWHILE AT DEMON DAN'S" at 4 200,
world 3's street from about 4 700.

**The movie does not finish world 3 in FCEUX.** The hero loses a life on frames 5 334 and 6 538
(the lives `$0176` 4 → 3 → 2) and the movie ends back at world 3's start. On NesHawk the author
finished three worlds. Shifting the input after any frame from 3 900 to 5 300 by one or two frames
either way (`src/experiments/shift-search.ts`) does not save him: the lives go on other frames
instead. So the two emulators do not part by a lag frame; the likely cause is the counter above —
NesHawk's cycles are not FCEUX's, so the random numbers, and world 3's enemies, differ.
Worlds 1 and 2 play as the author made them.

## 4. Our own way through the worlds (`src/walk.ts`) — in progress

For the maps past world 3 (and world 3 itself, which FCEUX loses), the hero walks on his own from a
frame of the run.
- **Hearts and lives.** The hearts are the script global `$0174` (15 = three, a hit takes 6; the
  script's `$E5B7 STA $0160,Y` stores them), the lives `$0176`. Answered as full on reads
  (`Machine.pins`) he still died: the game wrote 0. Put back after every instruction, a hit no longer
  kills him. World 3's fat man still does: he picks the hero up and carries him off, a scripted death
  that does not go through the hearts (`walk.ts --shots 4990:5150:16`).
- **The world number** `$0044` is a script variable (0 for world 1), added to by `$E363` as a world
  ends (movie frame 1996). It only counts: set to anything, the next world is still world 2
  (`src/experiments/visit-worlds.ts`, first version). The area index is what picks it (§5).
- **The objects.** The interpreter walks 16 objects a frame (the current one in `$10`,
  `src/experiments/object-loop.ts`); `$04D0,X` is each one's kind, `$FF` free. Slot 0 is the hero
  (kind `$00`; `$04`-`$06` on the world title cards). Freed through `$04D0` an object is gone
  (`src/experiments/slot-kill-try.ts`; `$90,X`/`$A0,X` and `$0540,X` are rewritten by the script and
  do nothing). `src/experiments/object-kinds.ts` lists the kinds of worlds 1-3.
- **But a world ends on its enemies.** World 1's street goes round and round (the blue house with the
  green door comes back): its end, the green house with the white door, comes only after the TAS
  beats the last two enemies (kinds `$01` and `$11` gone at 1 803-1 806, kind `$02` — the door —
  there from 1 800, `$0160 = $AF` at 1 882, "WORLD COMPLETED!"). Freed objects are not beaten, so a
  walk that frees them never reaches the door. The walk with B (the TAS's attack) and no freeing
  beats them but gets stuck at crates for hundreds of frames. The maps need no walk (§5-§6).

## 5. The areas and their block lists (`src/level.ts`, `src/maps.ts`)

- **The background is a list of blocks.** The game copies the background a column at a time from the
  ROM (`src/vram-origins.ts 700 720`: the nametable bytes come from bank 1 around $B400): `$FF1A`
  steps a pointer `$F6/$F7` by `$03D1` = 4 a row, `$FF79` writes the attribute column after it
  (`src/experiments/column-reads.ts`). The pointer is a block's (`$9621`: `$F0/$F1` + the column
  `$03DF`), the block a list entry's (`$862A`, `$8671`: the list walked by `$EC/$ED`, `$8612` on,
  `$861E` back; `$03F8` the block's width).
- **A block** is 107 bytes in bank 1 at $8000 + its pointer (`$FF03` sets the pointer's top bit and
  switches the bank): `01 04 18` (4 columns, 24 rows), 96 tiles row by row, six attribute bytes (one
  per 4 rows, the PPU's own layout), two more.
- **A list** is 2-byte block pointers in bank 0, opened by `$FFFF`; twelve long ones from `$A901` to
  `$B031` (60-96 blocks), then short ones.
- **The areas.** The game goes through its areas in order, the area in `$0001` and twice it in
  `$0002` (`src/experiments/world-cells.ts`: 2, 4, 6 in worlds 1, 2, 3). `$D547 LDX $02 / LDY $A8C4,X
  / LDA $A8C3,X` takes the area's list from the table at `$A8C3` (and its first camera from `$B0C3,X`,
  `$D521`). The table: 0 the title, then the cut scenes (`$A8FF`, an empty list) between worlds and
  the worlds' lists: area 2 world 1 (`$A903`), 4 world 2, 6 world 3, 7 world 4, 9 world 5, 10 world 6,
  12 world 7, 13 world 8, 15 world 9, 16 world 10, 18 world 11, 20 world 12, 21 the end (one block:
  "Alex's", the hero and the girl at a table), 23 eight blocks of sewer. Two worlds in a row with no
  cut scene between them are 3-4, 5-6, 7-8, 9-10 and 12 with the end.
- **Into any area.** `$0001`/`$0002` set at movie frame 2200 to one less than the area wanted (the
  title card of world 2 is up; the script adds 1 at 2208 once a button is pressed): the game loads
  that area as its own — its list, CHR bank and palette (`src/experiments/visit-worlds.ts`,
  `out/levels/areas.json`, a still of each). The look of each area's background is read off there
  (`render.ts lookOf`: the pattern table of line 120 and the first 16 palette entries).
- `src/maps.ts` draws every area's list whole: `out/levels/area-NN.png`, 32 px a block, 192 px high.

## 6. The maps against the game, frame by frame (`src/check.ts`, `src/camera.ts`)

- **The camera from RAM.** The camera is `$03EF:$03EE` (`src/experiments/camera-cells.ts`; `$03FC`
  is the scroll written to `$2005` after the sprite-0 split, two frames later). `$D6FD` moves it by
  the step `$36` gives (`$D708 LDA $36 / JSR $9782`, negated: `$FC` is 4 px right) and the game draws
  the columns that come into view (`$D72E`). `src/camera.ts` puts `$36` in place as `$D6FD` reads it:
  the camera goes where we want and the game does the rest; the hero stays behind at the left edge.
- **The check.** Each area entered as above, every object but the hero freed, the camera driven right
  at 4 px a frame to the list's end. On every frame the PPU's background (no sprites) of the
  playfield's lines is compared with the map at the line's scroll: the playfield is the plane's lower
  half (y 240-431 = rows 0-23, `src/experiments/line-scroll.ts`), its page followed from the camera.
  Two points near each tile's corners, RGB only (NES_RGB marks the other blacks with bit 24); the
  PPU keeps no background pixel where it drew colour 0, so those are taken as the backdrop.
- **Water and lava turn their colours over.** The last palette group (and in world 12 the third
  too) turns its entries round every 5-6 frames in the NMI (`src/experiments/palette-cycle.ts`). The
  map keeps each pixel's palette entry (`drawList`'s `entries`) and the check colours it with the
  palette the frame began with or ended with.
- **Result** (`out/levels/check.txt`): all twelve worlds to their lists' ends, 73 million points,
  **one frame differs**: world 2, movie frame 4 176 of the sweep, rows 0-8 drawn black for a frame
  at camera 1 312 (the game's own flash; the next frame is the map again). The end (area 21) and
  area 23 are a screen or less and are not swept. The end's picture (the hero and the girl at Alex's)
  is not drawn from a block list: its one block is black.

## 7. The objects (`src/objects.ts`, `src/objects-table.ts`, `src/kinds.ts`)

- **Made by scripts.** The interpreter runs 16 objects; a script makes one by `$D870-$D8AE`: its
  script pointer and place from the script's operands, its kind from `$2A` into `$04D0,X`
  (`src/who-writes.ts 130 700 4d0 4df`: the kinds' bytes come from script code all over the ROM). No
  table says where things stand: the scripts place them as the camera comes.
- **The drawer** is called slot by slot from `$D6C0` with the slot's screen x and y
  (`$D6D5`: `$0570,X` → X, `$0580,X` → Y, `JSR $8886`; `$10` = the slot): the sprite-page bytes
  written between `$8886` and `$D6E2` are the slot's. A picture is those sprites drawn through the
  CHR banks of their own lines (the status bar above the split has others: drawn with the end of the
  frame's banks they came out as the bar's letters).
- **Counted by sweeps.** Each world entered as for the check (§6), the hero kept alive and left
  standing, the objects alive, the camera driven right 2 px a frame to the list's end
  (`src/objects.ts`): every slot whose kind changes is an object made, with its kind, frame and place
  (the camera + screen x, screen y − 38). 973 made in the twelve worlds (`out/levels/objects.json`,
  `objects.txt`). World 9's sweep stopped at camera 1 496 of 2 784 (the camera held there): its last
  part is not counted.
- **Pictures.** The first frame each kind stands wholly in view, in each sweep, and in the TAS (the
  fights the sweep leaves out: `objects.ts --tas 130:5300`): `out/levels/kinds-raw`. 55 kinds, 52
  drawn; `$01 $26 $29 $2E $32` are never drawn (scripts that run a world), `$2D $3F $42` not caught.
- **Names** (`src/kinds.ts`) are from the pictures alone, for the user to check. The table:
  `src/objects-table.ts` → `out/levels/kinds.json`, `out/levels/kinds/<id>.png`; a sheet of it,
  `out/levels/objects-table.png`.

## 8. Hacks: the known codes, then ours (`fceux/KNOWN-CODES.md`)

- **Known codes.** GameHacking.org lists no game by that name in the app's browser; TCRF and Data
  Crystal stand behind a Cloudflare check (not got round); TASVideos has no resources page. The codes
  came from Almar's Guides (a compiled list for the USA cartridge, no credits). All proved here
  (`src/experiments/known-codes-try.ts`, `gg-compare-proof.ts`): the level skip `EIKNOGEY`, infinite
  health `AAVVZPST`/`PAVVZPST` (the hit's `SBC $11` at `$E16A`; it saves the hero from world 3's fat
  man too), the jump in midair, and the RAM codes for health (`$0510`, slot 0's), energy and lives
  (`$0176`). "Infinite Health And One Hit Kill" kills the hero on his first hit alone (`CPX #$E5`
  never holds); with `AAVVZPST`, as its "this must be enabled" says, it reads `CPX #$00 / BEQ $E173`
  and works. Every compare is read in bank 0 only. Details: `fceux/KNOWN-CODES.md`.
- **The hero's health is `$0510`** (slot 0 of the objects' health column; `$E166-$E170` takes a hit's
  damage `$11` off any object's), not the script global `$0174`, which only mirrors it for the
  status bar — why holding `$0174` (§4) kept nothing.
- **Level select (ours).** The game sets the area `$0001` from a script operand at `$9A23` (bank 0,
  `01`, movie frame 49: `$D4FF LDA $00 / STA $01`) and moves it on by one as the hero is sent in from a
  cut scene. A Genie code there names the area: one less than a world that follows a cut scene, the
  world's own for 4, 6, 8, 10 (which follow another world), 21 for the end, 23 for the unused room —
  `src/experiments/level-select-try.ts` started the game in each (stills). Read once in the whole
  run, in bank 0 (`gg-compare-proof.ts PAXPUZPA`).
- **The unused room** (TCRF's "first address to 17": `$0001` = $17 = 23): area 23, eight blocks of
  sewer with skulls on ledges, its own lives count ("× 6"). Reached by the level select's `YPXPUZPA`.
