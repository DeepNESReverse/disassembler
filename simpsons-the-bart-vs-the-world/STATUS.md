# The Simpsons: Bart vs. the World (USA) — what is known, and the experiment behind each claim

Cartridge: `Simpsons, The - Bart vs. the World (USA)`, mapper 4 (MMC3; Acclaim's MC-ACC by its NES 2.0
submapper 3), 256 KB PRG, 128 KB CHR, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `BART_ROM=` to
change it; never copied here). The speedrun is ktwo's "best ending" TAS, TASVideos publication 6760M
(submission 9902S, 10:03.756, BizHawk 2.10 NesHawk, 53 902 rerecords): it takes every one of the game's
unique Krusty collectibles. Converted to `fceux/ktwo-simpsons-the-bart-vs-the-world.fm2`, 36 286 frames
(§2), pad 1 only. It is used only for where a player goes.

## 1. The cartridge is the TAS's

- TASVideos lists the run's ROM as `Simpsons, The - Bart vs. the World (USA).nes`, SHA-1 of the whole
  file `c28043255655d32e2347be85b834bfaf801b9220`, MD5 `ddbf9726e9ef8ee1e976d6954e9282d3`. That is our
  `~/roms/dendy/nes` file byte for byte: a NES 2.0 header (`4E 45 53 1A 10 10 40 08 30 00 … 01`: mapper 4,
  submapper 3, 16 × 16 KB PRG, 16 × 8 KB CHR, vertical mirroring off / MMC3 sets it).
- PRG+CHR (past the header): SHA-1 `fe90ed67291b405970e911b0aa0fc489f1c9253f`, MD5
  `c510177d6bde87f2aa00dfcc3de9f825`. PRG alone `6610068871ee…`, CHR alone `a92954908050…`.
- The movie's own header has SHA1 `A43D014A4706509C3F8093E61F9040B57D9BCA4E`: the same PRG+CHR with a
  plain iNES 1 header `4E 45 53 1A 10 10 40 00` and zeros (found by hashing header variants,
  2026-11-17). That file was written outside every repo as
  `~/roms/tas/Simpsons, The - Bart vs. the World (USA) (iNES).nes`, and **FCEUX gets that file**, as
  with Terminator 2 (another Acclaim MMC3): the emulators the TAS knew read no submapper.

## 2. The BizHawk movie in FCEUX: one frame in front

The publication is a `.bk2` (a zip; its `Input Log.txt` has rows `|PR|UDLRSsBA|UDLRSsBA|`).
`src/bk2-to-fm2.ts` writes it as FCEUX's `.fm2` (`|c|RLDUTSBA|RLDUTSBA||`), with FCEUX's
`romChecksum` (MD5 of PRG+CHR). No Power/Reset cell is ever set; pad 2 is plugged but never pressed.

- **As is, it does not play.** The first capture (2026-11-17) and this NES agree with each other (0 RAM
  cells apart over 14 267 frames, `src/sync.ts --off 2`), but the game never leaves its attract loop:
  the licence screen stays to frame 300 and the loop repeats every ~4 488 frames (`$049A` toggles,
  `src/experiments/rare-cells.ts`). The Starts on movie rows 10, 43, 54 and 63-71 are lost. (That FCEUX
  died of SIGILL at frame 14 269, inside the loop; the corrected movie below played to its end.)
- **One empty frame in front makes it play** (`src/experiments/shift-try.ts 1500 -8 8`): of the shifts
  -8…+8 only +1 leaves the licence screen (frame 38) and the title (43). NesHawk's power-on reaches the
  game's first pad read a frame earlier than FCEUX's. The converter puts the frame in (`LEAD=1`): the
  `.fm2` has 36 286 rows, the bk2 36 285.

## 3. The TAS plays on the headless NES in step with FCEUX

The FCEUX capture (`fceux/movie_capture.lua`, FCEUX 2.6.6 through `capture.sh`, iNES file, mute, its
own settings, 2026-11-17): **36 286 frames, 116 lagged**, the movie's last frame logged. Nothing had to
be added to `src/machine.ts` beyond what Terminator 2 and Cliffhanger left there (FCEUX's power-on RAM
`00 00 00 00 FF FF FF FF`, the PPU's open bus). **No random seed is needed** (`Machine.seed` stays
`null`): the run did not part where T2's did.

`src/sync.ts --off 2` (all of `$0010-$07FF` but the stack page; the sprite page is not left out):
**152 of 36 284 frames differ, in 121 runs, the longest 4 frames, at most 20 cells, and every one comes
back.** The most frequent cells are `$06DB` (38 frames), `$0011`/`$0010` and `$042B`. `Run` (`src/run.ts`,
`FIRST = 2`) is therefore "the game as FCEUX had it after movie frame f".

The area cell `$06CD` (`src/experiments/capture-areas.ts` on the capture, `src/replay.ts` here) changes
on the same 19 frames in both, with a picture of each 90 frames later (`runs/replay/w-*.png`):

| Frame | `$06CD` | What the picture shows |
| ---: | :---: | --- |
| 138 | `0D` | a junk on the water, a dragon at the bow — China begins |
| 1 124 | `0E` | the Great Wall, Bart on a skateboard |
| 2 532 | `0F` | the Great Wall further on |
| 4 898 | `15` | the Wall's end, a fight |
| 5 261 | `0C` | green caves with icicles |
| 9 091 | `0B` | green ledges in a shaft |
| 14 184 | `00` | a pyramid's steps, a mummy |
| 18 231 | `01` | the desert, a tornado |
| 21 057 | `02` | dark, a sand floor (inside a tomb) |
| 22 472 | `12` | a fakir on a carpet |
| 23 051 | `04` | inside a ship |
| 25 098 | `03` | the ship's rigging |
| 27 918 | `04` | the card "Hollywood soundstage 2" |
| 28 013 | `05` | a lake at night |
| 29 627 | `06` | a brown cave with chests |
| 30 552 | `07` | a grey wall of "RIP" stones |
| 33 986 | `08` | a room seen from above, a bomb |
| 35 008 | `09` | film frames, palms, a studio at night — the last stage |

At the movie's end the camera crane of the last stage is on screen; 900 frames after it the game shows
Krusty's count of the level's collectibles (`runs/end-*.png`). The publication's "Extended Ending
Input" (a separate download, not fetched) plays the ending itself. The names of the areas above are
only what the pictures show; which header each loads is for the maps (next).
