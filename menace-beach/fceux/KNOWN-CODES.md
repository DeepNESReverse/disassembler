# Menace Beach (USA) — known codes, checked on our cartridge

Sources tried (2026-11-30):

- **GameHacking.org** — the search page loads in the app's browser but lists no game for "Menace
  Beach"; scripts get 403. Not read further.
- **TCRF** (https://tcrf.net/Menace_Beach) and **Data Crystal** — a Cloudflare check; not got round,
  not read. A search snippet of the TCRF page says an unused room is reached in FCEUX by setting "the
  first address" of RAM to 17 — see "The unused room" below.
- **TASVideos** — no game resources page (404).
- **Almar's Guides** (https://almarsguides.com/retro/walkthroughs/nes/games/MenaceBeach/GameGenie/ and
  …/ActionReplay/), "Menace Beach (USA)". A compiled list with no credit for the codes; used because
  the checked sources could not be read. Every code below is proved on our cartridge
  (PRG+CHR SHA-1 `23670de9b3e5b6bee81f4515999cd13a2ffa02d0`).

Tried by `src/experiments/known-codes-try.ts` (the TAS's world 3, movie frames 4 650-5 400, where the
hero is hit three times and loses a life on 5 334; world 1 for the level skip and the jump). Compares
proved by `src/experiments/gg-compare-proof.ts` over the whole run: each is read in bank 0 only, with
the compare value; bank 1 holds another byte at every one of these addresses.

| Code | Source's words | Patches | On our cartridge |
| --- | --- | --- | --- |
| `EIKNOGEY` | Enable Level Skip: press B + Select to skip a level | `$FC49` `F0`→`D0` (`BEQ`→`BNE` after `JSR $FBF0`, the button test) | **works**: B + Select held from world 1 moves the area `$0001` from 2 to 3 (on to world 2's cut scene). Never read in the TAS: only while B + Select is held. |
| `AAVVZPST` | Infinite Health: all levels except 10 | `$E16A` `E5`→`00` (`SBC $11`, the hit's damage, in `$E166 LDA $0510,X / SEC / SBC $11 / … STA $0510,X`) | **works**: the hero's health `$0510` stays 15, no life lost (without it: hit on 4 923, 5 037, 5 223, a life lost on 5 334 — the fat man too). |
| `PAVVZPST` | Infinite Health: level 10 | `$E16A` `E5`→`01` | **works** the same in world 3; world 10 not tried. |
| `OZKYPGSX` `XAKYZGZT` | Jump In Midair | `$F441` `A5 62`→`A9 82` (`LDA $62`→`LDA #$82`, then `STA $0500,X`) | **works**: A pressed in the air lifts the hero again — screen y 144 → 0 (without: 120 at the highest). |
| `ETVVPOAL` `EYVVLPPP` `TAVVGPEL` `XTVVIPZE` | Infinite Health And One Hit Kill ("This must be enabled") | `$E169-$E16D` → `E0 E5 F0 06 EA` | **alone it kills the hero**: `CPX #$E5` never holds, so every object's health — his too — goes to 0 on its first hit (he lost a life on 5 034). **With `AAVVZPST`** it reads `CPX #$00 / BEQ $E173 / NOP / LDA #$00`: the hero (slot 0) is never hurt and everything else is put to 0 on a hit — as the source says. Worlds 1-3's enemies already die on one hit, so only the hero's side shows there. |
| `0510:1F` (RAM) | Infinite Health | the hero's health (slot 0's `$0510`) held | **works**: never hit. |
| `0510:13` (RAM) | Infinite Energy | the same, held at 19 | **works**: hit once, held. |
| `0176:09` (RAM) | Infinite Lives | the lives `$0176` | **works**: a life is taken (8 written) and the cheat answers 9 again. |
| `0520:00` (RAM) | Less Down Time After Hit | slot 0's `$0520` | the hero's knock-back changes (he lost his life on 5 274 instead of 5 334); the "down time" itself not measured. |
