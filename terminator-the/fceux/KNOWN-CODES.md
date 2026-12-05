# The Terminator (NES) — known codes

Source: GameHacking.org, "Terminator, The (USA, Europe)" — https://gamehacking.org/game/31141
(read 2026-12-06 in the app's browser; the page names CRC32 6272C549, NES-NA-USA — ours, the same
CRC32 of the PRG+CHR). Each tried headless on the TAS by `src/experiments/known-codes.ts`; the
compare bytes proved over the whole run by the kit's `addr-reads.ts` (out/known-addr-reads.txt: every
read of each address, by bank — each compare byte is its own bank's alone). STATUS §6.

| Code | Name on the page (author) | Patches | On this cartridge |
|---|---|---|---|
| GYUNLNNN | Falling Down Pits Won't Kill You (Ramdemann) | $F73B `LDA #$FF` → `#$7C` (bank 15): the health a fall below y $E9 gets | works: $0701 $7C not $FF |
| 055B:08 | Infinite Bombs (VisitntX) | grenades held at 8 | works (as SXVYIEVK); not in cheats.json (the 99 one is) |
| 0701:7F | Infinite Energy (VisitntX) | health held at 8 hearts | works → `health-ram` |
| SXVYIEVK | Infinite Grenades (DocLathropBrown) | $F0E5 `DEC $055B` → `LDA` (bank 15) | works → `grenades` |
| 055B:63 | Infinite Grenades (Rune) | grenades held at 99 | works → `grenades-ram` |
| SXNLNESE | Infinite Health (DocLathropBrown) | $B8F7 `STA $0701` → `LDA` (bank 13) | works: lowest health $7F, not $6F → `health` |
| 0701:6F | Infinite Health (Rune) | health held at 7 hearts | works (one heart short); not in cheats.json |
| 0532:1B | Infinite Lives (VisitntX) | lives held | works (the reads see $1B) → `lives-ram` |
| SZXAGEVK | Infinite Lives (Ramdemann) | $8024 `DEC $0532` → `LDA` (bank 0) | works: a death leaves $0532 → `lives` |
| ATKSZPIA KGKSAOOU APEVAYEI | Invincibility (nolberto82) | $D148/$D14A (bank 14), $E708 `BNE` → `BPL` (bank 15) | works: the TAS's hit at 2 178 takes nothing → `invincible` |
| AANSEYLA | Jump in Midair (nolberto82) | $DF78 `AND #$03` → `#$00` (bank 14) | compare proved; the effect not reproduced headless (pads given to the run did not move the hero) — not in cheats.json |
| APSAPPEI AUKALPEY | Press Start To Skip The Current Stage (Ramdemann) | $8151 `BNE` → `BPL`, $81C3 `BEQ` → `BMI` (bank 0) | works: Start at 1 500 → record 1 → `skip` |
| IEOLGGZA | Start With All Weapons (Ramdemann) | $B494 `LDA #$02` → `#$05` (bank 3): a life's weapon $0526 | works: $0526 5 not 2 → `weapons` |

Not read: the Galoob code book, Data Crystal, TCRF (no page found for this game in the search).
