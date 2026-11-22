# Tiny Toon Adventures (USA) — the Game Genie codes and RAM cheats proved on this cartridge

For the USA cartridge (PRG+CHR SHA-1 `3c011e4ea5eb7e93299347f8009e5bdf51e223eb`). In FCEUX: Tools › Cheats… →
the code into the Game Genie field → Add (a RAM cheat: Address and Value). Each is decoded, read in the
disassembly and measured on the run in STATUS §10-§11 (the codes read but not measured, and the
"Always Plucky / Dizzy / Furrball" RAM codes, which draw Buster's tiles in the partner's poses, are in STATUS §10 only) (`src/hack-sets.ts`, `src/experiments/hack-try.ts`).

## The known codes (GameHacking.org, https://gamehacking.org/game/31179)

| Code | What | By | The patch |
|---|---|---|---|
| `SZNOUNVK` | Infinite lives | Galoob | `$9F7B DEC $07E0` → `LDA` (bank 0) |
| `AAXKUYZE` | Start with 9 lives | Galoob | `$CF2B` `#$02` → `#$08` (the new game's `LDA`, fixed bank) |
| `EYKEGPEI` | Invincibility | VisitntX | `$814C BNE` → `BEQ` (bank 0, the hit routine) |
| `SIKINXVS` | Freeze time | VisitntX | `$DA47 DEC $07E5,X` → `CMP` (fixed bank) |
| `PAXKUTAA` | Stage select | nolberto82, 12345 | `$CE2B` `#$00` → `#$01`: `$25` = 1 (fixed bank) |
| `ELXOTSEG` `SZVOYVOU` | Mega jump, every character | Retrocheats | `$952E`, `$966F` (bank 0) |
| `GENIVPPE` `GKNSEOIK` | Start completes the part | Abystus | `$D9F6` → `#$0C`, `$D9F8` → `STA $4C` (fixed bank) |
| `PAKLXKTP` `PAUUVKTP` | Extra lives with 30 or more carrots (at Hamton's) | Retrocheats | `$BC3E`, `$BC42` `#$1E` → `#$01` (bank 11) |
| RAM `07E4:01` | Have heart | Helder | the heart cell held |

## Ours

| Code | What | The patch |
|---|---|---|
| `GXUSOGAX` | Carrots stay: a carrot is never taken, it counts again while touched | `$DCB9 JSR $F11B` (marks the carrot taken) → `BIT` (fixed bank; compare `$20`) |
