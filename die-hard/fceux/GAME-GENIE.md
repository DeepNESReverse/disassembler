# Die Hard (USA) — Game Genie codes proved on the cartridge

Every code here works on the USA cartridge (PRG+CHR SHA-1 `93339f07…`, STATUS §1), tried on the
headless NES from a frame of the run with and without it (STATUS §9-§10). Every address is read with
its compare value from one bank only on the whole run (`src/experiments/genie-safety.ts`), or lies in
the fixed bank. The known codes are from GameHacking.org (fceux/KNOWN-CODES.md), by their authors;
"ours" are new. Built into cheats.json by src/cheats.ts.

## The known codes that work

| what | by | codes | address: compare → value | measured (src/experiments/known-codes.ts) |
| --- | --- | --- | --- | --- |
| Infinite health against gun shots | Galoob | SXEZTYSA | $A786: 85 → A5 | John left under fire on floor 35 from frame 5100: the lowest health 14 (without: 0, dead on 5845) |
| Infinite health against machine gun shots | Galoob | SXOZIYSA | $A795: 85 → A5 | the same: dead on 5896 (the pistol shots still hit) |
| Infinite health against punches | Galoob | SXXZLYSA | $A7A3: 85 → A5 | the same: dead on 5845 |
| Infinite health against C4 explosions | Whipon | SXNYUGSA | $FCF3: 85 → A5 | the blast's `$AC` = 0 becomes a read |
| Invincible | Whipon | AAXAPASZ | $8021: A5 → 00 | the first hit lands (16 → 14), then none |
| Infinite time | Galoob | AVUNGPSZ | $F1BC: A5 → 60 | the clock's step returns at once |

## Ours

| what | by | codes | address: compare → value | measured |
| --- | --- | --- | --- | --- |
| Immortal: the health never goes down | ours, after Galoob and Whipon | SXEZTYSA SXOZIYSA SXXZLYSA SXNZEZVG SXEUUTSA SZEVSPVG SZKYNPVG SXNYUGSA | every write that lowers `$AC` made a read: $A786, $A795, $A7A3, $BE8B, $FCF3: 85 → A5; $AAF0, $E90D, $F947: C6 → A5 | floor 35 from frame 5100, 12 000 frames under fire: health 16 throughout, alive (known-codes.ts, stand.ts) |
| Walk through walls | ours | OXSVIPSE AESVTPNL OZUNGGSX | $E1DD: 85 → A9, $E1DE: B7 → 00 (the wall check answers 0); $F43C: A5 → A9 (outside every room is not a fall) | floor 35 from frame 5100, 150 frames each way: up 119 px past the wall, left 39, right 116, down 27 (stand.ts); every floor walked whole (sweep.ts) |
| Start on the 30th floor | ours | PANOYYIA | $977F: 05 → 01 | a new game starts there (experiments/floor-select.ts) |
| Start on the 31st floor | ours | ZANOYYIA | $977F: 05 → 02 | the same |
| Start on the 32nd floor | ours | LANOYYIA | $977F: 05 → 03 | the same |
| Start on the 33rd floor | ours | GANOYYIA | $977F: 05 → 04 | the same |
| Start on the 35th floor | ours | TANOYYIA | $977F: 05 → 06 | the same |
| Start on the roof | ours | YANOYYIA | $977F: 05 → 07 | the same |
| Start on the 4th floor | ours | AANOYYIA | $977F: 05 → 00 | John starts below the 4th floor's one screen (y 360): needs Walk through walls to come in |
