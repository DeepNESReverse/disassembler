# Tiny Toon Adventures (USA) — what is known, and the experiment behind each claim

Cartridge: `Tiny Toon Adventures (USA)` (Konami, 1991), mapper 4 (MMC3, TxROM), 128 KB PRG (16 × 8 KB),
128 KB CHR (128 × 1 KB), read in place from `~/roms/dendy/nes` (`src/rom.ts`, `TTA_ROM=` to change it;
never copied here). The speedrun is Kaylee's TAS, TASVideos publication 1575M (11:01.88, FCEUX 2.1.4a,
39 971 rerecords), `fceux/kaylee-tiny-toon-adventures-1575M.fm2`; the newer BizHawk publication 4611M
does not play in FCEUX (§1). It is used only for where a player goes.

## 1. The cartridge and the TAS

- Our `~/roms/dendy/nes` file: SHA-1 `334396235caeda58a249b41b5e9ef644b10ad744`, MD5
  `5eec30f2589a2b0bc600ee448236f66f`; a NES 2.0 header `4E 45 53 1A 08 10 40 08 00 … 01` (mapper 4,
  8 × 16 KB PRG, 16 × 8 KB CHR, horizontal-arrangement bit clear: the MMC3 sets mirroring itself).
- PRG+CHR (past the header): SHA-1 `3c011e4ea5eb7e93299347f8009e5bdf51e223eb`, MD5
  `b1170dcab773c74cadc45f92b40adaf2`.
- The bk2's header names `Tiny Toon Adventures (U)`, SHA-1 `110796622E50C2E8C20B1430ACADC5BAE5F36586`:
  that is our PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 40 00` and zeros; hashed in
  Python, 2026-11-22). The FCEUX publication 1575M's `romChecksum` (`sRcNyrdzx0ytxF+StAra8g==`) is the
  same PRG+CHR's MD5. FCEUX gets the iNES 1 copy, written outside every repo as
  `~/roms/tas/Tiny Toon Adventures (USA) (iNES).nes` (SHA-1 `11079662…`).
- **Which TAS.** The game's publications (TASVideos API, `gameIds=54&showObsoleted=true`): 631M and 56M
  (Frenom, Famtasia), 574M, 731M, 990M (Randil, FCEU 0.98), 1575M (Kaylee, FCEUX 2.1.4a, 11:01.88,
  39 778 frames), 4354M (Kaylee, BizHawk 2.5.2) and the current **4611M** (Kaylee & Alyosha, BizHawk
  2.8, 39 656 frames, "heavy glitch abuse": left and right pressed together for speed). 4611M was tried
  first; the run here is 1575M (`fceux/kaylee-tiny-toon-adventures-1575M.fm2`, downloaded from
  `https://tasvideos.org/1575M?handler=Download`), see below.
- The bk2 (`https://tasvideos.org/4611M?handler=Download`) is one pad (port 2 plugged, never pressed),
  no reset, no power cycle after frame 1. `src/bk2-to-fm2.ts` (with `LEAD=1`, one empty frame in front,
  as Bart vs. the World needed) writes 39 657 rows; 18 083 of them hold left and right together.
- **4611M does not sync in FCEUX.** Captured by `capture.sh` (FCEUX 2.6.6, 2026-11-22) it plays all
  39 656 frames, but the game goes another way: Buster loses his lives in round 1 and the game-over
  screen comes at movie frame ~3 300 (stills of the headless NES, which agrees with that capture but
  for `$21` until then). The game's main loop only spins `$21` until the NMI (`$FE39`, §3), so NesHawk's
  and FCEUX's different cycle counts send it elsewhere, as TMNT's 4543M did. The run here is therefore
  the last FCEUX publication, **Kaylee's 1575M** (11:01.88, FCEUX 2.1.4a, 39 971 rerecords):
  `fceux/kaylee-tiny-toon-adventures-1575M.fm2`, 39 778 frames, pad 1 only (port 2 plugged, never
  pressed), no reset; 18 782 of its frames hold left and right together (the speed glitch was already
  in use). Its header's `romChecksum` is our PRG+CHR's MD5.

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings) on 1575M: all 39 778 frames
captured (`fceux/movie_capture.play.txt`, gitignored; the last `f` line is 39 778). FCEUX's movie
playback passes left+right as recorded.

The round cell `$31` and the stage-part cell `$53` step through the whole game in the capture
(`src/experiments/cells-track.ts 31,53,2b,2c,18,4c`):

```
frame   $31 $53                     frame   $31 $53
  439    1  00                      24156    3→4 0f   (24540 $31=4)
 2176    1  01                      26146    4  10
 3212    1  02                      27036    4  11
 4629    1  03                      28460    4  12
 6072    1  04                      29450    4  13
 7780    2  05  (7782 $31=2)        32301    4→5 14   (32683 $31=5)
 9707    2  06                      36335    5→6 15   (36715 $31=6)
11241    2  07                      39133    6  16
12653    2  08
14361    2  09
16448    3  0a  (16450 $31=3)
18383    3  0b
19436    3  0c
20855    3  0d
22729    3  0e
```

— six rounds, 23 stage parts `$00-$16`, the last (`$16`) reached at 39 133, 645 frames before the
movie's end. `$18` is the game's mode (5 = in play), `$4C` the play's sub-state (8 playing, `$0C` the
part cleared). The partner cell `$2C` is 1 (Plucky) until round 6, where the run takes Furrball
(`$2C` = 3 at 36 715) and plays as him (`$2B` = 3 at 37 228).

## 3. The run on the headless NES in step with FCEUX

**Result** (2026-11-22). `src/sync.ts --off 0 --at240` with `IGNORE=21,200-2ff` (the main loop's spin
and the sprite page): **2 of 39 776 frames differ**, by one cell each: `$032A` on frame 10 066 and
`$00F5` on 35 808 (`runs/sync.log`). Every round and part change falls on the same frame.

TMNT's `src/machine.ts` (FCEUX's power-on at line 240, its dot clock for the NMI and the MMC3, the DMC
stalls, the open bus) was copied unchanged; nothing in it had to change for this cartridge.

- **The main loop** (`$FE38-$FE42`, fixed bank): `CLI`, then `INC $21; CLC; LDA $21; ADC $1B; STA $21;
  JMP $FE39` until the NMI. All the game's work is in the NMI (`$FE70`): the sprite DMA, the VRAM
  buffer at `$0300` (`$D173`), then the mode dispatch `$CD90` (`$18` through the jump table at `$CD9A`:
  `$CDA6`, `$CDE4`, `$CEE6`, `$CF0C`, `$CF9C`, `$D591`; `$D05A` jumps through the table after its `JSR`).
- `$21` differs here from FCEUX's on some frames and nothing follows from it: no other cell parts.
- From here `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f.
