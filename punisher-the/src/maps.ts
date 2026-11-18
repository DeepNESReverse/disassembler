/**
 * The maps the page shows (its levels), in the game's order (STATUS §6): each mission's stages, the
 * side rooms behind their doors, and the boss room.
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/maps.json
 */
import { writeFileSync } from 'node:fs';
import { room, roomTileAt, stage, tileAt, type Room, type Stage } from './level.ts';
import { PLAYED } from './stages.ts';

/**
 * The missions' names as the card before each stage writes them (`$8D8F`: the strings at
 * `$8DC8 + room` lo, `$8DCE + room` hi, bank 14; the room `$0309`), and the stage `$030A` + 1.
 */
export const NAMES = ['Kingpin', 'Kliegg', 'Assassin', 'Hitman', 'Jigsaw', 'Sijo'];

/** The boss rooms the run plays: the room `$0309`, the mission (in the run's order), the frames. */
export const BOSSES = [
  { mission: 1, room: 4, from: 32633, to: 40230 },
  { mission: 2, room: 1, from: 74073, to: 83970 },
  { mission: 3, room: 5, from: 117313, to: 148230 },
  { mission: 4, room: 2, from: 180753, to: 188760 },
  { mission: 5, room: 3, from: 223652, to: 242730 },
  { mission: 6, room: 0, from: 291192, to: 314600 },
];

export interface Page {
  label: string;
  src: string;
  width: number;
  /** The frames the page level is played, and where its camera is. */
  from: number;
  to: number;
  camera(ram: Uint8Array): number;
  tile(tx: number, ty: number): { tile: number; palette: number } | null;
  stage?: number;
  room?: number;
}

const nameOf = (mission: number) => NAMES[BOSSES.find((b) => b.mission === mission)!.room];
const stagePages = PLAYED.map((p) => {
  const n = PLAYED.filter((q) => q.mission === p.mission && !q.side).findIndex((q) => q === p) + 1;
  let s: Stage | null = null;
  const get = () => (s ??= stage(p.stage, p.columns));
  return {
    mission: p.mission,
    from: p.from,
    page: {
      label: p.side ? `${nameOf(p.mission)} — through the door` : `${nameOf(p.mission)} — stage ${n}`,
      src: `${p.stage}.png`,
      width: p.columns * 128,
      from: p.from,
      to: p.to,
      camera: (r: Uint8Array) => r[0xc9] | (r[0xca] << 8),
      tile: (tx: number, ty: number) => (tx < get().width / 8 ? tileAt(get(), tx, ty) : null),
      stage: p.stage,
    } as Page,
  };
});
const bossPages = BOSSES.map((b) => {
  let r: Room | null = null;
  return {
    mission: b.mission,
    from: b.from,
    page: {
      label: `${NAMES[b.room]} — the boss`,
      src: `room-${b.room}.png`,
      width: 256,
      from: b.from,
      to: b.to,
      camera: () => 0,
      tile: (tx: number, ty: number) => (tx < 32 ? roomTileAt((r ??= room(b.room)), tx, ty) : null),
      room: b.room,
    } as Page,
  };
});
/** The page's levels, 1-based in the page: the run's order (a side room after its stage). */
export const PAGES: Page[] = [...stagePages, ...bossPages]
  .sort((p, q) => p.mission - q.mission || +(p.page.room !== undefined) - +(q.page.room !== undefined) || p.from - q.from)
  .map((p) => p.page);

/** The page level (1-based) a frame of the run is on, or 0: by the stage `$0120` (a side room's
 *  frames lie inside its stage's) or the boss room's frames. */
export function pageAt(f: number, ram: Uint8Array): number {
  const st = ram[0x120];
  let i = PAGES.findIndex((p) => p.stage === st && f >= p.from && f <= p.to);
  if (i < 0) i = PAGES.findIndex((p) => p.room !== undefined && f >= p.from && f <= p.to);
  return i + 1;
}

export const tileOnPage = (page: number, tx: number, ty: number) => PAGES[page - 1].tile(tx, ty);

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = PAGES.map((p, i) => ({ n: i + 1, label: p.label, src: p.src, w: p.width, h: 192, pieces: [{ x: 0, y: 0, w: p.width, h: 192 }] }));
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
  for (const l of levels) console.log(`${l.n} ${l.src} ${l.label}: ${l.w} × ${l.h}`);
}
