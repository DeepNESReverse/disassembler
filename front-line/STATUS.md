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

## 4. The field — one round, 16 pages of 30 rows, 64 columns (`src/level.ts`)

A round is one field, built a row at a time as it scrolls up. `src/vram-origins.ts 1000 1300`: the
nametable rows are written by the NMI at `$EA09` from a 32-tile buffer at `$020C` (address in
`$0201/$0202`), filled at `$E72E` from a 64-tile row at `$022C`; that row is built by `$E6D5`:

- `$E713` fills it with tile `$6A`, the bare ground;
- `$F19F` lays the stamps of page `$16` over it. The page pointers are at `$F1F9` (16 words). A
  page is a run of 8-byte records, each starting with `$00` (a record starting otherwise ends it):
  +1 how many times the pattern is laid, +2 its height, +3 its width, +4 its top row, +5 its left
  column (0-63), +6/+7 the pattern (rows of +3 tiles). Each lay goes +2 rows lower than the one
  before (`$F1DA`). Row mode (`$E926`) copies the pattern row `$1A - top` to `$022C + left` when
  `top <= $1A < top + height`; column mode (`$E8FF`) does the same down a column, for a sideways
  scroll the run never makes.
- The row number `$1A` carries the nametable: odd pages are drawn into `$2000` (rows 0-29), even
  ones into `$2800` (rows `$20-$3D`), and their stamps' top rows say so.
- The window: `$E71E` copies 32 of the 64 tiles, from column `$17`, to nametable column `$17 - 16`
  on (mod 32). `$17` = 17 and the fine x `$14` = 8 on every frame of the run: the screen shows field
  columns 17-48. `$E680/$E6A4` would scroll sideways (with `$E740`/`$E815` drawing columns) when the
  soldier walks to an edge; the TAS never does.
- The attributes (`$E774`): the page's pointer at `$FD5A`, 8 rows of 16 bytes, each byte a 32 × 32
  square of the 64-column field. The pointers ($04D0, $05B0, $0590, $0550, $0660, $0630) are into
  RAM: `$FD33` copies CHR `$0A00-$0CAF` to `$0450-$06FF` as a round starts, so the attributes are
  CHR bytes, a strip of 16-byte rows that the pages take overlapping windows of. Off a 4-column
  boundary (the run's `$17` = 17) the window's first byte mixes two (`$E7D7`): the right halves
  from its own byte, the left from the byte 8 on.
- The palette: 16 bytes at `$E8EF`, the same on every frame of play (`src/experiments/palettes.ts`);
  the background tiles from the pattern table at `$1000` (PPUCTRL `$B0/$B2`).

`src/check-rows.ts`: every row the game built over the run (444, each page row once) is
`fieldRow(page, row)` tile for tile, and every attribute row it built (119, all with the window off
a 4-column boundary, mixed as the game mixes) is the decoder's.

`src/render.ts` → `out/levels/field.png` (512 × 3 840) and `field.json`. From the bottom: the woods
road (pages 0-3), the meadow with the thickets (4-6), the field of shell holes and the river with
its two bridges (7-10), the brick walls and the fort at the top (11-15).

## 5. The field against every frame of the run (`src/check.ts`)

On every frame from 400 (play) to 9 554, at two points near each tile's corners on every line, the
tile and the palette the PPU drew from (its nametable at the line's plane position) against the
field at the same place: **34 056 600 points on 9 155 frames, none differs**, tiles or palettes.
A line's field y is the first of its class mod 480 at or below the row the game built last (`$18`
of page `$16`), nametable column n is field column `(n + 16 − $17) mod 32 + $17`.

## 6. The maps page with the run (`src/take-pack.ts`, `src/play/`)

`src/take-pack.ts` packs the run from this NES's replay (§3): per frame where the frame lies on the
field (check.ts's place, §5), PPUCTRL/PPUMASK, the scroll, the sprite memory, the palette and the two
nametables (taken at line 140, before the NMI writes the next row), and the sound chip's writes with
their owner. The sound driver has two streams of register writes: A, started by `$FD7A` (id in A,
pointer `$EE/$EF`) and stepped by `$FDC8` (`$4000,X` at `$FDED`, waiting each step for pulse 1's
length counter, `$4015` bit 0), and B, `$FD9C` / `$FE00` (`$F1/$F2`, pulse 2's); ids 0 (Take the
Field) and 10 (White Flag) are the tunes, the others effects. 9 548 of 9 554 frames are on the field
(from frame 5: the run presses Start at power-on). Out: `out/levels/take.bin.gz` (0.44 MB) and
`tas.json`, the soldier's way — his sprites' top-left is `$26`, `$27` + 1
(`src/experiments/hero-cells.ts`), the point their middle.

`src/play/server.ts` (port 4388, launch.json `maps-front-line`) serves the shared maps page
(`libs/maps-run`) with `src/play/player.js`: the field as one map (`out/levels/field.png`), the
game's frame drawn as the PPU draws it and laid at its place, the run's music and effects. Looked at
by eye on the woods road and at the fort: the frame's edges run on into the map.

The map shows all 64 columns; the run's screen only ever shows 17-48 (§4). A player walking to an
edge scrolls the window sideways (`$E680/$E6A4`), so the parts beyond are not all out of sight:
what a player can see there is not worked out yet.
