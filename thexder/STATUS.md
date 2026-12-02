# Thexder (Japan) — what is known, and the experiment behind each claim

Cartridge: `Thexder (Japan)`, Square 1985-12-19 (Game Arts' game, ported by Bits Laboratory),
mapper 0 (NROM-256), 32 KB PRG at `$8000-$FFFF`, 8 KB CHR, horizontal mirroring; read in place
from `~/roms/dendy/nes` (`src/rom.ts`, `THEXDER_ROM=` to change it; never copied here).

## 1. The cartridge, and why the run is our own

- Our copy: whole-file SHA-1 `705db0064f96f3b3ccdfe498b0c5a0b1fe5a8e2a`, MD5
  `6e5c326003c5785db6894d0e3e8c5538`; PRG+CHR SHA-1 `af3def42d08b60b50adc490d87ba8c6324b1eeca`.
  The header is NES 2.0 (byte 7 = `$08`).
- Vectors (PRG `$7FFA`): NMI `$8729`, RESET `$93E3`, IRQ `$87D2`.
- **No TAS of the NES game exists** (searched 2026-12-02): TASVideos has no NES Thexder movie,
  published or submitted; its only Thexder movie is shevek's MSX run (rejected, 2016), another
  game with other levels. So the run over the maps is our own, found by a search on this NES with
  the game itself as the physics (`src/route.ts`, §5), written as an FCEUX movie
  (`fceux/route.fm2`, `src/fm2.ts`) so FCEUX can play it as it would a TAS.

## 2. The levels in the cartridge (`src/level.ts`)

- **Five maps**, `$72` = 0-4. Each is 256 columns × 60 rows of 2-bit cells; a column is 15 bytes,
  four cells a byte from the top bit pair down. The maps lie at `$B4C0`, `$C3C0`, `$D2C0`, `$E1C0`,
  `$F0C0` (`$F00` apart, the table at `$822C`); `$8173` makes a column's pointer as
  column × 15 + base, and `$8180-$81E3` unpacks it into `$00-$3B`, a cell's tile through `$77-$7A`.
- **A cell is one 8×8 background tile.** 0 is empty (`$94`, set at `$9E82`); 1-3 are the level's
  look: `$74` (the level number, 1 on) mod 9 picks three bytes of the table at `$9E96` (`$9E73`). So
  the same map comes back in other bricks.
- **The order** (`$85D9`): when a level is left, `$74` + 1 and `$72` + 1; after map 4 back to map 0
  with `$73` + 1 (up to 7, then held at 5). `$74` = 99 with `$E2` = `$45` jumps to `$A856`
  instead (not yet looked at). At power-on `$72`/`$73` come from `$E3`/`$E4` (`$940F`).
- **Start and exit.** The game starts at column `$3D` = 0, row `$3C` = `$0E` with the jet flying in
  ($945B-$945F); left alone it flies on and lands as the robot near column `$33`.
  The exit is the test at `$809B`: column ≥ `$FD` on row `$0E` sets `$75` = `$FF`; the main loop
  ($9492) then flies on: at column `$50` of the old map the next map is taken and the column set to
  `$D0` (`$85C4-$85F8`), and the flight goes on round the map's edge into its first columns. So a
  level is its map crossed from the left edge to the right one.
- The robot is drawn in the background too: `$3E` tiles (6: the robot, 2×3; 4: the jet, 2×2) at
  the addresses in `$61-$6C`, written by `$82E1`/`$833F` as tiles `$40-$45` (the old place blanked
  with `$94`). `$3D,$3C` is its top-left cell.

## 3. The maps checked against the game (`src/check.ts`)

Horizontal mirroring: `$2000` above `$2800` is the map's whole height (60 rows), and their 32
columns a ring the game writes one map column into as the robot moves (`$84A3`). `check.ts` compares
every nametable tile of every frame with the decoded map (the map column ≡ the nametable column
mod 32 nearest the robot), leaving out the robot's six tiles.

- The explore movie (Start, then right + B), frames 560-1400: 841 frames, 1 609 675 tiles, 890
  differ — 449 are the column 16 ahead of the robot, not yet rewritten (the ring holds 32 columns,
  the game rewrites the one it is about to need), 441 are the robot's own transformation tiles
  (`< $90`). None is a map cell drawn otherwise.
- The palette in play is `0F 12 16 31` in all four background palettes, and the attribute bytes are
  all the same: one set of colours for every map (`src/experiments/look.ts`).

## 4. Controls, as the game reads them (`src/experiments/jet-try*.ts`, `src/experiments/gate-try.ts`)

- The pad is read at `$97D6` into `$9E` (A bit 0 … right bit 7, the NES order; a Famicom
  expansion pad's bit 1 counts too). `$A51A`: **A fires** (`$A52C`, a shot into a free slot of
  `$BA`+6n while A is held — a tap fires nothing), **B is the shield** (`$A82C`; with it held the
  robot loses no energy to the enemies, and the energy it costs comes back as enemies are shot).
- Right/left walk; up jumps (`$3C` up 7 cells and back). Holding a way the robot cannot go keeps it
  hanging in the air: it falls only with the pad let go.
- Down held makes the jet (`$3E` = 4, drawn 2×2) after 6 frames; it flies the way it is held while
  a part up is held, does not fly down (it lands, `$3E` = 6 again) and does not fly straight up.
- The gates in the gaps of walls (sprites `$30-$37`, animated) are shot down: A held against one,
  it is gone after ~130 frames (level 1's, column `$75`, row `$1C`).
- Energy `$D8/$D9` (200 at the start, `$9417`); at 0 the music stops (`$94E1` → `$8800`) and the
  robot explodes (`$92F7`). Its ceiling is `$DA/$DB` (who-writes over our run, frames 300-10600):
  - an enemy shot down adds the high nibble of its `$A088` entry ÷ 8 to the ceiling (`$A7BA`,
    held at 999 by `$A7C4`), its low nibble's `$A140` value to the score `$D4/$D5`;
  - **the shield is a refill** (`$A82C`, B with `$CE` = 0 and the ceiling ≥ 50): the ceiling goes
    down 30, the energy is set to the new ceiling, and the shield holds for `$CE` = `$27` frames;
  - `$9D71` takes 6 off the ceiling and sets the energy to it;
  - a touch without the shield takes 7 (`src/experiments`-style probe `runs/shield-cost.ts`: B
    held, one drop of 30 at the first touch, then none; nothing held, 7 a touch, every few frames).
- **A glitch of the game's own**: `$A63F` copies a shot's 6 bytes `$B4-$B9` to `$BA` + `$CC`×6;
  with `$CC` = 5 that is `$D8-$DD` — the energy and its ceiling. Our run hit it on frame 4325
  (level 2, the jet at column `$51`): the energy went from 3 to `$203` = 515.
- The main loop (`$9480-$94D3`) runs from the jet's flight in: the game is under the pad from
  movie frame ~327 (`$9496` reached), the jet at column 0, row `$0E`.

## 5. Our run (`src/route.ts` → `fceux/route.fm2`)

- A distance field from the exit (2×2 body, eight ways) steers the robot and the jet frame by
  frame, 24 frames at a time tried with B (the shield, §4) held and without, the one kept that
  ends nearer with more energy (score: steps × 10 − energy × `EW`, 2; 6 from level 3 on). Where
  it stops getting nearer for 48 frames, every pair of held pads (12 kinds, 16-64 frames each) is
  tried from the nearest point and the best kept; where all die, it goes back to an earlier mark,
  one further for each dead end in a row (the steering from a mark is the same every time). A is
  held all the way.
- The energy carries over from level to level, so a level can be lost before it starts: the
  first search (energy × 0.5) reached level 4 with 71 and died there in 260 frames; level 3 was
  searched again with `EW=6` (`RESUME=1` goes on from the movie's end).
- **Levels 1-3 honest, 4-5 with infinite energy (2026-12-02).** Without a cheat the search left
  level 1 on frame 2498, level 2 on 5498, level 3 on 9743 (`EW=6 CW=6`, the ceiling weighed too),
  and got no further: on level 4, with 143 (first try), then 220, every way died about half way
  (nearest 323 steps of ~620; a ledge at column `$2C`, row `$12` the map does not show, and the
  enemies there take the energy). The user (2026-12-02): «если дать себе бессмертие?» — «делай».
  So from movie frame 10325 (level 4 under control) the energy `$D8/$D9` is set to 200 at the
  start of every frame, line 240 (`src/run.ts` `HOLD`, cheats.json "energy"); a touch still takes
  7 within the frame, the shield's refill and `$9D71` still set it lower (17 at the least, the
  ceiling down to 54), but it never reaches 0. With it the search left level 4 on frame 15446
  (490 s) and level 5 on 20392 (758 s). `fceux/route.fm2` (20 395 rows) ends two frames after
  that exit, the robot at the strip's right edge; a fresh run from power-on (`src/experiments/verify-hold.ts`)
  leaves level 5 on the same frame. **In FCEUX the movie needs `fceux/route-cheat.lua`** (the same
  write in `emu.registerbefore`, which starts where our line-240 hook does); not yet played there.
  The run's slider says it: map 4's mark reads "Map 4 · ∞ energy" (`run-marks.json` `cheat`).
- **The maps page shows the five maps glued** (`src/strip.ts` → `out/levels/all.png`, 14 336 ×
  480; the user, 2026-12-02, after «странные переходы между уровнями»: «может есть смысл склеить
  все карты?»). Every map's edges are wall but rows `$0E-$0F`, its exit on the right and its way
  in on the left (`src/experiments/edges.ts`), so map n's exit meets map n+1's way in: the game is one tunnel.
  Between two maps the strip has the flight the game makes, dimmed: the old map's columns 0-`$4F`,
  then the new map's `$D0-$FF` (STATUS §2), 1024 px. `src/take-pack.ts` puts each frame on the strip
  where its map's x, unwrapped, lies nearest the last frame's: our run is one way from x 8 to
  14 328 (map 5's exit), the game's frame matching the strip through every flight (checked on the
  page, frames 2400-3100 and 15500-16100). Before, each map was a page level and the flight jumped across it.
- The workshop's clip of the music video (`scripts/thexder-takes.ts`) is this run's frames
  152-3500: level 1 and the start of level 2.
- The pads are chosen in `Run`'s line-240 hook, where the movie's rows are read, and the states
  saved with the movie so far, so the movie written plays back the same:
  `src/experiments/route-check.ts` (a fresh run from power-on) leaves level 1 on the same frame the
  search did (2 604-2 610).
