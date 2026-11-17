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
| `$04CD` | set by the status bar's IRQs (`$D0D0`, `$D081`), cleared by the NMI (`$CB29`); the main loop switches banks only while it is 0 (`$F758`) |
| `$04DF` | the NMI's frame counter (`$CB2C`); `$F6B3` waits for it to change |
| `$0220` | the sprite DMA's handshake: the NMI DMAs page 7 while it is non-zero and positive, `$C89F` waits for 0 |
| `$CA73` / `$FF30` / `$D015` | NMI / reset / IRQ vectors (the last 8 KB bank); the IRQ jumps by `$02C0` through `$D02A` |
