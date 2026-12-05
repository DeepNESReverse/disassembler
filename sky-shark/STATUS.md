# Sky Shark — status

Made by /game-v2 on 2026-12-05 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge, and no TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Sky Shark (USA).nes`
  - NES 2.0 header: mapper 1, submapper 0, PRG 64 KB, CHR 128 KB, horizontal mirroring.
  - The whole file: SHA-1 `28beae2e27019dd6ea2de2f1b02e9e49f216481a`, MD5 `57de95ec806465def894b6684a40d8fe`.
  - PRG+CHR: SHA-1 `9c716ea39a942c81284ca683fe85088ad6e57d5a`, MD5 `e38ca930c8cd0495437aa0ee1af53108`.
  - The machine: the kit's defaults (FCEUX gives this board PRG RAM).
- **No TAS** of this game exists (TASVideos: no publication, no submission; 2026-12-05). Maps only: the
  levels drawn from the cartridge and checked against the game, which is driven by our own pad script
  `fceux/own-sky-shark.fm2` (empty to start) and pokes on the headless NES. No Run chapter.
- **The pad script**: `fceux/own-sky-shark.fm2`.
  - 60 frames: Start on movie frames 20-21, nothing else (§2); rerecords 0; emulator 22020.
  - Its romChecksum `base64:44ypMMjNBJVDeqDuGvUxCA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Sky Shark (USA).

## 2. Into the stages

- **The presses.** The title takes Start from movie frame 15 on (`src/experiments/title-start.ts`: a
  one-frame Start on frame 14 or earlier leaves the title up, on 15 the screen goes to "PLAYER 1 GET
  READY"). The pad script (`fceux/own-sky-shark.fm2`) holds Start on frames 20-21 and nothing else; the new game's code runs on
  frame 24 (`$8000`, bank 0: `$0061`, `$005E-$0062` zeroed, lives `$0021` = 4), the stage is loaded on
  frame 228 and the field moves from frame 339 (`src/experiments/camera-track.ts`,
  `src/experiments/stage-starts.ts`). `new Run();
  run.to(f)` is stage 1 for every f ≥ 228.
- **Survival: `$00BE` held at `$80`.** The player's hit routine `$8FF3` (bank 1, PRG `04FF3`) starts
  `LDA $BE / BMI` → return; its three callers (`$9298` enemy bullets, `$94E9` enemies, `$99F6`
  ground objects; `code-refs.ts 8ff3`) all go through it, and no instruction of the game writes
  `$BE` (`code-refs.ts be`: the only `STY $BE` is inside data). Without it the plane dies on frame
  1 263 (the death sound starts, `$00B8`/`$00A7`; the hit routine sets the death timer `$0044` = `$64`, `$0021` 4 → 3 on frame
  1 382, game over by 3 993: `rare-cells.ts`); with it (`m.pins.set(0xbe, 0x80)`) the run keeps four
  lives to frame 70 000 (`src/experiments/stages-run.ts`). `$0021,X` (X = `$0020`, the player) are
  the lives, decremented at `$8078` when `$0044` counts down to 2.
- **The enemies' health: `$0554+slot`** (slots 1-23). The player's shot loop (`$8276-$830A`, bank 1)
  tests each slot Y = 23…1 whose kind `$0300,Y` and health `$0554,Y` are both ≥ 0 against the shot
  (x `$0318,Y`, y `$0330,Y`, the box from `$8043/$8044`); a hit takes one off `$0554,Y` and, when it
  goes negative, destroys the object (`JSR $833D`). A negative health is a part shots pass through
  (stage 5's bomber's four engines, kind `$1C`, `$FF`). `src/experiments/object-slots.ts 5 11100`:
  the bomber's body is slot 23, kind `$1E`, x `$48` y `$38`, health `$64` (100 hits). The spawner
  `$93E8` gives an ordinary enemy health 1 (`$9414`).
  - **visit.ts `--drain`**: from frame 400 every health 0-127 is set to 0 each frame, A is pressed
    every other frame, and the pad steers the plane under the nearest hittable object (a shot only
    hits what is above it, `$82B5-$82BF`; the plane otherwise sits at x `$74`, y `$36`, level with
    the bomber's body, and 4 000 frames of shooting from there did not kill it). Stage 5:
    `object-slots.ts 5 11040 11100 11200 --drain` — on 11 040 the body (now slot 22) has health `$FF` (taken below 0)
    and the slots fill with explosions (kind `$00`), on 11 200 no object is left and the camera moves
    again (`$82B6`). Stages 1-4 land on the same frames with and without it (below).
- **The stage cell: `$0061`** (player 1's; `$0062` player 2's, X = `$0020`). Written only at `$801E`
  (0, new game) and `$DEAB` (fixed bank): at the end of a stage's "WELL DONE" card `$DE99-$DEAB` sets
  the player state `$067E,X` = 2 and adds one to `$61,X`, **wrapping to 0 after 4** (`CMP #$05`), so
  there are **5 stages**, played 1-5 and then again. `stages-run.ts` (no shots, kept alive): `$0061`
  = 1, 2, 3, 4 on frames 9 096, 19 258, 28 780, 40 062.
  - `$0061` alone does not pick the map: poked to 1-4 on frame 30 the game still starts on stage 1's
    runway (`src/experiments/stage-poke.ts`: it is read once, `$9EC3` on frame 228, for the stage's
    music call `JSR $FE80 / .byte $12`). The map is one stream for the whole game, addressed by the
    camera (§3); the stage's start is the camera, the section `$005E` and its tables.
  - Into stage n (src/visit.ts `intoStage`): on frame 30 poke `$005F` (the restart section the
    loader copies to `$005E` at `$9EA3`: `$13` from `$9E00,Y`, `$12` from `$9E13,Y`, the five CHR/tile
    pages `$09-$11` from `$9E26,Y`), `$0057` (the palette the loader starts from, `$9F42`: `$57,X` →
    `$59,X`, the pointer at `$A501,Y`) and `$0061` = n-1, and when the CPU reaches `$8053` (bank 0) set X/Y
    to the start camera: the new game's `LDX #$DF / LDY #$DF` (`$804F/$8051`) is the camera `$DFDF`
    handed to the loader `$9E39` (bank 2, `STX $27 / STY $28`) and kept in `$47/$49` for a restart.
    The loader draws 224 lines up from that camera, and its ring slot `$2D` starts at `$DF` (`$9ECA`):
    the camera must be ≡ `$F` mod 16 too (a map row is 16 bytes, §3). Started at `$D042` (stage 2,
    not aligned) the row's palette and section bytes fell on tiles and the game ran away on frame
    ~340 (the stack sank 5 bytes a frame into the RAM code at `$0120`); at `$D04F` it plays.

  The values are the game's own when it gets there by itself (`src/experiments/stage-starts.ts`, the
  first frame the field moves after each landing; `camera-track.ts`):

  | stage | `$0061` | section `$5E` | palette `$59` | start camera (frame) | visit.ts starts at |
  | --- | --- | --- | --- | --- | --- |
  | 1 | 0 | `$00` | `$02` | `$DEFF` (339) | the game's own (`$DFDF` − 224) |
  | 2 | 1 | `$02` | `$12` | `$CF62` (9 151) | `$CF6D` |
  | 3 | 2 | `$0B` | `$0E` | `$BD22` (19 313) | `$BD2D` |
  | 4 | 3 | `$08` | `$18` | `$AC22` (28 835) | `$AC2D` |
  | 5 | 4 | `$09` | `$1A` | `$97B2` (40 117) | `$97BD` |

- **Names: the game gives none.** `src/experiments/stage-texts.ts`: no STAGE, LEVEL, AREA, ROUND,
  MISSION or ZONE anywhere in the PRG, neither in the background's letter code (A = `$0A`) nor in the
  sprite letters (A = tile `$62`); the screens a stage starts with are "PLAYER 1 / GET READY"
  (nametable `$2140`/`$2180`, the first stage only, PRG `$09E8`) and a takeoff from a runway, and the
  one it ends with is the sprite card "WELL DONE / PLAYER 1 / BONUS" (the sprite list at PRG `$DF0F`
  -`$DF67`, fixed bank; frame 9 000) — no number. The maps are named by their place in the game:
  "Stage 1" … "Stage 5".

## 3. The scroll and the stage's end

- **The picture** (`src/experiments/scroll-lines.ts`): lines 0-193 are the field (PPUMASK `$1E`),
  194-200 are blank (`$00`, the split's register writes), 201-232 the status bar ("1 UP", the score,
  "HIGH", the lives) drawn from nametable `$2000` rows 0-3 with sprites off (`$0E`), 233-239 blank. The
  split waits for the sprite-0 hit (`$DA44-$DA4D`, sprite 0 at y `$C0`, tile 2, set at `$9E4A`).
  **`maps.fieldTop` = 0**; the field is 194 lines.
- **The scroll.** One pixel every second frame, straight up, never sideways (x 0 on every line):
  the NMI calls the camera step (`$DA19-$DA1E`: on odd `$001F` frames, routine 1 = `$9F92`, bank 2).
  `$0025` is the scroll register's y (239 … 0 … 239, `$9F92`; `$0026` the nametable bit), the field's
  first line is at plane y `$25 + 1` in a 240-line ring y 32-271 that skips the status bar's rows.
  **The camera is `$0028:$0027`**, counting down one per step (`$A02A`): `$DEFF` when stage 1 starts
  to `$82DF` at stage 5's bomber. `$002D` is the ring slot (`$EF`…0, period 240).
- **The map** (`src/experiments/map-source.ts`, frames 1 000-1 400: 200 of 200): every step the NMI
  (`$D9AB-$D9C4`, fixed bank) switches the 4 KB CHR bank at PPU `$1000` to `$F2` and reads the map
  byte at PPU `$F1:$F0` through `$2007` into `$F3`; `$A0AC` makes those from the camera, so the byte
  is the **CHR ROM's byte at `$19000 + (camera & $7FFF)`** — the whole game's map is 24 KB of CHR
  ROM, banks `$19-$1E`, one byte a camera step, 16 bytes a 16-px row. In a row (by the camera's low
  nibble, `$9FA9`/`$9FD1`): `$0` a palette (non-zero: index into `$A501`, 17 bytes to `$0100`),
  `$F` a section/checkpoint byte (bit 7: `$5E` = the section and its tables, `$9FDB`; else a restart
  point: `$5F,X` = `$5E`, `$47/$49,X` = camera + `$E0`, `$A001-$A020`), `$1-$E` metatile ids (the two
  control bytes are drawn as metatile `$FF`, `$A022`).
- **The metatiles** (`map-source.ts`: 200 of 200): `$A04F-$A0AB` (bank 2) puts the next metatile in
  the NMI's buffer: PPU address from the slot table at `$A101 + 2·slot` (2 bytes a slot; §4), the attribute byte's
  address from `$A2E2 + 2·slot`, the four tiles from the pages at `($08)`, `($0A)`, `($0C)`, `($0E)` + id and
  the palette bits from `($10)` + id, merged with the masks at `$A4C1/$A4D1`. The NMI (`$DF92-$E035`,
  fixed bank) writes one metatile a frame, to `$2000-$23FF` on odd frames and its copy at
  `$2800-$2BFF` on even ones (`vram-origins.ts 1000 1100`: `$DFA3-$DFC1` and `$DFF4-$E011` read bank 2 `$8000-$83FF`,
  the attributes `$DFDE/$E032` from `$A400`). The pages `$09` are `$80` + 5 × tile set (`$9E26`):
  `$80-$84` (stage 1's start), `$85-$89`, `$8A-$8E`, `$8F-$93`, `$94-$98`, `$99-$9D` — bank 2, PRG
  `$08000-$09DFF`. **Lead for the decoder:** map = CHR `$19000 + camera`, tiles = bank 2 pages by
  the section's `$09`, palettes = `$A501` table (bank 2), sections = `$9E00/$9E13/$9E26` (bank 2).
- **The ends.** Stages 1-4 end on a runway: the scroll stops (`$0013` = `$1F`), the plane lands, "WELL DONE" shows, and after ~760 frames `$DEAB` writes the next
  stage; the next stage starts from the same camera (a takeoff from the same runway), so the stages
  are one continuous map. `camera-track.ts` (no shots): the field stands still on frames
  8 331-9 150 (camera `$CF62`), 18 493-19 312 (`$BD22`), 28 015-28 834 (`$AC22`), 39 297-40 116
  (`$97B2`). Stage 5 stops at camera `$82DF` (frame ~50 775 in the long run) under the bomber, which
  must be destroyed (body: health `$64`). Without shots the field stands still there for good (visit.ts
  5: frames 11 027-12 227 and on; `stages-run.ts` to frame 70 000). With `--drain` the bomber dies on
  ~11 040, the scroll goes on to camera `$8000`, the camera step wraps to `$D0DF` (`$A033-$A04D`: the
  map pointers `$29-$2C` reset too) — the end of stage 1's map — and the plane lands on stage 1's
  last runway (`$CF62`, frame 13 353), "WELL DONE", and `$0061` wraps to 0 (frame 14 259): the second
  round starts with stage 2's map under the number of stage 1.
- **visit.ts, every stage** (`node … src/visit.ts <n>`, the plane immortal, no shots; `--drain` for
  stage 5's end). Frames count from power-on; the scroll is the camera steps (one pixel each, one per
  two frames) from the first moving frame to the landing; stills at the start, middle, landing and the
  last frame in `runs/visit/<n>-<frame>.png`:

  | stage | scrolls (frames) | camera | pixels | lands | `$0061` moves on | with `--drain` |
  | --- | --- | --- | --- | --- | --- | --- |
  | 1 | 339-8 331 (7 992) | `$DEFD` → `$CF62` | 3 995 | 8 331 | 9 095 | the same, ends 9 166 |
  | 2 | 339-9 707 (9 368) | `$CF6D` → `$BD22` | 4 683 | 9 707 | 10 471 | the same, ends 10 471 |
  | 3 | 339-9 067 (8 728) | `$BD2D` → `$AC22` | 4 363 | 9 067 | 9 831 | the same, ends 9 973 |
  | 4 | 339-10 827 (10 488) | `$AC2D` → `$97B2` | 5 243 | 10 827 | 11 591 | the same, ends 11 733 |
  | 5 | 341-11 027 (10 686) | `$97BD` → `$82DF` | 5 342 | — (the bomber) | — | 341-13 353 (13 012): `$97BD` → `$8000`, `$D0DF` → `$CF62`, 6 459 px; lands 13 353, `$0061` = 0 on 14 259 |

  The ends of stages 1-4 match the game's own run (`camera-track.ts`: landings at `$CF62`, `$BD22`,
  `$AC22`, `$97B2`), and the sections met on the way match it too (stage 2: `$02`, `$0A`, `$03`, `$04`,
  `$05`, `$0B`, `$05`, `$0B` in both). The whole game's map is camera `$DEFF` → `$8000` (24 320 px, 5 stages) and the round
  loops back to `$D0DF`.

## 4. The map in the cartridge (`src/level.ts`)

Read from the code (`dis.ts`) and every claim then held against the game (§5). Bank 2 and the fixed
bank are read at PRG offset = CPU address.

- **A row** is 16 map bytes = 16 camera steps = 16 px: row R is cameras `$8000 + 16R` … `+ 15`, CHR ROM
  `$19000 + 16R`, R = 0-`$5FF`. The camera counts down, so a row's bytes are read from nibble `$F` to
  `$0` (`$9F92-$A02A`, bank 2):
  - nibble `$F` **the section byte** (`$9FD5`): 0 nothing; bit 7 set → the section `$5E` = byte & `$7F`
    (`$9FDD`) and from its three tables `$13` (`$9E00`), `$12` (`$9E13`) and the five tile pages
    `$09`, `$0B`, `$0D`, `$0F`, `$11` = `$9E26` + 0…4 (`$9FE2-$9FFC`); bit 7 clear → a restart point
    (`$A001-$A020`: `$4B,X` raised to the byte, `$57,X` = `$59,X`, `$5F,X` = `$5E`, `$47/$49,X` = camera
    + `$E0`). The rows read (`$5FD`-0) hold 29 section bytes with bit 7 (all 19 sections `$00`-`$12`, the
    tables' length) and 46 restart points (`$01`-`$63`).
  - nibbles `$E`-`$1` **metatile ids** (`$A026`).
  - nibble `$0` **the palette byte** (`$9FAF`): 0 nothing, else `$59,X` = 2 × byte and the 17 bytes at the
    word `$A501 + 2·byte` go to `$0100-$0110` (`$9FBB-$9FCD`). 39 palette bytes, values 1-14 (the
    pointers `$A503-$A51E`; the palettes `$A51F` + 17 each).
  - The two control columns are drawn as metatile `$FF` (`$A022`): x 0-15 and 240-255 are black in every
    section.
  - Rows `$5FE-$5FF` (`$DFE0-$DFFF`, `$FF` filler) lie above the new game's start `$DFDF` and are never read.
- **Where a byte goes** (`$A04F-$A06B`): the ring slot `$2D` (`$EF` … 0, period 240) steps with the camera
  and the loader starts it at `$DF` with the camera at `$xF` (`$9ECA`), so its low nibble is the camera's.
  The word at `$A101 + 2·slot` is the metatile's PPU address: slot `$s0-$sF` is one metatile row, low nibble
  n at x = 16n (`$2080 + 2n` for slot `$0n`) — **column n of a row is nibble n, left to right**; slots
  `$00-$CF` are nametable `$2000` rows 4-29, `$D0-$EF` nametable `$2800` rows 0-3 (a 240-line ring at
  plane y 32-271 that skips the status bar's rows; the NMI's even-frame copy to `$2800` + the same offset,
  `$DFE2-$E035`, covers plane y 272-479 for slots `$00-$CF`). §3's `$A201`/`$A3E1` were wrong: `$A06B`
  makes the pointer `$A100 + 2·slot + 1`.
- **A metatile** id X in a section with pages P = `$9E26[section]`: tiles `P+0`[X] top left, `P+1`[X] top
  right, `P+2`[X] bottom left, `P+3`[X] bottom right (the NMI writes `$32 $33` at the address, `$34 $35` 32
  on), the palette group `P+4`[X], 0-3 in every page (`$A09A`; 1 536 bytes: 701 × 0, 176 × 1, 234 × 2,
  425 × 3). A page `$PP` is PRG `$PP00`; the six page sets `$80`, `$85`, `$8A`, `$8F`, `$94`, `$99`.
  The attribute byte: low `$A2E2 + 2·slot` (`$31`), high `$23`/`$2B` (`$DFC4`, `$E014`); the byte at
  `$A2E1 + 2·slot` is the quadrant (0, 4, 8, `$C`), and quadrant | group indexes `$A4D1` (AND: `$FC`,
  `$F3`, `$CF`, `$3F`) and `$A4C1` (OR: group << 0, 2, 4, 6): each metatile sets only its own two bits, so
  every metatile has its own palette group.
- **The sections** (`$9E00`/`$9E13`/`$9E26` + n, n = 0-`$12`): `$12` is the background's 4 KB CHR bank,
  `$13` the sprites'. The NMI switches PPU `$1000` to `$12` every frame (`$D9CA`, `JSR $FFC7`: MMC1
  register 2) and PPU `$0000` to `$13` (`$D9CF`, `$FFB3`: register 1); PPUCTRL bit 4 is set on every
  field line (`src/experiments/field-banks.ts 1`: 504 594 field lines of frames 400-3 000, all bank 0 with
  section 0). On the five visits (§5, 53 550 frames) the background bank on line 100 is `$12` on every
  frame but the one after `$12` changes (the NMI switches the bank before its step reads the section
  byte): banks `$00`-`$0B`, never the map's `$19`-`$1E`. On 3 936 of them it is not the bank of the row
  on line 100: rows of the section before are still on the field (§5).
- **The palette**: `$0100-$011F` go to PPU `$3F00-$3F1F` every NMI (`$D97E-$D98D`,
  `field-banks.ts`: 14 432 bytes on frames 400-500), so the 17th byte `$0110` lands on `$3F10`, the mirror
  of `$3F00`: the colours are `$3F00` = byte 16, `$3F01-$3F0F` = bytes 1-15 (byte 0 is overwritten;
  bytes 4, 8, 12 too, by `$0114/$0118/$011C` through `$3F14/18/1C`, and never drawn: colour 0 is `$3F00`'s). The
  status bar's split rewrites `$3F10` and `$3F05-$3F0B` mid-frame (`$DA65-$DAB9`), below the field.
  One palette for the whole screen: a palette byte changes the field at once (§5's few transition
  pixels).
- **Decoded** (`decodeMap()`): from the new game's start (row `$5FD`, section 0, palette byte 1: `$801E`
  zeroes `$5F`, the new game's `$59` = 2) row by row down, the section and the palette carried as the
  camera step carries them; a row's metatiles use its own section byte, and the row is drawn with the
  palette in effect once its own palette byte is read and its section's `$12`. The section and palette
  the decode reaches at each stage's start are the game's own (§2's table: `$02`/`$12`, `$0B`/`$0E`,
  `$08`/`$18`, `$09`/`$1A`). **The wrap**: after stage 5 the camera goes `$8000` → `$D0DF` and row `$50D`
  is fetched into the ring right above row 0, so the decode goes on along an unwrapped row axis
  (k < 0 = row k + `$50E`) to k = -32: the same tiles as rows `$50D`-`$4EE` before the wrap, but row 0's
  palette (byte 9, `$8000`) carried into them, not stage 1's (byte 4, `$D4C0`) — the seam at the wrap
  is invisible (sea and jungle on both sides).
- **A map line** (`CAMERA_TO_FIELD`): the field's line L shows map line (camera & `$7FFF`) + 17 + L,
  the camera taken as the NMI writes the field's scroll (`$DA0B`, `STA $2005` with `$25`; `$DC91` once the
  plane lands, `$D9EF` → `$DC8A`), before the NMI's camera step (`$DA19`). `src/experiments/field-line.ts
  1`: k = 17 with 0 tiles off on all 361 frames 340-700 and all 1 025 frames 8 070-9 094 (the landing and
  the card), the line-0 plane y = `$25` (+ 240 when `$26` = 1). Taking the camera at line 100 instead
  gives 18 on half the frames and 17 on the others (the step comes after the scroll write). The
  fetched row (camera … its row's start) lies wholly above the field (17 > 15).

## 5. The maps against the game

**The pictures** (`src/maps.ts` → `out/levels/stage-<n>.png`, `maps.json`; `src/render.ts`): a stage
from camera `from` (its first scrolling camera, the game's own) to `to` (its landing) is map lines
[to + 17, from + 17 + 194), 256 px wide, the far end on top.

| stage | camera | lines | picture |
| --- | --- | --- | --- |
| 1 | `$DEFF` → `$CF62` | 20 339-24 529 | 256 × 4 191 |
| 2 | `$CF62` → `$BD22` | 15 667-20 532 | 256 × 4 866 |
| 3 | `$BD22` → `$AC22` | 11 315-15 860 | 256 × 4 546 |
| 4 | `$AC22` → `$97B2` | 6 083-11 508 | 256 × 5 426 |
| 5 | `$97B2` → `$8000`, `$D0DF` → `$CF62` | -365-6 276 | 256 × 6 642 |

- **The joins belong to both stages**: a stage lands on a runway and the next takes off from the same
  camera (§3), so its top 194 lines (the last field) are the next stage's bottom 194 lines (its first
  field) — the player sees that runway at the end of one and the start of the other.
- **Stage 5 goes on past the bomber**: once it is destroyed the field flies to `$8000`, wraps and lands on
  stage 1's last runway at `$CF62` (§3, visit.ts 5 --drain), so its picture ends with that runway (as
  stage 1's and stage 2's do); `maps.json` gives `"wrap": [32768, 53471]`. Without the bomber destroyed
  the field stops at `$82DF` (stage 5's picture lines 1 117-1 310 from the top).

**The check** (`src/check.ts <n>`, stage 5 with `--drain`; runs/check/<n>.txt): every frame of each
stage's visit (visit.ts' way in, the plane immortal) from its first scrolling frame to the frame
`$0061` moves on — the flight, the landing, the "WELL DONE" card — every full tile row of the field (its
plane y ≡ 0 mod 8), all 32 tiles, two points per tile at its corners (x, L) and (x + 7, L + 7), the
nametable the PPU drew from (y 0-239 `$2000`, 240-479 `$2800`) against the decoded map at line
cameraLine + 17 + L: tile number and attribute group.

| stage | frames | tiles compared | differ | colours: pixels (every 3rd frame) | differ |
| --- | --- | --- | --- | --- | --- |
| 1 | 339-9 094 (8 756) | 6 540 352 | 0 | 144 969 216 | 39 on 1 frame |
| 2 | 339-10 470 (10 132) | 7 569 600 | 0 | 167 764 992 | 518 on 3 frames |
| 3 | 339-9 830 (9 492) | 7 090 880 | 0 | 157 136 896 | 0 |
| 4 | 339-11 590 (11 252) | 8 407 360 | 0 | 186 289 664 | 48 on 2 frames |
| 5 (`--drain`) | 341-14 258 (13 918) | 10 401 664 | 0 | 230 391 296 | 438 291 on 125 frames |
| all | 53 550 | 40 009 856 | **0** | 886 552 064 | 438 896 |

- **Tiles: none differ.** Every tile and every attribute group the PPU drew on the field, on every frame
  of all five stages (stage 5 through the bomber, the wrap and the landing on stage 1's last runway), is
  the decoded map's — so the camera-to-line mapping (+ 17, the camera of the scroll write) holds on every
  frame, and so do the column order, the `$FF` side columns, the sections' pages and the groups.
- **Colours** (each field pixel: the snapshot's tile through the CHR the machine had on that line and the
  PPU's palette at line 100, against `render.ts colorAt`), the differing pixels in three classes, each
  traced to its writer:
  - **A palette byte changes the whole field at once** (`$9FC9` writes `$0100-$0110` the step it reads
    the byte; `palette-writers.ts`): rows below the switch, drawn with the palette before, show the new
    one for a few frames — stage 1 frame 7 794 (39 px), stage 2 2 898 (448), 6 225 (48), stage 4
    1 521-1 524 (48; the byte at `$A9E0` read on 1 519), stage 5 8 595 (382; `$87A0`) and 11 181-11 184
    (11 332, the byte at `$82C0` after the bomber).
  - **A section byte changes the background's CHR bank for the whole field at once** (`$12`, sent by the
    NMI every frame): stage 2 frame 6 228 (22 px), stage 5 8 598-8 613 (852; `$879F` = `$87`, bank 6 over
    section 5's bank 4) and 11 187-11 469 (310 104: `$82BF` = `$91` switches to section `$11`'s bank `$0B`
    while the bomber's rows of section `$10`, bank `$0A`, scroll off — shown with bank `$0A` the whole
    fight, as the picture has them). Elsewhere (3 936 frames with the row on line 100 in the previous
    section) the field's tiles draw the same in both banks on every sampled frame.
  - **The bomber's palettes** (stage 5): its hit flash `$800B` (bank 1) writes `$010A` (frame 11 028,
    2 301 px) and its explosion `$95CA` (bank 1) writes `$0100-$010F` on frame 11 117 (11 121-11 178,
    113 320 px) until the map's next palette byte (`$82C0`, frame 11 181) puts the map's back.
  Nothing else differs: 0 unexplained pixels on the 17 851 sampled frames.
- The pictures show each row as the stage shows it while it crosses the field: its own section's bank
  and the palette in effect from its own palette byte on.

## 6. What this run cost (/game-v2, the first game on game-kit; 2026-12-05)

Measured from the session's transcript as COST.md measured the earlier runs (turns = model calls,
context = tokens read per call). Maps only: no TAS, so no capture and no sync; no objects, no hacks.

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session (from the link to the xrom commit) | 76 | 421k / 460k | 32.0 M | 44k |
| Subagent: into the stages, scroll, survival | 171 | 242k / 376k | 41.4 M | 127k |
| Subagent: decode, render, check | 96 | 192k / 271k | 18.4 M | 104k |
| Subagent: Software Creations' bio | 12 | 72k / 79k | 0.9 M | 6k |
| **All** | **355** | | **92.7 M** | **281k** |

About $27-30 at the earlier runs' own ratio of dollars to tokens read ($0.28-0.32 per million).
Wall clock ~1.5 h from the link to the commit, the user's answers included. The main session
carried ~400k of context from building game-kit before the game began (the skill's first rule is a
fresh session per game: that alone would have cut ~25 M tokens).
