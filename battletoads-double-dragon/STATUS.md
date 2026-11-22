# Battletoads & Double Dragon (USA) — what is known, and the experiment behind each claim

Cartridge: `Battletoads-Double Dragon (USA)`, mapper 7 (AxROM), 256 KB PRG, 8 KB CHR-RAM, read in place
from `~/roms/dendy/nes` (`src/rom.ts`, `BTDD_ROM=` to change it; never copied here). The speedrun is
Lobsterzelda and feos's two-player TAS, TASVideos publication 4323M ("2 Players", 16:27.557, FCEUX
2.2.3, 59 351 frames, 126 405 rerecords; it obsoletes feos's 1810M): the whole game, levels 1-7, the
Dark Queen beaten. It is used only for where a player goes.

The workshop's Battletoads (USA) is the same studio's (Rare) and its engine is taken apart in the
workshop (`rom_disassembly.asm`, `docs/en/RAM_MAP.md`); the music driver of this cartridge was found
there to be Battletoads' in a later build (`docs/en/BTDD_MUSIC.md`). Both are leads only: every claim
below is proved on this cartridge.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: 262 160 bytes, SHA-1 `0218a66c6ee9887ec9115213a2f5b64055d79599`, MD5
  `1acb08be36de509b4a0d2337fd0de56d`; a NES 2.0 header `4E 45 53 1A 10 00 70 08 20 00 00 07 00 00 00 01`:
  mapper 7 submapper 2 (AxROM), 16 × 16 KB PRG, no CHR-ROM, 8 KB CHR-RAM (byte 11 = 7: 64 << 7), default
  expansion device 1 = standard pads. The mirroring bit is 0; AxROM picks the one-screen page itself.
- PRG+CHR (past the header): SHA-1 `a14563325b0f33c358142e7363d31614722fddb1`, MD5
  `728a4c80306dd3debb8ba90868376255`.
- AxROM switches the whole 32 KB at `$8000`: eight banks. Every bank ends with the same reset vector
  `$FFF2`; the NMI is `$FDE0` in bank 0 and `$FF98` in banks 1-7.
- TASVideos lists the ROM as `Battletoads & Double Dragon - The Ultimate Team (U) [!]`, SHA-1
  `61832d0f955cff169ff059bd557be4f522b15b7c`, MD5 `35933222cf8658f7c6679fc7de630aaa`. The movie's
  `romChecksum` (`base64:copMgDBt0967i6kIaDdiVQ==`, the MD5 FCEUX took of the PRG+CHR it ran) is
  `728a4c80306dd3debb8ba90868376255`: ours.
- FCEUX gets a copy with a plain iNES 1 header (`4E 45 53 1A 10 00 70 00` and zeros), written outside
  every repo as `~/roms/tas/Battletoads-Double Dragon (USA) (iNES).nes`. Its SHA-1 and MD5 are exactly
  TASVideos' (above): the `[!]` dump is this file.

### The movie

`fceux/lobsterzelda-feos-battletoads-double-dragon.fm2` (the zip's
`lobsterzelda,feos-battletoadsanddoubledragonut-nes-2p.fm2`, FM2 version 3, `emuVersion 22020`,
`NewPPU 0`, `fourscore 0`, ports 0 and 1 pads), 59 351 frames, no reset or power command after the
start. Both pads play: pad 2 is pressed on 31 185 rows.

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 59 351 frames in about two
minutes; the last `f` line is 59 351, 5 560 frames lagged. The capture is 119 MB
(`fceux/movie_capture.play.txt`, gitignored).

- **The area cell is `$0015`** (`src/experiments/capture-areas.ts`, found among the cells that change
  seldom, `src/experiments/capture-rare-cells.ts`): 0 between levels, 1-`$0E` in play. Over the run:

  | movie frames | `$0015` | what the stills show (`src/experiments/run-stills.ts`, `runs/stills/`) |
  | --- | --- | --- |
  | 814-7 297 | 4, 5 (5 462) | level 1: the hull of a spaceship, the level card "LEV 1" |
  | 7 348-19 180 | 8, 9 (9 338), `$0A` (12 334) | level 2: corridors, grey, then red and magenta |
  | 19 232-35 689 | 1, 2 (23 820), 3 (29 479) | level 3: pink diamond walls, a climb up a shaft |
  | 35 741-42 804 | 6, 7 (40 483) | level 4: a flight in space beside a big ship |
  | 42 857-53 270 | `$0B`, `$0C` (47 839) | level 5: a blue cylinder, the card "LEVEL 5-1" |
  | 53 323-56 909 | `$0D` | level 6: red brick, the card "LEVEL 6-1" |
  | 56 962-59 351 | `$0E` | level 7: orange and purple, the Dark Queen at the end |

  So the area numbers are not in the game's order: level 3's areas are 1-3. `$0010` steps with the
  game's mode (3 on the title, 0/1/5 around a level's start).
- The movie's last frames are the Dark Queen's fight (stills 59 000, 59 350).

## 3. The run in step on the headless NES (`src/run.ts`, `src/sync.ts`, `src/machine.ts`)

TMNT II's `src/machine.ts` (TMNT III's FCEUX power-on, dot clock, DMC stalls, the second pad) was the
start; four more things of FCEUX's had to be made here, each found with a trace of FCEUX's own
instructions (`CAPTURE_TRACE`, `src/experiments/trace-compare.ts`) beside this NES's.

- **The main loop spins a random number until the NMI** (`$8600`-`$8637`, bank 0: `$2C-$2F`,
  `src/dis.ts 5f0:85f0:50`), so every cycle shows. With FCEUX's boot trace (frames 1-8) every
  instruction agrees, here − FCEUX 27 280 cycles from the reset on, as on TMNT II and III.
- **Sprite 0.** The game waits for the sprite-0 flag (`BIT $2002 / BVC`) at `$9401`, `$94AB`, `$97D8`
  (bank 6) and `$8190` (bank 0) to split the status bar from the field. xrom-libs' NES raises it at
  the start of the hit line; FCEUX's old PPU (`ppu.cpp`) as it draws the hit's pixel: the background is
  drawn a tile at a time as far as the CPU has got (`RefreshLine(lastpixel)`, 3 pixels a cycle from
  `ResetRL`, 16 before the line's 256), and `CheckSpriteHit` takes the first x from sprite 0's x where
  the sprite's row and the drawn background are both opaque, x < lastpixel − 16, x < 255; tile k is
  screen pixels 8(k−2)…, one tile sooner while sprite 0's own x is due; the background's left 8 pixels
  are clear when it is clipped, the sprite's clip is not looked at. `Machine.sprite0HitDot` is that
  model; a `$2002` read sees the flag once its instruction's end (FCEUX adds the base cycles before
  running it) passes the dot. A hit early in a line is armed from the end of the line before (an
  instruction that starts there ends in it). The windows FCEUX's traces give
  (`src/experiments/sprite0-windows.ts`): sprite 0 at x 209 on line 87, frames 658-669, flag between
  dots 210 and 213; at x 0 on line 128, frames 694-700, between 0.5 and 2; at x 4 (clipped) on line 51,
  frame 7 303, between 10.5 and 31.5. One offset fits them all: FCEUX's `DoLine` starts at this NES's
  dot 1 (`sprite0Dot`).
- **The open bus.** On movie frame 6 800 an object's script is read through a pointer into `$60xx`
  (`$D762`, bank 3): AxROM has nothing there, and FCEUX answers with the last byte on the bus (its
  `X.DB`, here the pointer's high byte `$60`); xrom-libs' NES with 0. `Machine.openBus`.
- **The pads at line 240.** FCEUX's frame (and its next pad) starts at its line 240; the game reads
  the pads in its main loop, and on movie frame 7 302 it read them between lines 240 and 241, where
  this NES still held the frame before's. `run.ts` and `sync.ts` change the pads at line 240.
- **The vertical step after a `$2006` write.** The game sets the PPU address `$0060` on line 14 or 15
  of every frame of play to start the field under the status bar. FCEUX steps the address a row at
  the line's end (`Fixit1`, at lastpixel 268, about this NES's dot 253, if rendering is on then), so
  the field starts a row lower than on xrom-libs' PPU; with the background turned on after that point
  (frame 828, `$2001` at dot 281) there is no step. On movie frame 42 209 the sprite-0 wait on line 30
  (sprite 0 at x 254) found the background there a row early in FCEUX
  (`src/experiments/bg-opaque-lines.ts`, `ppu-writes.ts`). `Machine.fixY`.

The result (`sync.ts --off 0 --at240`, every RAM cell but `$00-$0F` and the stack, compared as line 240
starts, where FCEUX's frame ends; `runs/sync-at240*.txt`):

- all cells: 1 036 frames of 59 349 differ, nearly all by the random number `$2C-$2F` (the snapshot
  falls inside a turn of the loop);
- `$2C-$2F` left out: 93 frames;
- also the NMI's register savers `$7B-$7D` and a sample player's cells `$4D-$54` (a CPU-timed loop,
  `$8B21`, bank 3) left out: **16 frames**, one cell each (`$1F` ±1, a sprite byte, `$13`, `$47`, `$4A`,
  `$93`, `$97`, `$98`, `$1B`, `$1C`), and the next frame agrees again. Every area change of §2 falls
  on the same frame.

`new Run(); run.to(f)` is the game as FCEUX had it after movie frame f; `runAt(f)` (`src/state-cache.ts`)
the same from a state kept in `runs/states/`.
