# Jackie Chan's Action Kung Fu (USA) — what is known, and the experiment behind each claim

Cartridge: `Jackie Chan's Action Kung Fu (USA)` (Hudson Soft, 1990), mapper 4 (MMC3), 128 KB PRG
(16 × 8 KB), 128 KB CHR (128 × 1 KB), read in place from `~/roms/dendy/nes` (`src/rom.ts`,
`JACKIE_CHAN_ROM=` to change it; never copied here). The speedrun is DreamYao's TAS, TASVideos
publication 4632M (16:28.82, FCEUX 2.2.3, 64 521 rerecords),
`fceux/dreamyao-jackie-chan-s-action-kung-fu.fm2`. It is used only for where a player goes.

## 1. The cartridge and the TAS

- **The slug.** xrom (`~/xrom/src/content/games.ts`) had no entry for the game on 2026-11-22; the
  workshop's slug is `jackie-chan`. The folder and the xrom entry take the full name,
  `jackie-chan-s-action-kung-fu`.
- Our `~/roms/dendy/nes` file: SHA-1 `ec54d08c911e81313de9514fb4f2a5ea270ee35b`, MD5
  `f4c3276f32281b534356ccc193fbe08d`; a NES 2.0 header `4E 45 53 1A 08 10 40 08 00 … 01` (mapper 4,
  8 × 16 KB PRG, 16 × 8 KB CHR; the MMC3 sets mirroring itself).
- PRG+CHR (past the header): SHA-1 `a602168cd5e0143f28ebc59b914f84c0aba352c2`, MD5
  `4228196e1d200db26ac7bce4f55cdd5b`.
- **Which TAS.** The TASVideos API (`/api/v1/Publications?Systems=NES`, every page) has one current
  publication of the game: **4632M**, DreamYao, FCEUX 2.2.3.3256, 59 427 frames, "Forgoes intentional
  damage"; it obsoletes Baxter, Randil & Alyosha's 16:32.75. Downloaded from
  `https://tasvideos.org/4632M?handler=Download` (zip holding `dreamyao-jackiechansactionkungfu.fm2`).
- The movie: pad 1 only (`port1 0`), no four score, no reset or power command after frame 1,
  `romFilename Jackie Chan's Action Kung Fu (U) [!]`, `romChecksum base64:QigZbh0gDbJqx7zk9VzdWw==`
  = `4228196e1d200db26ac7bce4f55cdd5b`, our PRG+CHR's MD5. The page lists the game version as
  `Jackie Chan's Action Kung Fu (USA).nes`.
- FCEUX gets the PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 40 00` and zeros), written
  outside every repo as `~/roms/tas/Jackie Chan's Action Kung Fu (USA) (iNES).nes` (MD5 of the file
  `3de761689d6d745f0d777bf7c86fb406`). The original is not changed.

## 2. FCEUX plays the movie to the end

- `capture.sh` (FCEUX 2.6.6, mute, own settings folder, 2026-11-22) played all 59 427 frames in about
  a minute: `fceux/capture_auto.log` "captured frames 1..59427; log: done", and the capture's last `f`
  line is `f 59427`. `fceux/movie_capture.play.txt` is 73 MB (gitignored).
- The area cell `$C5` (named "Level Modifier" by GameHacking.org, proved here) counts up through the
  run: 0 on the title, then 1, 2, … `$1C` (frames 42, 708, 4052, 5066, 6501, 9802, 10084, 10756,
  11842, 11966, 18384, 21414, 22543, 26057, 32181, 33324, 34477, 35833, 36409, 36704, 41067, 44001,
  44328, 45503, 45742), skipping `$0D`, `$15` and `$17` (`src/experiments/capture-areas.ts`).
  The rarely-written cells over the capture are in `runs/capture-rare.txt`
  (`src/experiments/capture-rare-cells.ts`).

## 3. The run on the headless NES in step with FCEUX

- `src/machine.ts` is Tiny Toon Adventures' (itself TMNT's: FCEUX's power-on RAM and line 240 start,
  FCEUX's dot clock for the NMI, the MMC3 and `$2002`, the DMC's stalls), unchanged.
- `sync.ts --off 0` (`runs/sync-full.txt`, `ALL=1`): **91 of 59 425 frames** differ from FCEUX's
  RAM, by 1-5 cells each, 26 times two frames in a row, never more. The cells are the PPU upload
  buffer (`$0300-$03xx`), `$15`, `$10` and a few object cells that come back the next frame. The
  area cell `$C5` never differs, so every area change falls on FCEUX's frame.
- From here `new Run(); run.to(f)` (`src/run.ts`) is the game as FCEUX had it after movie frame f;
  `src/state-cache.ts --all` keeps states along it in `runs/states/`.
