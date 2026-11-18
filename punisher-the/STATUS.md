# The Punisher (USA) — what is known, and the experiment behind each claim

Cartridge: `Punisher, The (USA)`, mapper 4 (MMC3, TxROM), 128 KB PRG, 128 KB CHR, read in place from
`~/roms/dendy/nes` (`src/rom.ts`, `PUNISHER_ROM=` to change it; never copied here). The speedrun is
XTREMAL93's TAS, TASVideos publication 4269M (submission 6831S, 59:00.50, BizHawk 2.4.2 NesHawk, 17 747
rerecords; tags maximum kills, intentional deaths, intentional damage). It is used only for where a
player goes.

## 1. The cartridge is the TAS's

- TASVideos lists the run's ROM as `Punisher, The (U) [!].nes`, SHA-1
  `e1b29a14727391738b0a48c9ae409a76012ec2ac`, MD5 `e300df875430695a5f8680ee1c16b5a4`; the movie's own header
  has the same SHA1 and board `TxROM`.
- Our `~/roms/dendy/nes` file is the same PRG+CHR with a NES 2.0 header (`4E 45 53 1A 08 10 40 08 00 … 01`:
  mapper 4, submapper 0, 8 × 16 KB PRG, 16 × 8 KB CHR). Whole file SHA-1
  `0ebc706efb7b098c34e1e074328485655fd8b749`, MD5 `acfccd5290264f7c5cd9608d13440578`.
- PRG+CHR (past the header): SHA-1 `0ebcd821e2888e55e0436a95af687848cc7d82b7`, MD5
  `4cf403f94afb8fa68b9f7321564b3a16`.
- With a plain iNES 1 header (`4E 45 53 1A 08 10 40 00` and zeros) the whole file hashes to the movie's
  `E1B29A14…` exactly (header variants hashed, 2026-11-17). That file was written outside every repo as
  `~/roms/tas/Punisher, The (USA).nes`, and **FCEUX gets that file**.

## 2. The BizHawk movie does not play in FCEUX as it is

The publication is a `.bk2` (its `Input Log.txt`: 212 780 rows `|PR|UDLRSsBA|UDLRSsBA|`, no Power/Reset
cell ever set). `src/bk2-to-fm2.ts` writes `fceux/xtremal93-punisher-the.fm2` with one empty frame in front
(`LEAD=1`, as Bart vs. the World needed): 212 781 rows. Pad 2's Up is pressed on 7 frames (111 623, 113 101,
122 011, 133 479, 153 056, 154 161, 164 833); the game reads pad 2 (`$4017` into `$02F8`) and ORs it into
its Start checks, so the headless NES now has a pad 2 (`nes.buttons2`, `run.ts`, `sync.ts`).

- **FCEUX (old PPU, the default) never leaves the title.** The capture (2026-11-17, 56 s for 212 781
  frames, played to its last row) sits in the attract loop: the stack cell `$01E6` toggles every ~12 190
  frames from frame 2 190 on and no level cell ever changes (`src/experiments/capture-rare-cells.ts`).
  This NES agrees with that capture (the same title loop; `sync.ts --off 2` matched every frame to 175).
- **No shift of the whole movie helps:** shifts −30…+30 all stay on the title
  (`src/experiments/shift-try.ts 800 -30 30`).
- **Why: a race the loaders lose by a few cycles.** The pad is read only in the NMI (`$E801` → `$E80F`,
  pad 1 into `$02F7`, its new presses into `$02FB`; `src/experiments/pad-reads.ts`, `press-readers.ts`).
  The title screens check Start once per frame in loops (`$9213` on the licence screen, `$91C3` on LJN's),
  and the TAS presses Start for one frame each on 143, 194, 246 and 317. Here 143 is taken, but LJN's loop
  starts on frame 195, so 194 is lost (`src/experiments/title-loop-cycles.ts`). Between them a loader
  (`$E906`) waits for vblank by polling `$2002` (`$E868`) with the NMI still on. On frame 175 the last
  `LDA $2002` starts on line 240 and reads two cycles after the flag goes up; the NMI comes next and its
  handler (~2 400 cycles, past the end of vblank) returns after the flag is gone, so the poll waits a whole
  frame more (`src/experiments/poll-race.ts`, `loader-trace.ts`). Each loader on the title costs the run a
  frame or more this way; the TAS, made on NesHawk, had them won.
- **FCEUX's new PPU** (`FCEUX_ARGS="--newppu 1"`, an option added to `capture.sh` for this) gets past the
  title: lag frames 228-230 instead of 228-231, the game starts on frame ~552, and the level cells change
  as the run goes (`$00CC` 0→1→2 per part; parts end on 16 272, 32 875, 48 604, 65 327). Then it parts
  too: from ~66 800 the stack runs wild and `$012E` ticks every 3 046 frames to the end — a hang or a
  loop, not the TAS's path. 484 lag frames against 612 for the old PPU.
- **What did not make this NES play it** (each an opt-in switch in the local xrom-nes, `src/machine.ts`
  env): the console's odd-frame dot (`CONSOLE_FRAMES=odd|even`), OAM DMA 513/514 by cycle parity
  (`OAM_PARITY=1`), DMC fetches stealing cycles (`DMC_STALL=4`; the game's DPCM plays only from the first
  shot on, frame 370), a `$2002` read that starts on line 240 and lands past the flag seeing it
  (`VBLANK_STRADDLE=1` — moves the race but still loses it), and an NMI on turning it on anywhere in
  vblank (`NMI_IN_VBLANK=1` — wins frame 178 but also frame 6, which the new PPU does not).
- **Moving the pads to the frames the game reads them** (`src/resync.ts`, with the new PPU's capture as
  the reference of which frames read) does not hold either: inside the loaders an NMI (and a pad read)
  comes or not by the same race, so the count of reads drifts too; the old-PPU capture of that movie parts
  from the new PPU's at read 185 (frame 194; `src/experiments/compare-by-reads.ts`).
- The random numbers (`$02E9-$02EB`, stepped by `$E84A`) move only on events, never on idle frames
  (`capture-rare-cells.ts`): a frame lost or won in a loader does not change them by itself.

- **Pinning the race the TAS's way gets this NES through the title and stage 1.** `POLL_WIN=7` (with
  `VBLANK_STRADDLE=1`, `src/machine.ts`) lets the loader poll `$E868` see the flag when it goes up within
  one turn of its loop after the read — the race NesHawk won. Then LJN's Start check starts on frame 194
  and takes the press there, the title takes Start on 317 (`$938A`), A on 370 and 421 shoots
  (`press-readers.ts`); "STAGE 1 COMPLETED" shows at ~16 000, stage 2 starts on 16 259
  (`src/experiments/run-shots.ts`; `$00CC` 0→1→2 on 7 259, 15 451). Then, near the end of stage 2,
  GAME OVER on ~30 400 (`rare-cells.ts`). The new PPU's run ended its stage 1 on 16 272 (13 frames
  later) and its stage 2 on 32 875; the two do not agree frame by frame from the title on, so neither is
  NesHawk's run.

The TAS is left there (2026-11-18, the user's call): the run is played by a bot instead (§4).

## 3. The player's cells, immortality, the objects

- **The HUD** (`src/experiments/run-shots.ts`): gun and its ammo, the special weapon (rockets or grenades)
  and its count, a skull and the lives, the energy bar, the score. The bar is five tiles kept at
  `$0244-$0248` ($34 a full tile, $2D-$33 one to seven eighths, $00 empty).
- **The health is `$0312`**: it equals the bar's level on 963 of 1 101 frames, lagging the drawing on the
  rest (`src/experiments/health-cell.ts 18600 19700`); a new life starts it at $30 (`$E2A6`).
- **Damage** comes by three routines, all in bank 12 (`who-feeds.ts <from> <to> 312` over the bot's
  runs): `$A941` (`LDX $0312 / BEQ / DEX / STX`, a shot: −1), `$A964` (`SBC #$02`, a blow: −2) and `$A625`
  (health − `$71`, the amount the caller gives; the death at 0, `$A639`). **Immortality** is three Game
  Genie codes, one per routine: `XTKZVOXK` (`$A946` DEX `CA`→NOP `EA`), `AAVXNPZA` (`$A96F` the 2 → 0) and
  `SZUZPVSE` (`$A631` STA `8D`→LDA `AD`: the new value is not kept). Each compare byte is at its offset
  in bank 12 only of the 16 8 KB banks, so none can match elsewhere. With only the first, the bot's
  health still fell (`$A964` on 31 199, `$A625` from 47 452) and it lost every life by 73 397. Holding the cell (`HOLD=312:30`) does the same for the TAS: with it the
  pinned run of §2 clears stage 2 ("STAGE 2 COMPLETED" ~32 000).
- **The crosshair** is `$032B` (x) and `$032C` (y), the Punisher's x `$032F` (`src/experiments/pad-cells.ts`);
  the d-pad moves the crosshair and the Punisher follows it. A shot (`$F0AA`) spawns an object at world
  x = scroll (`$C9/$CA`) + crosshair x − 3, y = crosshair y + 11.
- **The objects** are 30 slots, arrays at stride 30, as the spawner `$80CA` fills them
  (`src/experiments/objects-now.ts`): `$037B,X` the kind ($FF empty), `$0579,X` the type, `$053D,X` the
  script and `$0501,X` its position, `$04E3,X` flags, `$03B7/$03D5,X` the world x, `$044D/$046B,X` the y.
  Slot 0 is the Punisher, slot 1 the crosshair, 2-13 enemies and things, 14-29 shots and sparks. The loop
  at `$81AB` runs slots 13…0 through their scripts (`$8269`; the script opcode's handler from `$F3ED/$F431`).
- **A shot hits** what `$A821` finds overlapping: a box per object from its pose's table (`$83/$84` left,
  `$85/$86` right, `$87/$88` top, `$89/$8A` bottom, world coordinates) against the shot's (`$7B-$82`).
  A gunman hidden behind the parapet has an empty box until he rises.
- **The special weapon** (B) spends `$0320` (`$EF58`: `LDX $0320 / BEQ / DEX / STX`) and hits at the
  crosshair — one enemy, not the screen (`src/experiments/press-try.ts`). It is what hurts the tank.
  **Endless: Game Genie `XTSVSNXK`** (`$EF5D` DEX `CA`→NOP; the fixed bank, so the compare cannot meet
  another bank's byte).

## 4. The bot (`src/bot.ts`, `src/play.ts`)

From power-on, no TAS, with the codes `XTKZVOXK`, `AAVXNPZA`, `SZUZPVSE` (never dies) and `XTSVSNXK`
(endless special weapon). On the menus it presses Start or A every 20 frames. In play — slots 0 and 1
both kind $80 (the Punisher's type 0-1 with a gun, 5 in a fist fight; the crosshair's 7-9) — it moves
the crosshair to the centre of the nearest enemy's hit box as the game last tested it (`$A821`) and
fires every other frame. It leaves alone an object whose box is empty (a gunman behind the parapet)
and, after 400 frames on one target, that target for 200; it uses the special weapon every 30 frames on
a target it has fired at for 120; with nothing to fire at it holds right, and after 240 frames of that
it sweeps the screen and tries the objects it left. `play.ts` writes what it pressed as
`fceux/bot.fm2`, so FCEUX plays the same game (its old PPU = this NES).

What each fix was for (`src/experiments/bot-try.ts <at> <N>`, from a cached state of the bot's movie):
- the last rooftop gunman of stage 1 stands at the screen's left edge, x = 0: no edge margin;
- stage 3's window gunman shows for ~150 frames and hides for $50: 400 frames of patience, not 90;
- the crosshair's type changes with the gun (7 with one, 8-9 with others) and the Punisher's is 5 in
  the subway's fist fight: the in-play test looks at the kinds only — else the bot took the fight for
  a menu and pressed Start (pause);
- the tank (mission 3's boss) shrugs off bullets: the special weapon, made endless.

`Run.at(f)` (run.ts) keeps save states of a movie in `runs/states/` (v8-serialized, keyed by the
movie's name and size and the switches), so an experiment at frame 89 000 starts in seconds.

## 5. The saxophonist's melody

The collection's "Unused ($1D)" is the saxophonist's: an object script at PRG `$E197` (bank 7) asks for
music `$1D` with script opcode `$B6` (handler `$F61E`: the next byte | $80 into the music request
`$0141`), and a saxophone player appears in the background of stage 1 as it does (frame 11 162 of the
immortal TAS run; `src/experiments/sound-requests.ts`, `script-music.ts`). The NSF pass found only the
calls in code, so it was named unused. The same script asks for `$08` ("Unused ($08)", 2.3 s) after a
conditional jump (`$8C $09`) — a guess: the tune cut off. `$0A` and `$09` have no caller in code or in
the scripts (byte search for `$B6 $8A` / `$B6 $89`).

### The whole game by the bot (`fceux/bot-whole-game.fm2`, 318 500 frames)

Played on this NES with the four codes (`src/play.ts`, resumed twice from a cached state with `RESUME=`,
the menus' left press added on the way): six missions, each to its boss — "Boss Defeated" (`$14`) on
39 973, 83 738, 147 993, 188 510, 242 288 and, after the final boss (`$13` on 291 194), 314 373. Then
music `$0B` over a hole in a brick wall (315 212), the Punisher's closing words (`$03`), and the title
(318 401). `$0B` is not in the workshop's collection (its NSF list has 11 of the 37 ids): the ending.
The saxophonist plays (`$1D`, then `$08`) in several stages.

**FCEUX does not play this movie the same.** Its capture (2026-11-18, `CAPTURE_GENIE` with the four
codes, all 318 500 frames) parts from this NES on frame 195: the LJN loader's `$2002` race again, won by
FCEUX's old PPU this time, by a few cycles (with the TAS it was lost by both). `src/pin-races.ts` takes
such races from the capture one by one (`POLL_WIN_AT=`): it pins 192, 272, 326/325 and then stops at
frame 671 on a difference that is no `$E868` poll. The maps and objects are drawn from this NES's run,
which plays the cartridge's own code; FCEUX would be needed only to watch the movie there.
