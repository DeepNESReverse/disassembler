# Front Line (Japan) — what is known, and the experiment behind each claim

Cartridge: `Front Line (Japan)`, Taito 1985, mapper 0 (NROM), 16 KB PRG (seen at `$8000` and again
at `$C000`), 8 KB CHR, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `FRONT_LINE_ROM=` to
change it; never copied here). The speedrun is 0xwas's TAS, TASVideos publication 2127M (02:38.97,
FCEUX 2.1.0a, Vault): `fceux/0xwas-front-line.fm2`, 9 554 frames, goal "baseline" — the first fort
taken. Two pads are declared; pad 2 is never pressed. It is used only for where a player goes.

## 1. The cartridge is the TAS's

- The movie lists its ROM as `Front Line (J)`, `romChecksum` base64 `Voj7lXcNrg+yAG4ysYJTqw==` =
  MD5 `5688fb95770dae0fb2006e32b18253ab`. FCEUX sums the PRG and CHR only, and that is the MD5 of
  everything past the header of our copy: the same cartridge. (TASVideos's game page lists
  `Front Line (Japan).nes` with whole-file MD5 `AB4E56CD…`: another header on the same PRG+CHR.)
- Our copy: whole-file SHA-1 `9ad355bf1400cdfe2466669c9de2329237ddc96c`, MD5
  `4b9df6b06750d6eb4f6e2c4bb628ba63`; PRG+CHR SHA-1 `f42b719d99dff23951a912f8483f20e757fe4883`.
  Its header is NES 2.0 (byte 7 = `$08`), mapper 0; FCEUX played the movie from it as it is (NROM
  has no submapper to get wrong), so no iNES 1 copy was written.
- Vectors: RESET `$C000` → `$C006`, NMI `$C003` → `$C37A`, IRQ `$C000`.

## 2. The capture — FCEUX, unattended

`capture.sh` on FCEUX 2.6.6 (2026-11-27): 9 554 frames, 46 lagged (frames 1-3 and 6-12 at power-on,
the rest through the run), 11 MB, gitignored. The movie synced in FCEUX: its last `f` frame is
9 554, and the run goes as the TAS's notes say — the woods, the open field, the river bridge, the
tanks, and the last shots at the fort (the stills below). The movie ends before the fort gives in:
played on with nothing pressed, the commander comes out with the white flag (the driver's song 10,
from `$D794`, on frame 9 620 — the workshop's `scripts/front-line-takes.ts`).

Two more captures, up to the frames they were needed for (STATUS §3): `fceux/timing/`
(`CAPTURE_TIMING=1`, to 7 605) and `fceux/trace/` (`CAPTURE_TRACE=7444:7445`).

## 3. The TAS plays on the headless NES in step with FCEUX

**Result.** `src/sync.ts --off 0 --at240` (RAM `$0010-$07FF` but the stack and the sprite page, as
each FCEUX frame ends, line 240 here): **36 of 9 552 frames differ, one cell each, and the next frame
is the same again** — `$11` (11 frames), `$12` (8), `$DC` (5), `$D4` (4), `$D0` (3), `$28`, `$7B`,
`$88`, `$DD`, `$0339` (one each). `$11/$12` are the main loop's current object (its pointer into
the object records, `$DB6D LDY $11`), so these are the two frame ends falling an instruction apart
inside the object loop, as TMNT III's `$43/$44` (its STATUS §3). It never parts.

How:
- **The game runs in its main loop, not in the NMI.** The NMI (`$C37A`) does the picture, the sprite
  DMA, the scroll and the sound; the main loop walks the objects over and over, as fast as the CPU
  goes (the TAS's notes: lag makes the screen scroll slow). How far it gets each frame hangs on every
  cycle, so SMB's plain machine parted on frame 3 and for good by frame 109 (object y off by one).
  TMNT III's `src/machine.ts` (FCEUX's power-on, its dot clock, its `$2002`, the 512-cycle DMA)
  brought it to frame 7 444 with one-cell frames only.
- **The pad is read in the main loop** (`$EF12`: strobe `$4016`, eight bits of both pads), at any
  line. On movie frame 7 444 it read it at line 240 — where FCEUX's frame 7 445 has already started,
  with its pads: B, held that one frame (`src/experiments/pad-reads.ts`; `fceux/trace/` and
  `src/experiments/trace-compare.ts`: FCEUX went on to `$DB83`, this NES to `$DBAB`, the `BEQ` after
  `JSR $EF01 / AND #$40`). The pads now change at line 240 (`Machine.atFrameStart`, used by `Run`
  and `sync.ts`), not at 241 with the vblank.
- `src/experiments/frame-ends.ts` (against `fceux/timing/`): to frame 7 444 the instruction FCEUX's
  frame ends at is this NES's, at the same cycle (FCEUX's count + 27 280 here).

`Run` (`src/run.ts`, `FIRST = 0`): `new Run(); run.to(f)` is the game as FCEUX had it after movie
frame f. `src/experiments/stills.ts 2000 5000 7200 9000 9554` (`runs/stills/`): the woods, the open
field with its holes, the river bridge, the tanks among the brick walls, and the fort.
