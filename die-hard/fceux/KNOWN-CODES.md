# Die Hard (USA) — the codes the game already has

Source: GameHacking.org, "Die Hard (USA)" (https://gamehacking.org/game/29371, read 2026-12-04 in the
app's browser; scripts get 403). Its CRC32 `085DE7C9`, "Die Hard (U) [!]", is the USA cartridge
(STATUS §1). Each code with its author as the site gives it. Every Genie code was decoded and found
on our cartridge at an instruction that fits its title (`src/experiments/genie-banks.ts`); the
health codes were measured (`src/experiments/known-codes.ts`, STATUS §9).

The other sources the game skill lists: TASVideos has no resource page for the game (404); Data
Crystal and TCRF answer scripts with 403 and were not read.

## Game Genie

| what (the site's title) | author | code(s) | on our cartridge |
| --- | --- | --- | --- |
| Infinite C4 Explosives | Whipon | SZUEPUVK | `$8339` (bank 5) `DEC $077D` → `LDA` |
| Infinite Feet Health | Whipon | SXOYYUSE SZUEXXSE | `$F397`, `$8A3A` (bank 5) `STA $0798` → `LDA` |
| Infinite Flashes | Whipon | SZXEYUVK | `$832F` (bank 5) `DEC $077E` → `LDA` |
| Infinite Health Against C4 Explosions | Whipon | SXNYUGSA | `$FCF3` `STA $AC` → `LDA` |
| Infinite Health Against Gun Shots | Galoob | SXEZTYSA | `$A786` (bank 2) `STA $AC` → `LDA` |
| Infinite Health Against Machine Gun Shots | Galoob | SXOZIYSA | `$A795` (bank 2) `STA $AC` → `LDA` |
| Infinite Health Against Punches | Galoob | SXXZLYSA | `$A7A3` (bank 2) `STA $AC` → `LDA` |
| Infinite pistol shots | Galoob | ATNALXVG | `$8273` (bank 5) `DEC $077A` → `RTS` |
| Infinite shots on all guns | Galoob | ATVEIZSZ | `$826D` (bank 5) `LDA $2A` → `RTS` |
| Infinite submachine gun shots | Galoob | ATNEIXVG | `$827D` (bank 5) `DEC $077B` → `RTS` |
| Infinite Time | Galoob | AVUNGPSZ | `$F1BC` the clock's step → `RTS` |
| Infinite Time | Whipon | SXKYZPVG SXKNYPVG | `$F1C2` `DEC $AF`, `$F1CF` `DEC $B0` → `LDA` |
| Invincible | Whipon | AAXAPASZ | `$8021` (bank 5) `LDA $A5` → `BRK` |
| Invincible Against Flashes | Whipon | SZKLAZSA SXEUGZSA | `$B240`, `$B28C` (bank 2) `STA $A8` → `LDA` |
| Lose foot health very slowly | Galoob | SXOYYUSE | `$F397` `STA $0798` → `LDA` |
| Radio Worth All Items | Whipon | NYNXULAO | `$AB7B` (bank 2) `ORA #$10` → `#$FF` |
| Run timer down at 1/2, 1/3, 1/4, 2x, 3x, 4x normal speed | Galoob | ANUYPOGU KUUYPOGL ENUYPOGL TOUYPOGU GOUYPOGL YEUYPOGU | `$F1B1` (`CMP #$3C`, 60 frames a second) → 120, 180, 240, 30, 20, 15 |
| Smg Cartridges Worth C4 | Whipon | INOXNUGN VVXZOUSX | `$AB9F`, `$ABA1` (bank 2) |
| Smg Worth All Items | Whipon | NYSZXZZE | `$AA52` (bank 2) `ORA #$02` → `#$FF` |
| Start with 1 / 2 / 4 / 8 / 12 / 20 life points instead of 16 | Galoob | PEOKIPAP ZEOKIPAP GEOKIPAP AEOKIPAO GEOKIPAO GOOKIPAP | `$C19D` `LDA #$10` (→ `$AC`) |
| Start with no / 5 / 10 / 20 / 25 pistol shots instead of 15 | Galoob | AEXGPOYA IEXGPOYA ZEXGPOYE GOXGPOYA POXGPOYE | `$C1A1` `LDA #$0F` (→ `$077A`) |

## RAM (held, FCEUX's cheats)

| what (the site's title) | author | cell:value |
| --- | --- | --- |
| 3 Infinite Time | Whipon | 00AF:60 |
| Have All Crooks Defeated | Whipon | 00AB:00 |
| Have All Items | Whipon | 0779:FF |
| Infinite C4 Explosives | Whipon | 077D:05 |
| Infinite Feet Health | Whipon | 0798:00 |
| Infinite Flashes | Whipon | 077E:07 |
| Infinite Health | Rune, VisitntX | 00AC:10 |
| Infinite Pistol Ammo | Whipon, Rune | 077A:14 |
| Infinite Smart Gun Ammo | Whipon, Rune | 077B:14 077C:07 |
| Invincibility | Whipon | 00A5:05 |
| Invincible Against Flashes | Whipon | 00A8:00 |
