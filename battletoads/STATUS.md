# Battletoads (USA) — the warpless TAS, in step on the headless NES, and what code it runs

Cartridge: `Battletoads (USA)`, mapper 7 (AxROM: 32 KB PRG banks, CHR RAM, one-screen mirroring),
256 KB PRG, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `BATTLETOADS_ROM=` to change it;
never copied here). The speedrun is feos, Alyosha and Samsara's "warpless, 1 player", TASVideos
publication [3124M](https://tasvideos.org/3124M) (21:38.38, FCEUX 2.2.3, 89 388 rerecords): every
level played, no warps, so the most of the game's code runs. It is used only for where a player goes.

The other current publications are 310M (warps, 1 player, FCEU `.fcm`), 4267M (warpless, 2 players,
BizHawk `.bk2`) and 4271M (warps, 2 players, BizHawk); 3528M is a memory-corruption "game end
glitch". 3124M was taken as the one-player warpless run, in FCEUX's own `.fm2`.

The explorer's earlier output for this game (a named disassembly, variables, maps) is in `found/`
(`README.md`); this folder's own tools are `src/`.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `b5e4af9df63361498ed54a4e71bfe01e8d1a1481`, MD5
  `1008f948966f7acc626bb5bf70c5089a`; a NES 2.0 header `4E 45 53 1A 10 00 70 08 20 00 00 07 00 00 00 01`.
- PRG+CHR (past the header): SHA-1 `d85c9ff489672534fbf61a15f8fa56fff489a34b`, MD5
  `eefac97ac3b85048f3685e1623210efb`.
- TASVideos lists the ROM as `Battletoads (U) [!].nes`, SHA-1
  `5C3A497A82BE60704DEDF45248B6AD9B32C855AB`, MD5 `BBAFEAD19C25B38A5A129BB8C51AAF8D`. The movie's
  `romChecksum` (`base64:7vrJesO4UEjzaF4WIyEO+w==`) is the MD5 of the PRG+CHR it ran,
  `eefac97ac3b85048f3685e1623210efb`: ours.
- FCEUX got the workshop's copy with a plain iNES 1 header (`4E 45 53 1A 10 00 70 00` and zeros,
  `~/battletoads_mega_hack copy/Battletoads (USA).nes`): its SHA-1 and MD5 are exactly TASVideos'.

### The movie

`fceux/feos-alyosha-samsara-battletoads.fm2` (FCEUX movie version 3, `emuVersion 22020`, `NewPPU 0`,
`fourscore 0`, `port0 1`, `port1 0`), 78 031 frames; frame 1 carries the power command (2), no other
command. Pad 1 only.

## 2. FCEUX plays the movie to the end

`fceux/capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 78 031 frames
captured in about two minutes, the last `f` line is 78 031, 4 661 frames lagged. The capture is
126 MB (`fceux/movie_capture.play.txt`, gitignored).

`$0010` (the level id) steps through every level (`src/experiments/capture-areas.ts`), each change
passing through the transition values `$FE`/`$FF`:

| Level (play order) | `$0010` | first frame |
| --- | --- | --- |
| 1 Ragnarok's Canyon | `$01` | 1 200 |
| 2 Wookie Hole | `$02` | 5 612 |
| 3 Turbo Tunnel | `$03` | 13 130 |
| 4 Arctic Caverns | `$04` | 15 286 |
| 5 Surf City | `$0C` | 20 078 |
| 6 Karnath's Lair | `$08` | 26 916 |
| 7 Volkmire's Inferno | `$06` | 37 095 |
| 8 Intruder Excluder | `$07` | 48 636 |
| 9 Terra Tubes | `$0B` | 51 627 |
| 10 Rat Race | `$09` | 60 960 |
| 11 Clinger Winger | `$0A` | 62 904 |
| 12 The Revolution | `$05` | 69 573 |
| the Dark Queen's end | `$0D` | 77 092 |

## 3. The run in step on the headless NES

`src/sync.ts --off 0 --at240` plays the capture's pads on `libs/nes` (Bad Dudes' / TMNT III's
`src/machine.ts`: FCEUX's power-on, its dot clock for the NMI and the `$2002` flag, the old PPU's
frame) and compares the whole RAM with FCEUX's as line 240 starts, where FCEUX's frame ends.
`src/experiments/trace-compare.ts` lays FCEUX's instruction trace (`CAPTURE_TRACE=<from>:<to>`,
every instruction with its cycle) beside this NES's; `ALIGN_NMI=1` starts both at an NMI entry, and
`CAPTURE_TRACE_REGS=1` (added to the shared `movie_capture.lua`) puts A, X and Y on each line.

Out of the box the run parted from FCEUX on movie frame 1 706 (in Ragnarok's Canyon) and the level
changes came on other frames from Wookie Hole on. Three things made it hold, all in `src/machine.ts`:

1. **Sprite 0's hit where FCEUX's old PPU shows it** (`hitSeen`, `hitPixelNow`). The game waits for
   the hit with `BIT $2002 / BEQ` — `BANK0:862E` and `$863E` for the status bar's split (sprite 0
   at x 254), `$854B` for the Turbo Tunnel's and Volkmire's lower split (x 6 and x 3) — and then
   counts cycles to the split, and the main loop's random spin (`BANK0:871F`, `change_random_values`
   + `random` until the NMI) takes whatever cycles are left: one 7-cycle loop more or less is
   another random number. xrom-libs' NES raises the flag at the start of sprite 0's line; FCEUX
   (its `ppu.cpp`: `ResetRL`, `RefreshLine`, `CheckSpriteHit`) draws a line in tiles when a `$2002`
   read asks, starting its pixel clock 16 dots before the line, drawing to `lastpixel >> 3` tiles
   (one more when sprite 0 is already behind) with the line buffer two tiles late, and sets the
   flag for the first pixel of sprite 0's row over an opaque background among the drawn ones;
   x 0-7 count as transparent with the background's left clip on. FCEUX's line starts
   `irqDot - 266` dots after this NES's, and its read comes at the instruction's start plus its
   base cycles. `src/experiments/sprite0-fit.ts` measured it before the source was read: the status
   bar's hit (495 waits, frames 1 700-2 200) is seen from 256.5 of this NES's pixels from the line's
   start on and never at 255.0, the Turbo Tunnel's (frames 13 160-13 284) from 18 and never at 16.5 —
   both what the rule gives.
2. **The background under sprite 0 is looked up at the read** (`hitPixelNow`): Battletoads rewrites
   its CHR RAM during the frame, and FCEUX draws with the tables of that moment.
3. **The open bus at `$4020-$7FFF`** (`openBus`): AxROM has no PRG RAM, and FCEUX answers there with
   the data bus's last byte. The Turbo Tunnel's column builder reads its layout through a pointer
   that runs below `$8000` (`BANK5:84E3`, `LDA ($1B),Y`, the pointer `$7FF3` on frame 13 154):
   FCEUX read `$7F` (the pointer's own high byte), xrom-libs' NES `$00`, and the next instruction's
   page cross cost FCEUX a cycle the NES did not spend. The block index read there is `$7F`: the
   tunnel's first columns are drawn from what the bus held, on FCEUX as on the console.
4. **The fine-Y step after a mid-line `$2006`** (`afterAddress`): Volkmire's Inferno sets the play
   field's address at dot 4 of line 31. FCEUX (`Fixit1`, at dot 252) and the PPU (dot 256) step the
   new address down a row before the next line; xrom-libs' PPU took the next line's row from the
   address as written, so every line below was drawn a row too high and sprite 0 (frame 37 436) met
   another row of the background.

With these, `IGNORE=200…2ff FROM=0 sync.ts --off 0 --at240` over the whole movie: 1 350 of 78 029
frames differ, each by **one** cell — `$25-$28` (the random spin, 1 305 frames), `$47-$4E`, `$19`,
`$0040`, `$0091` — and the next frame agrees again: the sample falls a few cycles apart inside a
loop that rewrites the cell. Every instruction of the traces of frames 1-16, 290-297, 1 700-2 200,
13 150-13 158, 13 160-13 284, 26 915-26 946 and 37 425-37 437 is at FCEUX's PC and cycle
(`trace-compare.ts`, `ALIGN_NMI=1`). From here on `new Run(); run.to(f)` is the game as FCEUX had
it after movie frame f.

## 4. The run over the maps

The maps are the workshop's, not redrawn here: `battletoads-tools-next/public/levels-v2/<dir>/map*.png`,
which the explorer drew from the cartridge's layout, blocks and attributes in world pixels, a long
level in parts of up to 8 192 px (`src/maps.ts` reads them in place; `src/png-read.ts` decodes
them). The page has fifteen maps in the game's order: the twelve levels, Karnath's Lair as its four
rooms (`$00F0` + 1 is the room: 0, 1, 2, 3 on frames 27 000-28 000, 29 000-32 000, 33 000-35 000 and
36 000-37 000 and nowhere else among 2 048 cells, `src/experiments/camera-fit.ts`).

**Where the frame lies on a map** (`src/experiments/camera-fit.ts all`, 77 frames, one every 1 000):
the PPU's background pixels match the map at the camera `$87/$88` (x), `$89/$8A` (y) **as the frame
before left it**, offset (0, 0) on 70 of 77 frames (the rest are fades, the Revolution and the
parallax bands below), with 83-100 % of the field's pixels equal on every level but the Turbo
Tunnel's and Volkmire's upper bands and the Revolution. The frame is drawn with the last frame's
scroll: on frame 2 500 the camera is 177 and line 120's scroll 176. The field's x scroll is the
camera's mod 256 (one screen: AxROM's one-screen mirroring), its row is not the camera's mod 240
(the game rolls its nametable), so the place is the camera's. x is signed (Wookie Hole stands at
-4) but on the two levels wider than 32 768 px (Turbo Tunnel 65 024, Volkmire's Inferno 65 280).

**The take** (`src/take-pack.ts` → `out/levels/take.bin.gz`, 43 MB; the public `take.pack.gz`
3.9 MB, maps-run's take-codec, every state the same on 79 frames checked one every 997): per
frame the sprite memory, palette, both nametables and the whole CHR RAM as line 240 starts (the
NMI after it uploads the next frame's), and per line the scroll, PPUCTRL, PPUMASK and nametable
page (the status bar is drawn from the other page; the Revolution keeps both on one, so the field
starts where the line-by-line scroll breaks). `src/play/player.js` draws it on the shared page
(`src/play/server.ts`, port 4342, launch.json `maps-battletoads`); the status bar is left out.
The toad's path (`src/trail.ts` → `out/levels/tas.json`) is player 1's x `$03EE:$03FD` and y the
ground's `$040C:$041B` less the height `$042A:$0439` — where the feet are drawn (frame 2 499: Rash's
feet at screen 230, 143).

The frames shown on each map and how many of the field's pixels agree (`out/levels/take-agree.json`):

| Map | frames | shown | agree |
| --- | --- | --- | --- |
| 1 Ragnarok's Canyon | 4 393 | 3 787 | 87.0 % |
| 2 Wookie Hole | 7 499 | 7 377 | 80.4 % |
| 3 Turbo Tunnel | 2 136 | 1 732 | 62.7 % |
| 4 Arctic Caverns | 4 771 | 4 728 | 86.1 % |
| 5 Surf City | 6 819 | 6 547 | 95.6 % |
| 6 Karnath's Lair, rooms 1-4 | 1 995 / 3 163 / 3 066 / 1 935 | 1 953 / 3 157 / 3 056 / 1 928 | 75.6 / 81.1 / 81.5 / 80.8 % |
| 7 Volkmire's Inferno | 11 522 | 11 479 | 64.1 % |
| 8 Intruder Excluder | 2 971 | 2 921 | 90.5 % |
| 9 Terra Tubes | 9 313 | 9 251 | 96.3 % |
| 10 Rat Race | 1 924 | 1 880 | 81.3 % |
| 11 Clinger Winger | 6 650 | 6 562 | 88.2 % |
| 12 The Revolution | 7 519 | 6 081 | 59.8 % |

### Where our maps disagree with the game (findings)

`src/map-diff.ts`: every other frame, every 4th background pixel of the field against the map,
counted per 8×8 cell of the map → `out/levels/diff/<n>.png` (the map dimmed where never seen, a cell
red where it differed on more than half the frames it was seen, yellow on 10-50 %) and
`out/levels/diff.json` (with the differing share per screen line).

| Map | cells seen | > 50 % differ | 10-50 % | what differs |
| --- | --- | --- | --- | --- |
| 1 Ragnarok's Canyon | 7 632 | 670 (8.8 %) | 1 133 | the drop-in at the start (x 0-250, the sky: the toads come down on ropes from the ship over another picture) and the end at x 1 730-2 048 (the boss and the exit); a column at x ≈ 1 000 |
| 2 Wookie Hole | 28 480 | 5 524 (19.4 %) | 2 642 | **the shaft's side walls** (x 8-31 and 224-255) on the whole way down: they scroll apart from the shaft — the best fit of the left wall is (0, -57), (0, -33), (0, -35) on frames 7 000, 9 000, 11 000 while the shaft fits at (0, 0) with 97-98 % — a parallax layer the map draws as if it stood still |
| 3 Turbo Tunnel | 6 968 | 2 603 (37.4 %) | 3 389 | the upper part of the field (screen lines ~35-130): the tunnel's ceiling and back wall scroll apart from the floor; the floor (lines 176-239) agrees 100 % (camera-fit) |
| 4 Arctic Caverns | 26 733 | 1 174 (4.4 %) | 9 321 | small: the ice blocks that break and the spikes that come out |
| 5 Surf City | 75 787 | 1 119 (1.5 %) | 1 589 | almost none |
| 6 Karnath's Lair | 4 781-5 679 a room | 13-17 % | | **the snakes**: they are drawn as background blocks (`karnath_snake_body_block_id`, §5), the map shows the empty pit; the red runs are the snakes' paths |
| 7 Volkmire's Inferno | 220 153 | 93 628 (42.5 %) | 26 328 | the upper part (lines ~36-60 and 84-144), the burning sky and the far wall, which scroll at their own speed; the lower field agrees 100 % |
| 8 Intruder Excluder | 17 290 | 916 (5.3 %) | 2 501 | the electric bars (switched on and off) |
| 9 Terra Tubes | 46 135 | 402 (0.9 %) | 3 435 | almost none |
| 10 Rat Race | 13 394 | 1 413 (10.5 %) | 994 | the electric bars and the start of the level |
| 11 Clinger Winger | 38 114 | 5 204 (13.7 %) | 1 389 | the background between the tracks (the red diagonal pattern), which the game animates; the tracks agree |
| 12 The Revolution | 23 010 | 9 651 (41.9 %) | 4 770 | **the tower itself**: the game redraws it as it turns, the map has one turn of it |

So the maps are right where they hold still: the floors and walls the toads walk on agree at
(0, 0) with 95-100 % on every level. What disagrees is what the game moves on its own — parallax
layers (Wookie Hole's walls, the Turbo Tunnel's and Volkmire's backs), things drawn as blocks
(Karnath's snakes, the electric bars, the Revolution's tower) and animated tiles (Clinger Winger) —
and the start and end of level 1, which show another picture than the level.

## 5. The code the warpless run runs

`src/profile.ts --after 6000` plays the whole movie on this NES (in step with FCEUX, §3) and 6 000
frames more with no pads — the ending plays by itself: the toads on the Dark Queen's tower, her
ship flying off, the closing text — 84 031 frames in all, and records every instruction it executes
as the PRG offset it was read from (so bank:address; AxROM's 32 KB bank n is the listing's
`BANKn`), with its count, first frame and the levels it ran on; the operand bytes; every JSR's
callee with its callers; every RAM read and write with the instruction that made it (count, OR and
AND of the values, last value, levels, first frame — what `custom_scripts/ram_profiler.lua` gathers
in FCEUX); and the writes to the PPU, sound and mapper registers by instruction. → `runs/profile/`.

`src/listing.ts` reads the workshop's listing (`DisAssemble/Battletoads/Battletoads_with_ROM_addresses.lst`,
read in place) into per-byte roles (an instruction, an operand, data), labels and IDA's functions;
`src/coverage.ts` sets the two side by side → `out/coverage/` (`summary.json`, `ran-as-data.json`,
`placeholder-ran.json`, `never-ran.json`, `ram-unnamed.json`; `REPORT.md` is the reading of them).

### How much ran

21 024 of the listing's 24 820 instructions ran (84.7 %); with the movie alone (78 031 frames) it
was 20 558 (82.8 %) — the ending adds 466. 107 instructions ran from RAM (the CHR copier the game
copies to `$0782`, `gfx_copy_code`, and `level2_anim_code`: their ROM copies never run).

| Bank | the listing's instructions | ran | % |
| --- | --- | --- | --- |
| 0 (the engine, objects) | 13 465 | 11 206 | 83.2 |
| 1 (graphics unpackers) | 508 | 471 | 92.7 |
| 2 (Karnath's snakes, cameras) | 1 973 | 1 808 | 91.6 |
| 3 (sound, level scripts) | 1 821 | 1 715 | 94.2 |
| 4 (data, the bank trampoline) | 137 | 99 | 72.3 |
| 5 (block levels' physics, 3D floors) | 1 957 | 1 793 | 91.6 |
| 6 (screens: title, cards, cutscenes) | 4 191 | 3 314 | 79.1 |
| 7 (title logo, level inits) | 768 | 618 | 80.5 |

### (a) Code that ran but the listing does not know

- **Code the listing has as data: 4 places, 9 instructions, all `BANK7:8781-87CB`** (Karnath's Lair,
  from frame 26 940). They are `INC/STA/LDA/ORA` of zero-page cells written with absolute
  addressing (`EE 15 00` = `INC $0015`) and kept as `.BYTE` so the rebuild matches byte for byte;
  the listing already spells each one out in a comment. Nothing else ran outside the listing's code.
- **Functions with an IDA-made name that ran: 198 of the listing's 232** (187 in the movie, 11 more in
  the ending). Each was read against the run's evidence (what it writes and reads, the registers it
  touches, its callers, the levels and frames it ran on — `placeholder-ran.json`) and given a name
  and a one-line Russian comment, put into the listing (`src/apply-names.py`: the name in
  `Battletoads_with_ROM_addresses.lst`, `Battletoads (U) [!].lst`, `.asm` and FCEUX's `.nes.*.nl`,
  the comment on the label's line before the `; 0x…` tail; no line added). The table with the old
  and new names, the comment, the confidence and the evidence is `out/coverage/names.json` and
  `REPORT.md`. Confidence: 97 high, 93 medium, 8 low. The listing's IDA-made function names left: 34, none of which ran. The listing as it was is
  kept beside it in `DisAssemble/Battletoads/backup-before-tas-names/`. The workshop's code, docs and
  skills that cited the old labels were renamed the same way (128 files, 1 376 places; the music
  tool's `opcodes.js` among them, and `driverCommands.ts` now takes a named order's address from a
  table, as the label no longer spells it); `generate-rom-functions.mjs` writes the same file as the
  renaming did, and the workshop's 2 530 tests pass.

### (b) Code that never ran, even in the warpless run

3 796 instructions in 420 blocks, 58 whole functions (`never-ran.json`). What they are:

- **Dying, continuing, game over** — the TAS never loses a life or gets crushed: `player_razdavlen`
  (crushed), `bike_death_effects`, the falls (`fall_from_surfboard_frame`, `frame_fall_from_bike`),
  `shocked_on_lvl2`/`player_shocked`, `electro_damage`, `continue_screen`,
  `nmi_func_cont_screen2`, `Cont_screen_sprites?`, `game_over_event` (132 instructions, the
  largest), `continue_game_end`.
- **The attract mode** (`attract_tv_static_nmi` and the chain `sub_0_D8C4`/`D8E6` before it): the
  TAS presses Start before the demo starts.
- **Rare branches of things that ran**: bosses' other moves (`object_general_slaughter`,
  `intruder_slaughter_intro`'s head — General Slaughter is fought through its tail only),
  `object_retro_blaster_shoot`, `object_turbo_tunnel_rat_rocket`, `object_turbo_tunnel_fly_obstacle`,
  `flyer_swoop_grab_carry`'s grab and carry, `vehicle_follow_rider`'s dragon/jet cases,
  `robot_hit_react` (ran once), `objects_3d_lvls_phys` (87 instructions).
- **Two players**: the run is one-player, so the second player's fields are written and never
  read (the player-pair block's odd addresses, (c) below); which never-ran blocks are player 2's
  alone is not sorted out yet.
- **Dead or reached another way**: `IRQ`, `IRQ0`, the `RESET` stubs of the other banks (`RESET6`, …)
  and `NMI4`/`NMI5` (a bank's copy of the vector code that only bank 7's ever serves); the block at
  `BANK6:92D7-93CB` (123 instructions: the "unused unpacker", seven `LDA #<tilemap_packNN` that
  overwrite each other, which nobody jumps to); `gfx_copy_code` and `level2_anim_code` (they run,
  but from their RAM copies); the starship's tile rows (`starship_draw_tile_rows`'s head).
- **The ending, which the movie does not reach**, is no longer here: in the 6 000 frames after it the
  Dark Queen's defeat (`dark_queen_defeated_escape`), the "MEANWHILE" galaxy screen (tilemap pack 23,
  `meanwhile_screen_load` / `meanwhile_galaxy_page_draw`) and the closing text
  (`ending_text_screen_load`) ran. The tilemap packs 21, 22 and 25 (`sub_6000_AB8A`, `ABE5`, `ACF7`)
  did not.

### (c) RAM

All 2 048 cells are touched in the whole run (written or read). New against `docs/{ru,en}/RAM_MAP.md`
(the whole game, where the RAM map had level 1):

- **`$009F-$00AC`, 14 bytes**: written only by `some_lvls_inits` (`BANK7:8C5A`) and the RAM clears,
  each cell k with the value k + 1 (its OR over the whole run is exactly 1, 2, … 14), and read
  73 841-73 921 times by `obj_sprites_` (`BANK6:863E`): most likely the order in which object
  slots 1-14 are drawn, set up at a level's start and never changed in this run.
- **Never read in the whole game**, only cleared by `RESET_0` (`BANK0:82E4`) and `clear_ram`
  (`BANK0:877E`): `$0031`, `$0035`, `$0036`, `$003C`, `$003D`, `$0052-$0054`, `$007B-$007F`,
  `$00D8`, `$00F9-$00FB`; and `$00EA`, which `restart_on_bikes` (`BANK3:CFDE`) also writes. `$00CA`
  is read (12 times, by `obj_sprites_`) but never anything but 0.
- **Written, never read** (one player): the second player's fields of the player-pair block at odd
  addresses (`$05B1`, `$05B3` `player2_endLvL_timer`, `$05BE-$05C6` even, `$05CA`, `$05CF`, `$05D1`),
  `$05E6-$05EF` in the camera descriptors, the sound shadows `$0333/$0337/$033B/$033F`, `$036E-$0372`,
  `$0376/$037A/$037E`, and `$07D9-$07FF` (the copier's tail).
- **Named by what touches them**: `$0014` is `JumpTable_ptr_main`'s high byte, written twice (`$80`) and
  read 752 098 times by the banks' `bankN_call_jump_table`; `$0024` `jump_ptr_nmi`'s high byte;
  `$0038` the sound driver's pointer (`sound_get_ptr`, `sound_playing`, 55 297 writes); `$0046` the
  sample pointer (`set_pcm_ptr` / `play_pcm`). `$00F0` (`restart_point_id`) + 1 is Karnath's Lair's room (§4).
- The hottest cells with placeholder names over the whole game: `$0015` (5 237 621 writes), `$0091`
  (2 279 142), `$0092` (1 948 462), `$0016`, `$0019`, `$001A` (`unpack_type4`'s counter, §3),
  `$001B`, `$001E`, `$0018`, `$0017`, `$008C`, `$0081` `global_var_cnt?` (572 548).
