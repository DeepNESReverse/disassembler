# Mighty Final Fight (USA) — what is known, and the experiment behind each claim

Cartridge: `Mighty Final Fight (USA)`, Capcom 1993, mapper 4 (MMC3), 128 KB PRG, 128 KB CHR-ROM, read
in place from `~/roms/dendy/nes` (`src/rom.ts`, `MFF_ROM=` to change it; never copied here). The
speedrun is Xipo's TAS, TASVideos publication 3538M (Guy, 8:06.15, FCEUX 2.2.3, 29 217 frames, 80 798
rerecords): the five rounds, no damage taken. It is used only for where a player goes.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Mighty Final Fight (USA).nes`: 262 160 bytes, NES 2.0 header
  `4E 45 53 1A 08 10 40 08 00 00 00 00 00 00 00 01` (mapper 4, 8 × 16 KB PRG, 16 × 8 KB CHR,
  horizontal mirroring bit 0, default expansion device 1 = standard pads). SHA-1 of the file
  `d64f112d29fad63a0f4f5aca4473f60e9d1bd5a3`, MD5 `a8ad5d885a3e4e70ac083f4589374df8`; of PRG+CHR:
  SHA-1 `cc5bac121d94b23d7581f4f443dd42f6cfe8eb67`, MD5 `be4670792b17c74eecf3a0e7f37ecfe2`.
- **The TAS is this cartridge's.** The movie's `romChecksum` (`base64:vkZweSsXx07s86Dn837P4g==`, the MD5
  FCEUX took of the PRG+CHR it ran) is `be4670792b17c74eecf3a0e7f37ecfe2`: the same. TASVideos lists the
  game version as `Mighty Final Fight (U) [!]`.
- FCEUX gets the same PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 40 00` and zeros),
  written outside every repo as `~/roms/tas/Mighty Final Fight (USA) (iNES).nes` (SHA-1 of the file
  `1bb410bc457694fe3109791b6be8f75bf157b8c8`, MD5 `1355eccce09d3e9554ff9120387f64b0`; the library's file
  is not changed).

### The movie

`fceux/xipov3-mightyfinalfight.fm2` (the zip's own name, FM2 version 3, `emuVersion 22020`, `NewPPU 0`,
`fourscore 0`, ports 0 and 1 pads), 29 217 frames. No row has a command (no reset: frame 1 is the
power-on). Pad 2 is never pressed. The author: Xipo (his third version; it obsoletes publication 1062M,
9:06.62, with Haggar), published 2017-10-26.

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 29 217 frames in about a
minute; the last `f` line is 29 217; 12 frames lagged — the game runs at 60 Hz. The capture is 41 MB
(`fceux/movie_capture.play.txt`, gitignored).

- **The round is `$61` (0-4), its part `$60` (0-2), and `$67` counts the parts of the whole game
  (0-14)** (`src/experiments/rare-cells.ts`: the cells that change seldom; `src/experiments/capture-areas.ts`:
  on the capture, `$67` steps once on each of the 14 frames below and `$61`/`$60` step with it, `$67` =
  `$61` × 3 + `$60` on every frame of play). The status bar's `RD n` is `$61` + 1 on the stills
  (`src/experiments/run-stills.ts`: `runs/stills/`).

  | `$67` | from movie frame | round | part | the stills |
  | --- | --- | --- | --- | --- |
  | 0 | 6 (title) | 1 | 1 | a street of shops, MOTEL, a café |
  | 1 | 2 549 | 1 | 2 | a street by a cinema (MOVIE NOW OPEN), barrels |
  | 2 | 4 104 | 1 | 3 | a warehouse of crates, the boss; ROUND 1 CLEAR |
  | 3 | 5 342 | 2 | 1 | a purple park at night |
  | 4 | 7 147 | 2 | 2 | a car park by the river |
  | 5 | 9 641 | 2 | 3 | the riverside, a green lawn; BONUS STAGE (the car) |
  | 6 | 12 624 | 3 | 1 | a fence under trees, holes in the pavement |
  | 7 | 14 254 | 3 | 2 | a hall of red curtains |
  | 8 | 16 241 | 3 | 3 | a wrestling ring, the boss |
  | 9 | 17 143 | 4 | 1 | a factory of crates (C-51) |
  | 10 | 18 838 | 4 | 2 | a dark lift going down (B1) |
  | 11 | 19 810 | 4 | 3 | a Chinese restaurant |
  | 12 | 23 547 | 5 | 1 | a ship's side, then a deck with a pool |
  | 13 | 25 789 | 5 | 2 | a golden door, a hall of windows |
  | 14 | 28 227 | 5 | 3 | the glass hall over the city, the last boss |

## 3. The run in step on the headless NES (`src/run.ts`, `src/sync.ts`, `src/machine.ts`)

Double Dragon III's `src/machine.ts` (MMC3, FCEUX's power-on and dot clock, from TMNT III and Bad Dudes)
plays the movie here unchanged: `sync.ts --off 0 --at240` compares every RAM cell but `$00-$0F` and the
stack page at line 240 of every frame with the capture: **0 of 29 215 frames differ**. No seed had to
be put in. From here `new Run(); run.to(f)` is the machine as FCEUX had it after movie frame f.

## 4. Where a part lies in the cartridge (`src/level.ts`, `src/render.ts` → `out/levels/part-<nn>.png`)

Found by following the nametable writes back to the ROM (`src/vram-origins.ts`, `src/who-writes.ts`): the
NMI copies a column list from `$0780` (`$C201`, PPUCTRL's +32 step); the column is built at
`$E4DF`-`$E6AA` in the fixed bank from tables in the round's bank (`taint.ts`: the tiles come from PRG
`$03B00-$03EFF` in round 1). `src/level.ts`'s header has each step with its address; in short:

- **The camera** is `$2D:$FC` (`src/experiments/wrap-cells.ts fc`: `$2D` steps up on each of the 35
  frames `$FC` wraps; `src/experiments/cell-trace.ts`: `$FC` is copied to `$7D` for the NMI's `$2005`).
- **The round's bank** at `$A000`: `$C1F8 + round` = 1, 5, 7, 9, 13 (`$C1DF`, `$22` = the round).
- **A part's header**, 48 bytes at `$AE60 + 48 × part`: bytes 0-7 the screens left to right, byte 8 =
  flags `$20` | the last screen's index (`$2C`: the camera stops there), bytes 24-25 the background's
  two 2 KB CHR banks (`$E8/$E9`: `src/experiments/part-ranges.ts` shows those cells take the header's
  values in each part), bytes 28-43 the background palette.
- **A screen** is 5 × 8 blocks of 32 × 32 px at `$AF00 + 64 × screen`; **a block** four metatiles at
  `$B700 + 4 × block`; **a metatile** four tiles from `$BB00/$BC00/$BD00/$BE00 + metatile` and a palette
  quarter from `$BF00 + metatile`.
- **The playfield** is nametable rows 4-23 (screen lines 32-191) under a 32-px status bar, with 48 px of
  status bar below. The column's first tile is then set to 0 (`$E5F6`): the blocks' top tile row is
  never drawn (`drawnTile`).
- The 15 parts (`src/render.ts`): 4, 4, 2 / 4, 5, 2 / 4, 4, 1 / 4, 1, 3 / 4, 4, 3 screens.
- **Palettes** (`src/experiments/part-palettes.ts`, header against the PPU on a frame of each part): the
  same in 7 parts; in 7 one colour differs (a colour the game cycles: round 1-1's sign `$15`/`$05`);
  round 1-3's header palette is all `$0F` — the warehouse's is put in by other code (PRG `$02E00`,
  `PAL=1 src/vram-origins.ts 4104 4300`). The maps are drawn with the PPU's palette on a frame of each
  part (`render.ts LOOK`).
- **A new part is built a column a frame while the background palette is all black**
  (`src/experiments/transition.ts 2540 2640`: 18-ish nametable cells a frame from 2 549 to 2 581, the
  palette `$0F` until 2 588), and the round's card (the map of Metro City, `$98` = `$FF`) is a picture
  of its own (bank 4's tiles, `$C241`).
- **Round 2-2 has a band scrolled apart**: the IRQ at line 109 starts the street at the camera's x;
  the river and the skyline above it stand at x = 0 (`src/experiments/line-scroll.ts 8180`:
  the lines' x at frame 8 180 are 0 down to line 108, 203 from 109). That band shows the same ring of
  columns as the street.

### The maps against the game (`src/check.ts 10`, `TAG=1`)

On every 10th frame of play from 480 to 29 216, every field line sampled at two points of every tile and
the nametable's tile and attribute quarter compared with the map's (a band's lines through the ring of
columns under the camera): **33.4 million points; 0 quarters differ; 10 176 tiles differ, all of them
from bank 0's scene patches** (TAG: PRG `$01800-$019FF`). 4 594 more at the camera's edges (the column
just uncovered, written a frame after it shows).

The scene patches (`$987A`, bank 0): patch Y's nametable list at `$989A/$989E + Y` (`$98A2`, `$98DA`,
`$9918`, `$9927`) is copied into the NMI's buffer. `src/experiments/scene-patches.ts` lists the run's
calls: patch 0 on frame 2 609 (round 1-2, camera 0: the door at the left of the cinema street), patches 1
and 2 on 4 031 and 4 033 (round 1-2's end, camera 768), patch 3 on 16 223 (round 3-2's end, camera 768).
The maps show the cartridge's map without them.

## 5. The page's maps (`src/seen.ts`, `src/maps.ts`, `src/take-pack.ts`, `src/play/`)

- **One map a round** (`src/maps.ts`), its three parts left to right with a 16-px gap, named after the
  round card's map of Metro City (its dot on SLUM, RIVERSIDE, OLD TOWN, FACTORY, BAYAREA for rounds 1-5:
  `src/experiments/run-stills.ts 380 5400 12700 17200 23600`).
- **What the run shows** (`src/seen.ts`): the camera passes over every column of every part; only each
  part's first tile column is never shown, under the 8 px PPUMASK hides. The maps draw it dimmed.
- **The run on the page** (`src/take-pack.ts` → `out/levels/take.bin.gz`): per frame the PPU's state as
  Double Dragon III's pack has it, the field's place (screen line 32 at the camera on the part's piece);
  shown while `camera.ts inField` (rendering on, the field's lines at their rows, the palette not all
  black, no round card): 27 127 of 29 217 frames.
- **The frames off the field are played too** (`src/play/player.js`): a round runs from its first frame
  (`$67` in it) to its last, and a frame off the field is drawn as the PPU drew it (its lines 32-191)
  where the round's field last was. What they hold (`src/experiments/dark-frames.ts`: every stretch off
  the field with a picture every 20 frames; `src/experiments/frame-strip.ts`):
  - the round's card, 157-161 frames: ROUND n over the map of Metro City (5 333, 12 615, 17 134, 23 538);
  - round 1's hole, 4 099-4 222: black while part 1-2 is built (to 4 155), then the hero falls through the
    dark (4 156-4 222: the sprites alone, background palette all `$0F`) and lands in 1-2;
  - the fades between parts, 40-48 frames (2 544, 7 138, 9 632, 14 245, 16 232, 18 829, 19 801, 25 784,
    28 222): black but for 1-5 frames of the next part's status bar;
  - round 4's lift (part `$0A`, 18 936-19 791): every other frame the field's plane y at line 32 is 271 —
    a black stretch of the nametables — and only the sprites (the fighters, B1 and the lamps) show; the
    page drew those frames all black before.
- **The hero's path**: x `$0380:$0360` (slot 0's x, `src/experiments/cell-trace.ts 600 1100 fc 2d 360
  380`: the hero stands at camera + 128 while the camera follows), y the ground line `$36` + 16. `$03C0` is
  the hero's y and climbs in a jump; `$36` keeps the ground (`src/experiments/ground-cell.ts 690 720`: the
  cells equal to `$03C0` before the jump at 691 that keep it to 720 are `$36`, `$A6`, `$056C/D`; `$36`
  follows the hero's y on the ground through round 1, `cell-trace.ts 600 3000 3c0 36`). The feet are 16-17
  px under it on standing frames (`src/experiments/feet-fit.ts`: the lowest sprite line near the hero; the
  other values are frames where an enemy stands near).
- `src/play/server.ts` serves the page on port 4383 (`launch.json` "maps-mighty-final-fight").
- **The seams, set by eye in the workshop** (as Cliffhanger's and Jackie Chan's): the page's "seams"
  switch (not on the site) shows each round's parts as maps of their own (`out/levels/piece-<nn>.png`,
  maps.ts), named 1-1 … 5-3; a part picked moves by the arrows (8 px, Shift 1, Alt 64) or snaps to its
  neighbour, the parts after it in the round along (`gluedTo`) — but the first part moves alone (it would
  carry the whole round: moved down, the round came back up and the first part seemed stuck, the user saw
  it); a part taken past the top or left edge grows the round that way. Save posts the shifts to the server
  (`POST /joins` → `data/joins-user.json`, per part id `{ dx, dy }`), maps.ts lays the rounds anew in a
  moment (the parts' palettes kept in `out/levels/looks.json`) and the run is re-packed in the
  background (`runs/take-pack-joins.log`). Till then the frames and the route follow the moved parts:
  take-pack.ts writes where each part lay (`out/levels/take-places.json`), `src/play/places.js` shifts
  a packed place by its part's move. The re-pack with no part moved gave the same take.bin.gz byte for
  byte. **The user's seams (2026-11-25, `data/joins-user.json`)**: 1-1 and 1-3 under 1-2, 2-2 and 2-3 closed
  up, 4-2 and 4-3 under 4-1, 5-2 closed up; the run re-packed on them (`take-places.json` = maps.json).

## 6. The objects (`src/objects.ts`, `src/objects-table.ts` → `out/levels/kinds.json`, `src/kind-names.ts`)

- **Sixteen slots, each field 16 bytes**: `$0300 + slot` the state (bit 7 alive), `$0320` the animation
  set the slot is drawn from, `$0330` a copy, `$0360/$0380` x, `$03C0` y, `$0480` the spawn list's
  entry, `$0490` energy, `$0560` flags, `$0570/$0580/$0590` the animation's frame, number and timer
  (`src/experiments/slot-table.ts 1000 32`: slot 0 the hero, slots 12-13 two enemies; the spawner
  `$80E4` writes `$0300` and `$0310`, `$0320` and `$0330` alike, so the fields are 16 apart).
- **The sprite drawer** `$EA58`-`$EB8A` draws slot X: `$0320,X` picks the PRG bank pair at `$EB93 + set`,
  `$0580,X` the animation in it (`$8000/$8080`), whose frames point at `$8100/$8200` (pieces) and
  `$B100/$B200` (offsets). The sprite CHR banks that go with a page are the ones the mapper holds after
  the frame (`src/experiments/slot-picture.ts 4624 12`: round 1's boss whole with those, torn with line
  140's; `src/experiments/oam-owners.ts 4624`: the owners of all 34 sprites).
- **The spawn lists** (`src/objects.ts`, `src/experiments/list-pointers.ts`): `$80E4` (bank 8) puts entry
  Y of the part's list into the free slot from 13 down when the camera reaches the entry's x (`$80C2`).
  The list is five arrays in bank 8 — x high, x low, y high, y low, kind — at `$74`, `$72`, `$78`,
  `$76`, `$7A`, the last entry x = `$FFFF`; 3-9 entries a part (`$8294`-`$8441`). The kind k picks a
  4-byte record at `$8442 + 4k` (its byte 1 goes to `$0320`: the object's type; byte 2 to `$0580`) and
  one at `$85E6 + 4k` (`$0490` energy, `$04F0`, `$05B0`). `src/experiments/kind-reads.ts 6000`: only
  `$8132`-`$8147` read the records, once for each of the 15 list births before frame 6 000.
- **A type and its set** (`src/experiments/birth-types.ts`: a birth is a write to `$0300 + slot` that sets
  bit 7, its type the last value written to `$0320 + slot` before it): the list's types are born from
  `$8177`; types `$40`-`$5E`, `$37`, `$38`, `$3D`, `$3E` are then drawn with another type's set (a second
  look of a `$2x/$3x` character: `$40` → `$21`, `$43`/`$49` → `$22`, `$56` → `$23`, …). The lift's
  objects (`$62`, `$63`), the rolling barrels (`$91`, from the thrower type `$94` the list puts in rounds
  1-2, 2-2 and 3-2) and the bonus stages' drums (`$72`, 40) are born from `$F2B7`. 91 births are type 0:
  a wave's enemy, given its set after the birth (`w` + the set in the table); a type-0 birth in a slot
  that holds a life is that object up again (710 such writes, from a dozen places).
- **The table**: 66 kinds with a picture each (the drawer's own sprites, on the frame with most of them
  in play): the three heroes, 6 bosses, 45 enemies (types and waves), 3 things to pick up, 4 thrown or
  broken things, the lift's sign and lights and the GO sign. Left out: 7 kinds never drawn (the thrower
  `$94`, the scene objects `$61`, `$64`, `$65`) and the boss fight's lock `$6E` (a list entry with y = 1 in
  every boss part, drawn as no pixel). Names by look; the bosses (Damnd, Sodom, Wong Who, Sodom in red,
  Belger) by their Final Fight names, which their pictures match. Damnd comes twice: type `$68` at the end
  of round 1-2 (the scene of patches 1-2, §4), type `$80` in the fight of round 1-3.

## 7. The heroes, their levels and the food

- **The character is `$34`**: 0 Cody, 1 Guy, 2 Haggar (`src/experiments/hero-poke.ts`: `$34` set on the
  select screen at frame 312, the TAS played on to 700: the stills show Cody in jeans with EXP 000/033,
  Guy with 000/027, Haggar with 000/125 and a level bar of four; the TAS presses Down once on the select
  screen, frame 310, and `$34` goes 0 → 1, `src/experiments/frame-diff.ts 309 314`). The hero's slot
  keeps set 0 for all three: the character picks the sprites' banks.
- **Level `$6B`, experience `$6C/$6D` (BCD)** (`src/experiments/value-cells.ts`: the one cell that holds
  the status bar's EXP on six stills is `$6C`; `cell-trace.ts 480 29217 6b 6c 6d 3a`: Guy reaches level
  5 on frame 15 628 and the bar shows ---/--- from then).
- **The experience a blow gives** (`$8A31`-`$8ACD`, bank 12): `$FC10 + $A7` (the hero's blow), its two
  BCD digits added; a level-up when the sum reaches the character's next threshold (the routine per
  character at `$89F2`, `$8A08`, `$8A1E` from the jump table `$8ACE`):

  | character | thresholds (`lo/hi` tables) | levels | energy per level (`$3A`, `$8BB0`/`$8BB6`/`$8BBC`) |
  | --- | --- | --- | --- |
  | Cody | 33, 54, 90, 147, 250 (`$8AD4/$8AD9`) | 0-5 | 64, 72, 80, 88, 96, 104 |
  | Guy | 27, 45, 74, 122, 210 (`$8ADE/$8AE3`) | 0-5 | 48, 56, 64, 72, 80, 88 |
  | Haggar | 125, 193, 370 (`$8AE8/$8AEB`) | 0-3 | 80, 88, 96, 104 |

  A level-up fills the energy to the new level's (`$8AA2`-`$8AB4`); the energy bar is 8, 6 and 10 tiles
  wide (`$9B18`, bank 0: `$3A` = `$40/$30/$50` + 8 × level). `src/experiments/cell-writes.ts 3a 480`:
  `$3A` 30 → 38 → 40 → 48 → 50 → 58 at Guy's five level-ups, all from `$8AB4`.
- **What a level opens**:
  - **the damage of every blow**: per character and level a 35-byte table by the blow `$A7` (`$8638`-`$8683`,
    reached through `$87B6/$87BC` (Cody), `$87C2/$87C8` (Guy), `$87CE/$87D2` (Haggar) by level): Cody's at
    `$87D6`, `$87F9`, `$881C`, `$883F`, `$8862`, `$8885`; Guy's levels 0 and 1 share `$88A8`, then `$88CB`,
    `$88EE`, `$8911`, `$8934`; Haggar's `$8957`, `$897A`, `$899D`, `$89C0`;
  - **the special move**: holding toward the way the hero faces and pressing B (`$14 & $0F` = the facing
    `$31`, `$16 & $F0` = `$40`) starts the character's move `$FCCE + character` — for Cody and Guy from
    level 3, for Haggar from level 1 (`$D331`-`$D372`);
  - **the speed of a thrown enemy** (bank 12 `$975C`, `$9986`: `$9A33/$9A39` by level → `$0420/$0430` of
    the slot: 3.62, 3.91, 4.09, 4.53, 5.22, 5.66 px a frame);
  - **a count of frames by level** in the hero's code (bank 0 `$913F`: 20, 18, 16, 14, 12, 10 at `$9147`).
- **Things to pick up** are sets `$10`-`$13` and `$69` (`$9E9F`, bank 3: no more than two at once). Eating
  (`$8B77`-`$8BA9`): if the energy is below the level's, it gains `$FCC0 + (animation & $0F)` — the apple
  (`$60`) 32, the roast meat (`$61`) 127, i.e. full (two more, `$62` +48 and `$63` +16, are in the table
  but in no list of the run), up to the level's energy; at full energy the hero gets experience instead,
  `$FC10 + ($FCD1 + animation − $60)`: 24, 32, 16, 8. The run's food lies in the lists of rounds 4-3, 5-2
  and 5-3 (kinds `$02`, `$03`) and comes out of the barrels; the TAS never eats (`cell-writes.ts 3a`:
  no write but the level-ups and two blows taken). **Not proved by play**: putting the hero on the food
  (`src/experiments/food-try.ts 19861 72 168`, walking over it and pressing B) did not pick it up — debt.
- **Weapons**: what is thrown at the hero — knives (`$2E` from the hooded men, `$06` in rounds 4-5), the
  rolling barrels (`$91`), and the bonus stages' oil drums (`$72`) to break; the run shows no weapon the
  hero picks up. GameHacking.org has an "Always Have Weapon" cell (`$A9`, CRACKdown; `$C80D` clears it
  at a new game): not tried here — debt.

## 8. Hacks (`src/hack-sets.ts` → `src/cheats.ts` → `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)

### The known codes (`fceux/KNOWN-CODES.md`, `src/known-codes.ts`)

GameHacking.org's page for this cartridge (CRC32 `3F78037C` = this PRG+CHR's) has 68 entries: 56 Game
Genie (76 codes, most of them Galoob's book) and 12 RAM. **All 76 codes' compare bytes are this
cartridge's** (`src/known-codes.ts`: each in its bank; the `$C000-$FFFF` ones in the fixed banks 14-15).
The ones measured (`src/experiments/hack-try.ts`, the run from a frame, the codes on, without and with):

| set | codes | measured |
| --- | --- | --- |
| Start on round 2-5 (terpsfan101) | `PASGIYAA` … `GASGIYAA`: `$C755 LDY #0` → n | from the power-on, frame 700: `$22` (the round's bank) 1-4 for 0, `$61` and `$67` stay 0 — the place moves, the card and the status bar still say round 1 (the stills `round-2.png` … `round-5.png`: the park, Old Town, the factory, the ship) |
| Invincible (gedowski) | `EAXKNYAA`: `$CF2F` `$00` → `$80` | Guy walks right 120 frames from 600 and stands (`src/experiments/stand-hit.ts 600 120 2000`: hit from 829): frame 2 400 the game's energy 4 and lives 4, with it 48 and 5 |
| Infinite health (terpsfan101; Galoob's "Protection from most hazards") | `SZXNUPSA`: `$F92B STA $3A` → `LDA` | the same: 4 and 4, with it 48 and 5 |
| Infinite lives (Galoob) | `SZKSNIVG`: `$DD4F DEC $3E` → `LDA` | the same to 2 900: lives 3, with it 5 |
| One hit kills (nolberto82) | `GNVAITEO SNVATTGE`: `$86E5-6` (bank 12) | the run's pads from 590: round 1's slots 12-13 die on 889, 1 153, 1 232 …, with it 748, 750, 2 119 … |
| Guy is much stronger (Galoob) | `OZSATVOU AGSAYVEZ XTSEAVEE`: `$8656` (bank 12) `LDA $88A8,Y` → `LDA #$40; NOP` | the same deaths as one hit kills |
| Hit anywhere (nolberto82) | `APVYNEAU TASAXOPO`: `$F867` `$38` → `$18`, `$8952` (bank 8) `$19` → `$0E` | the run's pads from 590: the slots die on 865, 968, 1 385, 1 458, 2 259 |
| Experience 20 a blow (Galoob) | `OXKAXZSX AXKAUZIA`: `$8AC2` (bank 12) `LDA $05` → `LDA #$20` | frame 1 700: the game level 0 EXP 19, with it level 1 EXP 0 |
| The special attack costs no energy (terpsfan101) | `SZSANASA`: `$8857` (bank 0) `STA $3A` → `LDA` | frame 1 000: the game's energy 42 after the A + B of frame 953, with it 48 |
| Maximum level (VisitntX) | `$006B` held at 5 | frame 1 000: the energy 48 with it (the held cell answers the game's reads; the RAM keeps 0) |

**The compares at `$8000-$BFFF`, read-hooked over the whole run** (`hack-try.ts`'s `reads`): `$86E5` is
read with banks 6 (`$34`), 10 (`$0E`), 12 (`$90`), 2 (`$03`) and 4 (`$C7`) under it: the compare `$90` is
bank 12's alone; `$86E6` the same with `$04`. Galoob's Guy codes: `$8656-$8658` are read with banks 6, 12,
4, 8 (and 2 at `$8658`) under them, the compares `$B9 $A8 $88` bank 12's alone. nolberto82's hit anywhere:
`$8952` read with banks 6, 4, 2, 0 and 8, the compare `$19` bank 8's alone; it lands blows sooner (round
1's slots die on 865, 968, 1 385 … for 889, 1 153, 1 232 …). Galoob's experience: `$8AC2/$8AC3` read with
banks 6, 12, 8, 2, 0, the compares `$A5 $05` bank 12's alone. terpsfan101's special: `$8857` read with banks
6 (`$C1`) and 0 (`$85`), the compare bank 0's. Ours: `$8A92` read with banks 2, 8, 12, 0 — `$2F` bank 12's
alone; `$8AA1` with 6, 12, 8, 2, 0 — `$20` bank 12's alone. (`runs/hack-try.txt`, the whole run read-hooked
once a set; its invincible/health/lives lines are an older test that only stood still, the ones above are
`READS=0 hack-try.ts invincible health lives` → `runs/hack-try-hero.txt`.)

### Ours

- **The special move from level 0**: `AAUSZLLA AAKILLPA` — `$D33A` `$03` → `$00` and `$D343` `$01` → `$00`
  (the fixed bank: the level compares of §7's gate). `hack-try.ts specialAtOnce`: Guy at level 0, B held
  from 605 and right pressed on 610: the hero's state `$30` takes 0, 3, `$0C` (a blow) in the game, 0, 3,
  `$27` (Guy's special, `$FCCF`) with it.
- **Every blow raises a level**: `AEOAXXYZ AEXAOZAZ` — `$8A92` `$2F` → `$00` and `$8AA1` `$20` → `$00`
  (bank 12: both `BCC $8AC2` past the level-up made to fall through). `hack-try.ts levelPerBlow`: frame
  1 300, the game level 0 EXP 16 energy 42, with it level 3 EXP 0 energy 72. (One code alone was not
  enough: with `$8A92` only, the thresholds under 100 keep their own branch, level 0 at 1 300.)

### The chapter

`src/cheats.ts` → `cheats.json` (15 cheats, 21 codes and one held cell, the cartridge's PRG+CHR SHA-1);
`src/hacks.ts` → `~/xrom/public/hacks/mighty-final-fight`: the four round starts as stills, and four
clips — invincible (Guy stands among round 1's thugs: the game's bar empties, with it it stays), one hit
kills (the run's own pads), the special move from level 0, every blow a level (the LEVEL bar under the
field, labels below).

## 9. On the local xrom

`~/xrom/src/content/games.ts`: 'mighty-final-fight' (after double-dragon-3: Run, Maps, Hacks, Objects;
no art), a RELEASES row in `src/components/site/model.ts`; `public/maps/mighty-final-fight`
(`src/public.ts`, then `scripts/repack-maps-png.mjs`), `public/art/mighty-final-fight` (`src/previews.ts`,
`src/objects-preview.ts`, `scripts/tile-media.mjs`), `public/hacks/mighty-final-fight` (`src/hacks.ts`).
Not committed there (the user pushes through /deploy-queue).

## Debt

- **Food not eaten in play**: the eating code and its tables are read (§7), but putting the hero on the
  apple of round 4-3 (`food-try.ts`) did not pick it up; the condition of `$9ED2` (the hero's state and
  blow `$A7`, the touch) is not worked out. The things `$62`/`$63` (food in the table, not in the run) and
  `$69` (round 4's lift, `i5e`) are not seen eaten either.
- **The special move's name and look per character** (Cody `$23`, Haggar `$10`): only Guy's (`$27`) was
  started; the per-level damage tables (§7) are read but not set beside the blows `$A7` by name.
- **"Always Have Weapon" (`$A9`)**: not tried; which weapon the hero holds is not known.
- **Music and effects** are not told apart on the maps page (owner 0 for every write).
- **No art** (logo, font, cover) for xrom; no Capcom bio check needed (Capcom is there).
- **Known codes not measured one by one**: the energy-at-start, weaker/stronger Cody and Haggar, credits,
  skip-intro and "Disable Enemy Blocking" codes are decoded and their compares are this cartridge's
  (`known-codes.ts`), but not played; they are not in cheats.json.

