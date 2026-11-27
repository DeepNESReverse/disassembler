# Super Mario Bros. (World) — what is known, and the experiment behind each claim

Cartridge: `Super Mario Bros. (World)`, mapper 0 (NROM), 32 KB PRG, 8 KB CHR, vertical mirroring,
read in place from `~/roms/dendy/nes` (`src/rom.ts`, `SMB_ROM=` to change it; never copied here).
The speedrun is HappyLee and Mars608's "warpless" TAS, TASVideos publication 3728M (18:36.78,
FCEUX 2.2.1, console-verified): `fceux/happylee_mars608-smb-warpless.fm2`, 67 117 frames, one pad
(port 1 is declared but never pressed), no four score. Warpless, so all 32 levels are played. It is
used only for where a player goes.

## 1. The cartridge is the TAS's

- The movie lists its ROM as `Super Mario Bros. (JU) [!]`, `romChecksum` base64
  `jjYwGG411HcjG/j9UOVM3Q==` = MD5 `8e3630186e35d477231bf8fd50e54cdd`. FCEUX sums the PRG and CHR
  only, and that is the MD5 of everything past the header of our copy: the same cartridge.
- Our copy: whole-file SHA-1 `33d23c2f2cfa4c9efec87f7bc1321ce3ce6c89bd`, MD5
  `f94bb9bb55f325d9af8a0fff80b9376d`; PRG+CHR SHA-1 `facee9c577a5262dbe33ac4930bb0b58c8c037f7`.
  Its header is NES 2.0 (byte 7 = `$08`).
- **FCEUX gets an iNES 1 copy**, written outside every repo as
  `~/roms/tas/Super Mario Bros. (World) (iNES).nes` (the same 40 960 bytes behind a plain
  `NES 1A 02 01 01 00` header). Its whole-file MD5 is `811b027eaf99c2def7b933c5208636de`, the
  file the TAS's site calls `Super Mario Bros. (W) [!].nes`. The original is not touched.
- The movie's first row has the reset command (`|1|`): that is FCEUX's power-on, as on Bad Dudes.

## 2. The capture — FCEUX, unattended

`capture.sh` on FCEUX 2.6.6 with the iNES copy (2026-11-27): 67 117 frames, 53 lagged
(`src/experiments/lag-at.ts`: frames 1-8, then one at almost every level change), 58 MB, gitignored.
The movie synced in FCEUX: its last `f` frame is 67 117, the level cells change 31 times in order
(`src/experiments/capture-areas.ts`), and on the last frame the game is in 8-4 with the mode cell
`$0770 = 2` — the end of the game.

The cells, as the run shows them (names are for reading; each is what the run proves):
- `$075F` the world, 0-7; `$075C` the level in it, 0-3 (both `$FF` on the power-on frame);
- `$0760` the area within the level (changes at pipes, castle bridges, starts);
- `$0770` the mode: 0 on the title, 1 while playing, 2 the victory after a castle's axe (the room
  after Bowser: Toad or the princess, `runs/toad-debug.ts`; at the movie's end, 8-4's).

The levels start on these capture frames (one more than the movie frame of the lag that loads
them): 1-2 1944, 1-3 4488, 1-4 6228, 2-1 7929, 2-2 9926, 2-3 13415, 2-4 15453, 3-1 17070,
3-2 19046, 3-3 21063, 3-4 22723, 4-1 24340, 4-2 26568, 4-3 29238, 4-4 30877, 5-1 32725,
5-2 34680, 5-3 36760, 5-4 38420, 6-1 40037, 6-2 42055, 6-3 44156, 6-4 45921, 7-1 47538,
7-2 49451, 7-3 52940, 7-4 54978, 8-1 57015, 8-2 60062, 8-3 62205, 8-4 64306.

## 3. The TAS plays on the headless NES in step with FCEUX

Nothing of T2's power-on fixes was needed but the RAM pattern (`src/machine.ts`, kept): the game
draws no random seed from the vblank wait. `src/replay.ts` (straight from the .fm2, no capture)
passed all 31 level changes on the very frames FCEUX's capture has them.

`src/sync.ts --off 2` with the sprite page left out (`IGNORE=200…2ff`): **5 of 67 115 frames differ,
each for that frame alone** — 17408 (`$0300 $06D4`, the VRAM buffer) and 28157-28168 in 4-2
(`$0340 $071F $0721 $0773`: the second VRAM buffer and the column counter one step apart, back the
next frame). None is a lag frame; they look like where in the frame the NMI's work stands at
FCEUX's line 241, not followed further. `new Run(); run.to(f)` is the game as FCEUX had it after
movie frame f: `src/experiments/stills.ts 1000 17408 49000 67117` draws 1-1, 3-1, 7-1 and 8-4's
axe on the last frame.

## 4. Where a level is built: the column, the metatiles, the area parser

Followed back from the nametable writes (`src/vram-origins.ts 300 360`, `src/who-writes.ts`,
`src/experiments/call-stack.ts`):
- The NMI's `$8EBB` copies VRAM buffers to the PPU. The column of 13 metatiles from y 32 is put in
  the buffer `$0341` by `$88AE`, from `$06A1-$06AD` (`src/who-writes.ts 300 330 341 3a0`).
- A metatile is a byte: bits 6-7 its palette and its table (`$8B08/$8B0C` → `$8B10 $8BAC $8C64
  $8C8C`), bits 0-5 × 4 its four tiles, top-left, bottom-left, top-right, bottom-right.
- `$06A1-$06AD` is filled by `$93FC` (`$9408` clears it), run from the NMI through the task table at
  `$92CB` (`$92BC`, the task index `$071F` counting down from 8): `$93FC` the column, `$88AE` twice
  (its two tile columns), `$92DB` the next column (`$0726` 0-15 within the page `$0725`, `$06A0`
  the block buffer's column 0-31).
- The area's start is `$8FE4-$9060`: RAM cleared (`$90CC`), the page the area is entered at
  (`$0751` when `$0752` says a pipe led there) into `$071A $0725 $0728`, then `$9C22`.

## 5. The areas (`src/level.ts`)

- An area is a byte (`$0750`): bits 5-6 the type (`$9C09`: 0 water, 1 ground, 2 underground,
  3 castle), bits 0-4 its number. Bit 7 is not part of it: in the enemy data it moves to the next
  page (§9). `$9C22` takes the area data pointer `$E7/$E8` from `$9D2C/$9D4E` at `$9D28[type] +
  number` and the enemy data pointer `$E9/$EA` from `$9CE4/$9D06` at `$9CE0[type] + number`, then
  reads the area's 2 header bytes: byte 0 bits 0-2 the foreground (`$0741`, or with 4-7 the
  background colour `$0744`), bits 3-5 the entrance `$0710`, bits 6-7 the time `$0715`; byte 1 bits
  0-3 the terrain `$0727`, bits 4-5 the scenery `$0742`, bits 6-7 the platforms `$0733` (3: the
  cloud level `$0743`). 34 areas: 3 water, 22 ground, 3 underground, 6 castle.
- The levels: `$9C13` gives the area of world `$075F` as `$9CBC[$9CB4[world] + $0760]`. World 1 is
  `25 29 C0 26 60`: 1-1, the walk into the pipe (`$29`, before 1-2, 2-2, 4-2, 7-2), 1-2, 1-3, 1-4.
- **The areas are built by the game's own code**, not by a copy of its rules: `area()` sets
  `$0750 $075F`, calls `$8FE4` on the headless CPU, then `$93FC` and `$92DB` column after column
  and keeps `$06A1-$06AD` each time (no PPU, no NMI: `call()` runs a routine to its RTS). It goes on
  to 32 columns past the column where the area data's end mark `$FD` is read.
- `$0750` is not the area on screen: the enemy data's pointers set it as the player passes them —
  it is where the next pipe leads (`src/experiments/cells-at.ts`: `$C2`, 1-1's bonus room, while
  1-1 is played). The area on screen is the one `$9C22` read last.

## 6. The picture (`src/render.ts` → `out/levels/<area>.png`)

The background is the CHR's `$1000` half. The palette is the game's (`$85BF`): the VRAM buffer
`$85BB[type]` of `$805A/$806D` (1 water `$8CA4`, 2 ground `$8CC8`, 3 underground `$8CEC`, 4 castle
`$8D10`), the backdrop `$85CF[$0744 or the type]` written to `$3F10` by `$85F1` (the night and
snow levels' black or blue sky), and with mushroom platforms (`$0733 = 1`, `$8643`) buffer `$0B`.

**Night and snow** (user, 2026-11-27: 3-1 should be dark). The background colour control `$0744` is
the header's or an area object's: the object handler `$96C6` (reached from the dispatcher `$9565`)
sets it part way, in 3-1 (`$24` → 6), 6-1 (`$2E` → 4) and 7-1 (`$33` → 5), each at column 6 — from
the start, as the parser builds the first screens (`src/experiments/background-changes.ts`; the run:
`$0744 = 6` written at `$96E9` on frame 17222). With it set, `$85E3` loads the buffer `$85C7[$0744]`
over the area's palette: 4 none (night: only the backdrop black), 5 → 9 (snow by day: palette 0
`30 00 10`, the trees white, the pipes grey), 6 → 10 (the same at night), 7 → 4 (the castle's
palette: 6-3 grey). level.ts keeps `$0744` per column; a column is drawn with the palette in force
when it stands mid-screen (the parser runs about 12 columns ahead of that).

## 7. The areas against the game, every frame (`src/check.ts`)

For every frame in play (`$0770 = 1`, `$0772 = 3`) the camera — the page `$071A` and x `$071C` as
the frame starts, the scroll the NMI before set — falls on the PPU's line 120 (the nametable
plane's x = the camera mod 512) on all but 5 frames, each the first frame after a pipe (the screen
still black at scroll 0). Then every tile on screen below the status bar (rows 4-29) and its
palette is compared with the area built by `$93FC`, at the camera:
**57 627 frames, 46 801 586 tiles: 0 differ unexplained, 57 622 frames wholly clean.**
103 385 tiles differ where the game changed the level as it was played, told apart in two ways:
- the block buffer `$0500` (2 pages × 13 rows × 16 columns, `$94F7` writing it through the pointer
  `$9BE1` gives) holds another metatile than the area there. The buffer keeps only metatiles from
  `$9504[palette]` up (`$10 $51 $88 $C0`, `$94EE`), the solid ones; others it keeps as 0. A hit `?`
  block (`$53-$56` → `$57-$5A`), a broken brick, a coin taken;
- the cell (or its attribute byte) was last written through the buffer `$0300`, not the column
  renderer's `$0341`: the balance lifts' ropes (`$A2/$A3`) in 3-3, 4-3 and 6-3, and in 3-1 the
  hidden 1-up block `$60`, which the game puts in the block buffer only on a condition the area built
  from cleared RAM does not meet (`runs/probe31.ts`: the buffer has `$60` at column 82 row 3).
A palette on a tile of colour 0 alone is not seen (`$24`, where a hit block left its attribute).

**The castle loops** (`$C08C`, 8-4 frames 64990-65045): with the player on the wrong path the game
takes him, the camera `$071A/$071B`, the column page `$0725` and the enemies' page `$072A` 4 pages
back and reads the area data again from `$9BF8[Y]`. From then on the screen is the area 1024 px
further on than the camera: counted so, those 53 frames are clean.

## 8. The run's course through the areas (`src/area-visits.ts` → `out/levels/visits.json`)

Every stay in an area, with the page it was entered at and the camera's range. 1-1's bonus room is
`$42` page 0 (frames 614-942), its way back `$25` page 10; the x-2 levels go intro `$29` → their
area → **the exit is area `$25` from page 11 — the end of 1-1 itself**, in 1-2, 2-2, 4-2 and 7-2;
8-4 is `$65` entered at pages 0, 7, 12 and 16 through its pipes, with the water area `$02` between.

## 9. The enemy data (`src/enemies.ts`)

Read as `$C144` reads `($E9),Y`: `$FF` ends it; byte 0's low nibble `$F` a page select (2 bytes,
byte 1 & `$3F`); `$E` an area pointer (3 bytes, `$C231`: byte 1 the area for `$0750`, byte 2 bits
5-7 the world it is for — taken only if it is `$075F` — and bits 0-4 the entry page `$0751`);
else an enemy (2 bytes: byte 0 x and row in 16-px steps, byte 1 bit 6 second quest only `$06CC`,
bits 0-5 the kind). Byte 1 bit 7 moves to the next page first (`$C17B`). Shared areas carry pointers
for several worlds: `$42` holds 5 one-page bonus rooms (pages 0, 2, 4, 6, 8) shared by 11 levels,
the cloud areas `$2B` (2-1, 5-2) and `$34` (3-1, 6-2), the water `$00` (5-2, 6-2), `$01` (2-2, 7-2).

## 10. The maps (`src/maps.ts` → `out/levels/maps.json`, `out/levels/maps/*.png`)

32 maps, one a level, **every area whole** (by the user's word, 2026-11-27: the first maps cut the
rooms and exits to the screens a player is shown, and he wants the areas whole and the seams his):
the level's own area, the intro `$29` to its left, the exit area to its right, the bonus rooms and
water parts below (each with the page it is entered at under its pointer), the coin heavens and
4-2's vine warp zone (`$2F`) above. From the shared rooms `$42` only this level's room's way back is
followed (its pointer stands on the page after the room). An area reaches one screen past its end
mark or as far as the run's camera went. One piece per area of a level, id `<level>-<area hex>`.

**The exit lies on the pipe it is reached by** (user, 2026-11-27: in 1-2 the pipe up from the
underground did not meet the one Mario comes out of). The two meet at the same scale, one over the
other: the underground's way out is a shaft of `$14/$15` from the ceiling down to the side mouth
Mario walks into (1-2: columns 168-169, x 2688; 4-2: 189-190), the exit area's pipe is the first pipe
top `$12` from the page it is entered at (`$25` page 11: columns 179-180, x 2864, its top at y 176
on the ground at 208). So the exit is laid with that pipe over the shaft and its ground on the
level's ceiling (y 32): 176 px left of the level and 208 px over it in 1-2, 160 px right in 4-2.
A water level (2-2, 7-2) has no shaft — its way out is a mouth `$6B` in the wall (column 189) — and
the pipe is set over that column. The pieces above (4-2's vine area) go above the exit.
`src/experiments/columns-at.ts` prints the columns.
The intro and the exit are glued to the level (`gluedTo`): a seam that moves the level moves them
along, their own seams add (user, 2026-11-27: 1-2's level moved down had left its intro `$29` under
the exit, and the intro's frames lay on 1-1's ground instead of on their own area).

**A bonus room is its own piece** (user, 2026-11-27: every level carried the whole of `$42`, five
rooms, 2624 px; then: the rooms cut at the screen's 256 px were sliced — 1-1's pipe out stands on
columns 15-16, x 240-271, the page-2 room's wall reaches column 64). A room is what the game builds of `$42` (user, 2026-11-27: "a piece or all 5?"): entered at its
page, the parser builds from the page until the area's scroll-lock object (`$970D` flips `$0723`;
`$42` has one a room, at columns 20, 52, 84, 116, 148 — `src/experiments/scroll-locks.ts`), then 4
columns more, and stops while the camera stands (`src/experiments/room-reach.ts 610 950`: in 1-1's
room columns 0-23 built, the lock on frame 631). So a level holds 24 columns (384 px) of `$42`, 16
on screen, and none of the other rooms; the walls past column 55 of the page-2 room are never built.
Past the lock (`src/experiments/past-the-lock.ts`, user, 2026-11-27: "what if one got past it?"):
in 1-1's room on frame 760 the lock `$0723` is read as 0 (Machine.pins) and Mario put past the
pipe out (x 280, the camera with him, or `$B01A` sets him back on the screen the camera stands at).
The camera then scrolls and the parser builds on — columns 24-31 empty, then the next room of `$42`
(page 2, 1-2's and 8-1's) from column 32, whose left wall from floor to ceiling stops Mario at x 498.
Put over the wall (x 530), he walks through that room (its coins taken) past its pointer at page 3,
which for world 1 leads to `$40` page 7, and into its pipe out: the game loads 1-2's underground at
page 7 (frame ~1000), the status bar still saying WORLD 1-1, and he comes up its pipe there. So the
other rooms are not in 1-1 as it is played; the lock and the walls are all that keeps them out, and
each room's way out is chosen by the world, not by the room one came in from.
The room is laid under the pipe that leads
there (user, 2026-11-27: 1-1's room lay at its pointer, page 1, far from its pipe): the pipe one
can go down has the top `$10/$11`, a plain pipe `$12/$13` (`src/experiments/pipes-in.ts`); it is the
first from a screen before the pointer on, since the enemy data are read a screen ahead and the
pointer may stand past its pipe (2-1: pipe column 103, pointer 111; 4-2: 84 and 95, with a warp pipe
at 214 after). Mario goes down 1-1's pipe (column 57) at x 916 = its left + 4 and drops into the
room at its page + 24 (frames 612 and 650), so the room's page is laid at the pipe's x - 20 and the
fall is straight down. Every piece of a level is glued to the level's own (its seam moves them
along); 1-2's room seam was turned into the same place relative to it. Id `<level>-42`, a level's second room `<level>-42p<page>` (6-2: pages 8 and 6);
pictures `42-p<page>.png`. The run's frame in a room lies at the piece's x + camera - `from`
(`take-pack.ts`).

**The pieces are drawn big first, small over them** (user, 2026-11-27: 1-2's intro, laid by him over
the start of the exit area, vanished under it once Mario fell): maps.json lists a level's pieces by
size, the page draws them in that order and the seams editor picks the topmost.

**The seams are the user's** (workshop page, the "seams" switch, after Mighty Final Fight's): a
piece moves by the arrows or snaps to its neighbour; Save → POST /joins → `data/joins-user.json`
(`{ "<id>": { dx, dy } }`), maps.ts lays the levels anew, the run is re-packed in the background;
till then the frames and the route follow the moved pieces by `out/levels/take-places.json`
(`src/play/places.js`, by the rectangle a place lay in: the pieces lie in rows over one another).

**The page's maps are the 8 worlds** (user, 2026-11-27: "склеим уровни внутри одного world"):
`worldMap()` lays a world's four levels, each as above with its seams, one after the other by the
castle a level ends at and the next starts at. The small castle Mario walks into at the end of
x-1..x-3 is drawn from the same metatiles as the one he walks out of at the start of the next
(its door `$4B`: 1-1's at column 204 of `$25`, 1-2's intro's and 1-3's at column 2), so the doors
are laid on one another, the grounds even: World 1's at x 3264 (1-1 → 1-2) and 6480 (1-2's exit →
1-3). A castle level (x-4) starts inside its castle, with no door: it is laid right after the level
before, grounds even. The level a level ends in is the area its run was in last (visits.json).
A level is set by where its first piece lies without the seams, the seams added after (user,
2026-11-27: 1-4 could not be pressed against 1-3 — the seam of the level's own piece was undone by
setting the level by the piece moved); the level before it counts as it lies, seams included, so
moving a level carries the ones after it. 1-2's seams were turned so that it lies as before.
The run is packed by world (take-pack's state[0] 1-8, tas.json per world).

**The lock** (user, 2026-11-27: "a lock on the piece picked, to fit by hand"): a piece with pieces
glued to it (a level's own: its intro, exit, rooms) shows 🔒 in its middle while picked. Closed (the
start) the glued pieces move with it; open (🔓) it moves alone — the editor takes the move back off
each glued piece's own seam (maps.ts adds the level's seam to theirs), so after Save they stay where
they were. The seams' format is unchanged.

## 11. The player (`src/play`, :4387, launch.json "maps-super-mario-bros")

`$6D:$86` is Mario's x in the area, `$3AD` on screen, `$CE` his y (`src/experiments/hero-cells.ts`:
the sprites stand there). The status bar is drawn with scroll 0 down to line 31 or 32 (the sprite 0
split), the field below with the camera's. `src/take-pack.ts` packs per frame where the screen lies
on its level's map, the sprite memory, the palette, the nametables and the sound chip's writes
(`out/levels/take.bin.gz`, 4.5 MB) and Mario's way (`out/levels/tas.json`).

**A level's span on the page starts where its own area shows** (user, 2026-11-27: each level opened
on a black world card and the last level's music). `$075C` turns to the next level while the
last level's flag, castle and fanfare are still on screen, and 1-2's exit is 1-1's own area `$25`:
one such frame was laid on the next level's map and its span began there, playing the card and
the fanfare. The level is now the one the area was loaded for (`$9C22`), and a frame with the
background off is not laid on a map (`src/experiments/span-starts.ts`): 1-2 opens on frame 2109,
the walk to its pipe.

A world's span holds its four levels and the cards between them; on a frame with no level on screen
(the world card, a pipe's black) the page shows the last frame with a level on screen, at its place
(user, 2026-11-27: the card showed in the map's corner, the view jumping there — and again after a
seek straight into a card): the player keeps, per frame, the last such frame, and when the canvas
does not hold it, rebuilds its state from the keys and draws it.

## 12. The sound's owners (`src/experiments/apu-writers.ts`)

The engine `$F2D0` runs, after the pause jingle (`$F2EE-$F34A`), the pulse 1, pulse 2 and noise
effect handlers (`$F41B $F57C $F667`) and then the music (`$F694`); `$4015 $4017 $4011` it sets
around them are both's. The pack gives each write the handler it was made in: music 171 717
writes, effects 46 268, both 204 242.

## 13. The objects (`src/objects-table.ts` → `out/levels/kinds.json`, `out/levels/kinds/t<kind>.png`)

Six object slots, X 0-5 (`src/experiments/enemy-slots.ts`): the flag `$0F,X` (0 empty), the kind
`$16,X` (from the enemy data's byte 1 at `$C208`, or put by the game: a cannon's bullet, Lakitu's
spiny, Bowser's fire, the power-up out of a block, the flags), x `$6E,X:$87,X`, y `$CF,X`. 1-1's
goombas are kind `$06`; the one at x 675 with the camera at 521 has its sprites at screen x 153.

The pictures are the game's: the enemy drawer `$E87D` (reached by `JSR` at `$C8EB`, `JMP` at
`$C8DD`) draws slot `$08`, so an entry of the sprite page written while it runs is that slot's; the
page is taken as the NMI sends it (`$4014`). The slot's "own" six entries from `$06E5,X` are not
reliable: the game turns the offsets round for the flicker, and the floating score (tiles
`$F6-$FB`, `$FD-$FE`) is drawn there after a stomp (`src/experiments/slot-sprites.ts 35726`). For
what the drawer does not draw (the fire bars, the lifts, the flags) the six entries are taken near
the slot's place. Only a slot still the kind it was born as is drawn (a paratroopa stomped turns
into a koopa, `$0E` → `$00`, its wings still drawn that frame); Bowser is all his slots at once.

The run brings 40 kinds, 1055 times: 15 enemies, 8 hazards (fire bars `$1B $1C $1D $1F`, Bowser's
fire, Bullet Bills, Podoboo), 8 lifts, Bowser, the power-up and the vine, the flags, the
springboard, fireworks, and two that draw nothing: `$17` (sends Bullet Bills or Cheep Cheeps, 5-3
and 7-2) and `$34` (the warp zone, 1-2 and 4-2). The names are the usual English ones, each given
beside its picture (`src/kind-names.ts`).

**The Objects chapter's table** (user, 2026-11-27: "сделай пока объекты"). Beside the slots' kinds:
- Mario, by his state `$0756` (0 small, 1 big, 2 fire): rows `h0-h2`, drawn from his eight entries
  from `$06E4` near his place (`$03AD`, `$CE`), on frames of a level (`$0772 = 3`, `$0E = 8` — the
  world card's small Mario left out); big Mario standing in 1-3 (from frame 5900, `PICKS`).
- The power-up slot (kind `$2E`) by its type `$39`: 0 mushroom (3 in the run), 1 flower (23), 2 star
  (5), 3 1-up (2) — each row's picture is the thing its number names.
- `$35`, the one saved: Toad in 1-4…7-4, the princess in 8-4 (played on past the movie). It is put
  into Bowser's slot, the flag never cleared, so a change of kind to `$35` counts as a birth; and it
  comes in the victory mode `$0770 = 2`, counted with play.
- Where: the worlds (the page's maps), not the 32 levels.
- A picture is cut to what is drawn (small Mario's blank top half), and a frame on the ground
  (an area of type 1) counts half again: the colours the thing is known by (the 1-up green, not the
  underground's teal). xrom: Objects after Maps (`objects: 'maps/super-mario-bros/kinds.json'`),
  its card `src/objects-preview.ts` → `art/super-mario-bros/objects.webp`, 21 kinds.

## 14. The objects on the maps (`src/objects.ts` → `out/levels/objects/<piece>.png`, `objects.json`)

Every object an area's enemy data puts for the first quest, drawn with its kind's picture where the
game puts it, one transparent layer a piece (the page's "objects" switch lays them over the
pieces; the seams move them along). Where a slot is born off its entry is measured on the run's
births (`objects-table.ts`, kinds.json `place`; `src/experiments/birth-places.ts`): +8 down for the
enemies (1-1's goombas: entries at y 176, slots at 184), +4 +4 for the fire bars, the lifts their
own. A group entry (`$37-$3E`) is read at `$C71B`: `$37-$3A` goombas (Buzzy Beetles on the second
quest, `$076A`), `$3B-$3E` green koopas; 2 for even, 3 for odd; y 176, or 112 for `$39 $3A $3D $3E`;
24 px apart from the screen's right edge when the entry is read — the entries are read 48 px ahead,
so 48 px before the entry (1-1: entry 864, goombas born at 816 and 839). Entries with byte 1 bit 6
(second quest only, `$06CC`) are left out. 579 objects on 60 pieces; no picture for `$2A` (a lift the
run never meets), `$34` (the warp zone, unseen) and `$35` (who Mario saves, after the movie ends).
What the area data puts rather than the enemy data — the piranha plants in pipes, the springboards,
the flags, the power-ups in blocks — is not on this layer yet.

## 15. The room after Bowser (`src/ending.ts` → `out/levels/ending.json`, drawn by maps.ts)

The words ("THANK YOU MARIO!", "BUT OUR PRINCESS IS IN ANOTHER CASTLE!", 8-4's "YOUR QUEST IS
OVER…") and the one Mario saves are not in the castles' area data: the game writes them over the
room once the bridge has fallen (user, 2026-11-27: "the room after the boss with its words"). They
are taken off the run, one castle a world: on the frames of the castle's last stay, the frame with
the most nametable tiles that differ from the area the parser builds — the words written out — is
kept, those tiles with their attribute palette, and the sprites the enemy drawer `$E87D` drew for
the slot of kind `$35` (the one saved), at the camera, with the frame's palette. 8-4's are past the
movie's end: the run goes on with no pad and Mario walks to the princess by himself (frame 67827,
77 tiles). Worlds 1-7: 46 tiles, Toad's 6 sprites (1-4: frame 7696). The castle's picture on the
map carries them; the bridge is drawn as the area builds it (whole, before it falls).
