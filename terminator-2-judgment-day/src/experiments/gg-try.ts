/**
 * Game Genie patches tried on the run (STATUS §21): the run's own pads to `from`, then the patches
 * named (see SETS) put on the NES (src/game-genie.ts) — nothing written to the RAM — and B tapped
 * every 12 frames standing; per frame the shots made, and every change of the enemy
 * slots' health and state, to see a thug or the bar's boss die.
 *   node --experimental-strip-types --no-warnings src/experiments/gg-try.ts <from> <frames> <set,…>
 */
import { gameGenie, encode, decode, type Code } from '../game-genie.ts';
import { Run } from '../run.ts';

const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });
export const SETS: Record<string, Code[]> = {
  // B always takes the gun's way: `LDX $E9` at $9DC1 -> `LDX #$02` (the attack's "gun in hand?").
  gun: [P(0x9dc1, 0xa2, 0xa6), P(0x9dc2, 0x02, 0xe9)],
  // The rounds never stop a shot: `BEQ` at $9DFD (no rounds: no shot) -> a branch to the next line.
  ammo: [P(0x9dfe, 0x00, 0xfb)],
  // The T-800's pose: `LDX $E9` at $9AEE -> `LDX #$01` (Cyberdyne's big gun) or #$02 (the bar's).
  pose1: [P(0x9aee, 0xa2, 0xa6), P(0x9aef, 0x01, 0xe9)],
  pose2: [P(0x9aee, 0xa2, 0xa6), P(0x9aef, 0x02, 0xe9)],
  // The power: `LDY $EA` at $9DFF, $9E22, $9E3B -> `LDY #$06`.
  power6: [P(0x9dff, 0xa0, 0xa4), P(0x9e00, 0x06, 0xea), P(0x9e22, 0xa0, 0xa4), P(0x9e23, 0x06, 0xea), P(0x9e3b, 0xa0, 0xa4), P(0x9e3c, 0x06, 0xea)],
  // A shot's mark also as a fist's: `ORA #$01` at $9CBD -> `ORA #$41`.
  markFist: [P(0x9cbe, 0x41, 0x01)],
  // `$B8CE` asks the shot's mark (bit 0) instead of the fist's (bit 6): ASL/BPL -> LSR/BCC.
  askShot: [P(0xb8d1, 0x4a, 0x0a), P(0xb8d2, 0x90, 0x10)],
  // `$B8CE` lets more than one hit through a blow: `BNE` on `$E6` at $B8E8 -> the next line.
  manyHits: [P(0xb8e9, 0x00, 0x0e)],
  // A plain enemy's blow is its last: `BNE` after `DEC $04E7,X` at $9B3A -> the next line (state 8).
  oneBlow: [P(0x9b3b, 0x00, 0x02)],
  // `$B8CE` takes the shot's mark off as it answers "hit": `INC $E6 / LDA #$00 / LDY…` at $B8EA ->
  // `DEC $04E8,X` (bit 0 off — it is set, so only it) `/ SEC / RTS`.
  takeMark: [P(0xb8ea, 0xde, 0xe6), P(0xb8eb, 0xe8, 0xe6), P(0xb8ec, 0x04, 0xa9), P(0xb8ed, 0x38, 0x00), P(0xb8ee, 0x60, 0xa4)],
  // A shot's mark lives a frame: the hit flags' every-frame redo (`AND #$1F` at $A5A1 and $A659)
  // drops bit 0 too (`AND #$1E`).
  markOnce: [P(0xa5a2, 0x1e, 0x1f), P(0xa65a, 0x1e, 0x1f)],
  // The bar's boss: no fist's reach test (`BCS` at $E1A4 -> next line), and every blow on it as on it
  // stunned (`BNE` at $E1BB -> $E1BD).
  boss: [P(0xe1a5, 0x00, 0x29), P(0xe1bc, 0x00, 0x0a)],
  // The bikers in white vests ($0D, handler `$B0A8`) take a blow their own way (STATUS §25): after
  // `$B8CE` they ask a fist's reach (`LDA #$10 / JSR $DE7E` at `$B0EB`) or a punch's pose, then
  // `DEC $04E7,X / BPL` at `$B0FF` (health 5: six blows). `$B0EB` -> `JMP $B0F8` (no reach test) and
  // the `BPL` at `$B102` -> the next line: one shot from anywhere, and it dies.
  vest: [P(0xb0eb, 0x4c, 0xa9), P(0xb0ec, 0xf8, 0x10), P(0xb0ed, 0xb0, 0x20), P(0xb103, 0x00, 0x02)],
  // The biker on a motorbike dies of a shot (STATUS §24): its riding code's random engine roar
  // (`$BA01`-`$BA12`) becomes `LDA $04E8,X / LSR A / BCC $BA13 / JMP $B92F` — a shot's mark on it, and
  // it dies as the game's enemies die. ($BA06 is $0C already.)
  biker: [P(0xba01, 0xbd, 0xa5), P(0xba02, 0xe8, 0x66), P(0xba03, 0x04, 0x29), P(0xba04, 0x4a, 0x1f), P(0xba05, 0x90, 0xd0), P(0xba07, 0x4c, 0x20), P(0xba08, 0x2f, 0x6e), P(0xba09, 0xb9, 0xc7)],
  // STATUS §28. Immortal: the blow on the T-800 (`$EAFC`: `EOR #$FF / SEC / ADC $071B`, his health
  // less A) -> `LDA #$FF / SEC / ADC $071B`, his health less nothing.
  immortal: [P(0xeafc, 0xa9, 0x49)],
  // Lives kept: `DEC $071C` at `$8196` (a life lost) -> `LDA $071C`.
  lives: [P(0x8196, 0xad, 0xce)],
  // Walking faster, 3 px a frame for 2: left `LDA #$02` at `$9A1D` -> #$03; right `LDA #$02` at
  // `$9A39` -> `ADC #$02` (A is 0 and the carry set there: 3) — its #$02 is in bank 8's music too.
  walk: [P(0x9a1e, 0x03, 0x02), P(0x9a39, 0x69, 0xa9)],
  // A longer jump: the jump's own steps across, `LDA #$02` at `$9CD3` and `$9CDF` -> #$03.
  jumpFar: [P(0x9cd4, 0x03, 0x02), P(0x9ce0, 0x03, 0x02)],
  // A higher jump: its first speed up, `LDA #$FC` at `$99EC` (into $F1 and $F2) -> #$FB (48 px for 26).
  jumpHigh: [P(0x99ed, 0xfb, 0xfc)],
  jumpHigher: [P(0x99ed, 0xfa, 0xfc)], // 77 px
  jumpHighest: [P(0x99ed, 0xf9, 0xfc)], // 113 px: the screen's top (#$F8 is no higher, 127)
  // The camera may follow faster (STATUS §29): its speed is `$9867` by |`$072D`| / 16, at most the
  // 8th, `$986E` = 2 px a frame — a faster walk ran into the screen's edge; #$05 (never more than the
  // T-800 has gone past the middle, so plain play is as it was).
  camera: [P(0x986e, 0x05, 0x02)],
  // Walking 5 px a frame: left's #$02 -> #$05; right's `JSR $9AAB` at `$9A3B` -> `JSR $07C6`, a
  // routine held in the console's RAM (`LDA #$05 / JMP $9AAB`, src/cheats.ts WALK_FAST).
  walkFast: [P(0x9a1e, 0x05, 0x02), P(0x9a3c, 0xc6, 0xab), P(0x9a3d, 0x07, 0x9a)],
  jumpFarther: [P(0x9cd4, 0x05, 0x02), P(0x9ce0, 0x05, 0x02)], // 5 px a frame (4 might skip a wall's test)
  // A punch that knocks a biker out: oneBlow (the thugs, `$9B3A`) and the vests' `BPL` at `$B102`.
  punch: [P(0x9b3b, 0x00, 0x02), P(0xb103, 0x00, 0x02)],
  // STATUS §30. The bike rides through everything: the road's obstacles' hit test `$BB1F` answers no
  // (`SEC` at `$BB88` -> `CLC`); the gates' ($34) wrong lane is no crash (`LDA #$80 / JMP $D042` at
  // `$BF7C` -> `LDA #$00`); the T-1000's truck catching up hurts not (`LDA #$01 / JSR $EADF` at
  // `$9707` -> `JMP $9711`).
  noclip: [P(0xbb88, 0x18, 0x38), P(0xbf7d, 0x00, 0x80), P(0x9707, 0x4c, 0xa9), P(0x9708, 0x11, 0x01), P(0x9709, 0x97, 0x20)],
  noclipRoad: [P(0xbb88, 0x18, 0x38), P(0xbf7d, 0x00, 0x80)], // noclip without the truck's part, to try the truck
  // STATUS §33. The bike slower: its least speed `$074F` (`LDA #$91` at `$82D8`, bank 2, the level's
  // start; the speed `$074E` falls to it with A let go, 6 a frame) -> #$00: 2 px a frame for 4.
  bikeSlow: [P(0x82d9, 0x00, 0x91)],
  // STATUS §34. B kills every enemy at once: the attack's `JMP $9DBA` at `$99FF` (B pressed, on the
  // ground) -> `JMP $0193`, a routine held in the stack page's bottom, which no frame of the run ever
  // reaches (src/cheats.ts KILL_ALL), then the attack.
  killAll: [P(0x9a00, 0x93, 0xba), P(0x9a01, 0x01, 0x9d)],
  // STATUS §35. Faster punches: the punch's animation step `JSR $9EB7` at `$9D9C` -> `JSR $07CB`, a
  // routine held in the console's RAM that steps it 2 or 3 times a frame (src/cheats.ts PUNCH_FAST).
  punchFast: [P(0x9d9d, 0xcb, 0xb7), P(0x9d9e, 0x07, 0x9e)],
  // STATUS §36. The bikers reel shorter after a blow (invulnerable meanwhile): their animation scripts
  // in bank 9 (`$DD9B` maps it at `$A000`: picture word, frames) — a thug's (`$0B` state 6, `$BAC8`)
  // `64×4 68×8` -> `68×1` (`$BACA`'s 04 is read from bank 1 too: left), a vest's (`$0D` state $0B,
  // `$BD2C`) `8B×6` -> ×1. And a thug winding up (state 5, the picture $64 for 14 frames) takes a blow:
  // `CMP #$64 / BNE $991D` at `$9914` (bank 0) -> `BCS` (all its pictures are $64 and up).
  reelShort: [P(0xbacd, 0x01, 0x08), P(0xbd2e, 0x01, 0x06), P(0x9916, 0xb0, 0xd0)],
  // STATUS §37. A new game on another level: `LDX #$00` at `$8013` (the level's index `$06F8` into
  // the order at `$8037`: 6 the truck stop, 1 the bike, 3 the hospital, 5 Cyberdyne, 0 the steel
  // mill, 8 the bar) -> `LDX #n`. Bank 2's alone of the banks read at `$8014` (bank 5 has a 00 there
  // too, never at `$8000` in the run).
  start5: [P(0x8014, 5, 0x00)],
  start1: [P(0x8014, 1, 0x00)],
  start2: [P(0x8014, 2, 0x00)],
  start3: [P(0x8014, 3, 0x00)],
  start4: [P(0x8014, 4, 0x00)],
  // The hospital's elevator rides without a new card: `LDA $0736 / CMP $0737 / BNE` (cards held,
  // cards at the last ride) at `$A899` -> `BCS` (never fewer: always).
  elevator: [P(0xa899, 0xb0, 0xd0)],
  // Cyberdyne: the first bombs laid at the deposit count as all ten (`CMP #$0A / BEQ` at `$BED0` ->
  // `CMP #$01 / BCS`); all the bombs carried at once (at most 2: `CMP #$02` at `$BEF3` -> #$0A); the
  // timer stopped (`DEC $0742`, its frames to a second, at `$AB6E` in bank 3 -> `LDA $0742`).
  depositAll: [P(0xbed1, 0x01, 0x0a), P(0xbed2, 0xb0, 0xf0)],
  carryAll: [P(0xbef4, 0x0a, 0x02)],
  timer: [P(0xab6e, 0xad, 0xce)],
  // The rounds kept (STATUS §27): `DEC $EB / BNE $9E19` at `$9E11` (a round spent; at none the gun is
  // dropped, `$E9` = 0) -> `JMP $9E19`. With `ammo` (an empty gun still fires) the rounds never run out.
  ammoKeep: [P(0x9e11, 0x4c, 0xc6), P(0x9e12, 0x19, 0xeb), P(0x9e13, 0x9e, 0xd0)],
  // STATUS §31. Level 1's screen never locks: the camera's stop (`$03D0/1`) is a wave's, from
  // `$A4AD,X`/`$A4B6,X` by the wave `$F8` (`LDX $F8` at `$A498`, bank 3) -> `LDX $D1`, the area (6 the
  // truck stop, 8 the bar), and the table's 6th and 8th the last waves' stops: 6th `$0050` -> `$08F0`.
  // And the arrow ($23, `$90AA` in bank 0) shows no red TARGET PROGRAM screens (~850 frames, the
  // objects stopped) for a wave walked past: `LDA $D1 / CMP #$06 / BNE` at `$9112` -> `LDA #$00`.
  unlock: [P(0xa499, 0xd1, 0xf8), P(0xa4b3, 0xf0, 0x50), P(0xa4bc, 0x08, 0x00), P(0x9112, 0xa9, 0xa5), P(0x9113, 0x00, 0xd1)],
  // The bar starts at its last wave, the boss's: `LDA #$06 / STA $F8` at `$A424` (the bar's first
  // wave, bank 3) -> #$08.
  barBoss: [P(0xa425, 0x08, 0x06)],
  // STATUS §32. The T-1000 ($02, `$9CDB` in bank 0) dies of the first blow: a shot adds 7 to his
  // harm `$0588` (a punch $11) and knocks him back (state $0A, `$A2B1`, bank 1); its end asks
  // `LDY $0587,X / CMP $A4B1,Y / BCS $A2F2` (the harm against his encounter's $7F or $1F) ->
  // `SEC / BCS $A2F2`, and there `$A4A9,Y` < $1E (all but one encounter: he splashes and comes back,
  // state 9) `BCC $A304` -> the next line, state $1F: he is gone (kind 0) and the level's music back.
  t1000: [P(0xa2dc, 0x38, 0xbc), P(0xa2dd, 0xb0, 0x87), P(0xa2de, 0x13, 0x05), P(0xa2fe, 0x00, 0x05)],
  // The jump's shot (STATUS §26, §27, §38): the jump's animation step `LDA $F6` at `$9CE4` -> `JMP
  // $07DD`, a routine held in the console's RAM there, which the game never touches (src/cheats.ts
  // JUMP_SHOT; no use without it).
  jumpShot: [P(0x9ce4, 0x4c, 0xa5), P(0x9ce5, 0xdd, 0xf6), P(0x9ce6, 0x07, 0x30)],
  // The T-1000 faster (STATUS §38): his walk at the T-800 (state 2, `$A41D`) steps `LDA #$03 / JSR
  // $DEB8` at `$A45E` — `$DEB8` makes it 1 px on three frames of four and 2 on the fourth (1.25 a
  // frame). `JSR $DEB8` -> `JSR $DEBE` (its `RTS`): the 3 kept, 3 px a frame; and the 3s at `$A45F`
  // and `$A45B` (the other floor's) -> 4. All compares bank 1's own at $A000.
  t1000Fast: [P(0xa461, 0xbe, 0xb8)],
  t1000Faster: [P(0xa461, 0xbe, 0xb8), P(0xa45f, 0x04, 0x03), P(0xa45b, 0x04, 0x03)],
  // The bar's boss for level 1's every enemy (STATUS §38): the handlers' table (`$DBEB`/`$DC25` by
  // `$0547`, the fixed bank) sends the bikers on foot ($0B), in vests ($0D) and on motorbikes ($0A)
  // to a routine held at `$07F4` (src/cheats.ts BOSS_STUB) which runs the boss's `$E17D` — or, its
  // health gone below 0, empties the slot as Sarah's goes (`$F4C4`) instead of the boss's death, which
  // would end the level.
  bossAll: [P(0xdbf5, 0xf4, 0x6e), P(0xdc2f, 0x07, 0xb9), P(0xdbf6, 0xf4, 0xe8), P(0xdc30, 0x07, 0x98), P(0xdbf8, 0xf4, 0xa8), P(0xdc32, 0x07, 0xb0)],
  // The T-1000 for the hospital's guards (STATUS §38): area 3's spawn handler (`$801E`/`$8027`, bank
  // 6) -> a routine held at `$07AD` (src/cheats.ts T1000_STUB) that gives a guard's entry the
  // T-1000's kind `$8606` before the game's `$9243`.
  t1000Guards: [P(0x801e, 0xad, 0x43), P(0x8027, 0x07, 0x92)],
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const from = Number(process.argv[2] ?? 1535);
  const count = Number(process.argv[3] ?? 300);
  const sets = (process.argv[4] ?? 'gun,ammo').split(',');
  // CODES="XXKPOIVZ …": the Genie's letters themselves instead of the sets (decoded back).
  const codes = process.env.CODES ? process.env.CODES.split(/[\s,]+/).filter(Boolean).map(decode) : sets.flatMap((s) => SETS[s] ?? []);
  console.log(`codes: ${codes.map(encode).join(' ')}`);
  const run = new Run();
  // FACE=right/left: that way for 2 frames first (to face the enemy), then B taps.
  const face = process.env.FACE === 'right' ? 128 : process.env.FACE === 'left' ? 64 : 0;
  for (let i = 0; i < count + 2; i++) run.pads[from + i] = face && i < 2 ? face : i % 12 < 2 ? 2 : 0;
  // The codes from `from` on: the run to there is the TAS's own (with them, its punches are shots).
  run.to(from);
  gameGenie(run.m, codes);
  const m = run.m;
  let shots = 0, lastEd = m.ram[0xed];
  const last = new Map<number, string>();
  const events: string[] = [];
  for (let f = from + 1; f <= from + count; f++) {
    run.to(f);
    if (m.ram[0xed] > lastEd) shots++;
    lastEd = m.ram[0xed];
    for (let y = 2; y < 0x20; y += 2) {
      const kind = m.ram[0x547 + y];
      if (!(process.env.KINDS ?? '0a,0b,0d,24').split(',').map((h) => parseInt(h, 16)).includes(kind)) { last.delete(y); continue; }
      const k = `${kind.toString(16)} hp ${m.ram[0x4e7 + y]} state ${(m.ram[0x5a8 + y] & 0x7f).toString(16)}`;
      if (last.get(y) !== k && last.has(y)) events.push(`${f} slot ${y.toString(16)}: ${k}`);
      last.set(y, k);
    }
  }
  console.log(`${shots} shots; E9 ${m.ram[0xe9]}, rounds ${m.ram[0xeb]}`);
  console.log(events.slice(0, 60).join('\n'));
}
