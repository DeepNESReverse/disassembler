/**
 * The hacks as Game Genie codes and held RAM cells (STATUS §12), each set proved by
 * src/experiments/hack-try.ts on the run and in FCEUX (capture.sh with CAPTURE_GENIE). Every code's
 * compare byte is its bank's alone among the banks the run puts at its address
 * (src/experiments/compare-banks.ts, addr-reads.ts); `$C000-$FFFF` is the fixed bank (14/15).
 */
import type { Code } from './game-genie.ts';
import { prg } from './level.ts';

const P = (address: number, value: number, compare: number): Code => ({ address, value, compare });
/** The fixed bank's code at `address` rewritten as `bytes`: a code for each byte that differs, its compare the cartridge's. */
const rewrite = (address: number, bytes: number[]): Code[] =>
  bytes.flatMap((v, i) => {
    const was = prg[0x1c000 + address + i - 0xc000];
    return v === was ? [] : [P(address + i, v, was)];
  });
export interface Set {
  codes?: Code[];
  ram?: [number, number][];
}
export const SETS: Record<string, Set> = {
  // Immortal: the blow on a body part (`$F15B`: `$06A0,X` less `$E2`, at 0 stays 0; all four at 0
  // is the end, `$3D` = 2) stores nothing — `STA $06A0,X` at `$F1A1` -> `LDA $06A0,X`.
  immortal: { codes: [P(0xf1a1, 0xbd, 0x9d)] },
  // Fuel never runs out (level 3's flight): A held burns `$0641`, and at 0 `DEC $0640` at `$D7A8`
  // (3 at a level's start, `$C356`; FUEL sets it back to 3) -> `LDA $0640`.
  fuel: { codes: [P(0xd7a8, 0xad, 0xce)] },
  // Both weapons at their best from each level's start: `LDA #$00 / STA $1C / STA $1D / STA $0659`
  // at `$C098` -> `LDA #$02` (fire power and missiles, as two gold and two blue W), and `STA $0659`
  // (the weapon in hand) -> `BIT $0659`, so it is not set to 2.
  weapons: { codes: [P(0xc099, 0x02, 0x00), P(0xc09e, 0x2c, 0x8d)] },
  // The weapons never run down: a shot (`$DD2C`) takes one from the rounds of the level in hand
  // (`DEC $065E,X` for the gun, X = `$1C`; `DEC $0661,X` for missiles, X = `$1D`) and at 0 a level
  // off — `DEC $1C` at `$DD3C`, `DEC $1D` at `$DD4A` and `$DD19` -> `BIT`.
  ammo: { codes: [P(0xdd19, 0x24, 0xc6), P(0xdd3c, 0x24, 0xc6), P(0xdd4a, 0x24, 0xc6)] },
  // The hits (`$F06B`, each frame): every live shot of the hero, slots X 4-6, against slots Y 3-1;
  // `JSR $F242` the two boxes, `BEQ $F074` (`$F087`) to the next when they don't meet. A hit takes
  // `$FC22,X` from the slot's energy `$03C3,Y`; below 0 (`BCC $F0C6`, `$F0C0`) it is killed; then
  // `JMP $F10F`, the next shot. Hit anywhere: the `BEQ` goes to the next byte — every shot meets.
  hitAnywhere: { codes: [P(0xf088, 0x00, 0xeb)] },
  // ...and one shot hits every slot: after a hit `JMP $F109` (the next slot) for `JMP $F10F`.
  hitAll: { codes: [P(0xf088, 0x00, 0xeb), P(0xf107, 0x09, 0x0f)] },
  // A hit always kills: `BCC $F0C6` -> `BPL` (after `LDX $E2`, the shot's slot 4-6: plus).
  oneHit: { codes: [P(0xf0c0, 0x10, 0x90)] },
};

/**
 * Walking faster (every level he walks: 1, 2, 4, 5 and the rooms behind the doors; level 3 flies,
 * `$D282`): the walk's step is `$D567`, by the level `$03` — 4 `JMP $D60D`, 3 `JMP $D97C`, else
 * `$D577` (`LDA $00 / AND #$02 / BEQ $D5A5`: Left `$D57D`, else Right `$D5A5`) — each 1 px a frame,
 * the camera's 1 px instead past screen x $74 (`$15`), and an `RTS`. The codes make `$D567`
 * `JSR $07F3 / RTS`, and a routine held in the console's RAM (`$0770-$07FF` is never read or written
 * after the title, src/experiments/free-ram.ts) takes that step 2 or 3 times: the game's own step each
 * time, with its wall test (`$9E`), its screen's edges and its camera.
 */
export const WALK_STEP = 0x07e0;
// LDA $03 / CMP #$04 / BNE +3 / JMP $D60D / CMP #$03 / BNE +3 / JMP $D97C / JMP $D577
const STEP = [0xa5, 0x03, 0xc9, 0x04, 0xd0, 0x03, 0x4c, 0x0d, 0xd6, 0xc9, 0x03, 0xd0, 0x03, 0x4c, 0x7c, 0xd9, 0x4c, 0x77, 0xd5];
const twice = [0x20, 0xe0, 0x07, 0x4c, 0xe0, 0x07]; // $07F3: JSR $07E0 / JMP $07E0
const thrice = [0x20, 0xe0, 0x07, 0x20, 0xe0, 0x07, 0x4c, 0xe0, 0x07];
const hook = [P(0xd567, 0x20, 0xa5), P(0xd568, 0xf3, 0x03), P(0xd569, 0x07, 0xc9), P(0xd56a, 0x60, 0x04)];
const held = (bytes: number[]): [number, number][] => [...STEP, ...bytes].map((v, i) => [WALK_STEP + i, v]);
SETS.walkFast = { codes: hook, ram: held(twice) };
SETS.walkFaster = { codes: hook, ram: held(thrice) };

/**
 * Walking ×2 by Game Genie codes alone: `$D577`'s two steps rewritten in place (the run comes into
 * each only at its first byte, src/experiments/entries.ts), in the bytes they had.
 * Right, `$D5E7`-`$D5FC` (was: x + 1; `$15` = $74? camera + 1 at `$D5FD` : `INC $15`): x + 2; `$15` < $74?
 * `$15` + 2 : `BCS $D5FE` — past the camera's `CLC`, so its own `ADC #$01` adds 2 with the carry set,
 * its other caller (`JSR $D5FD` at `$D2C0`) keeping 1.
 */
const RIGHT2 = [
  0xa5, 0x77, 0x18, 0x69, 0x02, 0x85, 0x77, // LDA $77 / CLC / ADC #$02 / STA $77
  0x90, 0x02, 0xe6, 0x84, //                   BCC +2 / INC $84
  0xa5, 0x15, 0xc9, 0x74, 0xb0, 0x06, //       LDA $15 / CMP #$74 / BCS $D5FE
  0x69, 0x02, 0x85, 0x15, 0x60, //             ADC #$02 / STA $15 / RTS
];
/** Left, `$D589`-`$D59B` (was: `$15` 0? stop; `DEC $15`; x - 1): `$15` - 2 below 0? stop; x - 2. */
const LEFT2 = [
  0xa5, 0x15, 0x38, 0xe9, 0x02, 0x90, 0x14, // LDA $15 / SEC / SBC #$02 / BCC $D5A4 (RTS)
  0x85, 0x15, 0xa5, 0x77, 0xe9, 0x02, //       STA $15 / LDA $77 / SBC #$02
  0x85, 0x77, 0xb0, 0x02, 0xc6, 0x84, //       STA $77 / BCS $D59C / DEC $84
];
/**
 * A few instructions put together at `origin`: bytes, `'name:'` labels, and `[opcode, target, 'rel' |
 * 'abs']` for a branch or a JMP to a label or an address; padded with NOPs to `end` (the next byte the
 * rewrite keeps) — it must not run past it.
 */
type Item = number | string | [number, string | number, 'rel' | 'abs'];
function asm(origin: number, end: number, items: Item[]): number[] {
  const at = new Map<string, number>();
  let pc = origin;
  for (const it of items) {
    if (typeof it === 'string') at.set(it.slice(0, -1), pc);
    else pc += typeof it === 'number' ? 1 : it[2] === 'rel' ? 2 : 3;
  }
  if (pc > end) throw new Error(`$${origin.toString(16)}: ${pc - end} bytes too many`);
  const out: number[] = [];
  pc = origin;
  for (const it of items) {
    if (typeof it === 'string') continue;
    if (typeof it === 'number') {
      out.push(it);
      pc++;
      continue;
    }
    const [op, t, kind] = it;
    const to = typeof t === 'number' ? t : at.get(t.replace(/:$/, ''));
    if (to === undefined) throw new Error(`no label ${t}`);
    if (kind === 'abs') out.push(op, to & 255, to >> 8), (pc += 3);
    else {
      const d = to - (pc + 2);
      if (d < -128 || d > 127) throw new Error(`branch to $${to.toString(16)} out of reach`);
      out.push(op, d & 255), (pc += 2);
    }
  }
  while (out.length < end - origin) out.push(0xea);
  return out;
}
/**
 * Level 4 (`$D97C`, the city walked back to the left: the camera goes left). Left, `$D9B6`-`$D9CB`
 * (was: x - 1; `$15` ≥ $75? `DEC $15` : camera - 1 at `$D9CC`): x - 2; `$15` ≥ $75? `$15` - 2 :
 * `BCC $D9CD` — past the camera's `SEC`, so its `SBC #$01` takes 2 with the carry clear. Right,
 * `$D9EE`-`$DA02` (he walks on the screen only: `$15` ≠ $E6? `INC $15`, x + 1): `$15` < $E5? `$15` + 2,
 * x + 2. (Its end, `$D996`-`$D9B5`, where he walks to the screen's left edge, stays 1 px.)
 */
const L4_LEFT = asm(0xd9b6, 0xd9cc, [
  0xa5, 0x77, 0x38, 0xe9, 0x02, 0x85, 0x77, [0xb0, 'hi:', 'rel'], 0xc6, 0x84, 'hi:',
  0xa5, 0x15, 0xc9, 0x75, [0x90, 0xd9cd, 'rel'], 0xe9, 0x02, 0x85, 0x15, 0x60,
]);
const L4_RIGHT = asm(0xd9ee, 0xda03, [
  0xa5, 0x15, 0xc9, 0xe5, [0xb0, 0xda0b, 'rel'], 0x69, 0x02, 0x85, 0x15,
  0xa5, 0x77, 0x69, 0x02, 0x8d, 0x77, 0x00, [0x90, 'hi:', 'rel'], 0xe6, 0x84, 'hi:',
]);
/**
 * Level 5 (`$D60D`, the last building: the camera both ways). Right, `$D69E`-`$D6B3`, is level 1's
 * (its camera `$D6B4` the same, so the same bytes). Left, `$D61F`-`$D658` (was: `$15` 0? stop; on the
 * first page left of x $74, or `$15` ≥ $74, `DEC $15`, else camera - 1; x - 1): the same choice, by 2.
 */
const L5_LEFT = asm(0xd61f, 0xd659, [
  0xa5, 0x15, 0xc9, 0x02, [0x90, 0xd661, 'rel'], // LDA $15 / CMP #2 / BCC (RTS)
  0xa6, 0x84, [0xd0, 'far:', 'rel'], 0xa6, 0x77, 0xe0, 0x74, [0x90, 'screen:', 'rel'],
  'far:', 0xc9, 0x74, [0xb0, 'screen:', 'rel'],
  0xa5, 0x12, 0x38, 0xe9, 0x02, 0x85, 0x12, 0xa5, 0x14, 0xe9, 0x00, 0x29, 0x01, 0x85, 0x14, [0x4c, 'x:', 'abs'],
  'screen:', 0x38, 0xe9, 0x02, 0x85, 0x15,
  'x:', 0xa5, 0x77, 0x38, 0xe9, 0x02, 0x85, 0x77, [0xb0, 0xd659, 'rel'], 0xc6, 0x84,
]);
SETS.walk2 = {
  codes: [
    ...rewrite(0xd5e7, RIGHT2),
    ...rewrite(0xd589, LEFT2),
    ...rewrite(0xd9b6, L4_LEFT),
    ...rewrite(0xd9ee, L4_RIGHT),
    ...rewrite(0xd69e, RIGHT2),
    ...rewrite(0xd61f, L5_LEFT),
  ],
};
/** The same, on levels 1-3 only (the street, the factory, the flight): 33 codes. */
SETS.walk2short = { codes: [...rewrite(0xd5e7, RIGHT2), ...rewrite(0xd589, LEFT2)] };
// A higher jump: its first speed up, `LDA #$FB / STA $0368` at `$D4F3` (`$91` += `$0368` a frame,
// `$0368` one nearer `$035B` every `$038F` = 4 frames): 65 px; #$FA 90, #$F9 119, #$F8 152.
for (const [name, v] of [
  ['jumpHigh', 0xfa],
  ['jumpHigher', 0xf9],
  ['jumpHighest', 0xf8],
] as const)
  SETS[name] = { codes: [P(0xd4f4, v, 0xfb)] };
/**
 * A jump in the air: each new press of A jumps again, on the ground or off it. The jump is `$D4EE`
 * (on the ground, A held: `$D4E8`); in the air the hero's code goes to `$D514` (fire, Start, Select)
 * and never there. Start's own test at `$D52C` is the game's only new press (`$00` the pad now, `$02`
 * the last frame's, `$D24B`): it becomes A's — `$02` already has A? on; `$00` has it? `$02` = `$00`
 * (so the pass through `$D514` after the jump finds it held) and `JMP $D4EE`. Start no longer pauses.
 */
SETS.airJump = {
  codes: rewrite(
    0xd52c,
    asm(0xd52c, 0xd539, [
      0xa5, 0x02, [0x30, 0xd53a, 'rel'], // LDA $02 / BMI $D53A
      0xa5, 0x00, [0x10, 0xd53a, 'rel'], // LDA $00 / BPL $D53A
      0x85, 0x02, [0x4c, 0xd4ee, 'abs'], // STA $02 / JMP $D4EE
    ]),
  ),
};
/**
 * A double jump: one more jump in the air, on a new press of A, Start still pausing. Unbounded jumps
 * (airJump) take him over the screen's top, where `$91` (no high byte) comes round to 255 and he is
 * lost (`$3D` 1), so this one is once a jump: bit 7 of `$17` (bit 0 in the air, bit 1 down; over the
 * FCEUX run `$17` is only 0, 1, 2, src/experiments/cell-values.ts) marks it, and the landings, which
 * store `$17` whole (`$D383`, `$D3B6`, `$D445`), clear it. `$D52C` becomes `JMP $FCE0`, into the fixed
 * bank's empty bytes (550 zeros from `$FCDA`, never read over the run: addr-reads.ts): Start's test
 * as before, then: in the air and no second jump yet; not the jump's own first frames (`$0368` still
 * its first speed — the byte at `$D4F4`, so with the higher jumps too); `$91` ≥ 72, so its 65 px stay
 * on the screen (from the park's ledge, 92 px up, two jumps would not); `$02` without A and `$00`
 * with it → bit 7 on, `JMP $D4EE`; else `JMP $D53A`. Not with the higher jumps: two of them leave
 * the screen from the ground.
 */
export const DOUBLE_JUMP = 0xfce0;
const DJ = asm(DOUBLE_JUMP, DOUBLE_JUMP + 56, [
  0xa5, 0x00, 0x29, 0x10, [0xf0, 'air', 'rel'], 0x25, 0x02, [0xd0, 'air', 'rel'], 0xa9, 0x01, 0x85, 0x33,
  'air:', 0xa5, 0x17, 0x29, 0x81, 0xc9, 0x01, [0xd0, 'done', 'rel'],
  0xad, 0x68, 0x03, [0xcd, 0xd4f4, 'abs'], [0xf0, 'done', 'rel'],
  0xa5, 0x91, 0xc9, 0x48, [0x90, 'done', 'rel'], // LDA $91 / CMP #72 / BCC: 65 px up must stay on the screen

  0xa5, 0x02, [0x30, 'done', 'rel'], 0xa5, 0x00, [0x10, 'done', 'rel'],
  0xa5, 0x17, 0x09, 0x80, 0x85, 0x17, [0x4c, 0xd4ee, 'abs'],
  'done:', [0x4c, 0xd53a, 'abs'],
]);
if (DJ.includes(0xea)) throw new Error('the double jump is shorter than its room');
SETS.doubleJump = { codes: [...rewrite(0xd52c, [0x4c, DOUBLE_JUMP & 255, DOUBLE_JUMP >> 8]), ...rewrite(DOUBLE_JUMP, DJ)] };
// Start on level n: the title's new game `LDA #$00 / STA $06A5 / STA $03 / STA $06CA` at `$8592`
// (bank 5); the level's start takes `$03` from `$06CA` (`$C0A4`). The #$00 at `$8593` is read in
// banks 0, 2 and 6 as well (addr-reads.ts), so `STA $03` at `$8597` -> `LDA #n-1` (`$8597`/`$8598`
// are bank 10's alone), and `STA $06CA` stores it.
for (let n = 2; n <= 5; n++)
  SETS[`level${n}`] = {
    codes: n === 4 ? [P(0x8597, 0xa9, 0x85)] : [P(0x8597, 0xa9, 0x85), P(0x8598, n - 1, 0x03)],
  };
