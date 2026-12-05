# Defenders of Dynatron City (USA) — Game Genie codes proved on the cartridge

Every code here works on the USA cartridge (PRG+CHR SHA-1 `7352efa4…`, CRC32 `A725B2D3`, STATUS §1), tried
on the headless NES from a frame of the run with and without it (STATUS §6). Every address is read with
its compare value from one bank only on the whole run (`libs/kit/src/experiments/addr-reads.ts`, frames
1-37 641), or lies in the fixed bank ($C000-$FFFF). The known codes are from GameHacking.org
(fceux/KNOWN-CODES.md), by their authors; "ours" are new. Built into cheats.json by src/cheats.ts.

## The known codes that work

| what | by | codes | address: compare → value | measured (src/experiments/known-codes.ts) |
| --- | --- | --- | --- | --- |
| Infinite health | Ugetab | SZUXEGSA | $AC38 (bank 9): 85 → A5 | the Proto Cola factory's hits from frame 31 150 (Buzz Saw Girl): HEALTH $EB stays $59 (without $59 → $35) |
| Infinite time | Ugetab | SZUIISVK | $D535 (fixed): CE → AD | from frame 7 600 the clock stays 10:59 (without 9:63 by frame 11 200); put at its last seconds it never runs out (without TIMES UP, the hero captured) |

RAM codes that work (FCEUX: address and value): `07FF:99` (Rune, the clock stops at :98-:99), `07FE:99`
(Rune, the clock shows 99 and never runs out), `0702:FF` (Ugetab, the menu's CASH 1275.00 = FF × 5 dollars;
the run's 20.00 in the menu opened on frame 12 656, left open to frame 12 810).

Not used: Tony Hedstrom's XTUIISVK ($D535: CE → EA) works differently — `DEC $07FF` becomes a NOP and
the operand bytes run as `ISC $6007,X`, falling into the minutes' code: the minutes drop every 32
frames (10:60 → F5:99 by frame 7 800), then the clock sticks at FF:F9 and never runs out; it also writes
the cartridge RAM at $6007+X. Rune's `00E7:??` changes the status bar's portrait but not the hero on the
street, and blocks the menu's hero switch (frame 6 255); `00E1:??` changed nothing seen.

## Ours

| what | by | codes | address: compare → value | measured |
| --- | --- | --- | --- | --- |
| Never captured | ours | EEEZXXUT EAESAKUT | $AA82 (bank 13): EB → 80, $D408 (fixed): EB → 80 | HEALTH put to 4 on frame 31 150, the run's hit on 31 205 empties it: the game gives the next hero at once (31 206); with the codes Buzz Saw Girl plays on at 0 (our-codes.ts) |
| Infinite power | ours | VNEXTVNN VNXZGVNN GXOIALSA | $A68E, $A6A4 (bank 9): FF → FE; $D390 (fixed): 85 → 24 | a new game's POWER $9C-$9F FE (without FF: no gauge, a power fails); the Mega Mall's powers from 17 600: FE stays (without FE → AE) |
| Enemies go down at one hit | ours | ZEXULPET UUXUGPOU GKEZSYAX ZXEZVYPY VXEZNYOU | $B1AB: E0 → 02, $B1AC: B1 → BB, $AF85: 20 → 4C, $AF86: 71 → 22, $AF87: B1 → AE (bank 9) | 3RD AVE from 7 700: the robot hit on 7 791 is destroyed (without: knocked down, finished on 7 897) (one-hit.ts) |
| Clones go down at one hit | ours | PEXZSILZ PASXUVPP PAVUZETP | $ADA5: 23 → 01, $AE5B: 19 → 01, $B06A: 1E → 01 (bank 9) | the Proto Cola factory from 28 990: the first clone falls at its first hit (29 080; without, 10 hits by 29 344 and on); the 30-hit ones from 30 871 likewise (31 095), the 35-hit at 32 264 (one-hit.ts) |
| Start on A STREET | ours | TPOLGKTP TONUGUTP | $B414, $B3FC (bank 9): 1E → 16 | a new game on A STREET, the hero at x 614 (street-select.ts) |
| Start on B STREET | ours | ZAOLGKTP ZENUGUTP | $B414, $B3FC: 1E → 02 | a new game on B STREET |
| Start on D STREET | ours | GZOLGKTP GXNUGUTP | $B414, $B3FC: 1E → 24 | a new game on D STREET |
| Start on 1ST AVE | ours | AZOLGKTO AXNUGUTO | $B414, $B3FC: 1E → 28 | a new game on 1ST AVE |
| Start on 2ND AVE | ours | PAOLGKTO PENUGUTO | $B414, $B3FC: 1E → 09 | a new game on 2ND AVE |
| Start on 3RD AVE | ours | GZOLGKTO GXNUGUTO | $B414, $B3FC: 1E → 2C | a new game on 3RD AVE |
| Start on 4TH AVE | ours | LLOLGKTP LUNUGUTP | $B414, $B3FC: 1E → 33 | a new game on 4TH AVE |
| Start on 5TH AVE | ours | ALOLGKTO AUNUGUTO | $B414, $B3FC: 1E → 38 | a new game on 5TH AVE |
| Start on 6TH AVE | ours | GLOLGKTO GUNUGUTO | $B414, $B3FC: 1E → 3C | a new game on 6TH AVE |

The compares on the run (addr-reads.ts, frames 1-37 641): each banked address above is read with its
compare byte only in bank 9 (or 13 for $AA82); the other banks read other bytes there (e.g. $B414: 1 0E,
3 96, 11 86, 13 C9; $AF85: 1 2B, 5 00, 7 30, 11 25, 13 D1). $D390, $D408, $D535 are in the fixed bank.
