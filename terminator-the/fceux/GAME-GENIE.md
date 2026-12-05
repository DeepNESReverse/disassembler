# The Terminator (NES) — Game Genie and RAM codes (cheats.json)

For the USA/Europe cartridge (SHA-1 b57c4e9ce3212f4e75b71a733ff2907970521d40). Known codes from
GameHacking.org (fceux/KNOWN-CODES.md) credited to their authors; ours marked "ours". Proofs:
src/experiments/known-codes.ts, cheats-prove.ts, STATUS §6.

- Start on a part (ours): the part table at $BE2D (bank 1; 3 bytes a part: the record's address,
  then its story text) — a new game reads row 0 only; row 0 made part N's (compare row 0's bytes
  F6 82 00). The police station (13): VYXUSTVN + KAXUVTXA + LAXUNTAA; Los Angeles (8): TLXUSTVY +
  KAXUVTXA + PAXUNTAA; the factory part 2 (16): TYXUSTVY + SAXUVTXA + NYXUNTAE; cheats.json has
  parts 1-16.
- Start skips the part: APSAPPEI + AUKALPEY (Ramdemann).
- Infinite health: SXNLNESE (DocLathropBrown); RAM 0701:7F (VisitntX).
- Invincibility: ATKSZPIA + KGKSAOOU + APEVAYEI (nolberto82).
- Infinite lives: SZXAGEVK (Ramdemann); RAM 0532:1B (VisitntX).
- Pits don't kill: GYUNLNNN (Ramdemann).
- Infinite grenades: SXVYIEVK (DocLathropBrown); RAM 055B:63 (Rune).
- Start with all weapons: IEOLGGZA (Ramdemann).
- One hit kills (ours): EAXUOKAP + EAKUOUTP — $BC29 `SBC #$18` → `#$80`, $BB49 `SBC #$1E` → `#$80`
  (bank 9).
