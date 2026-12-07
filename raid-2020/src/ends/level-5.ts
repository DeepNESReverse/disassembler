/**
 * Level 5's end (scene 5, Pitbull's hitech center, 225 columns, started at its right end, camera 1544;
 * the object records at `$BDA4`, 4 bytes a map column: kind, `$05A8`, `$05A9`, `$05AA` — `$D205-$D21B`
 * copies kind and `$05A9` to `$0600,c` / `$0700,c`; `src/experiments/end-5-records.ts 5`).
 *
 * **The end condition.** The EXIT door in columns 87-88 (map x 696-711): kind `$0F` records
 * `0F 93 86 24`, handler `$E516`. With Up held and the hero's feet row (`$05E1` >> 3) within one of
 * `$05A8 & $1F` = 19 (`$E5C9`) it writes `$0589` = `$05A9` = **`$86`** (briefing 6) and, `$05AA` = `$24`
 * being positive, demands item `$0583 + 4` = **`$0587` ≥ 2** (`$E52E-$E545`: the count is taken off);
 * with fewer it returns before the end script `$D7B7` (`$E583`), so nothing follows.
 * `src/experiments/end-5-door.ts` (from where the left walk reaches column 87, frame 1 419): `$0587` = 0
 * or 1 → `$0589` = `$86` but no scene; `$0587` = 2 → `$0500` = `$86` after 180 frames and `$0587` = 0.
 *
 * **The card and the key: item 4, `$0587`.** Items are counted by `$E8E3` (`INC $0583,X`, limit
 * `$A463,X`, 4 for item 4) when the hero touches an enemy's drop (`$DD7E-$DDAA`); a dying enemy drops
 * item n when `$A3C5,type` = `$80+n` (`$ED7A-$EDAB`). `$84` (item 4) belongs to types `$06` and `$21`
 * only. Where they lie (bank 0 records):
 * - type `$21`: scene 5's column 5 (map x 40, the map's left end), record `21 00 21 07`, high up the
 *   picture (its y `$05F1` = `$38`, feet `$58`; the floor walk keeps the hero's feet at `$90-$A7`).
 *   `$A197,$21` = `$10`: shots do not hurt it, the hero's touch does (`$DDBF` → `$DD72`).
 * - type `$06`: cave scene 8, column 22 (x 176), record `20 80 06 0C`, an ordinary enemy.
 * The game's own route: level 5's other EXIT door, columns 43-44 (`0F 93 07 00`, no item asked), leads
 * to cave scene 7; its kind-`$25` holes (Down held, `$E845`) lead to scenes 8/10/11/14 (column 54 → 8);
 * cave 8's kind-`$0C` records at columns 30-31 (`0C 00 09 00`, `$E49B` → `$E4C9` `STA $0500`) lead to
 * scene 9, level 5's map again from its left end, where the EXIT door at 87-88 is reached walking right.
 * Level 5's doors inside the map are kind `$1D` (`$E72B` → `$E629`, Up): columns 3-4 → camera 1048
 * (column 147) and back from 146-147; 51-52 and 221-222 to column `$DE`.
 *
 * **Not done by the pad.** visit.ts plays one scene: the cave route changes `$0500` to 7 and would be
 * taken for the level's end. The type-`$21` key at column 5 was chased (`end-6-pitbull.ts --level 5
 * --slot 2 --chase 4 --chase-from 1880`): the hero, on the floor, reached its x but not its height, and
 * Up there is the kind-`$1D` door (camera 0 → 1048 on frame 2 015). Not pursued further.
 *
 * **The help.** The left walk (visit.ts) covers the map to camera 0; once the camera has stood at 0 for
 * 60 frames the hero walks right (B every other frame, as the walk) to columns 87-88 (`$0508`; column 86 has no door: tried, Up held 2 500 frames there in vain), then
 * **`$0587` is poked to 2** — standing for the two pickups `$E8E3` would count (the key, type `$21`, and
 * the card, type `$06` in cave 8) — and the hero is kept on columns 87-88 with his feet `$05E1` in rows 18-20 (Up, or Down when above `$92`): the door's own code ends the
 * level with `$86`.
 */
import type { Help } from './help.ts';
import type { Run } from '../../libs/kit/src/run.ts';

const DOOR = [87, 88]; // the hero's column `$0508` on the EXIT door's records (the hero scan `$E19A` reads `$0600,$0508`)

let state = { run: undefined as Run | undefined, atZero: 0, right: false, door: -1 };

const help: Help = {
  frame(run, b) {
    if (state.run !== run) state = { run, atZero: 0, right: false, door: -1 };
    const ram = run.m.ram;
    const cam = ram[0x3e2] * 256 + ram[0x3e1];
    if (!state.right) {
      state.atZero = cam === 0 ? state.atZero + 1 : 0;
      if (state.atZero >= 60) state.right = true;
      return b;
    }
    if (state.door < 0) {
      const col = ram[0x508];
      if (col < DOOR[0] || col > DOOR[1]) return 0x80 | (run.frame % 2 ? 0x02 : 0);
      state.door = run.frame;
      ram[0x587] = 2; // the key and the card (`$E8E3` INC $0583,4), see above
    }
    // Kept on the door's columns (the camera scrolls on after he stops, so his column drifts) and his
    // feet `$05E1` in the door's rows 18-20 (`$90-$A7`): Up there (the door's test needs Up held).
    const col = ram[0x508];
    const step = col < DOOR[0] ? 0x80 : col > DOOR[1] ? 0x40 : 0;
    return step | (ram[0x5e1] < 0x92 ? 0x20 : 0x10);
  },
};
export default help;
