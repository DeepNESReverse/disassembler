# Dirty Harry — status

Made by /game-v2 on 2026-12-06 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Dirty Harry (USA).nes`
  - NES 2.0 header: mapper 4, submapper 0, PRG 256 KB, CHR 128 KB, horizontal mirroring.
  - The whole file: SHA-1 `2b896f3e4091aa54f1169bc60fc88f18bdf1f6ff`, MD5 `f301556f3b5de29b67114e6f6d1fbcb8`.
  - PRG+CHR: SHA-1 `ac559393aa094802f17de952bd87099b0243a02e`, MD5 `189afd9f1613014aace921d51c2e822f`.
  - The machine: the kit's defaults (FCEUX gives this board PRG RAM).
- **No TAS** of this game exists (TASVideos: no publication, no submission; 2026-12-06). Maps only: the
  levels drawn from the cartridge and checked against the game, which is driven by our own pad script
  `fceux/own-dirty-harry.fm2` (empty to start) and pokes on the headless NES. No Run chapter.
- **The pad script**: `fceux/own-dirty-harry.fm2`.
  - 0 frames; rerecords 0; emulator 22020.
  - Its romChecksum `base64:GJr9nxYTAUqs6SHVHC6CLw==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Dirty Harry (USA).

## 2-3. No capture, no sync

No TAS exists, so there is nothing to capture in FCEUX or to put in step. The game is driven on the
headless NES by `src/visit.ts`: the title takes Start (held 10 frames; 5 are not enough) from about frame
1 300, the password screen 150 frames later (Up: the letter + 1, Down from A: a blank, Right: the next
letter), and the game's passwords for levels 2 and 3 — PRG $3E473 holds "mistybird clydegunny", five
letters each, so level 3's is "bird " with a blank. Harry's health `$06DD` is held at `$50` from play on
(held from power-on, the game never leaves its start).

## 4. The levels in the cartridge

The catalogue is `src/rooms.ts` (`node --experimental-strip-types --no-warnings src/rooms.ts`: 84 places, one
line each); the doors were walked through on the machine with `src/experiments/door-visit.ts`.

- **The camera**: `$E6/$E7` = floor((camera x − 256) / 16), the leftmost column on screen (frames 1515-1710).
  It stops at the left limit `$0520/$0521` (`$B46C`, `$BAE8`) and at the right one `$0522/$0523` (`$B4F4`), so a
  place shows columns [left, right + 16]. A limit with bit 7 of its high byte (`$80`) is never met (no limit).
- **Background CHR**: the NMI sets R0 = `$E1`, R1 = `$E1` + 2 (`$F5DB` → `$FF7E`), BG at $0000; `$E1` =
  `$E7F4[$CA]` = 00 08 28 20 30 38 40 (`$E7EC`, called by the screen rebuild `$A9FB`). Only `$CA` decides it;
  the sewer animates it 28/70/78 (`$A29D`, `$A303-$A327`, while `$05A5`, set at `$DF36`).
- **Palettes**: the rebuild calls `$E5E9` (`$A9FE`), which branches on `$CA` (`$E5EC-$E612`) to inline lists
  `JSR $F8CC; start; colours; $FF`: street `$E61A`, street rooms (`$061D`) `$E630`; offices by `$E6` & $30
  (`$E646`: `$E652`/`$E668`/`$E67E`); sewer `$E6C0` then dark (`$E703`: all $0F, $3F03 = 00) until `$06DA`
  (`$D5FD`), then `$E6D7` (or `$E6ED` when entered at sewer column $3D2, `$06CB`); corridors `$E694`; level 2
  `$E723`; level 3 `$E740` patched by `$07E2` (`$E755-$E794`), its section 1 (`$CA` 6) `$E795`. Checked on the
  machine at the three level starts and in a corridor, four offices and the sewer (dark and lit).
- **Level 1** (`$0526` 0; `$E941`): one map, bank 4 $8006 (1060 columns), holds
  - street A (`$CA` 0, strips 0): camera [−1, $161] (`$C90F`: left $FFFF, right `$EA2D`), start $004;
  - street B (`$061E` = 1, strips 1): [$172, $2D3] (`$C939-$C9A5`, `$EA39`/`$EA3B`);
  - 10 street rooms (`$061D` = 1, strips 1) at `$C761` (2E4, 304, … 404, 32 columns apart): [first − 1,
    first + 16] (`$C65E-$C683`; seen on the machine: $2E3-$2F4). Doors: `$C739` (10 on each street, Up on a door
    tile `$05F1` $E0-$E2, `$B059`); four of them also open from the corridors (`$E0AC`, `$E0C0-$E0E3`).
  - Bank 5's map $803E (1000 columns, strips 2) is two worlds: **corridors** (`$CA` 3) use only the bottom
    strips (`$A578-$A588`), map rows 14-25 at nametable rows 6-17; their limits are off (`$DA1D`), so walls end
    them. **Offices** (`$CA` 1) use only the top strips (`$A5A7`), map rows 0-13 at nametable rows 8-21
    (352/352). 62 offices of 16 columns at $000-$3D0 (table 2, bank 5 `$9612`, 7-byte records: first column,
    exit A, exit B, `$07C5`); the camera sits at first − 1 and does not move.
  - Doors in bank 5 (`$8020` pointers, `$DE8C`): table 0 `$95B0` street → corridor (24); table 3 `$97CA` the
    corridors' doors (82: /$A0 office, /$80 corridor, /$C0 street A, /$40 street B, /$20 street room); table 4
    `$9914` stairs (48); table 6 `$9BB9` sewer (/$C0 = from/to street A, the rest pairs inside).
  - **Sewer** (`$CA` 2): bank 5 $880E (1745 columns, strips 3), limits off, rows 0-24 at nametable rows 0-24.
    Its 44 strip variants (`$E198`, id + 1 once `$04F0[k]` is set, `$A80F-$A858`) were the 170 tiles
    check-columns found with the flags as power-on left them; with them cleared as on entering
    (`$DEEE-$DEF6`: `$04F0-$0516` = 0) none differ (§5); streets ($2A/$35, `$A7AD`), corridors ($3B/$3D, `$A7E1`) and offices (`$A76D`) have
    the same kind of state-dependent strip.
- **Level 2** (`$CA` 4, bank 4 $884E, 518 columns, strips $0A): [−1, $1B1], start $005.
- **Level 3** (`$CA` 5, bank 4 $8C5A, strips $0B): section 0 [−1, $091]; then `$EBA0` by `$07E2`: section 1
  (`$CA` 6, strips $0E) [$2A7, $331], 2 [$0A2, $175], 3 [$185, $1B9], 4 [$1C9, $1CD], 5 [$1DC, $233],
  6 [$247, $295] (left = `$EC24` − 2, right `$EC32`); warps `$F5A4` (columns $0EC/$10F/$13A, door tile
  `$05F1` $99-$9E).
- **Open**: the corridors' and sewer's extents (no limits: walls; the maps draw the whole map); the corridor's
  44 of 384 tiles seen on the machine are not explained by a door visit, but the game's own column builder
  gives our decode on all 1000 columns (§5); level 3's section 3 palette inherits section 2's except $3F06/$3F0D-F (not seen on the
  machine); `$E6AA` (a second corridor palette) has no caller; `$D377` (`$CA` = 5, CHR $68) is a non-map screen.

## 4b. Level 1 in 3D

> **DRAFT** (the user, 2026-12-08: "a note that it is a draft, in the files and on the site, so that we can
> come back to it"). Marked so on xrom (the 3D chapter's blurb in all three languages, a "Draft" tag in
> the 3D page's header) and in the player's `src/games/dirty-harry.js`. Left to come back to:
> - the corridors: still the measured boxes (`corridorBox`), never set by hand on the room page;
> - the 15 offices entered only from another office: put behind the middle of its back wall — a guess
>   (table 2 gives no door place of their own); offices of neighbouring doors may overlap;
> - the street's rooms (`level-1-street-02…11`): flat, no box;
> - the stairs: drawn on the 3D page only, not in the player's scene;
> - in the player looked at by eye only on street A, corridor 1, office 1 and sewer 1 (dark and lit);
> - the sewer: placed by eye (seams.json), 6 of 9 manholes within 16 px.

`src/level1-3d.ts` → `out/levels/level1-3d.json` (`{ pieces: {id: {x, y, z}}, links: [{kind, from, fx, fy, to,
tx, ty, at, note?}] }`, world px: x right, y down, z toward the viewer): every piece of the maps' "Level 1"
placed in space and every way between them, one link per record of the cartridge.

**The corridors cut into floors** (`src/corridors.ts`): no corridor column is empty (unlike the sewer); two
corridors are separated by a run of plain wall, bottom strips $15-$1C (opened by $17, closed by $16), 6-8
columns. A floor opens with the corner strip $00 or the stairwell $4F and closes with $05 (or $4E/$62):
**45 floors** at $000-$3B9; $3C0-$3DF after the last wall is no corridor (no record leads there). The maps'
`level-1-corridors` is now `level-1-corridor-00` … `-44` (a floor and half of each wall run beside it) and
`-45` (the unused end), at the same columns: the 46 pictures put side by side equal the old one pixel for
pixel (all 96 rows of 16 000 px).

**The graph** (370 links): door 51 (table 0 `$95B0` street A → corridor 12, street B → corridor 8; table 3
`$97CA` corridor → street A 9, → street B 8, corridor → corridor /$80 14 = 7 doors both ways), stairs 48
(table 4), office 124 (table 3 /$A0 47 into the 47 offices with a corridor door; table 2 exits: /$80 back
to the corridor 47, /$A0 office → office 30 — 15 offices are reached only from another office), room 28
(`$C739` 20; table 0 /$20 4, table 3 /$20 4: rooms 304, 384, 3C4, 3E4), manhole 9 (table 6 /$C0), pipe 110
(table 6 inside the sewer). The 45 floors make **21 buildings** (joined by stairs, 1-4 floors each): 13
have street A or B doors, 7 are reached only by a corridor's /$80 door (in its back wall, like an office's;
walked both ways on the machine: door-visit `5D,A9,BA,FA`, corridor $0BA ↔ $0FA), 1 (corridors 32-33) only
from street room 3E4 (`$95FC`/`$98BA`).

**Which way the stairs go**: table 4's /$E0 records want Up, /$60 Down (`$DDD5-$DDF5`: the joypad byte `$05`
bit 2 = Down, bit 3 = Up; /$E0 sets `$06A6`, /$60 `$06A7`, whose walk-in `$CD2C-$CD41` is also the one of
leaving a corridor for street A, `$DD53`). On the machine (`src/experiments/stairs-visit.ts` →
`out/levels/stairs-checked.json`): all 48 records fire with their key, `$05` = $08 for each /$E0 and $04 for
each /$60; Harry's y (`$41`) on the walk-in goes 88 → 80 after an Up flight (29 of 30) and 94 → 88 after a
Down one (24 of 30; the rest start from y 162) — so Up's target is the floor above. Every pair of records
agrees (one Up, one Down per flight, no loop disagrees). A flight's two records land 3-6 columns apart
(000 → 01C up, 01A → 002 down: foot at 000-003, head at 01A-01D): the plan takes their mean. Harry is
object slot $0C (x `$1F`, y `$41`) on the street, in the corridors and offices; his sprites end 37 px under
`$41` (street 162, corridor 88, office 103): the floor lines are 199 (street), 77 (corridor piece), 76
(office piece).

**The plan**: street A and B at their flat x, y 0, z 0; a building's ground floor (its lowest floor with
street A doors, else with street B doors) at z −256 with its door column behind the street door's (the
shift most of its doors agree on) and its floor line level with the street's; floors above 112 px higher
each, shifted by their stairs; a building reached by a corridor door 96 px behind the floor it opens from,
level with it; offices 256 px behind their corridor (z −512 for street buildings), level, the door column
(the office's first + 2, where Harry enters) behind the corridor's door; an office reached only from
another (/$A0 exits) 256 px behind that one; street rooms at z −256 behind their street B door (room
column first + 29, `$C6CA-$C711`); the sewer's stretches at z 0 from y 288, sewer.ts' layout, each group
of stretches shifted so most of its manholes meet (to 4 columns: its own pipes miss by up to 20).
In x the links meet (to a column): office 124/124, door 42/51, pipe 84/110, room 12/28 (the street A
doors and the corridor doors of rooms placed behind street B), manhole 3/9, stairs 48/48 to 3 columns.

**Conflicts** (the cartridge keeps no single geometry):
- **Street B is higher than street A.** Every building with a street A door has it on its lowest floor;
  street B doors are 1-3 floors up: corridor 08 (A, `$95C8-$95D4`) → 11 (B, `$95D8`) 3 floors, 20 → 23
  (`$95F0`) 3, 29 → 31 (`$95F8`) 2; and buildings with only street B doors have lower floors (corridors
  02, 06, 40, 42-43 under the B floor: 1-2 floors). With both streets at y 0 those three B floors' doors
  do not meet, and the B-only buildings hang 1-2 floors under the street.
- Corridor 08's six street door records ask for shifts −69, −68, −61, −60 columns (doors $0A2 and $0A6 four
  columns apart open street doors $05D/$05E and $069/$06A, twelve apart); −61 taken (3 of 6).
- The sewer's manholes: group 1 (stretches 1-2) asks 23 and 15 columns (23 taken); group 2 (stretches
  3-20) 127, 130, 5, 82, 71, 84 (84 taken, 2 within 4 columns): sewer.ts' layout (by pipes) and the street's
  columns do not agree; group 3 (21-39) has one manhole.
- Overlaps in one plane (38): street rooms with each other and with corridors at z −256 (street B's doors
  are 18-52 columns apart, a room is 34 wide); neighbouring buildings (corridors 00/04, 01/05, 14/20,
  15/21, 41/45); offices behind doors less than 17 columns apart (19 pairs).

**The scene** (`src/play/level1-3d.html` on the kit's `scene3d.js` with its new `noRun` option, off by default;
`src/public-3d.ts` → xrom's `public/maps/dirty-harry/3d/`): each piece of "Level 1" moved to its place in
`out/levels/level1-3d.json`, the links drawn as lines (doors and rooms blue, stairs yellow, offices green,
manholes red, pipes orange), the view's perspective 20 000 px (the kit's 1 800 px is for a scene of a few
hundred). **Street B stands three floors (336 px) over street A** (the user's call): the buildings with
doors on both open street B's on upper floors (corridor 08 → 11 and 20 → 23 three floors up, 29 → 31
two), so street B, its rooms and the buildings entered from it alone go up with it; all eight street B
door records then meet in height (one a floor off), but those three buildings, placed by their street A
doors, have their street B doors 300-550 columns away — no one shift of street B fits them (street B is
not where street A goes on), so those links stay long lines.

**Offices as the buildings' rooms** (the user, 2026-12-06): each corridor floor's offices stand right behind
it, level with it, each at its own door's column (all 124 office links meet to a column); where two
would overlap the later goes one layer deeper (128 px apart), so a floor is its corridor and one or two
layers of rooms behind it; an office opened only from another office joins that office's floor. The
street's rooms stand between the street and the buildings (z −128, 48 px deeper where two would
overlap). Overlaps left in one plane: 9, all between neighbouring buildings.

**The rooms as boxes** (the user, 2026-12-06; `src/play/box3d.js`, the trial `room-proto.html`, the look-over
`rooms-gallery.html?kind=office|corridor`): every office and corridor floor in the scene is folded from its
own pseudo-3D picture into a box — back wall, side walls, floor (no ceiling, like a doll's house) — each
face's quad unwarped onto a rectangle by its inverse homography, pixel by pixel. The game keeps no one
perspective (its floor lines meet at (144, 16), its ceiling lines elsewhere), so each face is unwarped
alone: drawings across a corner (cracks, an open door) part when the box is turned far from the game's
view, and a side wall's back part stretches few pixels — left so (the user's call).
- Offices: built of the same blocks, so the rows are fixed — back wall y 13-56, floor's front y 87
  (59 of 62 offices measured the same); across, the back wall is the outline's run at y 13 round the
  middle (x 64-224; 48-208, 64-240, 64-160, 48-192 in four), the common x 64-224 where stripes of
  fallen plaster hide the line (offices 1, 9, 16); side walls 48 px out, feet slope 1/2, tops 1/4, cut
  at the black past a narrow room. The floor keeps the floor's colour alone; the furniture whose feet
  come onto the floor is cut out whole and stood up where its feet touch the floor (its place through
  the floor's homography).
- Corridor floors: the front wall flat where the outline is highest from either edge, the hall a box
  as wide as the opening, the back wall at the outline's commonest lower row; its side walls the short
  slants next to the front wall (taken as 16 px where a passage going back is further in — the
  passages stay drawn on the back wall); depth at most 64 px. Piece 45 (no corridor) stays flat.

**The boxes in the browser player** (2026-12-08): the builders' one copy is now the player's
`~/xrom-libs/player/src/games/dirty-harry.js` (`src/play/box3d.js` re-exports it; level1-3d.html imports it
whole): `BOXES`, `boxOf(id)` (which pieces fold), `STAND` (the rows the sprites stand on: corridor 77,
office 76), each box's `meta.floorAt(row)` (the row's depth and width by the floor's homography), `DARK`
(the dark sewer: `$18` → `$00`, the rest black) and `whereOf(piece)` (`$CA`, and for a corridor floor the
camera column `$E6/$E7` against its columns). The player's world file (scripts/worlds.mjs) folds the same
pieces; in a box the game's sprites stand on its floor, the room is the box; the dark sewer is found by its
grey lines and shown lit.

**Offices turned to their doors** (the user, 2026-12-08, on the room page `src/play/room-editor.html`: office 1
set by hand — its measured 8 points, size 0.9 against the corridor, "the room's way in across from the
door" — and "the others after this one"): every office is the player's `roomBox` of `officeRoom` (front from
the side walls' front edges to the floor's front row, back wall y 13-56; furniture stood against the back
wall), `OFFICE_SCALE` 0.9, turned about the upright axis so that its left wall — its door, at its entry
column — faces the door it is entered by, right behind that room's wall, floors level (`src/level1-3d.ts`,
the boxes measured in Node with the player's own measures; the plan's pieces carry `m`). 47 offices behind
their corridor's door, 15 entered only from another office behind the middle of that office's back wall
(table 2 records those exits at the office's own entry column: no door place of their own). The player
stands Harry on the turned office's floor and turns the camera to its open front. rooms.json keeps the
room page's rooms (office 1); seams.json the pieces moved by eye on the 3D page (the sewer).

**Passages and stairs** (the user, 2026-12-06; trial `src/play/stairs-proto.html`): a corridor floor's
passages going back — the stairwells — are found as runs of columns where the floor shows higher than
the back wall's foot (at least 4 rows, 10 columns); the far wall is the run's highest floor, the
passage's walls run from the back plane's opening to its corners, and one in a corner carries the
hall's side wall on back (corridor 04: the left wall from x 64 to the far wall at x 96). Each is cut out
of the back wall and stands as a tunnel: its depth from the picture, the far wall as wide against the
opening as the scale there (a straight tunnel; scale ∝ 1/distance), at most 400. Each flight (the two
stairs records between a pair of floors, one each way) is one ribbon of steps from the lower floor's
tunnel's far end (or from behind its back wall where no passage is near the flight) up to behind the
upper floor's back wall where it lands; the stairs' lines are no longer drawn. No stairs are drawn in
the game: the steps (the walls' two greys) stand for the link. 24 flights.

## 5. The maps against the game

**The format** (`src/level.ts`, `src/render.ts`): a map column is 16 px, two bytes (the top strip id and the
bottom strip id, `$A733-$A767`); a strip is 14 blocks of 5 bytes (attribute, tiles TL BL TR BR) at id × 70
in the place's strip bank (`$A8A0` offsets); the top half of a column is the top strip's blocks 0-6, the
bottom half the bottom strip's blocks 7-13. A pair of blocks' attribute byte is the two blocks' bytes
ORed (`$A5E4`), the pair 6-7 taking its low nibble from block 6 and its high one from the bottom strip's
block 6 byte (`$A5A9-$A5B7`: E8 + 30, `$A5C9-$A5DF`); the top block's palette is bits 2-3, the bottom
one's 6-7.

**Every column, by the game's own builder** (`src/check-columns.ts`, runs/check/columns.txt): the machine
in play (visit.ts), then for each column and each 8 px half the game's `$A56E` (the routine its scroll
calls, `$A6EA`) is run on the CPU with `$E6/$E7`, `$07A3`, `$CA`, `$061D` set, and its buffers (28 tiles
`$0542-$055D`, 8 attribute bytes `$0582-$0589`) compared with the decode:

| world | map / strips | columns | tiles differ | palettes differ |
| --- | --- | --- | --- | --- |
| level 1 street (`$CA` 0) | 4:$8006 / 0 | 0-1059 | 0 | 0 |
| level 1 street B and rooms (`$061D`) | 4:$8006 / 1 | 0-1059 | 0 | 0 |
| level 1 offices (`$CA` 1, top strips at rows 8-21) | 5:$803E / 2 | 0-999 | 0 | 0 |
| level 1 corridors (`$CA` 3, bottom strips at rows 6-17) | 5:$803E / 2 | 0-999 | 0 | 0 |
| level 1 sewer (`$CA` 2, `$04F0-$0516` cleared) | 5:$880E / 3 | 0-1744 | 0 | 0 |
| level 2 (`$CA` 4) | 4:$884E / $0A | 0-517 | 0 | 0 |
| level 3 (`$CA` 5) | 4:$8C5A / $0B | 0-849 | 0 | 0 |
| level 3 section 1 (`$CA` 6) | 4:$8C5A / $0E | 0-849 | 0 | 0 |

**The camera, every frame of a visit** (`src/check.ts <level> 4000`, runs/check/level-<n>.json): each of the
field's 32 × 28 tiles the PPU drew (two points per tile, the nametable at the line's own scroll) against
the map at world x = `$E6/$E7` × 16 + `$07A3` moved to the line's scroll (`$06/$07` is only the scroll: after
a restart on level 2, frame 953, scroll 312 is column 1 where it was column 3), the map row = the
nametable row the PPU read (a hit's screen shake moves the y scroll: level 3 frame 440):

| level | frames | tile points | differ | the game's patches | world x seen |
| --- | --- | --- | --- | --- | --- |
| 1 | 4 004 | 7 175 168 | 0 | 0 | 56-448 |
| 2 | 3 857 | 6 911 744 | 0 | 0 | 24-1 162 |
| 3 | 3 983 | 7 133 120 | 0 | 7 502 | 0-824 |

- **The game's patches**: `$A351-$A397` (bank $1D, from the NMI) puts a 2 × 2 block of `$0608` (or the one
  blank tile `$F3`) at `$060A/$060B` over the map — on level 3 frame 423 a pickup drawn in the background,
  taken (`$F549`: `$F3` after the pickup's sound `$1E`; `src/experiments/nt-writers.ts 3 418 426 25 25`).
  The maps show the background before it (as the cartridge has it); other writers of `$0608`: `$B852`
  (`$83`), `$E869` (`$6F`), `$C9F3`.
- Coverage: the visits are our own presses (right, jump, shoot), immortal; Harry stops at the first gate or
  falls into the water, so the camera check covers only the first screens of each level — the column check
  covers every column of every map.

**The pictures** (`src/maps.ts` → `out/levels/maps.json` + one PNG per place): one map per level, as the game
numbers them, each place at its own columns with its own CHR (`$E7F4[$CA]`) and palette (rooms.ts):

| map | size | pieces |
| --- | --- | --- |
| Level 1: the street (stretch A, stretch B, 10 rooms); under it the 62 offices over the corridors (45 floors and the map's unused end, `src/corridors.ts`), column for column; under them the sewer (lit, `$E6D7`), its 39 stretches laid out by its pipes | 16 960 × 5 096 | 12 + 62 + 46 + 39 |
| Level 2 | 7 200 × 224 | 1 |
| Level 3 (sections 1-7 in the order `$07E2` counts them) | 13 344 × 224 | 7 |

(Level 1 was three maps first; the site's headings number a chapter's maps "Level n map", so its sewer
showed as "Level 3 map": the user's game levels and the page's maps are now one to one.)

**The sewer in two dimensions** (`src/sewer.ts`, asked for by the user): the sewer map is 39 stretches of
tunnel one after another (a column of at most 256 drawn pixels between them; column $05A's line of 128
pixels does not join two), and the game moves Harry between them by its pipe table 6 (bank 5 `$9BB9`,
120 records: the column Harry leaves at, the column the camera goes to, flags):
- `$C19A-$C1F9`: climbing a ladder past the screen's top (y `$45` < $10) or bottom (≥ $B4/$C8) in the
  sewer goes to `$DF96`, which takes the record whose first column is Harry's (`$CC4E`: `$E6` + x / 16)
  or one either side (`$DFAF-$DFD2`); a record flagged `$80` holds only while Harry is low (`$C1` ≥ $64,
  `$DFE8-$DFF4`); `/$C0` in the target is a way back to the street (9 records);
- the camera goes to the target column (`$DFF6-$E007`), Harry to the top of the screen when he went
  down, to its bottom when he went up (`$E032-$E03E`; `$BE19`).
The records come in pairs (00c → 063, 063 → 00c): one pipe both ways, so a stretch goes at
ox_B = ox_A + (from − to) × 16 — the pipe going down at $00C over the pipe coming in at $063 — a row
under when the map's pipe column reaches the bottom edge, over when it reaches the top. The game keeps
no exact geometry: one pair of stretches' records disagree by up to 20 columns (Harry is put in the
screen's middle whatever the pipe's column) and a few lead up where the pair's others lead down. So
each pair takes the shift most of its records agree with to a column, the records' majority
direction, and the stretches are placed along the pairs with the most records first; one that would
overlap another goes a row further. Of the 110 records between stretches, 102 lead to the side their
stretch is on and 79 of those meet it to a column. Two groups: stretches 1-20 (from the street's
first manholes) and 21-39, no pipe between them.

**Every pipe on the machine** (`src/experiments/pipe-bot.ts` → `out/levels/pipes-checked.json`): into the
sewer by the street's own manhole path (Up runs `$AFC5-$AFEC`, which enters `$DEA0` when the object under
Harry is a manhole, `$043B,X` = $8B; the bot sets that byte at `$AFE5` and gives `$DEB0` street column
$03A, record `$9BDD`), then for each of the 111 inner records Harry stood at its from column on a screen
the game drew itself (one warp with the camera put to that column at `$E009`; moving the camera under
him alone does not move what he climbs on) and Up and Down held from his rests. 108 records fired, each
one way only (54 up, 54 down): 80 by a climb (`$C1C7`/`$C1F9`), 28 by a drop (Down where the game stood
him steps him off into a shaft: the fall `$BCE2` past $B4, `$BD00`), the seven `$80` records down and
the six with a partner at their column ($1A9 … $61D) up. 3 did not: $27A → $1A9 (a camera limit stands Harry at $27C, outside the ±1),
$398 → $362 and $5D5 → $646 (no ladder or drop found either way). Harry's column after the warp is the
record's to column in 105 of 108 (camera limits: $1A9 → $27C, $63F → $5D5; the end $6C4 → $6C3). 8
directions differ from the map-edge guess (063→00c, 51b→43a, 617→5ab, 61d→5b1, 628→5bd, 631→5c6,
680→61d, 68e→632); `sewer.ts` now takes the machine's direction where it has one. The offset rule:
the table's from − to keeps all 110 reciprocal records cancelling exactly; Harry's measured columns
(before − after) cancel 105 exactly, 107 within a column, and meet 82 — so the table's rule stays. The
stretches' placement is unchanged (each join keeps its majority direction and shift); `meeting()` goes
from 102 on the right side / 79 to a column to 110 / 84.

## 6. Debt

- **No run**: no TAS of Dirty Harry exists (TASVideos, 2026-12-06), so no Run chapter, no take-pack, no
  place.ts (`maps.run` false). A run of our own (a route bot through the doors) would give one.
- **Objects (§5 of the skill) and hacks (§6)**: not done in this session. Known codes to try first: the
  passwords "clyde" and "gunny" (PRG $3E473, beside the level passwords) — what they do is not looked at.
- The corridors' and the sewer's walkable extents (walls, not camera limits): the maps draw the whole map.
- Level 3 sections were not visited on the machine (their palettes come from the code, `$E755-$E794`).
- The state-dependent strips (+1 ids: streets $2A/$35, corridors $3B/$3D, offices `$06A5`, sewer `$E198`)
  are drawn in their first state only.

## 7. What this run cost (/game-v2, maps only, then 3D; 2026-12-06)

Measured from the session's transcripts as COST.md does (turns = model calls, context = tokens read per
call), from the game's name to the last xrom commit (d8049d2). No TAS, so no capture and no sync; no
objects, no hacks. After the first Maps commit the user asked for the sewer in 2D, a pipe bot, level 1
on one map, the 3D chapter, the offices as rooms, the rooms as boxes, the passages and the stairs.

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session | 466 | 420k / 787k | 195.8 M | 371k |
| Subagent: the places' catalogue (rooms.ts) | 114 | 161k / 259k | 18.4 M | 99k |
| Subagent: the pipe bot | 81 | 134k / 192k | 10.9 M | 78k |
| Subagent: the 3D plan (corridors, floors, links) | 63 | 142k / 211k | 9.0 M | 85k |
| Subagent: the bios | 10 | 73k / 81k | 0.7 M | 5k |
| **All** | **734** | | **234.7 M** | **638k** |

About $66-75 at the earlier runs' ratio of dollars to tokens read ($0.28-0.32 per million); the first
Maps chapter alone (to xrom 89cf745) was 328 turns, 67.2 M. The main session's context grew past
700k in the 3D work: a fresh session per follow-up (the skill's first rule) would have kept it down.
