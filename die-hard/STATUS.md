# Die Hard (USA) — status

Every claim here is from the cartridge, with the experiment that shows it.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Die Hard (USA).nes`: mapper 1 (MMC1,
  SxROM), PRG 128 KB (eight 16 KB banks), CHR 128 KB, an NES 2.0 header
  (`4E 45 53 1A 08 10 10 08 … 01`).
  - Whole file SHA-1 `4bf2b91e90d6358c1839ac8bd394609e5f10d4cc`, MD5 `34f66e6a463780fc7f24f4451ae9493e`.
  - PRG+CHR SHA-1 `93339f07696ce1b98f1272613067482a02f47b95`, MD5 `223a54da4f702db1ab0107fc5e64e386`.
- **The TAS.** TASVideos publication 4394M, "NES Die Hard by ajfirecracker & Coiser in 01:41.23",
  https://tasvideos.org/4394M — the game's only current publication (class: best ending; it
  obsoletes ajfirecracker's 4031M, 01:44.76). BizHawk 2.5.2 (NesHawk, board MMC1), 6 084 frames,
  3 443 rerecords, no reset. Pad 2's A is held on two rows (1 054-1 055 of the fm2); the game never
  reads it: played with pad 2 let go, no RAM cell differs on any frame
  (`src/experiments/pad2-try.ts`).
- The run, in the authors' words: it reaches a good ending by "dying" with health remaining — a
  scripted explosion on the roof of the Nakatomi building set off while John stands just out of
  its range. The in-game clock is advanced by hurting John's feet and going up and down the stairs.
  So the run sees floors 31-35 and the roof only, not the whole building: the maps will need the
  other floors visited off the TAS (as Predator's rooms were).
- The bk2's header SHA-1 `47D52828EFAF573F4F4675F0571A603BA8FCF7E3` is the same PRG+CHR under a
  plain iNES 1 header (`4E 45 53 1A 08 10 10 00` and zeros). FCEUX gets that file, written outside
  every repo: `~/roms/tas/Die Hard (USA) (iNES).nes` (MD5 `c6f5c88bcb6f974828c3af013fe57bdc`).

## 2. The capture — FCEUX, unattended

`src/bk2-to-fm2.ts` (Predator's converter) writes `fceux/ajfirecracker-coiser-die-hard.fm2` from
the bk2's Input Log, with one empty frame in front as Bart's and Predator's needed and no mends:

    LEAD=1 node … src/bk2-to-fm2.ts "Input Log.txt" fceux/ajfirecracker-coiser-die-hard.fm2

- `capture.sh` played it in a few seconds: `fceux/movie_capture.play.txt`, frames 1-6 085, 22 of
  them lag frames.
- **The movie finishes the game in FCEUX.** `src/experiments/capture-areas.ts` found `$0065` against
  the HUD's floor number on every 240th frame (= floor − 29; other values for a few frames while a
  floor loads) and prints its changes. It is the MMC1's CHR bank at $1000, which each floor sets to
  its own index (§4); the floor index itself is `$0497`.

  | frames | floor |
  | --- | --- |
  | 209 | 34 (the start) |
  | 348 | 33 |
  | 1 039 | 32 |
  | 1 257 … 3 139 | 33, 32, 33, 32 … (the stairs eight times: the clock trick) |
  | 3 352 | 31 |
  | 4 005 / 4 214 / 4 418 / 4 622 | 32 / 33 / 34 / 35 |
  | 5 748 | the roof (`$0065` = 7) |

  The movie's last row is on the roof; the blast and the ending then play with no input. On this
  NES (§3) the picture goes dark on frame 6 351 and the ending's text comes up on 6 352: "Holly is
  safe and alive, thanks to you. YOU WIN. GAME OVER." (`src/experiments/ending-frame.ts`,
  `src/experiments/after-end.ts`).

## 3. The TAS plays on the headless NES in step with FCEUX

**Result.** `src/sync.ts --off 0 --at240`: **12 of 6 083 frames differ, one cell each, and the next
frame is the same again** (11 in the scratch cells `$0020-$002F`, one `$04BC` on frame 5 368). No
cell is ignored, the sprite page included. `Run` (`src/run.ts`, `FIRST = 0`): `new Run(); run.to(f)`
is the game as FCEUX had it after movie frame f.

- The machine is Predator's `src/machine.ts` unchanged (another MMC1 board with PRG RAM: FCEUX's
  power-on, its dot clock and `$2002`, the `$2000` write clearing the flags FCEUX has cleared). No
  random seed was needed.
- Compared at line 241 (`--off 0` without `--at240`) 516 frames differ, almost all in `$0020-$002F`
  and back the next frame: the game writes those during line 240, after FCEUX's frame ends.
- `src/experiments/run-sheet.ts` draws the run every 240 frames (`runs/sheet/`).

## 4. The floors, their index and the switch between them

- **The floor index is `$0497`** (0-7). A new game sets 5: `LDA #$05 / STA $0497` at `$977F`
  (bank 5, `who-writes.ts`: frame 205). The stairs move it (bank 2): `INC $0497` at `$9D32` (up)
  and `DEC $0497` at `$9D8C` (down), and `INC $0497` at `$9EDE` from the 35th to the roof; the run's
  18 floor changes are these three (9, 8 and 1).
- **The game's names** are the HUD's number and the floor card's word, from the text in bank 4
  (PRG `$11531`): `4th 30th 31st 32nd 33rd 34th 35th` for indexes 0-6. Index 7 is the roof (the
  game's own word, "hostages on the roof!", PRG `$12DD8`). The lifts' panels have buttons 30-34 and,
  the express one, 35, 30 and 4.
- **The floor select** (ours): a Genie code at `$977F` with each index, the TAS's presses from the
  power-on (`src/experiments/floor-select.ts`): indexes 1-7 start on the 30th … 35th floor and the
  roof with the HUD's number right. Index 0 starts below the 4th floor's one screen (John at y 360,
  the floor is 240 high): with no-clip he walks in.
- **Where a floor loses John**: `$049A` is the game's state (`$C04B`, a jump table at `$C05D`). The
  cell types under him (`$B9`, from the wall check `$E170`) and the room he is in (`$CC`, from the
  floor's second map, `$F452`) set it: rooms `$82`/`$83` with cells 4-5 and 6-8 are the stairs
  (`$ADDC`-`$AE86`, states 4, 5, 8), room `$81` the express lift's panel (`$AF35`, state 3), `$80`
  the other lift (`$AEC8`, state 2), `$85` Hans and Holly's scene on the 30th; room 0, outside every
  room, is a fall (`$F43C`: state `$0B`, death).

## 5. The floor data (src/level.ts)

`$D630` copies the floor's 18-byte record from bank 0 (`$8000 + 18 × $0497`); the record names the
PRG bank the floor lies in and every table in it. Field by field in the header of `src/level.ts`:
the block map, the attributes, the blocks' four tiles, the palette (32 bytes, `$D6BA`), the CHR bank
(= the index; the field's background is the $1000 half, `src/experiments/floor-gfx.ts`), the PRG
bank, the blocks' flags, the size in screens, the room map.

- **The block map** (`$DA75`): one byte per 16 × 16 block, `16 × W` a row; a screen is 15 block rows
  (240 px), the world 240 px a screen down (`$A3/$A4`). Block 0 is empty (`$E126`: tiles `$FF`).
- **The tiles** (`$E126`): block b ≥ 1 at `tiles + 4 (b − 1)`, top left, top right, bottom left,
  bottom right (`$E00D` puts them in the NMI's buffer `$0441`).
- **The flags** (`$E4B6`): two bytes a block, a handler (`$E500` table) and the walls, 2 bits per
  8 × 8 quarter (`$E1B2`). Handlers 1-3 draw the block in another state: block + `$21` (a timer,
  `$0727`/`$0728`, or a door's bit in `$0741`) or + `$41`.
- **The attributes** (`$DD09`): attribute bytes, `8 W` a row, 8 rows a screen (the eighth half used).
- **What John cannot see** (`$E0B2`): a block of a room he is not in is drawn as four `$FF` tiles.

`src/render.ts` → `out/levels/floor-<k>.png`, 1:1 (`out/levels/all-floors.png`, all eight):

| index | the game's name | size | bank |
| --- | --- | --- | --- |
| 0 | 4th floor | 512 × 240 | 2 |
| 1 | 30th floor | 512 × 480 | 0 |
| 2 | 31st floor | 512 × 480 | 1 |
| 3 | 32nd floor | 768 × 720 | 0 |
| 4 | 33rd floor | 768 × 720 | 0 |
| 5 | 34th floor | 768 × 720 | 1 |
| 6 | 35th floor | 768 × 720 | 1 |
| 7 | the roof | 512 × 480 | 2 |

## 6. The floors against the game, on every frame of the run

`src/check.ts`: each tile the PPU drew, looked up in its nametable at two points near the tile's
corners, against the decoded floor at the camera (from John's place and the line's scroll: the
nametable plane is 512 × 240, vertical mirroring) + the screen place. Frames counted only with the
floor's record and CHR bank in (`$048F`, `$0485/$0486`, `$65`: not the title, the frames between
`$0497` moving and the new floor, or a scene's screen such as frames 3 680-3 685).

**Result on the run: no tile differs** on floors 31-35 and the roof (4 729 frames, 4.4 million tiles
compared, 2.4 million of them hidden by the game). 25 thousand tiles are blocks with a handler drawn
in another of their states; every one of them is the block + `$21`/`$41`.

## 7. Every floor visited whole (src/sweep.ts)

A new game on each floor (the floor select), no-clip, John untouchable (`$00A5` held) and the
clock stopped, led by an autopilot in rows 64 px apart; the stairs, both lifts and Hans's scene
switched off for the pass (`$B9` read as 0; `$AF38`, `$AECB`, `$AF9B` compares made `$FF`). Every
frame checked as in §6:

| floor | frames | tiles compared | differ | tiles seen as decoded (with the run's) |
| --- | --- | --- | --- | --- |
| 4th | 2 635 | 2.36 M | 0 | 100 % |
| 30th | 4 806 | 4.51 M | 0 | 96.9 % |
| 31st | 4 552 | 4.25 M | 0 | 100 % |
| 32nd | 9 883 | 9.13 M | 0 | 95.5 % |
| 33rd | 9 688 | 8.95 M | 0 | 92.2 % |
| 34th | 10 063 | 9.30 M | 0 | 94.1 % |
| 35th | 10 270 | 9.50 M | 0 | 94.7 % |
| roof | 5 136 | 4.63 M | 0 | 97.7 % |

What is left (`src/seen-map.ts` → `runs/seen-<k>.png`) is the stairwells' and the express lift's
own boxes, drawn apart from each floor (the strip above it, the shafts at its right), which the game
shows only while John takes them, and on the roof the city's edge past where the camera stops.

## 8. No-clip and the falls

- The wall check is `$E170` (only the player's routine `$F227` calls it, 12 times): the walls'
  bits of the block quarter under a point, `STA $B7` at `$E1DD` and back. Ours: `$E1DD`-`$E1DE`
  made `LDA #$00` (OXSVIPSE AESVTPNL).
- Walking out of every room is a fall: `$F43C` `LDA $CC` (0) sets state `$0B` and `$B720` empties
  the health (the sweep found it: John died at (55, 291) on the 35th). Ours: `LDA #$CC`
  (OZUNGGSX).
- `src/experiments/stand.ts` from frame 5100 on the 35th, 150 frames each way: 119 px past the wall
  up, 39 left, 116 right, 27 down; the sweep of §7 walked every floor.

## 9. Health and the hits

- The health is `$00AC` (16 full), the stun after a hit `$00A5` (9 → 0, one step every 3 frames).
  Eight instructions lower `$AC`: `$A786` pistol, `$A795` machine gun, `$A7A3` punch (bank 2,
  `$A779`, reached only when `$A5` = 0 at `$A767`), `$AAF0` (bank 2), `$BE8B` (bank 6), `$E90D`,
  `$F947`, `$FCF3` (C4). `$AC` = 0 is the death (`$8047` → `$8340`, its only caller).
- `src/experiments/known-codes.ts`, John left standing on the 35th from frame 5100 for 3000 frames:
  without a code 8 hits, dead on 5845. Whipon's `00A5:05`: no hit lands at all, and he walks as
  usual. Whipon's AAXAPASZ: the first hit lands (16 → 14), then none (`$A5` stays 10). Rune's
  `00AC:10`: hits stun, the health refills. Galoob's three: each only its weapon.
- **Ours: immortal**, all eight writes made reads (Galoob's three and Whipon's C4 code with four
  more): 12 000 frames under fire, `$AC` 16 throughout.

## 10. The codes

`fceux/KNOWN-CODES.md`: GameHacking.org's 46 codes, every Genie one decoded at the instruction its
title says. `fceux/GAME-GENIE.md`: the ones measured and ours. `src/experiments/genie-safety.ts`:
every address read with its compare value from one PRG offset only over the run and the ending.
`src/cheats.ts` → `cheats.json` (12 cheats).
