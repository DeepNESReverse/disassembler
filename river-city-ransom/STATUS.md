# River City Ransom (USA) — what is known, and the experiment behind each claim

Cartridge: `River City Ransom (USA)`, Technos Japan 1989 (American Technos, 1990), mapper 4 (MMC3), 128 KB
PRG, 128 KB CHR-ROM, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `RCR_ROM=` to change it; never
copied here). The speedrun is willbobsled's TAS, TASVideos publication 4344M ("1 player", 05:14.45,
FCEUX 2.2.3, 18 898 frames, 41 477 rerecords). It is used only for where a player goes.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/River City Ransom (USA).nes`: 262 160 bytes, NES 2.0 header
  `4E 45 53 1A 08 10 40 08 00 00 00 00 00 00 00 01` (mapper 4, 8 × 16 KB PRG, 16 × 8 KB CHR, vertical
  mirroring). SHA-1 of the file `50ddef044cbcdd681198697093858b82ef26bc8f`; of PRG+CHR
  `ca794e6a2b0ecf69b2be1753d379cce6434c49d7`; MD5 of PRG+CHR `439a3420552a300089ddef13b7e83765`.
- **The TAS is this cartridge's.** The movie's `romChecksum` (`base64:Q5o0IFUqMACJ3e8Tt+g3ZQ==`, the MD5
  FCEUX took of the PRG+CHR it ran) is `439a3420552a300089ddef13b7e83765`, the same. TASVideos lists the
  version as `River City Ransom (USA).nes`.
- FCEUX gets the same PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 40 00` and zeros), written
  outside every repo as `~/roms/tas/River City Ransom (USA) (iNES).nes` (the library's file is not
  changed).

### The movie

`fceux/willbobsled-river-city-ransom.fm2` (the zip's `willbobsled-rivercityransom-1p.fm2`, FM2 version 3,
`emuVersion 22020`, `NewPPU 0`, `fourscore 0`, `port0 1`, `port1 0`: one pad), 18 898 frames, no reset
command. The author: willbobsled (published 2020-12-03, obsoletes Chamale's 2553M). The run plays Ryan
alone, on the easiest difficulty, and buys one thing: Boat Shoes at Flatirons Mall's shoe shop (§2).

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 18 898 frames in about
half a minute; the last `f` line is 18 898. The capture is 25 MB (`fceux/movie_capture.play.txt`,
gitignored).

- **The area cell is `$42`, the entrance cell `$46`** (`src/experiments/capture-rare-cells.ts 60 4` →
  `runs/rare.txt`). `$42` runs 0 → `$12`, back to 3, and up again to `$22`; `$46` is the same number
  but for `$23`-`$34` on the way back (the entrance an area is entered by, §4). The stills of every
  change (`src/experiments/run-stills.ts` → `runs/stills/`, `runs/stills-sheet.png`) show the place's
  name typed in the status bar: Cross Town High (0), Stickeville (1, 5), the Generic Boys' streets, the
  Downtown, W.S.L. Co. Warehouse (`$0B`), Armstrong Thru-Way (`$0D`-`$0F`), Flatirons Mall (`$11`-`$12`),
  Sherman Park (4), Vacant 3rd Wheel (`$14`-`$16`), Burb Village (`$18`-`$1A`), River City (`$1C`), and
  River City High (`$1D`-`$22`: the gym, the halls, the roof).
- **The route.** Forward to area `$12` (Flatirons Mall; frame 7 755 the shoe shop, 8 343 the shop's
  list, 8 436 the belongings menu: Boat Shoes, "AGILITY 30 Up."), then back west through `$11`, `$10`,
  `$06`, `$05`, `$03`, `$04` (Sherman Park, frame 9 736) and `$03`, and forward again from `$05` to the
  school's roof (`$22` on frame 18 878, the movie's last 20 frames).

## 3. The run in step on the headless NES (`src/run.ts`, `src/sync.ts`, `src/machine.ts`)

Battletoads & Double Dragon's `src/machine.ts` (by way of Double Dragon II: TMNT III's FCEUX power-on and
dot clock, the MMC3 clocked at FCEUX's dots, the DMC stalls, sprite 0 as FCEUX's old PPU draws it) was
taken as it is; no seed had to be put in.

- `ALL=1 sync.ts --off 0 --at240` over the whole movie (2026-11-22, `runs/sync.txt`): 129 of 18 896
  frames differ, each by one cell for that frame only (no two bad frames in a row): the game's scratch
  bytes (`$19`-`$31` 98 times, `$FB`-`$FD` 12) and, 19 times, a work byte of an object slot (`$0318`,
  `$0383`-`$0387`, `$0481`, `$04F2`, `$050C`, `$0555`, `$06B5`, `$06B9`, `$7D`, `$86`, `$BE`, `$47`). Every
  area change of §2 falls on the same frame.
- So `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f.

## 4. Where an area lies in the cartridge (`src/level.ts`)

Found by following the nametable writes back to the ROM (`src/vram-origins.ts 800 1000`,
`src/experiments/nt-writes.ts 825 1000`, `1055 1080`), the code that sets the pointers
(`src/who-writes.ts`, `src/experiments/pc-trace.ts`, `src/experiments/ram-reads.ts`), and reading it
(`src/dis.ts`).

- **Two builders.** Entering area 1 (frames 826-836) two whole nametables are unpacked with rendering
  off by `$C918` (2 048 writes, values read through `$2007` from the pattern tables); entering area 2
  (frames 1 065-1 075) the nametables are cleared (`$FCDA`) and the field is written column by column,
  20 tiles each (`$2080 + 32 × n`), by the NMI's `$C578` from a buffer at `$0545`, the tiles from PRG
  bank 0 (`$00D00`-`$01900`).
- **The area table** (`$C599 + 3 × area`, `$C230`-`$C246`): a pointer and a flag; 35 areas, 0-`$22`
  (entry `$23` is no pointer into the table).
- **Column areas** (flag `$FF`): screen s's record is 7 bytes at pointer + 7 s (`$C279`; `$C0F8` is × 7):
  0-1 the row table, 2-3 the attribute table, 4 the background palette (`$0518`; the palette is 16 bytes
  at `$E6F1 + 2 n`, `$E39F`), 5 the background CHR (`$FE56`: R0 = n, R1 = n + 2, two 2 KB banks at
  $0000), 6 & 3 the 16 KB PRG bank of the tables (`$FED1`: R6 = 2 n, R7 = 2 n + 1). The row table is 30
  pointers, one a tile row; the builder takes rows 4-23 (`$C2C3`: Y = 8 … `$2F`), the field between the
  HUD and the status bar; a row is 32 tile bytes. The attribute table is the PPU's 64 bytes (`$C41C`).
  Areas share records (area 2's first two screens are area 1's pointer's, area 3's first two are area
  2's last…).
- **Screen areas** (flag < `$80`): `$C705` is called with flag + 1, then flag (`runs/c705.txt`: area 1
  loads screens 1 then 0, area 5 screens 5 then 4 …). Screen n's record is 6 bytes at `$C959 + 6 n`:
  0-1 the command stream, 2 where it lies (≥ 4: in CHR-ROM, 1 KB banks byte 2 … byte 2 + 3 at $1000,
  read through `$2007`; else the 16 KB PRG bank), 3 the palette, 4-5 the background CHR (R0, R1). The
  stream (`$C7F2`-`$C928`): `00 00` ends; `00 2x lo` sets the VRAM address; `00 hi lo` calls the stream at
  hi:lo and comes back; else the top two bits: 00 the next byte n times (n the low six bits), 01 n bytes
  as they are, 10 n, m, a byte: it n × m times, 11 n, m: the next n bytes m times over.
- **The width**: the camera `$DC:$DD` (`src/experiments/scroll-cells.ts`: the field's PPU x on 1 151 of
  1 347 sampled frames, the rest a frame late) is clamped by `$B9B0` to a 16-bit min and max at
  `$B9EC + 4 × area` (PRG bank 1): the area is max + 256 px wide — 256 (areas `$0C`-`$0E`, `$17`, `$1A`,
  `$21`), 480 (4), 512, 768, and 1 024 (`$20`, the school's hall).
- **Shops and menus are screens too**: the shoe shop is screen `$37`, the belongings menu `$40`
  (`$C705` on frames 7 755 and 8 436, `runs/area12.png`).
- `src/render.ts` → `out/levels/area-<nn>.png` draws every area (`runs/areas-0.png`, `runs/areas-1.png`).

## 5. The areas against the game, every 10th frame of the TAS (`src/check.ts 10` → `runs/check.txt`)

On every 10th frame in play (from 470; the title before), every line drawn from the plane's rows 4-23
with the field's x is sampled at two points of every tile (x + 1, x + 6), and the nametable's tile and
attribute quarter there are compared with the decoded area at the camera + x (2026-11-22):
16 724 480 points over 33 areas; 34 992 tiles differ, no quarter; 1 984 at the screen's edges (the column
just uncovered, a frame late); 99 frames on the shoe shop's or the menu's screens are not compared.
Areas 0-9, `$0C`-`$14`, `$17`-`$1B`, `$1E`, `$1F`: no difference at all.

- **The rest, tagged** (`TAG=1 check.ts 10` → `runs/check-tag.txt`: every nametable write followed back
  to the ROM): all come from `$C578` with tiles from PRG `$08700`-`$08BFF` (bank 4): background patches
  the game writes over the map in areas `$0A` (2 416), `$0B` (8 240), `$15` (672), `$16` (880), `$1C`
  (10 576), `$1D` (1 792), `$20` (10 416) — doors and gates (`SHOW=1 check.ts 10 4100 4100`: a 2 × 6 tile
  door in area `$0A`).
- Area `$22` (the roof) is in play on none of the sampled frames: the movie ends as it fades in.
