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
| Level 1: the street (stretch A, stretch B, 10 rooms); under it the 62 offices over the corridors, column for column; under them the sewer (lit, `$E6D7`), its 39 stretches laid out by its pipes | 16 960 × 5 096 | 12 + 62 + 1 + 39 |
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

## 7. What this run cost (/game-v2, maps only; 2026-12-06)

Measured from the session's transcripts as COST.md does (turns = model calls, context = tokens read per
call), from the game's name to the xrom commit. No TAS, so no capture and no sync; no objects, no hacks.

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session (decode, checks, maps, finish, xrom) | 204 | 236k / 379k | 48.1 M | 131k |
| Subagent: the places' catalogue (rooms.ts, STATUS §4) | 114 | 161k / 259k | 18.4 M | 99k |
| Subagent: the bios (Gray Matter, Samler, Delman) | 10 | 73k / 81k | 0.7 M | 5k |
| **All** | **328** | | **67.2 M** | **235k** |

About $19-22 at the earlier runs' ratio of dollars to tokens read ($0.28-0.32 per million). The finish's
xrom build waited once for another session's `next build`.
