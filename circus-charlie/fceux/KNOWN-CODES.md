# Circus Charlie (Famicom, Japan) — the codes known before

Gathered before writing any of our own (the /game skill, §6), each with where it came from and what
that source says it does; then decoded and tried on this cartridge (STATUS.md §8). The cartridge is
`Circus Charlie (Japan)`, PRG+CHR SHA-1 `c2458a3b…` of the file (`src/rom.ts`), NROM-128: one bank,
so a code's compare byte can only be this cartridge's.

## Where we looked

| source | what it has for the game | read? |
|---|---|---|
| [Almar's Guides — Game Genie](https://almarsguides.com/retro/walkthroughs/nes/games/CircusCharlie/GameGenie) | 5 codes for Circus Charlie (Japan), no credit given | yes, 2026-11-18 |
| [Almar's Guides — Action Replay](https://almarsguides.com/retro/walkthroughs/nes/games/CircusCharlie/ActionReplay/) | one RAM code: `0060:04` infinite lives | yes, 2026-11-18 |
| [GameHacking.org](https://gamehacking.org/) | — | not read: the site answers scripts and the app's browser with a bot check |
| [Data Crystal — RAM map](https://datacrystal.tcrf.net/wiki/Circus_Charlie/RAM_map) | the page exists (the wiki's RAM maps list it) | not read: the same bot check |
| [TCRF](https://tcrf.net/Circus_Charlie) | — | not read: the same bot check |
| the Galoob Game Genie code book | — | the game was never released in the USA: no Galoob codes |

The pages behind the bot check are to be read when the user opens them in the browser; their codes
then go through §8 as these did.

## The codes, as the source gives them, and what they turned out to be here

| code | the source says | decoded | on this cartridge (§8) |
|---|---|---|---|
| SXOKYZVG | Infinite Lives | `$C29F` C6 → A5: `DEC $60` → `LDA $60` | works: a life lost leaves the lives as they were |
| AOXKEPAI | Infinite time | `$C9A8` 50 → 10: `BVC` → `BPL` | works: the bonus stops; standing still, no life is lost to time (with it 0 of 5 stages in 9 000 frames, without it 5 of 5 at ~8 200) |
| SZETEPSA | Invincibility (1 of 3) | `$E900` 85 → A5: `STA $0F` → `LDA $0F` | works differently: |
| AEETSVZA | Invincibility (2 of 3) | `$EE85` 0A → 00: `BCS $EE90` → `BCS +0` | the three stop every touch (rings, pots, monkeys, balls, obstacles), |
| AAUNLPPA | Invincibility (3 of 3) | `$F13B` 01 → 00: `LDY #$01` → `LDY #$00` | not a fall: stages 3, 4 and 5 still lose lives to falls |
| 0060:04 | Infinite Lives (Action Replay) | the lives cell `$0060` held at 4 | not tried on its own: it is the lives cell of STATUS, and SXOKYZVG does the same as a Genie code |
