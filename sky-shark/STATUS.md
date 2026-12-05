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
  the NMI's buffer: PPU address from the slot table at `$A201` (2 bytes a slot), the attribute byte's
  address from `$A3E1`, the four tiles from the pages at `($08)`, `($0A)`, `($0C)`, `($0E)` + id and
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
