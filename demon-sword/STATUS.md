# Demon Sword — status

Made by /game-v2 on 2026-12-06 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Demon Sword (USA).nes`
  - NES 2.0 header: mapper 1, submapper 0, PRG 128 KB, CHR 128 KB, horizontal mirroring.
  - The whole file: SHA-1 `c213baecd412c9ad3dcb84263b3c8e1944b168ab`, MD5 `e1707a665e3ece2ee1fff7b3149f4fb1`.
  - PRG+CHR: SHA-1 `7f6e6176a4faa7ece178bddc1ccaed8c5675565c`, MD5 `e734ad3125a2dc0d1d1f07becd2b6478`.
  - The machine: the kit's defaults (FCEUX gives this board PRG RAM).
- **The TAS**: `fceux/xipo-alyosha-demon-sword.fm2` — TASVideos [6782M](https://tasvideos.org/6782M), by Xipo & Alyosha.
  - 22070 frames; rerecords 18042; emulator 22020.
  - Its romChecksum `base64:5zStMSWi3A0dHwe+zStkeA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Demon Sword (USA).
  - TASVideos' game version 5843 ("Demon Sword (USA).nes", MD5 `e1707a66…`) is this very file.
  - The publication is a BizHawk 2.10 movie (NesHawk, `xipo,alyosha-demonsword.bk2`, 22 069 frames,
    "baseline" goal = the whole game; its Comments say it was first made in FCEUX 9825 as an `.fm2`).
    `src/bk2-to-fm2.ts` writes the `.fm2` from its Input Log: one empty frame in front (`LEAD=1`,
    FCEUX's power-on), no mends. Pad 2 is never pressed; no four score.

## 2. The capture

- `capture.sh` (FCEUX 2.6, its own mute window) played the 22 070 rows: `fceux/movie_capture.play.txt`,
  last frame 22 070, 5 713 lag frames.
- **It is not the TAS's game.** The hero loses a life at 906 (lives `$7D` 2 → 1), the game is over at
  ~3 450 and the movie then sits on the title and starts again (`runs/stills`, `run-stills.ts`).
  The same in the kit at offsets −2…4 with `fceuxClock` on and off (`replay.ts --off N`,
  `src/experiments/lead-flags.ts`). The author's own words: a console-verified BizHawk run.
- The cause, as far as found: the main loop spins `$41 = $41·5 + $13` at `$DE63-$DE71` until the
  NMI sets `$44` bit 7, so the random numbers are the count of spins in a frame — cycles that
  NesHawk (and the console) and FCEUX count differently. `dmaCycles: 514` (the console's DMA on an
  odd cycle) lives to 4 303; nothing tried plays through yet (STATUS §3).
- Xipo's older run (1163M, FCEU 0.98.25 `.fcm`, on the GoodNES overdump) converted by
  `src/fcm-to-fm2.ts` (`fceux/xipo-demon-sword-1163.fm2`, captured in `fceux/1163/`) does not
  play either: it sits on the title. Its first 18 rows are 6782M's: the BizHawk run began from it.

## 3. In step

- FCEUX and the kit agree on the capture's game: `npm run sync` → `off 0: first bad frame 106, bad
  frames 206 of 22068`, every one the single cell `$0041` (the spinning RNG above, read mid-spin
  at FCEUX's frame end), back the next frame. But that game is not the TAS (§2): the run for the
  maps waits on a machine that plays the BizHawk movie through (a subagent's search).

## 4. The levels in the cartridge

- The format: `src/level.ts` (every field with the address that reads it). Ten maps, `$57` = 0…9:
  a header per map (width and height in screens, six pointers), a grid of screens, each screen a
  64-byte attribute table and 240 blocks of 2×2 tiles; the field's CHR bank `$DD3C[$57]`.
- `src/maps.ts` → `out/levels/map-00…09.png` + `maps.json`:

  | n | map `$57` | label | screens | pixels |
  |---|---|---|---|---|
  | 1 | 0 | Stage 1-1 | 32×6 | 8192×1440 |
  | 2 | 1 | Stage 1-2 | 24×8 | 6144×1920 |
  | 3 | 2 | Stage 2-1 | 3×16 | 768×3840 |
  | 4 | 3 | Stage 2-2 | 24×8 | 6144×1920 |
  | 5 | 4 | Stage 3-1 | 4×17 | 1024×4080 |
  | 6 | 5 | Stage 3-2 | 12×10 | 3072×2400 |
  | 7 | 6 | Stage 4 | 16×12 | 4096×2880 |
  | 8 | 7 | Statue room | 1×1 | 256×240 |
  | 9 | 8 | Blue room 1 | 2×2 | 512×480 |
  | 10 | 9 | Blue room 2 | 2×2 | 512×480 |

- **Names**: the game names no level. Its only text is STAGE CLEAR, PLAYER READY, MISS MATCH and
  GAME OVER (PRG `$1AB98-$1AC08`, letters from `$C0`). The stage is `$57 >> 1` (`$DEC1` → `$0210`);
  after map 6 `$DEA2` branches to the end. Maps 7-9 are rooms entered from a stage and left back to
  it (`$EF8C`: `$57` from `$0287`); their labels say what they show, not the game's words.
- **The camera** (`src/camera.ts`): `$25`·256 + `$23`, `$28`·240 + `$26` (`$DA9C` hands them to the
  column writer), already the next frame's when FCEUX's frame ends: it leads the drawn scroll by
  0-3 px, so it is moved back to the scroll of the field's line 16 (one-screen mirroring: the
  nametable is 256×240). `src/check.ts` on frames 170-880 (every 10th, the stretch where the run
  is still the TAS's): 72 frames, 205 344 points, 454 wrong (0.2 %), all on the row or column the
  game is writing at the edge as it scrolls. The field is 23 tile rows (184 lines); the left 8
  pixels are hidden (`$2001` = `$18` at `$DE5E`) and not compared.
- **The hero**: `$83:$82` (x), `$85:$84` (y, screens of 240), restored together by `$EF80` when a
  room is left; ~145 px from the camera's left (`src/experiments/hero-cells.ts`, `hero-vs-camera.ts`).
- `src/place.ts`: page level = `$57` + 1, shown = `fieldMatch` > 0.5, the camera and the hero above.
