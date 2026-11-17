# Bad Dudes (USA) — what is known, and the experiment behind each claim

Cartridge: `Bad Dudes (USA)`, mapper 4 (MMC3), 128 KB PRG, 128 KB CHR, read in place from
`~/roms/dendy/nes` (`src/rom.ts`, `BAD_DUDES_ROM=` to change it; never copied here). The speedrun is
Kirkq's TAS, TASVideos publication 1244M (13:25.36, FCEUX 2.0.2, 52 083 rerecords), the game's only
publication: `fceux/kirkq-bad-dudes.fm2`, 48 401 frames, pad 1 only (pad 2 is plugged and never
pressed), no four score. It is used only for where a player goes.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file has a NES 2.0 header (`4E 45 53 1A 08 10 40 08 00 … 01`: mapper 4,
  8 × 16 KB PRG, 16 × 8 KB CHR, standard pads as the default device). SHA-1 of the whole file
  `26e184e350f50bfa06038379a84f3b685b7509b8`, MD5 `1c1e436fcd3d53408764a83d4b08f98c`.
- PRG+CHR (past the header): SHA-1 `19707a3b2444bf8d6edf8213c81245d9a785e8e6`, MD5
  `b30a3f09b86f3adab09a36bfe674544c`. The movie's `romChecksum` (`base64:swo/CbhvOtqwmja/5nRUTA==`)
  is that MD5: the TAS was made on these PRG and CHR.
- TASVideos lists the ROM as `Bad Dudes (USA).nes`, SHA-1
  `F19EDEDC60D3925B75BAE71B72448757FD59C3DB`: the same PRG+CHR with a plain iNES 1 header
  `4E 45 53 1A 08 10 40 00` and zeros (found by hashing header variants, 2026-11-17). That file was
  written outside every repo as `~/roms/tas/Bad Dudes (USA) (iNES).nes` (MD5
  `e5f71b547f6a8c6166c55b1baa7d21c5`), and **FCEUX gets that file**.

## 2. The movie presses reset

The `.fm2` (version 3, emuVersion 9826, `romFilename Bad Dudes (U)`) has the soft-reset command
(first field `1`) on rows 0 and 4, movie frames 1 and 5, and nothing else in that field. FCEUX's
`ResetNES` restarts the CPU from the reset vector, puts the MMC3's registers back, clears PPUCTRL,
PPUMASK and the PPU bus, and leaves the PPU "dead" for two frames (no vblank, no NMI). The reset on
frame 1 falls on the power-on itself; the one on frame 5 restarts the game while it is clearing its
RAM.

Without it this NES never left the attract loop: `$02C0` went `07, 08, 09` (frames 4, 327, 663;
`src/experiments/rare-cells.ts`) and the first frame apart from FCEUX was 7.

`Machine.softReset()` (`src/machine.ts`) presses it as FCEUX does. `sync.ts`, `run.ts` and
`replay.ts` call it for every reset row after the first. Two dead frames is the right number: with
0, 1, 3 or 4 the run parts on frame 7 or 8, with 2 it goes on (`DEAD=` tried, 2026-11-17).

## 3. The TAS plays on the headless NES in step with FCEUX, cycle for cycle

The FCEUX capture (`fceux/movie_capture.lua`, FCEUX 2.6.6 through `capture.sh`, the iNES file,
mute, its own settings, 2026-11-17): **48 401 frames, 93 lagged**, the movie's last frame logged,
in about a minute. The level cell `$02C0` (0-6, `src/experiments/capture-areas.ts`) changes on frames 284
(level 1), 2 521, 10 575, 14 481, 19 140, 33 056 and 39 191 (level 7). Before 284 it is the
title's (`07`, `09`, `0D` on 69, `0A` on 81 — the A pressed on movie frame 80).

**Result.** `src/sync.ts --off 2 --at240` compares all of `$0010-$07FF` but the stack page as each
FCEUX frame ends (line 240 here). **Not one cell differs on any of the 48 399 frames.** Without
`--at240` (at line 241, where T2 and Bart were compared) 431 frames differ, at most 9 cells, the
longest run 9 frames: writes the game makes during line 240 (`$0216-$0219`, `$00F4`, `$00C3`
most). `src/replay.ts` passes the same eleven changes of `$02C0` on the same frames, and the
pictures (`runs/replay/`, `runs/end-*.png` from `src/experiments/end-shots.ts`) show each level
and, at the movie's end, the helicopter of level 7 and "STAGE 7 CLEAR".

Every mapper and `$2000/1/5/6` write is on FCEUX's own cycle, not just in its frame. A second
capture (`CAPTURE_TIMING=1 capture.sh … fceux/timing`, below) stamps each such write with FCEUX's
cycle count. `src/experiments/cycle-compare.ts` puts the same writes here, stamped where the writing
instruction ends as FCEUX stamps them: **here − FCEUX is −32 282 cycles for every write of 48 347
of the 48 348 frames that have writes.** The odd one is frame 76's single write in the title.

The game is hard on an emulator's timing. Its main loop switches PRG banks between `SEI` and `CLI`
(`$F758`: wait while `$04CD` ≠ 0, then `$F75D`), and two MMC3 IRQs a frame (lines 191 and 205, the
status bar) set `$04CD`. A few cycles decide whether a bank switch comes before or after an IRQ, and
a different order sends the game another way. What made it play as FCEUX does, each one measured
(`src/machine.ts`; xrom-libs itself is not changed):

| What | xrom-libs' NES | FCEUX (old PPU), as now here | Without it |
| --- | --- | --- | --- |
| Reset on movie frame 5 | — | `softReset()`: at line 240, 2 cycles in, as FCEUX's frame-4 `c` line (119 125) puts it against its frame grid | the attract loop (§2) |
| NMI after the vblank flag | at once, and a `$2002` read of the flag on its cycle cancels it | 12 dots later (`X6502_Run(12)`), never cancelled | hangs polling `$2002` with the NMI on (`$F697`) from frame 71 |
| MMC3 clock in a visible line | end of the line | dot 266 (`DoLine`: 256, 6, `Fixit2`, 4, the hook); dot 256 on the pre-render line | IRQs 28 cycles late: parts on frame 555 |
| IRQ after `SEI` / `CLI` | tests the I flag as it is now | tests it as it was before the last instruction (`_PI`): taken right after a SEI, held one instruction past a CLI | parts on frames 513, 1 540 |
| Sprite DMA (`$4014`) | 513 cycles | 512 (256 reads + 256 writes) | NMI writes 1 cycle off, parts later |

The "Without it" column is what the run did when that row was the one missing, as it was found.

This NES's frame grid sits about a dot after FCEUX's (frames alternate 29 780/29 781 cycles here;
FCEUX skips a dot of every other pre-render line). On this grid FCEUX's NMI comes 2.5 cycles past
`vblankAt` and its 266 dots are dot 265. `cycle-compare.ts 8 4000` with one of them changed back
(`IRQ_DOT=`, `NMI_DELAY=`, `DMA=`), frames in step of those with writes:

| Setting | In step | First frame whose writes part |
| --- | ---: | ---: |
| as now (dot 265, delay 2.5, DMA 512) | 3 976 of 3 977 | — |
| dot 264.5 | 3 741 | — |
| dot 265.4 or 266 | 3 310 | 3 200 |
| delay 2.17 | 3 976 | — |
| delay 2 | 283 of 3 974 | 355 |
| delay 2.67 or 3 | 1 826 of 3 974 | 2 522 |
| DMA 513 | 39 of 3 969 | 72 |

How it was found (2026-11-17), for the next game that parts:

- `src/experiments/mapper-writes.ts` sets each frame's mapper writes here beside FCEUX's `m` line,
  aligned to FCEUX's frame (line 240 to 239). The first frame whose order differs shows which IRQ or
  bank switch came first (frame 4 054: FCEUX switched banks between the two IRQs, this NES did not).
- **The timing capture.** `movie_capture.lua` with `CAPTURE_TIMING=1` adds a `t` line (FCEUX's
  `debugger.getcyclescount()` at each `m` write) and a `c` line (the cycle count and the CPU's
  registers as the frame ends). FCEUX's frame ends are `k × 29 780.5 + 1…6.5` in its count: the frame
  grid plus the last instruction's overrun.
- `cycle-compare.ts` then shows the first write off FCEUX's cycle. The writes before it are exactly
  in step, so the cause is in the few hundred cycles between, and that is where the table's rows came from.
- `src/experiments/capture-rare.ts` lists the seldom-changing cells of the capture (`$02C0` was
  found by stepping 0…6 across the level changes).

`Run` (`src/run.ts`, `FIRST = 2`) is therefore "the game as FCEUX had it after movie frame f", for
every f. `Run.follow()` (laying FCEUX's RAM over this NES's) is not needed. It was tried from frame
4 054 before the timing was found, and the picture froze on level 3: the CPU stays wherever it was,
whatever the RAM says.

## 4. Where things are

| Cell / address | What |
| --- | --- |
| `$02C0` | the level, 0-6 (7 levels); the title uses `07`, `09`, `0A`, `0D` |
| `$0203:$0202` | the camera x (screen : pixel); `$74` the vertical scroll in a section; `$0241` the section |
| `$02A7:$02A6`, `$02A4` | the hero's x on the level and his feet's y on the field (`src/experiments/find-hero.ts`, beside his sprites) |
| `$04CD` | set by the status bar's IRQs (`$D0D0`, `$D081`), cleared by the NMI (`$CB29`); the main loop switches banks only while it is 0 (`$F758`) |
| `$04DF` | the NMI's frame counter (`$CB2C`); `$F6B3` waits for it to change |
| `$0220` | the sprite DMA's handshake: the NMI DMAs page 7 while it is non-zero and positive, `$C89F` waits for 0 |
| `$CA73` / `$FF30` / `$D015` | NMI / reset / IRQ vectors (the last 8 KB bank); the IRQ jumps by `$02C0` through `$D02A` |

## 5. Where a level lies in the cartridge (`src/level.ts`)

Found by following the nametable writes back (`src/vram-origins.ts 400 700`, `src/who-writes.ts`,
`src/who-reads.ts`, `src/dis.ts`, level 1):

- **The column builder.** The NMI copies a buffer `$0421` to the nametable (`$CEE2`, vertical
  increment, two tile columns of 26). `$AE42` (bank at `$A000` = PRG `$0E000`) fills it: for each of
  the 13 block rows (`$0257`) of the screen `($15)`, 16 blocks a row (`$1E` += `$10`), the block's 4
  tiles at `$25` + 4 × block (`$AC9E`): +0/+2 for the left tile column, +1/+3 for the right.
  `$ADCB`/`$AEC5` merge `($13),block` (0-3) into the attribute bytes.
- **The screen.** `$AD78` takes screen `$05` of the list `($2B)`: one word a screen, the CPU address
  of its layout in the 8 KB bank at `$8000`.
- **The header.** `$ACF0` takes the 8-byte entry `$AD38` + 8 × `$02C0` (entry 7 when `$02C1` & $C0
  and `$02C1` & $3F = $0D, the last level's end): the tiles `$25`, the palettes `$13`, a third table
  `$29` (not read yet) and the screen list `$2B`.
- **The banks** (`src/experiments/level-banks.ts`, every level of the run): `$8000` = PRG `$4000` for
  levels 1-2, `$6000` for 3-4, `$8000` for 5-6, `$A000` for 7; `$A000` = PRG `$0E000` throughout.
- **The camera** is `$0203:$0202` (screen : pixel, `$AB31`). `src/experiments/nt-columns.ts 1700 0 7`:
  every nametable column equals a column of the decoded screens 0-6; screen 6's first column is in
  the nametable but the camera stops at 1 280 (`src/experiments/camera-ranges.ts`): level 1 is
  screens 0-5. A level that only scrolls sideways lies screen n at x = 256 n.
- **Sections.** Levels 4, 6 and 7 go down in steps (camera-ranges: the vertical scroll `$74` 0-80,
  0-96, 0-112). At the end of a section the camera stops (its right limit `$89`), goes down while the
  row builder `$B153` draws the rows below (`$B225`: `$74` up to `$04D8`), then `$74` goes back to 0
  and the next section's screens are drawn (`src/experiments/builder-log.ts 15200 16100`). Two
  tables:
  - `$B308` + 2 × level: a list of the level's sections after the first (levels 4, 6, 7: `$B316`,
    `$B322`, `$B334`), each 4 bytes: its first screen (`$025A`), the screen after next (`$025B`), the
    camera's right and left limits in screens (`$89`, `$8A`), read by `$B2CE` with `$0241` the
    section;
  - `$B384`: the section changes, 5 bytes each: the new section's first screen (`$04D9`), the screen
    of rows drawn below while going down (`$04DA`), how far it goes down (`$04D8`: 80, 80 / 80, 96,
    96 / 80, 112), `$02C2`, the first screen of rows (`$05`), read by `$B340`. Their order is the
    levels' (4, 6, 7): the values agree with `$04D8`/`$04D9` in the capture
    (`src/experiments/capture-camera.ts`) on each change.
  A section's screens lie side by side from x = 256 × its left limit, as far down as the changes
  before it went: level 4's second section's first screen (`$8E18`) is the first section's screen 3
  from its row 5 down, then the rows drawn on the way (byte for byte). `level(n).screens` has them
  placed; where two overlap, the later section's wins.
- **Every level starts with two whole screens.** `$A81B` → `$AC40` draws 14 block rows of a layout
  straight to the PPU, row by row (`src/experiments/screen-draws.ts 0 33100`): level 1 the screens
  at `$8A64`/`$8B54`, the trucks 7 and 8, the sewers 0 and 1, the forest `$8978`/`$8A68`, the train
  13 and 14, the cave `$8BFA`/`$8CEA`, the base 0 and 1, into nametables 0 and 1.
- **Levels 2 and 5** (the trucks and the train) are drawn in three bands of their own scroll (lines
  0-95, 96-191, 192-207; block rows 0-5, 6-11, 12: `src/experiments/line-scroll.ts`), their lists
  hold 6-row screens (`$60` apart). `src/experiments/nt-dump.ts 2500 33100 20` keeps the nametables
  every 20th frame; `src/experiments/band-match-dump.ts` matches their columns against the screens.
  - **The train**: the middle band scrolls with the camera (x = camera mod 512) from 1 600 down
    to 0; its cars are screens 4-11 streamed in from the right end leftwards, screen k at x = 256
    (k - 4) (`stream-screens.ts 4`: screen 9's last column at x 1 520 when the camera is at 1 584).
    The sky and the track are rows 0-5 and 12 of the start's screens 13 and 14, never written
    again (the same columns at frames 19 300, 26 000 and 32 000): the map repeats them every 512 px.
  - **The trucks**: the middle band and the road scroll with the camera from 0 to 192 (frames
    2 540-9 300); the sky streams screens 0-3 (6 rows) on its own scroll. At the end the stream
    brings screen 5 into block columns 8-15 of nametable 1 and screen 6 (12 rows, columns 0-8) into
    nametable 0 (`stream-screens.ts 1`, FROM=8000: frames 8 609 and 9 319); then every band
    scrolls with the camera from 192 to 384, one picture (frame 9 600: the sky over x 256-383 is
    screen 3's, over 384-511 screen 5's, 512-655 screen 6's; the trucks screens 7 and 8's rows
    6-11). The map is that last picture, 640 px.
- **Level 7's corridor and the helicopter** (map 7 in `level.ts`). After the last section
  (`$0241` = 3, frame 44 762) `$ACE5` → `$AC40` draws screens 19 and 20 of level 7's list whole,
  and the camera goes left from 1 024 to 0 while the column builder brings in 18, 17, 16
  (`stream-screens.ts 6`, FROM=44700: screen 18's last column at x 748 with the camera at 862):
  screen k at x = 256 (k - 16). The bosses come again along it. From frame 47 761 `$02C1` = `$CD`
  puts the header's entry 7 in force: its tiles `$9450` and palettes `$9644` (read by the column
  copy `$CEE2`, `src/vram-origins.ts 47700 47960`) make screen 16 the helicopter on the roof,
  drawn with the scene's own CHR banks (frame 47 950). Entry 7's screen-list word (`$8D30`) is
  not used as a list there.

`src/render.ts` → `out/levels/<level>.png`, with the background banks on line 100 and the palette of
a frame of the TAS inside the level (`LOOK`).

| level (`$02C0`) | screens | px |
| --- | --- | --- |
| 1 (0) city streets | 0-5 | 1 536 × 208 |
| 3 (2) sewers | 0-7 | 2 048 × 208 |
| 2 (1) the trucks | 7, 8, 3, 5, 6 in bands | 640 × 208 |
| 4 (3) forest | 0-3, 6-9, 12-14 in 3 sections | 2 304 × 368 |
| 5 (4) the train | 4-11 over 13, 14 | 1 856 × 208 |
| 6 (5) cave | 0-4, 7-9, 12-14, 17-20 in 4 sections | 3 072 × 480 |
| 7 (6) the Dragon Ninja's base | 0-3, 6-9, 12-15 in 3 sections | 2 560 × 400 |
| 7, the corridor (map 7) | 16 (the helicopter, entry 7's tiles)-20 | 1 280 × 208 |

## 6. The maps against the game, every 10th frame of the TAS (`src/check.ts 10`)

On every 10th frame, every world tile wholly inside the field (the lines drawn with line 120's
scroll; on the trucks and the train the band that goes with the camera) is looked up in the PPU's
nametable and compared with the decoded one, tile and palette.
The place is the camera (`$0203:$0202`; y the sections' drops + `$74`), searched ±8 px and ± a drop
(the frame is drawn with the scroll the NMI set from the frame before).

| level | frames | something else | only shifted | differ | tiles apart |
| --- | ---: | ---: | ---: | ---: | --- |
| 1 city streets | 224 | 8 | 0 | 20 | 732 of 171 623 |
| 2 the trucks | 806 | 1 | 0 | 1 | 181 of 356 889 |
| 3 sewers | 389 | 0 | 0 | 0 | 0 |
| 4 forest | 466 | 1 | 44 | 0 | 0 |
| 5 the train | 1 391 | 0 | 0 | 0 | 0 |
| 6 cave | 612 | 0 | 11 | 76 | 5 651 of 478 085 |
| 7 the base | 572 | 16 | 105 | 88 | 1 733 of 363 081 |
| 7, the corridor | 348 | 20 | 1 | 42 | 1 209 of 247 328 |

- Level 1: the tiles apart are two columns of 6 tiles set to 0 by `$CC8D` (it runs on `$02C0` = 0
  only): a door the enemies come out of.
- Level 6: row 24 (the floor's last row) by `$D9F3` and the column builder over it; not explained yet.
- Level 2: frame 3 664, where the sky's scroll happened to equal the camera's and the streamed
  skyline was taken into the field.
- Level 7: tiles by `$CCE3` (like level 1's doors), palettes of the bottom row (the attribute byte
  is shared with the status bar's rows).
- The corridor: 28 tiles of screen 20 blanked by `$CCE3` while the camera waits at 1 024 (frames
  44 924-45 174, back when the columns are built again); the helicopter's scene by `$D9F3`; the
  20 frames are the helicopter going up out of the field.
- "Only shifted" by -3, -3: frames of a shaking screen.

## 7. The sound: music and effects apart (`src/take-pack.ts`, `src/experiments/sound-owners.ts`)

- **The driver** is PRG bank 0, put at `$8000` by `$D2F9`-`$D30A` and called at `$8006` (→ `$81B7`)
  once a frame (`src/experiments/apu-callers.ts 0 48400`: every `$4000-$4013` write comes from it).
  `$0601` asks for a song, `$0602` for an effect (`$82A0`). `$060B` is the song's channels and
  `$060A` the effect's, a bit a channel (`$81B3`, X: $08 >> channel).
- **The loop** `$81BD`-`$824E` steps channels 3…0 (`$060C`): a channel the effect holds is stepped
  by `$84B7` (from `$8215`), the others by the song (`$8273`, `$85D0`). `$833A` starts an effect
  (its channels from `$8AFE` + 2 × the effect), first giving the old effect's channels back to the
  song (`$83C4` → `$88D8`); `$88D8` puts a channel back to the song's sound. `$89D6` (entry `$8009`,
  called by the main code at `$D38C`) plays a voice sample by writing `$4011` itself.
- **A write's owner** is the code that writes it: the effect's for `$8215`'s step, `$833A`'s start and
  the samples; the song's for the rest, and for `$88D8`; both's for the sweep reset of the two pulses
  at an effect's start (`$837C`-`$8381`) and the driver's start (`$8014`). Checked against the
  masks over the whole run (`sound-owners.ts`): no effect write goes to a channel `$060A` does not
  hold, no song write to one it holds but `$88D8`'s. The run: 188 835 music writes, 40 407 effects'
  (pulse 1 3 919, pulse 2 1 042, noise 21 783, the samples 15 360; the triangle is the song's
  alone), 1 802 both's.

## 8. What the levels send (`src/objects.ts`, `src/experiments/spawns.ts`)

- **The slots**: 9 of 21 bytes from `$0326` (the loops `$8621`/`$8662`: X += $15, 9 times). `+0`
  the item it carries | flags, `+1` the kind | $80 (on), `+2/+3` y (the screen's), `+4/+5` x (the
  level's), `+$0D` the group. The hero has none (`$02A2`-`$02BF`: x `$02A6/$02A7`, feet `$02A4`).
  The level's header table `$29` (§5) is not about objects: it is each block's floor type, read by
  `$BBD8` (0 none, 1 and 2 floors).
- **The spawner** `$867F` (PRG bank $10000 at $8000): the first free slot takes the 4 bytes at
  `$77-$7A` — the kind | $80 (`$8704`), the item (`+0`), the side: x = camera - $38 or camera + 256 +
  $38 (byte 2 bit 2, `$869E`-`$86C6`), y = `$02CC` or `$02CD` (bit 4), or a place of its own
  (bit 5, `$886C`). src/objects.ts has the bytes field by field.
- **The script**: `$8BF1` + 2 × level points at the hero's x each entry waits for, `$8D31` + 2 × level
  at the entries. `$7B` is the next; when the hero passes its x (`$834B`; going left on the train
  and from entry $20 of level 7, `$835E`) it is sent, again until byte 3 of them are out (`$7D`).
  `$89DA` ends it at the boss. 153 entries in all (15, 7, 15, 26, 24, 28, 38).
- **Two streams** run beside it on their timers `$80`/`$81`: the 8 entries at `$8FA3` and at
  `$8FC3`, round and round (`$84B6`, `$8515`): blue and grey ninjas.
- **Checked over the run** (`spawns.ts`: every call of `$867F` with its caller and the entry's
  number): 303 objects — 112 of the script, 118 of the first stream, 73 of the second — and 298 are
  the decoded entry byte for byte; the 5 others are level 7's with bit 4 of byte 2 (the lane) cleared
  by the game before the call. The run takes 99 of the 153 entries: level 1's 3-10 never come
  (`$8B08` puts `$7B` on 11 at frame 1 006; why, not read yet), and others are passed by.
- **The game's own code makes the rest** (`src/experiments/kind-writers.ts`): stars `$16` (`$8439`),
  caltrops `$17` four at a time (`$8521`), the cave's shards `$18` (`$88D9`), the items (§9), the
  bosses' fire `$26`, chains `$2E` and the green ninja's leaps `$30`.

## 9. The items (`src/items.ts` → `out/levels/items.json`, the page's layer)

- **Who leaves them**: an enemy whose entry's byte 0 & 7 is n (1-4): when it falls `$8700` (bank
  $12000) makes its slot item n where it lay, kind `$87BD` + 2 (n - 1) (`$873E`): 1 `$1B`, 2 `$1C`,
  3 `$1A`, 4 `$19`. The carriers are red ninjas (`$08`, `$09`, `$0A`) and one of the corridor's
  doors (`$1E`). 26 entries carry one; in the run 10 are dropped.
- **What they give** (`$87A6`, bank $1A000, after the touch `$9136`-`$915B` puts n into `$02A3`
  bits 1-3; `src/experiments/new-code.ts`, `ram-readers.ts`): n = 1 or 2 the weapon (`$02A2` = n),
  3 energy + 5 up to 10 (`$02AB`: 6 → 10 at frame 3 462), 4 time + 5 (`$0204`). Named by the
  pictures: 1 the nunchaku, 2 the knife, 3 a can, 4 a clock.
- **The run** takes 6 of the 10 (the can at 3 452, the knife at 5 659, the nunchaku at 8 464 on the
  trucks; the nunchaku, the can and the clock on the train) and leaves 4.
- **Their place**: the field's top-left on the map at the drop (take.bin.gz) + the slot's x less the
  camera, and its y, with the kind's picture's offset from the slot (src/objects-table.ts). On the
  page: the switch "items", each from the frame it falls to the frame it is taken while the run
  plays, numbered in the order taken (a dashed ring: left).

## 10. The objects table (`src/objects-table.ts` → `out/levels/kinds.json`, `kinds/`)

- **The pictures are the drawers' own**: the sprite loops `$FDB8`/`$FDEB`/`$FE1C` (forward or back:
  the flicker) call `$A000` (bank $0C) with X the slot, the hero's is `$8003` (bank $0D, `$FD8F`);
  a sprite of the page `$0700` (`$4014` = 7 at `$CA8A`) belongs to whoever last wrote its tile.
- 45 kinds drawn over the run, named off the pictures: the hero; 13 bosses (`$20` the
  fire-breathing strongman of level 1, `$21` the claw ninja, `$22` the green ninja, `$27` the
  armoured giant, `$28` the chain fighter, `$29` level 6's, `$23` the giant in teal, and level 7's
  line `$23`, `$2B`, `$24`, `$25`, `$2C`, `$2D`, ending with `$2A` the Dragon Ninja on the
  helicopter); 20 enemies; 6 shots; the 4 items; the pillar of fire `$0B`; the corridor's steel
  doors `$1D`-`$1F`. Not drawn: `$06` (level 1's entries 3-8, never sent in the run) and `$2D`
  (never wholly on the field). Not checked by the user yet.

## 11. Hacks (`src/experiments/gg-try.ts` SETS → `src/cheats.ts` → `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)

- **The cells** (`src/experiments/counters.ts`, `cell-history.ts` over the capture): `$02AB` the
  energy, 0-10; `$02AD` the blow being taken; `$02BE` the lives (3 at the start, one more with each
  level: 3 → 9 in the run; the bar's P is one less); `$02BF` the continues (3); `$0204` the time
  (`$FB22` by level: 40 60 50 70 70 70 80; `$FB61` takes one off every fifth tick of `$04CE`, 315
  frames); `$02A2` the weapon (0 fists, 1 the nunchaku, 2 the knife); `$0109` the level a new game
  starts on (`$C902 LDA $0109 / STA $02C0`).
- **A blow on the Dude** (`$810B`, bank `$1A000` at `$8000` — `src/who-writes.ts` 1530 1545 02ab):
  `LDA $02AB / BEQ $8118 / SEC / SBC $02AD / BPL / LDA #0` then `STA $02AB`. Immortal: the `BEQ` at
  `$810E` a `BNE`, the energy stored back as it was. Left standing on level 1 from frame 1 500 (no
  pads): the game's Dude loses 10 → 0 by 1 768 and his lives 3 → 0 by 3 600; with the code 10 all
  the way (the blows still knock him back).
- **Lives** (`$C578`): `DEC $02BE / BNE` (a life lost, more left: back with 10); at 0 a continue
  (`DEC $02BF`, the lives `$010A` = 3 again) or, none left, the game's end. `DEC` → `LDA`: lives 3
  all the way over the same 2 400 frames.
- **Time** (`$FB61`): `DEC $0204` → `LDA`: 37 for 2 400 frames (the game's runs down to 29);
  `$C5E5` kills the Dude when it goes below 0.
- **An object's health** is its slot's +9 (`$032F,X`; `src/experiments/slot-fields.ts`: level 4's
  armoured giant 30 → 0 in blows of 2-3, the Dragon Ninja 20 → 2). `$DCB8` (the fixed bank) takes a
  blow's strength `$0330,X` off it and stores 0 when the rest is 0 or less (`BEQ $DCC3`), else the
  rest (`BCS $DCC9`): that `BCS` to the next line (`$DCC2` 06 → 00) leaves 0 always. Level 4's boss
  (`src/experiments/kill-try.ts` 18070): health 0 at the first blow (18 086), gone at 18 715, level 5
  begun at 18 716 (the run's at 19 140).
- **Start on a level**: `$C902 LDA $0109` → `LDA $FFxx`, a byte of the fixed last bank that is n
  (`$FF4E` 1, `$FF65` 2, `$FF62` 3, `$FF92` 4, `$FF96` 5, `$FF84` 6): two codes, `$C903` and
  `$C904`. `src/experiments/start-try.ts` n: from the power-on with the run's own title and Start,
  `$02C0` = n at frame 284 and the level's own time; each level's first screen is right (stills in
  `src/hacks.ts`).
- **The weapon** is read in six places (`$8268`, `$82AC` in bank `$1A000`; `$F94F`, `$F99B`,
  `$FAAE`, `$FADA`): held at `$02A2` (FCEUX's own cheat), not a Genie. Held at 1 or 2 from level 1's
  first screen, A swings the nunchaku or stabs with the knife, as when picked up.
- **The compares** (`src/experiments/compare-banks.ts`, every 64th instruction of the whole run):
  `$810E:F0` bank 13 alone, `$C578:CE`, `$C903:09`, `$C904:01`, `$DCC2:06` bank 14 alone (`$C904`'s
  01 is also in banks 3, 13, 15, never at `$C000`), `$FB61:CE` bank 15 alone.
- **The buttons**: A strikes, B jumps (the TAS strikes with A; B taps make the Dude jump-kick).
- **The clips** (`src/hacks.ts` → `out/hacks`, not kept in git): immortal and lives from 1 500
  standing still, the time at the run's own 1 309 tick, the weapons at level 1's start (380) with A
  every 16 frames, one blow on level 4's boss (18 070), and a still of each level's start. Not
  checked by the user yet.
