/**
 * Shots that hurt level 1's enemies (STATUS §18, §19). A shot that meets an object marks it,
 * `$04E8,Y` |= 1 (`$9CB8`, the shot's hit test); the hospital's and later enemies take that mark
 * themselves, but the truck stop's and the bar's (`$D1` 6 and 8) only ask `$B8CE` "was I hit?", which
 * looks at bit 6 — the T-800's fist over them (`$A5AB`) — and never at bit 0. There the game has no
 * gun to shoot with.
 *
 * So, on those areas, when an enemy asks `$B8CE` while a shot's mark is on it, the mark is taken off
 * and the routine answers as for a blow: it goes to `$B8F6` (SEC / RTS) with A = 0, the plain blow's
 * value. A plain enemy has its health (`$04E7,X`) put to 0 first, so the blow is its last: it reels
 * and dies (its state 1 handler `$9B30` sends it to state 8 on 0) — one shot, as the later levels'
 * enemies die (by the user's word).
 *
 * The bar's boss (`$0547` $24, health 6) asks `$B8CE` from its own handler, `JSR $B8CE` at `$E19A`,
 * and then `$DE66` with $16: is the T-800 within 22 px across (a fist's reach)? A shot from further
 * fails there. With fists, a first blow stuns it (state 7) and the next, while it is stunned, takes a
 * point of health (`$E1BD`-`$E1C6`); but a stunned boss with the T-800 out of reach is up again the
 * next frame (state 4), so shots from afar would only ever stun it. For it, then, the hook does not
 * return: it drops `$B8CE`'s return address and goes on at `$E1BD`, the blow on the stunned boss —
 * a point of health a shot, knocked back (state 5), dying (state 6) below 0 — unless it is being
 * knocked back or dying already (states 5, 6), when the boss takes no blow either (`$E1AF`-`$E1B5`)
 * and the shot is spent (STATUS §20).
 *
 * The biker on a motorbike (`$0547` $0A, handler `$B96E`) never asks anything of the kind: it cannot
 * be killed in the game (STATUS §23). By the user's wish it dies of a shot here: when its handler
 * starts with a shot's mark on it while it rides (`$05A7` bit 7; waiting off the screen it is out of
 * reach), the mark is taken off and it dies as the game's own enemies die (`$B92F`-`$B945`, STATUS
 * §24): its picture kept (`$04A7/8` → `$0567/8`), 48 frames (`$05A7` = $30) as the dying kind `$08`,
 * which blinks it out and frees the slot.
 *
 *   shotsHurt(machine) — installs it (the machine's exec hook, any earlier hook still called).
 */
import type { Machine } from './machine.ts';

const ASK = 0x38ce; // PRG offset of $B8CE in bank 1 at $A000
const AREAS = new Set([6, 8]); // the truck stop and the bar ($D1)
/** Level 1's boss: the bar's ($0547 $24, src/experiments/enemy-kinds.ts). */
const BOSSES = new Set([0x24]);
/** Where `$B8CE` returns to in the bar's boss's handler (`JSR $B8CE` at `$E19A`), and its blow on it stunned. */
const BOSS_ASKS = 0xe19d, BOSS_HIT = 0xe1bd;
/** The biker on a motorbike's handler (bank 1 at $A000), and the kind a dying enemy becomes. */
const BIKER = 0xb96e, BIKER_PRG = 0x396e, DYING = 0x08;

export function shotsHurt(m: Machine, onHit?: (slot: number, boss: boolean) => void) {
  const before = m.hooks.exec;
  m.hooks.exec = (pc) => {
    before?.(pc);
    if (pc === BIKER && m.prgOffset(pc) === BIKER_PRG && AREAS.has(m.ram[0xd1])) {
      const x = m.cpu.x;
      if (!(m.ram[0x4e8 + x] & 1) || !(m.ram[0x5a7 + x] & 0x80)) return;
      m.ram[0x4e8 + x] &= ~1;
      m.ram[0x567 + x] = m.ram[0x4a7 + x];
      m.ram[0x568 + x] = m.ram[0x4a8 + x];
      m.ram[0x5a7 + x] = 0x30;
      m.ram[0x547 + x] = DYING;
      m.cpu.pc = 0xb945; // RTS
      onHit?.(x, false);
      return;
    }
    if (pc !== 0xb8ce || m.prgOffset(pc) !== ASK || !AREAS.has(m.ram[0xd1])) return;
    const x = m.cpu.x;
    if (!(m.ram[0x4e8 + x] & 1)) return;
    m.ram[0x4e8 + x] &= ~1;
    const boss = BOSSES.has(m.ram[0x547 + x]);
    const s = m.cpu.s;
    const back = ((m.ram[0x100 + ((s + 2) & 0xff)] << 8) | m.ram[0x100 + ((s + 1) & 0xff)]) + 1;
    if (boss && back === BOSS_ASKS) {
      const state = m.ram[0x5a8 + x] & 0x7f;
      if (state === 5 || state === 6) {
        m.cpu.pc = 0xb8f8; // CLC / RTS: no blow
        return;
      }
      m.cpu.s = (s + 2) & 0xff;
      m.cpu.pc = BOSS_HIT;
    } else {
      if (!boss) m.ram[0x4e7 + x] = 0;
      m.cpu.a = 0;
      m.cpu.pc = 0xb8f6;
    }
    onHit?.(x, boss);
  };
}
