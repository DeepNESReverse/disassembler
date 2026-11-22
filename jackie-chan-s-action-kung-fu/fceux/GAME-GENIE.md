# Jackie Chan's Action Kung Fu (USA) — Game Genie codes

For the USA cartridge (PRG+CHR SHA-1 `a602168cd5e0143f28ebc59b914f84c0aba352c2`). Every code was tried
on the headless NES from frames of DreamYao's TAS (STATUS §10-§11, `src/experiments/hack-try.ts`,
`src/experiments/bowl-try.ts`); the known ones are GameHacking.org's (fceux/KNOWN-CODES.md), credited
to their authors. In FCEUX: Tools → Cheats, or a `.cht`.

## Known codes (GameHacking.org)

| Code | Does | By |
|---|---|---|
| `ESSINLEY` | Invincibility: a hit does nothing (`$DBD7 BEQ` → `BNE`) | VisitntX |
| `VXEGXXSE` | Life never changes (`$CA82 STA $0702` → `LDX`) | electric_jimi |
| `PTYSEK` | The first hit takes one point, then no more (`$DC78`) | Horacioatlanta |
| `SXSKEXVK` | Special moves never run out (`$CAD8 DEC $0705` → `LDA`) | Galoob |
| `PESIKYYE` | Tornado Attack with 9 uses (`$DFD4`: 7 → 9) | Galoob |
| `PESIVYYE` | 360° Spin Kick with 9 uses (`$DFD6`: 7 → 9) | Galoob |
| `PESINYYE` | Sky Attack with 9 uses (`$DFD7`: 7 → 9) | Galoob |
| `AESIKYYA` `AESISNPA` `AESIVYYA` `AESINYYA` | Tornado / 180° / 360° / Sky with 0 uses | Galoob |
| `LEEKXLPA` | A jade orb counts 3 (`$CB8A`: 1 → 3) | Letzter_wunsch |
| `TAVGXZZA` | An energy bowl gives 6 (`$CA62`: 2 → 6) | Galoob |
| `PAVGXZZA` | An energy bowl gives 1 | Galoob |
| `AEOTTIGA` | Jump in midair (`$E596`) | nolberto82 |
| `GKKEAZSK` `OVKEPXPA` `XEKEZZEP` | Hit anywhere (bank 6 `$82C8`: the distance check jumped over) | nolberto82 |

## Ours

| Code | Does |
|---|---|
| `PAEIGAAE` | A new game starts at stage 2 (area `$0A`): `$D004`, the `LDX #$00` before `STX $C5` |
| `IAEIGAAE` | … at stage 3 (area `$0E`) |
| `APEIGAAA` | … at stage 4 (area `$11`) |
| `YPEIGAAA` | … at stage 5 (area `$18`) |
| `OZSUXEOU` `GGSUUAEA` `XTSUKEEU` | Every kicked frog drops the Sky Attack (bank 9 `$B85A LDA $B880,Y` → `LDA #$44`, `NOP`) |
| `OZSUXEOU` `LGSUUAEA` `XTSUKEEU` | Every kicked frog drops the 360° Spin Kick (`LDA #$43`) |

## RAM (FCEUX cheats, held)

| Cell | Value | Does | By |
|---|---|---|---|
| `$0039` | `00` | The boss's life read as 0: the next blow beats it | Rune |
| `$0660` | `00` | Invincible | CRACKdown |
| `$0702` | `06` | Full life | VisitntX |
| `$0705` | `09` | Nine uses of the special move | VisitntX |
