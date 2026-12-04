# Predator (USA) — Game Genie codes proved on the cartridge

Every code here works on the USA cartridge (PRG+CHR SHA-1 `89bb4eb2…`, STATUS §1), tried on the headless
NES from a frame of the run with and without it (STATUS §10). Every address is read with its compare
value from one bank only on the whole run (`src/experiments/genie-banks.ts`), or lies in the fixed bank.
The known codes are from GameHacking.org (fceux/KNOWN-CODES.md), by their authors; "ours" are new.
Built into cheats.json by src/cheats.ts.

## The known codes that work

| what | by | codes | address: compare → value | measured (src/experiments/known-codes.ts) |
| --- | --- | --- | --- | --- |
| Infinite lives | Galoob | SZNGGXVK SXXGZOVK | $C274: CE → AD, $C1A2: CE → AD | a fall into a pit on stage 1: lives 4 → 4 (without: 4 → 3) |
| Don't die in a pit | Galoob | NTEENEGE ATOAEEOZ | $880F: 0C → EF, $8810: A9 → 60 | the same fall: no death |
| Infinite health | megaman_exe | AVUGVGSA VVVAXUVK | $CCB6: 85 → 60, $8BE2: CE → EE | the run from frame 843: LIFE stays 9 (without: 9 → 7) |
| Invincible (most hits) | megaman_exe | VASAOASA OGKKNGVK | $8851: 85 → 86, $CC4F: C6 → C9 | the same: 9 → 8, one of the two hits lands |
| Mega jump | Galoob | AEOETOPE | $819E: 09 → 08 | stage 1's jumps: highest $EF 1 (without 33) |
| Start with 8 lives | Galoob | AAVKGPGE | $C16C: 04 → 08 | a new game: lives 8 (without 4) |
| Walk through walls | Pugsy | AOOISNAU | $DF95: 38 → 18 | right held on stage 1: x 789 (without 628) |
| Skip the big mode stages | Ramdemann | EEVAGIEI | $85E4: D0 → 80 | stage 5 on frame 8 124 (without 11 493) |
| The big Predator dies with one hit | Ramdemann | PASZPOAA | $A151: 08 → 01 | big mode 1 ends on frame 10 820 (without 11 493) |
| The Predator dies with one hit | Ramdemann | PENNOEYA | $F8F9: 0F → 01 | its hit points at the spawn 1 (without 15) |
| The final Predator dies with one hit | Ramdemann | PENNEATZ | $F8F8: 26 → 01 | its hit points at the spawn 1 (without 38) |
| Always the laser | Ramdemann | SZSSYKSE LASEOELA XLSEUEVX | $D45F: 8D → AD, $8859: 0B → 03, $885B: AE → BA | $07BA 3 at stage 2 (without 0) |
| Every life with the laser | Galoob | LASEOELA XLSEUEVX | $8859: 0B → 03, $885B: AE → BA | $07BA 3 at stage 2 (without 0) |
| Start on the final stage | Ramdemann | GZVGGOGN VYVKAOXN | $C164: 7C → 2C, $C168: FA → FE | a new game starts on stage 30 |

## Ours

| what | by | codes | address: compare → value | measured (src/experiments/stage-select.ts) |
| --- | --- | --- | --- | --- |
| Every life with the MC.GUN | ours, after Galoob | PASEOELA XLSEUEVX | $8859: 0B → 01, $885B: AE → BA | $07BA 1 at stage 2 (without 0) |
| Every life with the PINE | ours, after Galoob | ZASEOELA XLSEUEVX | $8859: 0B → 02, $885B: AE → BA | $07BA 2 at stage 2 (without 0) |
| Start on stage 2 | ours, after Ramdemann | UPVGGOGN | $C164: 7C → 9B | a new game starts on stage 2 |
| Start on stage 3 | ours, after Ramdemann | ITVGGOGY KYVKAOXN | $C164: 7C → 65, $C168: FA → FC | a new game starts on stage 3 |
| Start on stage 4 | ours, after Ramdemann | YGVGGOGN VYVKAOXN | $C164: 7C → 4F, $C168: FA → FE | a new game starts on stage 4 |
| Start on stage 5 | ours, after Ramdemann | EAVGGOGN UYVKAOXN | $C164: 7C → 88, $C168: FA → FB | a new game starts on stage 5 |
| Start on stage 6 | ours, after Ramdemann | AAVGGOGN KYVKAOXN | $C164: 7C → 08, $C168: FA → FC | a new game starts on stage 6 |
| Start on stage 7 | ours, after Ramdemann | OTVGGOGN UYVKAOXN | $C164: 7C → E9, $C168: FA → FB | a new game starts on stage 7 |
| Start on stage 8 | ours, after Ramdemann | TGVGGOGN SYVKAOXN | $C164: 7C → 4E, $C168: FA → FD | a new game starts on stage 8 |
| Start on stage 9 | ours, after Ramdemann | TGVGGOGY KYVKAOXN | $C164: 7C → 46, $C168: FA → FC | a new game starts on stage 9 |
| Start on stage 10 | ours, after Ramdemann | XIVGGOGY SYVKAOXN | $C164: 7C → D2, $C168: FA → FD | a new game starts on stage 10 |
| Start on stage 11 | ours, after Ramdemann | YZVGGOGY KYVKAOXN | $C164: 7C → 27, $C168: FA → FC | a new game starts on stage 11 |
| Start on stage 12 | ours, after Ramdemann | OYVGGOGY SYVKAOXN | $C164: 7C → F1, $C168: FA → FD | a new game starts on stage 12 |
| Start on stage 13 | ours, after Ramdemann | XGVGGOGN UYVKAOXN | $C164: 7C → CA, $C168: FA → FB | a new game starts on stage 13 |
| Start on stage 14 | ours, after Ramdemann | NZVGGOGN KYVKAOXN | $C164: 7C → AF, $C168: FA → FC | a new game starts on stage 14 |
| Start on stage 15 | ours, after Ramdemann | KAVGGOGN SYVKAOXN | $C164: 7C → 8C, $C168: FA → FD | a new game starts on stage 15 |
| Start on stage 16 | ours, after Ramdemann | LPVGGOGN UYVKAOXN | $C164: 7C → 1B, $C168: FA → FB | a new game starts on stage 16 |
| Start on stage 17 | ours, after Ramdemann | TLVGGOGN UYVKAOXN | $C164: 7C → 3E, $C168: FA → FB | a new game starts on stage 17 |
| Start on stage 18 | ours, after Ramdemann | YZVGGOGN SYVKAOXN | $C164: 7C → 2F, $C168: FA → FD | a new game starts on stage 18 |
| Start on stage 19 | ours, after Ramdemann | PTVGGOGN UYVKAOXN | $C164: 7C → 69, $C168: FA → FB | a new game starts on stage 19 |
| Start on stage 20 | ours, after Ramdemann | NZVGGOGN SYVKAOXN | $C164: 7C → AF, $C168: FA → FD | a new game starts on stage 20 |
| Start on stage 21 | ours, after Ramdemann | STVGGOGN KYVKAOXN | $C164: 7C → ED, $C168: FA → FC | a new game starts on stage 21 |
| Start on stage 22 | ours, after Ramdemann | VGVGGOGN KYVKAOXN | $C164: 7C → CE, $C168: FA → FC | a new game starts on stage 22 |
| Start on stage 23 | ours, after Ramdemann | GAVGGOGN SYVKAOXN | $C164: 7C → 0C, $C168: FA → FD | a new game starts on stage 23 |
| Start on stage 24 | ours, after Ramdemann | KAVGGOGY KYVKAOXN | $C164: 7C → 84, $C168: FA → FC | a new game starts on stage 24 |
| Start on stage 25 | ours, after Ramdemann | ITVGGOGN SYVKAOXN | $C164: 7C → 6D, $C168: FA → FD | a new game starts on stage 25 |
| Start on stage 26 | ours, after Ramdemann | UZVGGOGN UYVKAOXN | $C164: 7C → AB, $C168: FA → FB | a new game starts on stage 26 |
| Start on stage 27 | ours, after Ramdemann | XLVGGOGN | $C164: 7C → BA | a new game starts on stage 27 |
| Start on stage 28 | ours, after Ramdemann | OIVGGOGN | $C164: 7C → D9 | a new game starts on stage 28 |
| Start on stage 29 | ours, after Ramdemann | KYVGGOGN | $C164: 7C → FC | a new game starts on stage 29 |

The other known codes (fceux/KNOWN-CODES.md) are not here: three RAM ones changed nothing measured (invincibility `0010:01`, no enemies `0646:01`, super jump `07AF:08`), and the rest are not tried yet.
