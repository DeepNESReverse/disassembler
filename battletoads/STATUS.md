# Battletoads (USA) — the warpless TAS, in step on the headless NES, and what code it runs

Cartridge: `Battletoads (USA)`, mapper 7 (AxROM: 32 KB PRG banks, CHR RAM, one-screen mirroring),
256 KB PRG, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `BATTLETOADS_ROM=` to change it;
never copied here). The speedrun is feos, Alyosha and Samsara's "warpless, 1 player", TASVideos
publication [3124M](https://tasvideos.org/3124M) (21:38.38, FCEUX 2.2.3, 89 388 rerecords): every
level played, no warps, so the most of the game's code runs. It is used only for where a player goes.

The other current publications are 310M (warps, 1 player, FCEU `.fcm`), 4267M (warpless, 2 players,
BizHawk `.bk2`) and 4271M (warps, 2 players, BizHawk); 3528M is a memory-corruption "game end
glitch". 3124M was taken as the one-player warpless run, in FCEUX's own `.fm2`.

The explorer's earlier output for this game (a named disassembly, variables, maps) is in `found/`
(`README.md`); this folder's own tools are `src/`.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `b5e4af9df63361498ed54a4e71bfe01e8d1a1481`, MD5
  `1008f948966f7acc626bb5bf70c5089a`; a NES 2.0 header `4E 45 53 1A 10 00 70 08 20 00 00 07 00 00 00 01`.
- PRG+CHR (past the header): SHA-1 `d85c9ff489672534fbf61a15f8fa56fff489a34b`, MD5
  `eefac97ac3b85048f3685e1623210efb`.
- TASVideos lists the ROM as `Battletoads (U) [!].nes`, SHA-1
  `5C3A497A82BE60704DEDF45248B6AD9B32C855AB`, MD5 `BBAFEAD19C25B38A5A129BB8C51AAF8D`. The movie's
  `romChecksum` (`base64:7vrJesO4UEjzaF4WIyEO+w==`) is the MD5 of the PRG+CHR it ran,
  `eefac97ac3b85048f3685e1623210efb`: ours.
- FCEUX got the workshop's copy with a plain iNES 1 header (`4E 45 53 1A 10 00 70 00` and zeros,
  `~/battletoads_mega_hack copy/Battletoads (USA).nes`): its SHA-1 and MD5 are exactly TASVideos'.

### The movie

`fceux/feos-alyosha-samsara-battletoads.fm2` (FCEUX movie version 3, `emuVersion 22020`, `NewPPU 0`,
`fourscore 0`, `port0 1`, `port1 0`), 78 031 frames; frame 1 carries the power command (2), no other
command. Pad 1 only.

## 2. FCEUX plays the movie to the end

`fceux/capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 78 031 frames
captured in about two minutes, the last `f` line is 78 031, 4 661 frames lagged. The capture is
126 MB (`fceux/movie_capture.play.txt`, gitignored).

`$0010` (the level id) steps through every level (`src/experiments/capture-areas.ts`), each change
passing through the transition values `$FE`/`$FF`:

| Level (play order) | `$0010` | first frame |
| --- | --- | --- |
| 1 Ragnarok's Canyon | `$01` | 1 200 |
| 2 Wookie Hole | `$02` | 5 612 |
| 3 Turbo Tunnel | `$03` | 13 130 |
| 4 Arctic Caverns | `$04` | 15 286 |
| 5 Surf City | `$0C` | 20 078 |
| 6 Karnath's Lair | `$08` | 26 916 |
| 7 Volkmire's Inferno | `$06` | 37 095 |
| 8 Intruder Excluder | `$07` | 48 636 |
| 9 Terra Tubes | `$0B` | 51 627 |
| 10 Rat Race | `$09` | 60 960 |
| 11 Clinger Winger | `$0A` | 62 904 |
| 12 The Revolution | `$05` | 69 573 |
| the Dark Queen's end | `$0D` | 77 092 |

## 3. The run in step on the headless NES

`src/sync.ts --off 0 --at240` plays the capture's pads on `libs/nes` (Bad Dudes' / TMNT III's
`src/machine.ts`: FCEUX's power-on, its dot clock for the NMI and the `$2002` flag, the old PPU's
frame) and compares the whole RAM with FCEUX's as line 240 starts, where FCEUX's frame ends.
`src/experiments/trace-compare.ts` lays FCEUX's instruction trace (`CAPTURE_TRACE=<from>:<to>`,
every instruction with its cycle) beside this NES's; `ALIGN_NMI=1` starts both at an NMI entry, and
`CAPTURE_TRACE_REGS=1` (added to the shared `movie_capture.lua`) puts A, X and Y on each line.

Out of the box the run parted from FCEUX on movie frame 1 706 (in Ragnarok's Canyon) and the level
changes came on other frames from Wookie Hole on. Three things made it hold, all in `src/machine.ts`:

1. **Sprite 0's hit where FCEUX's old PPU shows it** (`hitSeen`, `hitPixelNow`). The game waits for
   the hit with `BIT $2002 / BEQ` — `BANK0:862E` and `$863E` for the status bar's split (sprite 0
   at x 254), `$854B` for the Turbo Tunnel's and Volkmire's lower split (x 6 and x 3) — and then
   counts cycles to the split, and the main loop's random spin (`BANK0:871F`, `change_random_values`
   + `random` until the NMI) takes whatever cycles are left: one 7-cycle loop more or less is
   another random number. xrom-libs' NES raises the flag at the start of sprite 0's line; FCEUX
   (its `ppu.cpp`: `ResetRL`, `RefreshLine`, `CheckSpriteHit`) draws a line in tiles when a `$2002`
   read asks, starting its pixel clock 16 dots before the line, drawing to `lastpixel >> 3` tiles
   (one more when sprite 0 is already behind) with the line buffer two tiles late, and sets the
   flag for the first pixel of sprite 0's row over an opaque background among the drawn ones;
   x 0-7 count as transparent with the background's left clip on. FCEUX's line starts
   `irqDot - 266` dots after this NES's, and its read comes at the instruction's start plus its
   base cycles. `src/experiments/sprite0-fit.ts` measured it before the source was read: the status
   bar's hit (495 waits, frames 1 700-2 200) is seen from 256.5 of this NES's pixels from the line's
   start on and never at 255.0, the Turbo Tunnel's (frames 13 160-13 284) from 18 and never at 16.5 —
   both what the rule gives.
2. **The background under sprite 0 is looked up at the read** (`hitPixelNow`): Battletoads rewrites
   its CHR RAM during the frame, and FCEUX draws with the tables of that moment.
3. **The open bus at `$4020-$7FFF`** (`openBus`): AxROM has no PRG RAM, and FCEUX answers there with
   the data bus's last byte. The Turbo Tunnel's column builder reads its layout through a pointer
   that runs below `$8000` (`BANK5:84E3`, `LDA ($1B),Y`, the pointer `$7FF3` on frame 13 154):
   FCEUX read `$7F` (the pointer's own high byte), xrom-libs' NES `$00`, and the next instruction's
   page cross cost FCEUX a cycle the NES did not spend. The block index read there is `$7F`: the
   tunnel's first columns are drawn from what the bus held, on FCEUX as on the console.
4. **The fine-Y step after a mid-line `$2006`** (`afterAddress`): Volkmire's Inferno sets the play
   field's address at dot 4 of line 31. FCEUX (`Fixit1`, at dot 252) and the PPU (dot 256) step the
   new address down a row before the next line; xrom-libs' PPU took the next line's row from the
   address as written, so every line below was drawn a row too high and sprite 0 (frame 37 436) met
   another row of the background.

With these, `IGNORE=200…2ff FROM=0 sync.ts --off 0 --at240` over the whole movie: 1 350 of 78 029
frames differ, each by **one** cell — `$25-$28` (the random spin, 1 305 frames), `$47-$4E`, `$19`,
`$0040`, `$0091` — and the next frame agrees again: the sample falls a few cycles apart inside a
loop that rewrites the cell. Every instruction of the traces of frames 1-16, 290-297, 1 700-2 200,
13 150-13 158, 13 160-13 284, 26 915-26 946 and 37 425-37 437 is at FCEUX's PC and cycle
(`trace-compare.ts`, `ALIGN_NMI=1`). From here on `new Run(); run.to(f)` is the game as FCEUX had
it after movie frame f.
