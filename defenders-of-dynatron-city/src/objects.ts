/**
 * The things in each area (STATUS §5) → out/levels/objects.json:
 *   { areas: { <area $80>: [{ id, x, y, how, frame?, slot?, group? }] }, kinds: { <id>: { name, group,
 *   note, count, picture, w, h, ox, oy } }, spawner: {…} }
 * id 'k' + the kind in hex (src/kind-names.ts); x, y the slot's anchor on the area's picture (x
 * `$0640:$0620`, y `$0660` + `$06A0`, where the drawer puts the thing's feet: no vertical scroll, the
 * field from line 0); the picture's top left is (x + ox, y + oy) (src/objects-table.ts). Keyed by
 * area: the page finds the level (or the city's piece) that shows the area.
 *
 * Three sources, `how`:
 *   - 'list': the placed monsters' list in PRG bank 8 (`placedList`), the only spawn list the game
 *     has: 40 entries, read by `$98C2` when a sewer or a Proto Cola Factory room (areas $10-$12) is entered (called from `$9AD5`).
 *     Eight tables of one byte per entry at `$993B` (the slot; `$FF` ends), `$9964` (the area),
 *     `$998C` (the kind), `$99B4` (the animation `$06C0`), `$99D8` (x high, stored EOR 1), `$9A00` (x
 *     low), `$9A28` (`$06A0`; `$0660` = 0) and `$9A50` (the group's bit: in `$8D`, bit 7 set = in
 *     `$8E`). An entry is skipped once its group's bit is set (`$9724`: the area cleared of
 *     monsters, "THIS SEWER IS CLEAR"); `$03E0` = `$9A78` + kind. Checked against the game by
 *     src/experiments/placed-check.ts (each area loaded by the game itself).
 *   - 'script': the few things a street's or a sewer's own code puts (`$C2F2`: C Street's slot 4,
 *     kind `$18`, on entering; `$9801`: the Monstermaker, kind `$18` with frame `$A3`, slot 9 of the
 *     sewer under 2nd Street, once `$07E0` bit 5 is clear).
 *   - 'run': the streets' monsters, made at random by `$9436` (bank 8) at the screen's edge (x =
 *     camera − `$40` or + `$140`, `$06A0` = `$78`), kind `$9590,Y` with Y = `$9586,[$07FA]` AND
 *     `$9B` (0 = none): no list, so the page shows where the TAS met each one (out/levels/kinds.json
 *     `made`: the first frame its slot holds the kind) — and so for the bosses and the Robosaurs
 *     (kinds in kind-names.ts `SHOWN`), but not for a listed monster, which the list shows.
 *   node --experimental-strip-types --no-warnings src/objects.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { banked } from './level.ts';
import { NAMES, SHOWN, kindId, listSet } from './kind-names.ts';

const b8 = (a: number) => banked(8, a);

export interface Placed { slot: number; area: number; kind: number; anim: number; x: number; y: number; group: number }

/** The placed monsters' list (`$98C2`, PRG bank 8 at `$8000`): one entry per table index. */
export function placedList(): Placed[] {
  const out: Placed[] = [];
  for (let i = 0; i < 0x80; i++) {
    const slot = b8(0x993b + i);
    if (slot & 0x80) break;
    out.push({
      slot,
      area: b8(0x9964 + i),
      kind: b8(0x998c + i),
      anim: b8(0x99b4 + i),
      x: ((b8(0x99d8 + i) ^ 1) << 8) | b8(0x9a00 + i),
      y: b8(0x9a28 + i),
      group: b8(0x9a50 + i),
    });
  }
  return out;
}

/**
 * The random street spawner (`$9436` → `$94E2`, bank 8), per streets cleared `$07FA` (0-9, `INC
 * $07FA` at `$94D6` when a street is clear): the kinds it can make — `$9590,Y` with Y = `$9586,[$07FA]`
 * AND `$9B` (Y = 0 makes nothing), kind `$0B` only in slot 2 (`$9552`: elsewhere kind `$02`) — and
 * the number `$968B,[$07FA]` it ORs into `$F5` (the monsters left, low nibble) on entering a street.
 */
export function streetSpawner() {
  const pick = Array.from({ length: 10 }, (_, p) => b8(0x9586 + p));
  const kindOf = Array.from({ length: 8 }, (_, y) => b8(0x9590 + y));
  return {
    kinds: pick.map((mask) => {
      const ks = new Set(Array.from({ length: 8 }, (_, y) => y & mask).filter((y) => y).map((y) => kindOf[y]));
      if (ks.has(0x0b)) ks.add(0x02);
      return [...ks].sort((a, b) => a - b);
    }),
    count: Array.from({ length: 10 }, (_, p) => b8(0x968b + p)),
  };
}

export interface Thing { id: string; x: number; y: number; how: 'list' | 'script' | 'run'; frame?: number; slot?: number; group?: string }

const hex = (n: number) => n.toString(16).padStart(2, '0');

function build() {
  const areas: Record<number, Thing[]> = {};
  const add = (area: number, t: Thing) => (areas[area] ??= []).push(t);
  for (const e of placedList()) add(e.area, { id: kindId(e.kind, listSet(e.kind)), x: e.x, y: e.y, how: 'list', slot: e.slot, group: (e.group & 0x80 ? '$8E' : '$8D') + ' bit ' + Math.log2(e.group & 0x7f) });
  // `$C2F2` (fixed bank): x not set (0 after `$CE13` clears the slot), `$0664` = $20, `$06A4` = $78.
  add(0x1e, { id: 'k18', x: 0, y: 0x20 + 0x78, how: 'script', slot: 4 });
  // `$9801` (bank 8): x $0480, `$0669` = 0, `$06A9` = $30, frame `$06E9` = $A3.
  add(0x0a, { id: 'k18', x: 0x480, y: 0x30, how: 'script', slot: 9 });
  const table = existsSync('out/levels/kinds.json') ? JSON.parse(readFileSync('out/levels/kinds.json', 'utf8')) : { kinds: [], made: [] };
  for (const m of table.made as { kind: number; id: string; slot: number; area: number; frame: number; x: number; y: number }[])
    // A listed monster the run meets is the list's: shown once, from the list.
    if (SHOWN.has(m.kind) && m.slot > 0 && m.slot < 16 && !(areas[m.area] ?? []).some((t) => t.how === 'list' && t.id === m.id)) add(m.area, { id: m.id, x: m.x, y: m.y, how: 'run', frame: m.frame, slot: m.slot });

  const count = new Map<string, number>(), listed = new Map<string, number>();
  for (const list of Object.values(areas))
    for (const t of list) {
      count.set(t.id, (count.get(t.id) ?? 0) + 1);
      if (t.how === 'list') listed.set(t.id, (listed.get(t.id) ?? 0) + 1);
    }
  const pictured = (table.kinds as { id: string }[]).map((k) => k.id);
  const kinds: Record<string, unknown> = {};
  for (const id of [...new Set([...count.keys(), ...pictured, ...Object.keys(NAMES)])].sort()) {
    const [name, group, note] = NAMES[id] ?? [`kind $${id.slice(1)}`, 'enemy'];
    const pic = (table.kinds as { id: string; picture: string | null; w: number; h: number; ox: number; oy: number; areas: number[]; area: number; from: string }[]).find((p) => p.id === id);
    kinds[id] = { name, group, note, count: count.get(id) ?? 0, listed: listed.get(id) ?? 0, picture: pic?.picture ?? null, w: pic?.w, h: pic?.h, ox: pic?.ox ?? -8, oy: pic?.oy ?? -16, runAreas: (pic as { from?: string } | undefined)?.from === 'forced' ? [(pic as unknown as { area: number }).area] : pic?.areas ?? [], from: (pic as { from?: string } | undefined)?.from ?? null };
  }
  return { areas, kinds, spawner: streetSpawner() };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = build();
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/objects.json', JSON.stringify(out) + '\n');
  const n = (how: string) => Object.values(out.areas).flat().filter((t) => t.how === how).length;
  console.log(`${n('list')} from the list, ${n('script')} from scripts, ${n('run')} met by the run, in ${Object.keys(out.areas).length} areas; ${Object.keys(out.kinds).length} kinds → out/levels/objects.json`);
}
