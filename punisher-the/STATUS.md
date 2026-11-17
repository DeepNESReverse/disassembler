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

Open: which way to make the run play to its end (a NesHawk-exact headless NES, the race pinned loader
by loader until the TAS reaches its ending, or a movie edited for FCEUX).
