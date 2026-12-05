# Defenders of Dynatron City (USA) — Game Genie codes proved on the cartridge

Every code here works on the USA cartridge (PRG+CHR SHA-1 `7352efa4…`, CRC32 `A725B2D3`, STATUS §1), tried
on the headless NES from a frame of the run with and without it (STATUS §6). Every address is read with
its compare value from one bank only on the whole run (`libs/kit/src/experiments/addr-reads.ts`, frames
1-37 642), or lies in the fixed bank ($C000-$FFFF). The known codes are from GameHacking.org
(fceux/KNOWN-CODES.md), by their authors; "ours" are new. Built into cheats.json by src/cheats.ts.

## The known codes that work

| what | by | codes | address: compare → value | measured (src/experiments/known-codes.ts) |
| --- | --- | --- | --- | --- |
| Infinite health | Ugetab | SZUXEGSA | $AC38 (bank 9): 85 → A5 | the run's six hits from frame 4 700: HEALTH $EB stays $6E (without $6E → $68) |
| Infinite time | Ugetab | SZUIISVK | $D535 (fixed): CE → AD | from frame 7 600 the clock stays 10:03 (without 8:91 by frame 11 200); put at 0:F5 it never runs out (without TIMES UP on ~4 870, the hero captured) |

RAM codes that work (FCEUX: address and value): `07FF:99` (Rune, the clock stops at :99), `07FE:99`
(Rune, the clock shows 99 and never runs out), `0702:FF` (Ugetab, the menu's CASH 1275.00).

Not used: Tony Hedstrom's XTUIISVK ($D535: CE → EA) works differently — `DEC $07FF` becomes a NOP and
the operand bytes run as `ISC $6007,X`, falling into the minutes' code: the minutes drop every 32
frames (10:03 → F1:99 in 300 frames), then the clock sticks at FF:F9 and never runs out; it also writes
the cartridge RAM at $6007+X. Rune's `00E7:??` changes the status bar's portrait but not the hero on the
street and blocks the menu's hero switch; `00E1:??` changed nothing seen.

## Ours

| what | by | codes | address: compare → value | measured |
| --- | --- | --- | --- | --- |
| Never captured | ours | EEEZXXUT EAESAKUT | $AA82 (bank 13): EB → 80, $D408 (fixed): EB → 80 | HEALTH put to 2 on frame 4 700, the run's hits take it to 0: the game's hero falls and the menu gives the next one (frame 4 928); with the codes the hero plays on at 0 (our-codes.ts) |
| Infinite power | ours | VNEXTVNN VNXZGVNN GXOIALSA | $A68E, $A6A4 (bank 9): FF → FE; $D390 (fixed): 85 → 24 | a new game's POWER $9C-$9F FE (without FF: no gauge, a power fails); POWER put to $40 on 4 700, Up+A held: $22 by 5 000 (with the code $40, then $46) |
| Enemies go down at one hit | ours | ZEXULPET UUXUGPOU | $B1AB: E0 → 02, $B1AC: B1 → BB (bank 9) | Buzz Saw Girl's hit (7) with the toughness of the late streets ($07FA = 10: 8): two hits (frames 6 443, 6 502), one with the code (attack-probe.ts) |
| Start on A STREET | ours | TPOLGKTP TONUGUTP | $B414, $B3FC (bank 9): 1E → 16 | a new game on A STREET, the hero at x 614 (street-select.ts) |
| Start on B STREET | ours | ZAOLGKTP ZENUGUTP | $B414, $B3FC: 1E → 02 | a new game on B STREET |
| Start on D STREET | ours | GZOLGKTP GXNUGUTP | $B414, $B3FC: 1E → 24 | a new game on D STREET |
| Start on 1ST AVE | ours | AZOLGKTO AXNUGUTO | $B414, $B3FC: 1E → 28 | a new game on 1ST AVE |
| Start on 2ND AVE | ours | PAOLGKTO PENUGUTO | $B414, $B3FC: 1E → 09 | a new game on 2ND AVE |
| Start on 3RD AVE | ours | GZOLGKTO GXNUGUTO | $B414, $B3FC: 1E → 2C | a new game on 3RD AVE |
| Start on 4TH AVE | ours | LLOLGKTP LUNUGUTP | $B414, $B3FC: 1E → 33 | a new game on 4TH AVE |
| Start on 5TH AVE | ours | ALOLGKTO AUNUGUTO | $B414, $B3FC: 1E → 38 | a new game on 5TH AVE |
| Start on 6TH AVE | ours | GLOLGKTO GUNUGUTO | $B414, $B3FC: 1E → 3C | a new game on 6TH AVE |

The compares on the run (addr-reads.ts): $AC38 85 only in bank 9 (banks 1, 3, 5, 7, 13 read other
bytes there); $AA82 EB only in 13 (5: 00, 7: 01); $A68E/$A6A4 FF only in 9 (1: AA); $B1AB/$B1AC,
$B3FC, $B414 their bytes only in 9 (7: C6, 4F, 99, 0A); $D408, $D535 and $D390 are in the fixed bank
($D390 is never read on the run: POWER stays FF, so no power is ever paid for).
