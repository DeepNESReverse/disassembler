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

## 6. How the areas join, and the world map (`src/world.ts`, `src/maps.ts`, `src/take-pack.ts`, `src/play/`)

Found from the code that changes the area (`src/experiments/ram-reads.ts 1060 1070 42 46 w`: `$46` is
written at `$A28C`, `$42` at `$9C6B`) and the pointers it follows (`src/experiments/pc-trace.ts 400 18898
a284,9c69 2c,2d,2a,2b,46,42`: every area change of the run).

- **Exits** (`$9E9D`): `$A748 + 2 × area` (PRG bank 1) points at a list of exit pointers ended by one
  whose high byte is 0. A record: byte 0 flags (bit 7 a shop's door, byte 1 the shop number → `$0686`,
  `$A295`; bit 5 a slanted edge, read by `$A126`), byte 1 the entrance (→ `$46`, `$A28C`), 2-5 the
  player's x range (16 bit, against `$83:$8C`), 6-7 the y range (against `$9E`), byte 9 against `$B9`
  (`$A0A8`). The run's 46 area changes each take the record the trace names.
- **Entrances** (`$9CDE`): 5 bytes at `$A43D + 5 × entrance`; byte 0 the area (→ `$42`), 1-2 a pointer
  to the camera's x (`$9D09`), 3-4 to the players' places (`$9D3B`). Entrances 1-`$22` lead each into
  area n (going east), `$23`-`$48` back (going west: area 1 to 0 is entrance `$23`) and into the
  school's rooms.
- **The town is one line** (`src/world.ts` → `out/levels/world.txt`): every area 0-`$21` has an exit into
  the next, and one back; Sherman Park (4, through area 3's fence at x 376-408) and area 8 (from area 7
  at x 24-40, under the bridge) are dead ends; area `$20` (the school's hall) has three doors, two into
  the same room `$21` and one onto the roof `$22`. 24 shops' doors (numbers 0-`$17`) stand in areas 2
  (Grotto Mall), 6 (Waterfront Mall), `$0E`, `$11`-`$12` (Flatirons Mall), `$18`-`$19` (Oak Hill Mall)
  and `$1A`.
- **Place names** (`$9CA5`): `$9CBB + area` is a string of the bank 3 table (`$CB1F` → `$B200`): Cross
  Town High (0), Sticksville (1, 3, 5), Grotto Mall (2), Sherman Park (4), Waterfront Mall (6), Capitol
  Ave. Bridge (7, 8), Downtown (9, `$10`, `$13`, `$17`), W.S.L. Co. Warehouse (`$0A`-`$0C`), Armstrong
  Thru-way (`$0D`-`$0F`), Flatirons Mall (`$11`, `$12`), Vacant 3rd Wheel Factory (`$14`-`$16`), Oak Hill
  Mall (`$18`, `$19`), Burb Village (`$1A`, `$1B`), River City High (`$1C`), none inside the school
  (`$1D`-`$22`). The text is A-Z `$C0`-`$D9`, a-z `$DA`-`$F3`, strings ended by `$05`, `$06` a new line.
- **The world map** (`maps.ts` → `out/levels/1.png`, 4 152 × 1 232): the line laid in five rows by the
  place names (decided here, no one to ask: a 17 000 px strip would not read zoomed out): Cross Town
  High to Waterfront Mall; Capitol Ave. Bridge to Armstrong Thru-way; Downtown to the Vacant Factory;
  Oak Hill Mall to the school's yard; the school's inside. Each area is its field (rows 4-23), 8 px apart;
  the dead ends lie under their doors.
- **The run** (`take-pack.ts` → `out/levels/take.bin.gz`, `tas.json`): 16 548 of 18 898 frames on the
  map (in play, rendering on, not a shop's or the menu's screen). The field's top-left is the area's
  piece + the camera; Ryan's feet: x `$83:$8C`, map y = 215 − `$9E` (the lowest sprite near him ends on
  screen line 247 − `$9E` on frames 600, 900, 1 500 and 6 000; the field's line 32 is the map's 0).
- **The whole frame on the map** (2026-12-11, the user's word: the words people say were missing): the
  page draws lines 0-239, not the field alone — the HUD (0-31: the name, the money or the stamina) above
  the field and the status bar (192-239: what people say, "The … turf.", the districts) under it, from
  the same nametables and scroll runs (`runs/stills/f-04400.png`: "Doug: "BARF!""). The frame's top-left
  is the field's − 32 (`take-pack.ts`); the bands cover the map's gap and a little of the next row while
  the run is there. Checked in the browser on :4371 and the local xrom: "RYAN $ 21.50" over the
  warehouse, "ROCKO: "Blade is in Sherman Park. He's waiting."" under it.
- Page on port 4371 (`.claude/launch.json` "maps-river-city-ransom"); checked in the browser (2026-11-22):
  the frame lies on the map with no seam in area 0 and on the Capitol Ave. Bridge, the route under
  Ryan's feet.

## 7. The gangs, the bosses and the things (`src/objects.ts`, `src/objects-table.ts` → `out/levels/kinds.json`)

- **Slots** (`src/experiments/pc-trace.ts`, `ram-reads.ts`; arrays `$83/$8C + slot` x, `$9E + slot` depth,
  `$CB + slot` the look): 0-1 the players (Ryan is slot 0 in this one-player run), 2-3 the two enemies,
  4-8 the things.
- **An enemy** (`$B3C8`-`$B4A4`, the spawner; `$B5D9`, the name): `$04F1 + slot` bit 7 while it lives (`$B47A`
  sets `$90`), `$04F5 + slot` its gang 0-8 or, from 9, a boss, `$04F9 + slot` its member. The name: a boss
  is string `$53 + n − 9`, a member `9 × gang + member + 2` of the name table at `$BD20` (PRG bank 0,
  `$CB21`; `$CD69`-`$CD8E` reads it when someone speaks, `$06C4` the name: `runs` of
  `pc-trace.ts 1000 3000 cd87`). 81 member names (Bubba … Clark), then MOOSE, MOJO, TURK, ROCKO, BENNY,
  CLYDE, BLADE, THOR, OTIS, IVAN, TEX, RANDY, ANDY, SIMON, CYNDI.
- **The gangs' words**: the status bar's "The … turf." is bank 1 string `$B5D0 + gang` (`$B5A8`-`$B5B9`):
  0 Cowboys (Bubba …), 1 Squids (Herb …), 2 Generic Dudes (Larry …), 3 Plague (Slash …), 4 Jocks (Rex …),
  5 Home Boys (Robby …), 6 Mob (Lefty …), 7 Internationals (Boris …), 8 Frat Guys (Skip …). Each gang's
  nine names sit together in the table, so the turf string names the member list (Squids = Herb, Erwin,
  Felix … the run's area `$0F`-`$10` enemies).
- **What the run meets** (`objects.ts` → `out/levels/objects-raw.json`, every 2nd frame): 8 gangs (not
  the Cowboys), the bosses Rocko (W.S.L. Warehouse, `$0B`), Turk (`$0F`), Mojo (`$10`), Blade (Sherman Park),
  Thor (the Vacant Factory, `$16`), Ivan (`$1C`), Otis (`$1D`), Randy and Andy (`$20`), Simon (the roof,
  `$22`, the movie's last frames: never drawn), and ids past the table: `$17` (CYNDI by the formula, area
  7), `$19`, `$1B`-`$1E` (people in the malls).
- **The pictures** are the drawer's own: it places every sprite at the object's origin, screen x
  `$0E:$0F` and depth `$10:$11` (`$EF44`-`$EF56`; frame 5 043: the four objects' sprites each at their
  slot's x − camera and depth), so a sprite belongs to the slot at that origin. The page is taken at the
  NMI's `$4014`, drawn with line 100's sprite banks and palette; a frame in a fade (the colours all
  `$0F`) is skipped, a standing pose (30-34 px tall, ≤ 24 wide) preferred, and a frame with another
  object within 12 px and 6 of depth skipped (frame 3 822: a thing held over a head is drawn with its
  carrier's body at the thing's origin). The stick, the pipe and the chain are never alone in the run:
  drawn in a hand. The things are named by look (`src/kind-names.ts`): rock, brass knuckles, stick,
  pipe, chain, crate, tire, trash can, and a white shoe-like thing (look `$1C`) that is about from the
  shoe shop (frame 7 755) on.
- `kinds.json`: 31 rows (10 bosses and the id `$17`, 8 gangs with the members met, 9 things, 4 people);
  `src/objects-preview.ts` → the chapter's card.

## 8. The shops, the goods, the stats and the money (`src/items.ts` → `out/levels/shops.json`, `shops.txt`; `src/shops-table.ts`)

Found from the run's one purchase (Boat Shoes at Happy Feet Shoes, Flatirons Mall: the shop entered on
frame 7 755, the price copied and the money taken on frames 8 092-8 095 — `pc-trace.ts 7700 8890 990c`,
the capture's money $38.25 → $0.30 on 8 095 —, the shoes worn from the belongings on 8 635) by following the shop number
`$0686` (`src/experiments/ram-reads.ts 7740 8440 686 686 w`), the item number `$068F` (`ram-reads.ts 7740
8640 68f 68f w`: `$98DF`) and the stat cells it changed (`ram-reads.ts 8340 8890 4a0 4bf w`: `$9310`
writes `$04A3` +10 and `$04AF` +30), then reading the code (`src/dis.ts`, PRG bank 2 at $8000).

- **The shop** is an exit record with bit 7 (§6); byte 1 → `$0686`. 24 shops, 0-`$17`. The name:
  `$9C3C` + the word at `$9C0C + 2 × shop` (`$9BB4`-`$9BE2`), `$06` a new line (the shoe shop's
  "Happy / Feet / Shoes" as the run's frame 7 780 shows it).
- **The goods**: `$A3F5 + 2 × shop` points at the shop's menus (`$98C1`-`$98DF`: the cursor `$068A`
  picks a byte → `$068F`); a menu is item numbers, then `$7E` (leave) or `$7F` (main menu) and `$FF`;
  a shop's menus run to the next shop's pointer. The shoe shop: `$21`-`$25` (Sneakers … Texas Boots) and
  a second page `$26`, `$2A`, `$27`-`$29`; the run's Boat Shoes is item `$22` (`$068F` = `$22`).
- **An item** (`$98F5`): `$A4F9 + 2 × item` points at its record: the name up to `$05` (`$9945`), the
  price, 3 bytes BCD cents, dollars, hundreds (`$9905` → `$06F5-$06F7`; `$996D` compares the money
  `$04C7-$04C9`, player 2's `$04CA-$04CC`), a type byte and two more, a 16-bit mask (`$9240` against
  `$9259`: bit 15 the first stat … bit 6 the tenth), and one amount a set bit (`$92A6`-`$9310`: added to
  the stat at `$9377 + 2 n` = `$049F + 4 n`, player 2's one byte on, capped at `$936D + n`: 63, 127 for
  stamina and max power). Boat Shoes: `95 37 00 a0 06 ff 48 00 0a 1e` = $37.95, kick +10 and agility +30
  — the two cells the run's `$9310` raised by 10 and 30.
- **The stats' names** are the strings `$20`-`$29` of `$9F46`'s table (and again at PRG `$F41B`, "… is up
  by"): PUNCH, KICK, WEAPON, THROW POWER, AGILITY, DEFENSE, STRENGTH, WILL POWER, STAMINA, MAX POWER —
  the cells' order.
- **All 24 shops decoded** (`items.ts` → `out/levels/shops.txt`): book stores (Grotto, Waterfront,
  Flatirons, Oak Hill, Read All About IT) sell the six technique books (Stone Hands, Dragon Feet, Grand
  Slam, Acro Circus, Javelin Man, Fatal Steps: type `$90`, no stat in the mask) and Waterfront Books four
  papers; cafés, bakeries, the sushi bar, Mao's Place, Merv's Burger Joint, Hack's Chicken Shack, Amy's
  Sweet tooth and Chez Walle's sell food (stamina and a stat or two); Jones' Pharmacy and Cedar street
  Drugs medicine; Happy Feet Shoes nine pairs (kick and agility, Texas Boots +60/+60 for $99.95); Toys
  Galore, the CD Cellar, the Butcher Shop, Pop's Health Club (the sauna: will power +15, stamina +30) and
  Merlin's Mystery Shop (Excaliber, Zeus' Wand, Rodan Wing, Gold Medal, $100-$200; Isis Scroll $20).
  Merv's "Smile" ($0.00) and the club's "No Thanks" are menu lines, not goods.
- **What a beaten enemy pays** (`src/experiments/money-check.ts`): `$EB9D` is called with the gang or
  boss number and adds the BCD cents and dollars at `$EC2A + 2 n` (`$EBDC`) — 27 of 27 beatings in the
  run pay exactly that: Cowboys $1.20, Squids $1.00, Generic Dudes $0.50, Plague $1.25, Jocks $0.60, Home
  Boys $0.75, Mob $0.90, Internationals $1.10, Frat Guys $0.55; Moose $2.25, Mojo and Turk $2.50, Rocko
  $3.00, Benny, Clyde and Blade $3.50, Thor $3.75, Otis $4.00, Ivan $8.75, Tex $9.50, Randy and Andy
  $18.00, Simon $0.00. The run starts with $20.00 (frame 456) and loses half to its death (frame 9 340:
  $0.30 → $0.15).
- **On the page**: the Objects chapter has a row a shop (`shops-table.ts`: its name drawn with the game's
  letters — the text bytes are the font's tile numbers `$C0`-`$FF`, the background's last 1 KB bank — and
  its goods, prices and raises in the note); the gangs' and bosses' rows carry what beating one pays.

## 9. Hacks (`src/hack-sets.ts` → `src/cheats.ts` → `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)

- **The known codes** (`fceux/KNOWN-CODES.md`): GameHacking.org's USA page (game 30672, our cartridge's
  CRC32 `E9C387EC`), read in the app's browser pane: the 91 codes listed outright (of 144; the collapsed
  sections were not opened). `src/known-codes.ts` → `out/levels/known-codes.txt`: all 90 Game Genie codes
  decode to an address whose compare byte (8 letters) is in a bank of our cartridge — none misses.
- **Measured on the run** (`src/experiments/hack-try.ts` → `runs/hack-try.txt`, 2026-11-22):

  | set | codes | by | measure: the game / with it |
  | --- | --- | --- | --- |
  | invincible | SZSAEGAX (`$8C50` JSR → LDA) | nolberto82 | Ryan's lowest stamina `$04BF`, frames 461-8 000: 0 / 63 |
  | health | OOELVUOU (`$BB86`) | megaman_exe | the same: 0 / 0 — no effect on this run's Ryan (the page says "just with Ryan": Ryan as player 2, slot 1; here he plays in slot 0); not taken |
  | maxStats | LVSNAVYA (`$F6D8` 15 → 99) | Whipon | the ten stats `$049F + 4n` on frame 470: 15 ×8, 63, 63 / 99 ×8, 63, 63 |
  | doubleStats | TOSNAVYE (`$F6D8` 15 → 30) | Galoob | the same: 15 ×8 / 30 ×8 (stamina and max power stay 63) |
  | money100 | PAENIYAA (`$F70D` 0 → 1, the hundreds) | Galoob | the money on frame 470: $20.00 / $120.00 |
  | keepMoney | ATSVEKTI (`$EC58`) | megaman_exe | the money after the run's defeat, frame 9 400: $0.15 / $0.30 |
  | coinsMax | LZXTXGLP (`$EC22`) | Whipon | the money after the first beating, frame 4 400: $20.75 / $808.13 |
  | grotto | ZAKYTTAA (`$F646` 0 → 2) | Whipon | the area `$42` on frame 470: 0 / 2 |
  | start-… | `$F646` = 6, 9, `$0A`, `$11`, `$14`, `$18`, `$1A`, `$1C` | ours | the area on frame 470: 0 / 6, 9, `$0A`, `$11`, `$14`, `$18`, `$1A`, `$1C` |
  | free | GZEOKOSE GZOPXOSE GZOOEOSE (`$990C`, `$9912`, `$9918`: `STA` → `BIT`) | ours | the money after the run buys Boat Shoes ($37.95), frame 8 890: $0.30 / $38.25 |

  `$F645 LDA #$00 / STA $42` is the new game's first area (Whipon's Grotto Mall code changes its operand):
  ours put each district's first area there. Free shopping: `$9905` copies the item's price to
  `$06F5-$06F7` (`$990C`, `$9912`, `$9918`), which the purchase takes from the money; as `BIT abs` the copy
  is not made and the price stays 0.
- **The compare bytes over the whole run** (`hack-try.ts reads` → `runs/hack-reads.txt`: every CPU read
  of each code's address at `$8000-$BFFF`, with the bank and byte): `$8C50` is read in banks 0, 2, 4, 6 and
  8, the code's `20` only in bank 8; `$990C`/`$9912`/`$9918` in banks 0 (`20`) and 4 (`8D`, the code's);
  `$BB86` `B9` in bank 1 only. The rest lie in the fixed banks.
- **Clips** (`src/hacks.ts` → `~/xrom/public/hacks/river-city-ransom`): free shopping (the run's purchase,
  frames 8 030-8 170: the shop's money line $.30 / $38.25), money (the same frames with +$100 from the
  power-on: $.30 / $100.30), invincible (the run's fight with Turk, frames 6 170-6 300: two blows take
  Ryan's stamina 40 → 19 → 0 on 6 207 and 6 259 — the TAS's intentional defeat — and with the code he
  stands); the nine districts' starts as stills (frame 560 with the code on from the power-on). Checked in
  the browser: the clips play, the labels sit at the parts' bottom left under the HUD.

## 10. On the local xrom

- `~/xrom/src/content/games.ts`: `river-city-ransom` with Run, Maps, Hacks and Objects chapters (after
  `double-dragon-2`), a RELEASES row in `src/components/site/model.ts` (2026-11-22). Files:
  `public/maps/river-city-ransom` (`src/public.ts`, then `scripts/repack-maps-png.mjs`: 50 pictures with a
  palette, 197 KB → 121 KB; the run packed 188 KB, 82 of 128 CHR banks kept), `public/art/river-city-ransom`
  (`src/previews.ts`: run.mp4 in the warehouse with Rocko, maps.webp; `src/objects-preview.ts`;
  `scripts/tile-media.mjs`), `public/hacks/river-city-ransom` (`src/hacks.ts`). Checked in the browser on
  :4100: the game's page and its four chapters open, the run plays on the world map, the objects table has
  its bosses, gangs, things, people and 24 shops with their names in the game's letters, the hacks' clips and
  stills show. Not committed (the user's word). prettier/eslint clean on the entry (the file's other
  entries have prettier warnings of their own); tsc clean.

## 11. The town in 3D (`src/city3d.ts` → `out/levels/city3d.json`, `src/play/city-3d.html`, `src/public-3d.ts`)

The user (2026-12-11): the town has corridors and passages like The Terminator's police station — stand it
up in 3D. Each area's field (rows 4-23) is a wall; how one area leads into the next is the run's
(`src/experiments/area-links.ts` → `runs/area-links.txt`: on each of the 50 area changes, Ryan's x and
depth `$9E` on the last frame of the old area and 20 frames into the new one) read with the exits'
depths of §6:

- **On along the street** (off the right end, any depth, into the next's left end): 00→01, 02→03, the
  thru-way, the malls' halves, the factory's three, Burb Village.
- **Through a gap in the back into the street behind** (the exit's depth 110-159, the next entered at
  its left end or front): Sticksville's gates into Grotto Mall (x 440-476 → x 20) and Sherman Park (376-408
  → 21), Downtown's into the warehouse street (392-424), the thru-way's end into Downtown (344-368), the
  factory yard's door into the factory (208-240 → 48, depth 56: its front), Burb Village into the school
  yard, the yard into the gym, the gym's back door into the hallway.
- **Into a building's back door** (the back gap into the next area's own door in its back, depth ~104):
  Waterfront Mall from Sticksville (x 312-344 → 88; the mall's way back is that door, x 72-104), Flatirons
  Mall from Downtown (472-504 → 88), Oak Hill Mall from Downtown (208-248 → 344; its door 328-360). Laid
  turned round, the two back walls facing across the passage; the camera turns round there.
- **The warehouse is a way round behind the street**, not floors: the street's warehouse door (x 440-456,
  depth 96-103) into the inside's right door (x 459), its left door (40-56) out through the green door of
  the street's next part (136-152, depth 90) — both turned-round links, so the inside lies behind the
  street and the street goes on beside where it came in (pictures: area 0a's building and 0c's are the
  W.S.L. Co.'s two doors).
- **The school's floors** one over the other (1e, 1f, `$20`: the same hallway, up its stairs x 135-163),
  the classroom behind the top floor's two doors (536-552 and 712-728 → 40-56 and 216-232: 176 px apart
  in both), the roof over the top floor's exit (940-964); area 8 under the bridge, below area 7's stair.

The game's town is not one flat plan (its streets fold back): a passage through a back is made longer,
256 px at a time, until the street behind — with the street it goes on into — finds its line free (no
two walls on one line overlapping; `city3d.ts` checks every pair). The page plays the run on the wall
Ryan is on (`frame` maps from the flat map's pixel to the scene), fades the walls in front of it and over
it, shows the game's whole screen beside it (HUD, what people say, shops); grey floors are the passages,
blue lines the ways through a back, yellow the stairs. Checked in the browser on :4371/3d and in the local
xrom's 3D chapter (2026-12-11): the overview, Waterfront Mall seen from its side, Ryan inside the
warehouse at frame 4 285 with the corridors to both streets, the school's three floors at 17 789.

## Debt

- The 3D town: the passages' lengths are made up (only their direction is the game's); the shops' insides
  are not stood behind their doors; no sound on the 3D page.

- **The password** is not read: where the "Present Password" screen builds it and what each character
  holds (stats, money, techniques, bosses) is left for later.
- **The books' techniques** (type `$90`: Stone Hands, Dragon Feet, Grand Slam, Acro Circus, Javelin Man,
  Fatal Steps) and the other type bytes (`$C0`, `$A0`, `$82`) and the record's bytes 4-5 are not traced; the
  table says what the mask raises only.
- **The spawn lists** (`$B502 + 2 × area` in bank 9: a threshold byte and gang numbers, `$B3D7`-`$B416`) are
  not decoded: the objects table lists who the run meets, not every area's gangs; the Cowboys (gang 0),
  Moose, Benny and Clyde, Tex and Slick are never met (or never drawn: Simon on the movie's last frames).
- **The ids past the name table** (`$17` → CYNDI by the formula, `$19`, `$1B`-`$1E`, the malls' people) are
  named by look only.
- **The background patches** of §5 (doors and gates from PRG `$08700-$08BFF`) are not decoded.
- **The sound** is not split into music and effects on the page (owner 0).
- **No art for the game on xrom** (logo, hero, cover, title animation: `scripts/game-art.mjs`), and no
  bio for Technos Japan (the xrom-credits-bios skill; Double Dragon II's session left it too).
- **Area numbers on the objects page** are printed in decimal by the site (STATUS uses hex).
