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
- the tank (Kliegg's boss, the run's second mission, STATUS §6) shrugs off bullets: the special weapon, made endless.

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

## 6. Where a stage lies in the cartridge (`src/level.ts`)

`Run.at(0)` from a cached state shifted the pads by a frame (the run's first frame is 1); fixed, and
every tool below plays from power-on or from states of frames ≥ 1 (`src/experiments/frames.ts`: a
state loaded from the cache gives the same RAM as the run straight through, frame 30 000).

**The missions** are named on the card before each stage by their boss (`$8D8F`: the string at
`$8DC8 + room` lo, `$8DCE + room` hi in bank 14, the room `$0309`; "STAGE : " and `$030A` + 1 after
it): room 0 KINGPIN, 1 KLIEGG, 2 ASSASSIN, 3 HITMAN, 4 JIGSAW, 5 SIJO. The mission select's choice is
`$0308`, the missions done are bits of `$0307` (`src/experiments/ram-trace.ts`: the cells constant
through each mission and different between them; the bot took 1, 2, 3, 4, 0, then 5). Below,
"mission n" is the n-th the bot played: Jigsaw, Kliegg, Sijo, Assassin, Hitman, Kingpin.

**The order of the game** (`src/experiments/ram-trace.ts` → `runs/ram-trace.bin`, all RAM every 30
frames and the camera every frame; `src/experiments/stages.ts`; `src/stages.ts`). The stage is
`$0120` (the stage setup `$EDB1` takes it in A, `$E3FE`); the camera `$C9/$CA` starts at
`$0121/$0122`. A stage is 4 096 px: the camera stops at $F00. Mission by mission (frames of the run):
1. stage 2 (690), stage 3 (16 633), the boss room (32 633);
2. stage 4 (40 440), stage 7 (56 354) with a side room, stage 19 (59 758-61 917: in at camera $32F,
   out at $3C0), the boss room (74 073, the tank);
3. stage 9 (84 240), stage 6 (100 154) with side room 25 (110 998-113 157: in at $A76, out at $B80),
   the boss room (117 313);
4. stage 13 (148 500), stage 16 (164 514), the boss room (180 753);
5. stage 0 (190 020) with side room 23 (197 977-200 255: in at $7A8, out at $900), stage 8
   (207 273), the boss room (223 652);
6. stage 10 (243 000), stage 11 (259 273), stage 12 (275 293), the boss room (291 192), the ending
   (317 070).

A side room is a stage of its own (`$011E` = $80 while in it) whose camera stops at $200 (768 px);
going back, the stage's camera jumps on past the door.

**The column builder.** The NMI copies a column buffer down a nametable column (`$EC7B`: `$060A`-
`$0621`, 24 tiles, at `$C2/$C3` with the PPU's +32 step; `$ED24`: six attribute bytes `$0622`-`$0627`
at `$C4/$C5`, `$23C0 + column/4` +8 a row). The buffer is filled by `$8B83`-`$8C4E` (bank 14 at
$8000; `src/experiments/dis-at.ts 3000 8B83:110`) for the tile column `$CB/$CC` (only while `$CC` < 2,
512 columns), which the first fill starts at camera / 8 − 16 (`$EC0B`). `src/who-writes.ts 3000 3100
60A`: the tiles come from the block bank.

**The stage header** (`$EDB1`): bank 1 at $A000 (`$EAE7` sets MMC3 register 7: bank n = PRG n × $2000),
its address lo at `$B995 + stage`, hi at `$B9B1 + stage` (28 stages); 20 bytes: eight words into
`$D8`-`$E7`, the map's address (`$CE`), a bank (`$0115`, `$010E`), the map's bank (`$0114`). At the
map's address: the blocks' tile lists lo/hi (`$D0`, `$D2`), the super-blocks lo/hi (`$D4`, `$D6`), the
blocks' bank (`$0113`), then the map (`$CE` + 9). `src/who-writes.ts 16550 16700 CE DD` names each
read (stage 3: header PRG `$03A09`, map in bank 1, blocks in bank 3).

**The map.** Three super-blocks a 128-px column (`$8BCD`: Y = 3 × (column / 16) + `$8C6B`[row]);
a super-block (map's bank) is eight blocks, 128 × 64, index = 2 × block column + block row
(`$8BE7`-`$8BF5`); a block (blocks' bank) is 32 × 32: 16 tiles, four a tile column top to bottom
(`$8C1B`-`$8C39`), and its attribute byte at +16 (`$8C16`). `($DC)` gives each block a second byte
(into `$0628`/`$0688`, not drawn).

**The boss rooms are no stage map**: the camera stays at 0 and `$CC` = 2, so the builder draws
nothing; the room is a whole screen in RLE (`$E98F`: A the nametable, X/Y the data; a byte n < $80:
n bytes as they are, n ≥ $80: the next byte n & $7F times, 0 ends) and then blocks over its top
(`$8621`: bank 13, `$0309` the room, `$86E5 + room` the count, `$86EB + 2 × room` the block list; block
k at column k & 7, row k >> 3). `src/vram-origins.ts 32560 32660`.

## 7. The maps against the game, every 10th frame of the run (`src/check.ts 10`)

For every world tile wholly inside the field (the lines drawn with line 100's scroll: 0-192 on a
stage), the tile the PPU shows (its nametable cell through that line's scroll) against the decoded
one, tile and palette, with the camera `$C9/$CA` (± 8 px searched when it is off; it is exact on all
but a few frames a stage, ± 1-4 px: the NMI shows the camera of the frame before).

| stage | frames | something else (fades, text) | exact only shifted | tiles apart |
|---|---|---|---|---|
| 0 | 1 494 | 61 | 6 | 39 094 of 1 065 144 (3.7 %) |
| 2 | 1 593 | 53 | 7 | 67 936 of 1 143 264 (5.9 %) |
| 3 | 1 599 | 43 | 9 | 26 849 of 1 154 856 (2.3 %) |
| 4 | 1 590 | 47 | 2 | 47 568 of 1 149 432 (4.1 %) |
| 6 | 1 496 | 56 | 16 | 23 063 of 1 063 368 (2.2 %) |
| 7 | 1 552 | 57 | 0 | 92 764 of 1 114 080 (8.3 %) |
| 8 | 1 636 | 55 | 3 | 44 598 of 1 177 992 (3.8 %) |
| 9 | 1 589 | 49 | 6 | 28 680 of 1 144 752 (2.5 %) |
| 10 | 1 626 | 58 | 10 | 27 401 of 1 163 040 (2.4 %) |
| 11 | 1 600 | 53 | 7 | 32 512 of 1 149 144 (2.8 %) |
| 12 | 1 588 | 47 | 5 | 35 616 of 1 145 400 (3.1 %) |
| 13 | 1 601 | 46 | 0 | 105 140 of 1 158 960 (9.1 %) |
| 16 | 1 621 | 53 | 13 | 11 228 of 1 161 864 (1.0 %) |
| 19 | 214 | 5 | 0 | 4 748 of 155 976 (3.0 %) |
| 23 | 226 | 10 | 3 | 992 of 159 288 (0.6 %) |
| 25 | 214 | 5 | 1 | 2 548 of 155 448 (1.6 %) |

**Every tile apart was written by one instruction, `$D4F9`** (PRG `$174F9`): the NMI's VRAM queue at
`$0200` (`$D4CF`: control, address, count, bytes), which the objects fill — the crates the shots
break, the doors and windows enemies come out of (`src/experiments/frames.ts runs/cmp 800 5700`
beside `out/levels/2.png` at the same camera: the stage's crates whole on the map, shot up in the
game). The maps are the stages as the cartridge lays them, before anything is broken.

The palette of a stage changes as it goes (stage 2's sky turns from night to sunset between frames
800 and 5 700): each map is drawn with the palette of its `LOOK` frame (`src/stages.ts`), the run's
own frame shows its own.

A boss room (`src/check.ts 10 32640 34000`, room 4): its top 64 px (the blocks) agree; from line 66
the game shows nametable 2 with a scroll of its own (`src/experiments/line-scroll.ts 33000`: line 66, x 176, y 280),
where the boss is drawn in background tiles (writes from bank 9, `$13648`/`$1364E`) over tile 0.

## 8. The sound: music and effects apart (`src/take-pack.ts`, `src/experiments/apu-writers.ts`)

The stages play no music: the driver is asked for `$00` as a stage starts (`src/experiments/sound-requests.ts`,
frame 576), and the stages' sound is the guns and the effects. The driver runs in PRG bank 9 at $A000
and steps six slots (`src/experiments/dis-prg.ts 9 AB53:30`): 0-3 the song's (`$AB53`, X = 3…0), 4-5
the effects' (`$AB6A`, X = 5, 4); it writes the chip with the slot in X (`$AD59`-`$AF15`: the note's
registers, `$ADF4`/`$ADFB`/`$AE02` the pitch). Outside it, the guns' samples (`$8AD7`-`$8AF3`: `$4010`,
`$4013`, `$4012`) and the noise bursts (`$8B43`-`$8B4D`) are written directly
(`src/experiments/apu-writers.ts 3000 3600`, `362 436`). The page's owner of a write: the music's when
the driver writes it with X < 4, an effect's otherwise.

## 9. What a stage sends (`src/objects.ts`, `src/experiments/spawns.ts`, `src/experiments/check-spawns.ts`)

- **One spawner**: `$80CA` (bank 14) takes `$05F2`-`$05FA` (script, `$055B`, flags, x, y, `$037B`,
  type) into a free slot (`$037B` = $FF; `$037B` itself is "on", not the kind). The kind is the type
  `$0579` and the script `$053D`: types $07-$09 are classes whose look the script picks.
- **The stage's list** (`$C250`-`$C2FD`, bank 11 at $C000): bank `$8038 + stage`, address
  `$8000`/`$801C + stage` (bank 14). Entries of 3 bytes — the 16-px column, y, the template — sent
  when the screen's right edge column (`$C300`: camera / 16 + 19; − 4 going left) reaches them
  (`$C360` → `$C3BF` → `$C45D`). A template (`$C524`/`$C5BE + t`, bank 11, 154 of them) is 6 bytes:
  the type, x added to column × 16, the script, `$055B`, `$037B`, the flags; y is the entry's.
- **Generators**: a template whose type has bit 7 starts one of 8 (`$0342`), running the script at
  `$C973`/`$C996 + (type & $7F)`: two timer bytes, then (template, two timer bytes) until both are $FF
  (`$C875`-`$C966`), each made at the entry's column and y.
- **Hidden things**: an entry whose template has bit 7 is passed by on the way and sent only by
  `$C180`, when the crosshair's 32-px cell (`$EE69`: `$033C` = (slot 1's x + 7) / 8, `$0336` = that / 4;
  `$0338` = `$032E` / 32) is the entry's (column / 2, y / 32): the ammo, first-aid kits, grenades,
  points. All 180 the run found came the frame a shot was made (`$F10A`, runs/spawns-all-births.txt).
- **Checked over the run** (`ONLY=C460,C966 src/experiments/spawns.ts 1 318499` →
  `runs/spawns-lists.txt`; `check-spawns.ts`): all 827 objects made from a list are their entry byte
  for byte (the entry the game read, its template, x and y); all 856 a generator made are one of that
  generator's templates. The run sent 823 of the 2 690 entries of its 16 stages directly (643 of the
  770 plain ones, 180 of the 783 hidden), and the 1 137 generators run as they come. (The spawner
  switches bank 7 in at $A000 before it writes, so an entry is known by the stage and its offset in
  its bank.)
- **The rest** are made by the objects' own code: the enemies' grenades, shots and bullets (`$F14A`,
  `$F175`, `$F265`: types $07-$09 with scripts $0A, $0E, $10), the player's shots (`$F10A`, `$F31F`),
  the bosses' parts, made again every frame (`$1885`, `$ED89`, `$0CF0`: types $14-$1C).

## 10. The objects table (`src/objects-table.ts` → `out/levels/kinds.json`, `kinds/`; `src/objects-layer.ts`)

- **The pictures are the drawer's own**: `$A04C` (bank 13) draws the slots in the order of `$A436`, each
  in X at `$A051`; a sprite of the page `$0700` (`$4014` = 7) belongs to the slot whose turn it was
  when its tile was written (`$A1DD`, `$A0F8`); `$A52B` draws single-sprite shots apart
  (`src/experiments/oam-writers.ts 3000 3010`). Per kind the commonest set of sprites among the
  common ones, the fullest, wholly on the screen.
- 70 kinds drawn over the run: the Punisher in six poses (slot 0, types $00-$05); 26 enemies; 18
  things to pick up (the hidden ones, the ammo clips the game drops); 13 shots; Kliegg's tank's gunner
  (`$12-0B`); the R.I.P. card over a beaten boss, the GO sign, the pink bracket of the boss rooms and
  a head in a blue helmet. Named off the pictures (src/experiments/frames.ts at the kind's frame);
  what each item gives is not read yet. Not drawn: `$08-3B` (13 hidden entries, none found in the
  run), and the bosses themselves — background tiles (§7) and parts made every frame. Not checked by
  the user yet.
- **On the page** (`out/levels/objects.json`, the switch "objects"): every entry of the stage's list
  where it puts its object, as the game draws it (`kind-boxes.json`: the picture against the slot),
  dashed when hidden, a red box for a generator (its first object), with the frame the run sent it.

## 11. The boss fights (`src/experiments/boss-try.ts`, `aim-grid.ts`, `melee-try.ts`; bot.ts `BOSS_WAYS`)

The bot's first run fought each boss the way it fought a stage, and the fights were long: Jigsaw 7 340
frames, Kliegg 9 665, Sijo 30 680, Assassin 7 757, Hitman 18 636, Kingpin 23 181.

- **The boss's bar** is `$06E5` (the damage, 16-bit with `$06E4`): `$A65A` adds each hit's
  `$71/$72` and the fight ends at `$87A1 + room` (127 in every room); the bar on screen is that minus
  `$06E5` (`$A486`). A bullet gives $0080-$0100, a punch or a grenade $0200 (`$A4B7`-`$A5CD`, by who
  was hit). `src/experiments/ram-trace.ts`: `$06E5` goes 0 → 127 through every fight of the run.
- **The close fight**: when a boss comes close the Punisher's type becomes 3-5 (fists up, kicking,
  ducking); there only A (a punch) takes the bar down, the crosshair does nothing
  (`melee-try.ts 33300 600`: A every 2-8 frames +14-16 in 600 frames, B +10, nothing +0). The bot
  had been steering the crosshair across the screen there.
- **The weak spots** (`aim-grid.ts <room's first frame> 600 2`): the crosshair held at an offset from
  slot 2 (the boss), firing; the bar grows only in a small region, and it is not where the bot aimed
  (slot + (12, -18)): Jigsaw dx 40-48, dy -32-0 (49 in 600 frames); Assassin dx 40-48, dy -80 to -16
  (43); Kingpin dx 40-56, dy -32 to -8 (18); Kliegg's tank dx 8-48, dy -16 (14); Sijo 10-14
  anywhere (his bar goes in the close fights). The bosses' own hit test is not `$A821`, so the bot
  never saw a box for them.
- **Hitman** is three parts that fly with the helicopter: the guns (slots 4 and 5, `$AC03`, $0200 a
  hit, 16 hits each: their `$05D3` against `$A5F2 + $037B`) and the rotor (slot 3, `$AC1F`), which
  takes hits only while its pose `$9A` (slot 3's `$97`) is 2 or more. The guns are hit by a fixed
  offset from slot 2 (their boxes lag a fast helicopter), the hovering rotor by its fresh box, and
  mostly by grenades.
- **The bot now** (`BOSS_WAYS`, by slot 2's type): punches in the close fight; otherwise the weak
  spot (trying the next offset of `SPOTS` while the bar does not grow for 90 frames), Hitman's parts
  in order, or (Kliegg) the stages' way with the bar as the progress; the special weapon every 10
  frames (Assassin none, Hitman 30). From each room's first frame (`boss-try.ts`): Jigsaw 2 158,
  Kliegg 2 578, Sijo 3 589, Assassin 2 516, Hitman 13 168, Kingpin 9 763.

### The bosses drained (`BOSS_DRAIN=8`, run.ts `drainBoss`; `fceux/bot-drain.fm2`)

At the user's word the bosses are not fought out: in a boss room (`$030F`) the boss's damage `$06E5`
goes up by 1 every 8 frames to 127, while the bot fights as above; in Hitman's room (`$0309` = 3), where
the parts end the fight and not the bar (`src/experiments/ram-trace.ts`: his bar was 127 at 172 590 of
the first drained run, the fight went on to 184 080), each part's hits `$05D3 + slot` go up the same
way to one short of its threshold (`$A5F2 + $037B`: guns 16, rotor 32), the guns first, and the bot's
next hit brings it down. `src/play.ts` with `RESUME=32632` (then `RESUME=171380` for Hitman's) on the
first movie wrote `fceux/bot-drain.fm2`: 226 400 frames, the fights 1 043 (Jigsaw), 2 092 (Kliegg),
1 672 (Sijo), 2 512 (Assassin), 1 640 (Hitman), 5 157 (Kingpin, with the ending) frames on the page,
against 7 340-30 680 before. It replays only with `BOSS_DRAIN=8` (run.ts counts the frame as play.ts
did). Everything after §6 was redone on it: `src/stages.ts`, maps.ts `BOSSES`, the looks (render.ts,
the rooms at +200), take.bin.gz (213 186 frames shown), runs/spawns-lists.txt (`check-spawns.ts`: 814
of 814 list objects, 869 of 869 generator objects), objects.json. This run passes Kliegg's door by:
stage 19 is on the page with no run.

### The doors

A room through a door is entered by shooting its GO sign down (type $07, script $0B; `runs/door-slots.ts`
on the first run: its handler `$AAF1` ran for slot 3 at x 911, camera 815, frame 59 635, set `$011E` =
$80, and `$E33B` took the next stage from `$FEB0 + 2 × $011F + $011E`: 19). The sign's `$037B` is $80,
which the bot never aims at: the first run shot three signs by chance, `fceux/bot-drain.fm2` two
(Sijo's, Hitman's), so Kliegg's room 19 has no run. The page (src/play/player.js) cuts the run where the
level shown changes, so a stage is two spans around its door's room (the rooms' frames lie inside the
stage's, and the shared page wants spans that do not overlap).

**Every GO sign is hidden** (`runs/go-signs.ts`: the ten in the run's stages, all hidden entries of
their lists, template $8E/$8F): a shot on its 32-px cell makes it (`$C180`, §9), and shot down it opens
the door. The bot now knows them from the lists (bot.ts `DOORS`): with a sign's cell on screen it fires
at the cell (600 frames at most) until the sign is out, then shoots the sign as a target.
`src/play.ts RESUME=16632` (then `RESUME=50860`) on `fceux/bot-drain.fm2` → **`fceux/bot-doors.fm2`**
(233 990 frames, `BOSS_DRAIN=8`): eight doors — Jigsaw's stage 2 → stage 21, Kliegg's 2 → 19, Sijo's
1 → 27, Sijo's 2 → 25, Assassin's 1 → 18, Assassin's 2 → 26, Hitman's 1 → 23, Kingpin's 1 → 27 (the
same room). Not opened: Sijo's stage 1 second sign (x 3 344) and Hitman's stage 2 (x 2 144, y 156).
All redone on it: stages.ts, maps.ts `BOSSES`, the maps (21, 27, 18, 26 new), take.bin.gz, the lists
(`check-spawns.ts`: 832 of 832, 847 of 847), objects.json — 27 page levels.

## 12. The local xrom (`src/public.ts`, `src/previews.ts`, `src/objects-preview.ts`)

`public.ts ~/xrom/public/maps/punisher-the` (16 MB, no PRG: 119 of the 128 CHR banks the run draws
with), `previews.ts` and `objects-preview.ts` into `~/xrom/public/art/punisher-the` (run.mp4 from Jigsaw's
docks, maps.webp, objects.webp); the art by `scripts/game-art.mjs punisher-the` (the font: the mission
card's letters, colour 1 in CHR bank $30). On xrom: the game (Beam Software, 1990), chapters Run, Maps,
Objects; Beam Software's bio. The objects table redone on `fceux/bot-doors.fm2`: 72 kinds (08-3B, 1000
points, found this time; the ending's balloon and LJN logo).
