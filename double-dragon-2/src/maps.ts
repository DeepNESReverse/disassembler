/**
 * The maps the page shows (its levels): one a mission, in the game's order (STATUS §2), its areas laid
 * left to right, each drawn whole from the cartridge (render.ts) and cut to the box the run shows of it
 * (seen.ts → out/levels/seen.json):
 *   node --experimental-strip-types --no-warnings src/maps.ts   → out/levels/<n>.png, maps.json
 *
 * Two event pages are drawn as the player sees them (level.ts EVENT_PAGE): area 5's tank in place of
 * the last page of its upper row (the camera stops there and the fight is fought on it), and area 1's
 * chopper over the sky above the roof where it hovers (its tiles that are not blank).
 * Area 13 is the first page of area 14's list (both start at `$C994`): mission 9 is one map.
 * A tile the run never shows is left clear: the lists hold filler pages the camera never reaches.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { Run } from './run.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { CHR, areaMap, pageChr, type AreaMap } from './level.ts';
import { LOOK, drawArea } from './render.ts';
import type { Seen } from './seen.ts';

export const MISSIONS: { n: number; label: string; areas: number[] }[] = [
  { n: 1, label: 'Mission 1 — the city', areas: [0] },
  { n: 2, label: 'Mission 2 — at the heliport', areas: [1] },
  { n: 3, label: 'Mission 3 — battle in the chopper', areas: [2] },
  { n: 4, label: 'Mission 4 — undersea base', areas: [3, 4] },
  { n: 5, label: 'Mission 5 — forest of death', areas: [5] },
  { n: 6, label: 'Mission 6 — mansion of terror', areas: [6] },
  { n: 7, label: 'Mission 7 — trap room', areas: [7, 8, 9, 10, 11] },
  { n: 8, label: 'Mission 8 — the double illusion', areas: [12] },
  { n: 9, label: 'Mission 9 — final confrontation', areas: [14] },
];

/** The map an area's frames are laid on (13 → 14's). */
export const mapArea = (area: number) => (area === 13 ? 14 : area);
export const missionOf = (area: number) => MISSIONS.find((m) => m.areas.includes(mapArea(area)))!;

export interface Piece {
  area: number;
  /** Where the cut lies on the mission's picture. */
  x: number;
  y: number;
  /** The cut's top-left on the area's whole map (px). */
  sx: number;
  sy: number;
  w: number;
  h: number;
  /**
   * A room entered through a door (`DOORS`): not part of the mission's picture but a picture of its
   * own (`src`), laid over the area it is entered from where the camera stood at the door, and shown
   * while the run is in it (src/play/player.js).
   */
  overlay?: boolean;
  src?: string;
}

/**
 * The rooms behind a door (by the user's word, as Terminator 2's hospital offices): mission 4's
 * escalator room (area 4) is entered through the door at the corridor's end (area 3). Billy and the
 * camera keep their places on screen through it: at the door the camera stands at x 768, y 0 of the
 * corridor with Billy at screen x 213 (frames 14 700-14 767); in the room it stands at 0, 0 and he
 * comes out of its right door at screen x 208 (frame 14 770, STATUS §6). So the room is laid where
 * the corridor's frame stood: `at` is the camera there, `inside` the room's.
 */
export const DOORS: Record<number, { from: number; at: { x: number; y: number }; inside: { x: number; y: number } }> = {
  4: { from: 3, at: { x: 768, y: 0 }, inside: { x: 0, y: 0 } },
};

const GAP = 16;

/** The pieces of each mission (from seen.json), laid left to right, tops aligned. */
export function pieces(): Map<number, Piece[]> {
  const seen: Seen[] = JSON.parse(readFileSync('out/levels/seen.json', 'utf8'));
  const out = new Map<number, Piece[]>();
  for (const ms of MISSIONS) {
    let x = 0;
    const list: Piece[] = [];
    for (const area of ms.areas) {
      const s = seen.find((v) => v.area === area)!;
      const own = seen.find((v) => v.area === 13);
      let [x0, y0, x1, y1] = s.box;
      if (area === 14 && own) x0 = Math.min(x0, own.box[0]);
      const cut = { area, sx: x0 * 8, sy: y0 * 8, w: (x1 - x0) * 8, h: (y1 - y0) * 8 };
      const door = DOORS[area];
      if (door) {
        // The frame's top-left in the corridor at the door, and the room's cut put under it so that
        // its camera (`inside`) lands there too (take-pack.ts: piece + camera − cut).
        const from = list.find((p) => p.area === door.from)!;
        const fx = from.x + door.at.x - from.sx;
        const fy = from.y + areaMap(door.from).rows * 240 - 240 - door.at.y - from.sy;
        const rows = areaMap(area).rows;
        list.push({ ...cut, x: fx - door.inside.x + cut.sx, y: fy - (rows * 240 - 240 - door.inside.y) + cut.sy, overlay: true, src: `${ms.n}-area-${area}.png` });
        continue;
      }
      list.push({ ...cut, x, y: 0 });
      x += (x1 - x0) * 8 + GAP;
    }
    out.set(ms.n, list);
  }
  return out;
}

/** The area's map as the player sees it (the event pages put in, see above). */
export function playerMap(area: number): AreaMap {
  const m = areaMap(area);
  if (area === 5) m.pages[4 + 3] = 0x1e;
  return m;
}

/**
 * Area 5's tank fight (STATUS §6): the game's camera stays at x 768 (`$D0:$D1`, but for the event's
 * own writes) and Billy at x 1 007, while the field scrolls 0 → 240 (`$0644` = `$0400` + the scroll):
 * the tank drives in, the camera does not move. On the fight's last frames (from 19 347, `$0644` =
 * `$04F0`) the screen shows the ring's columns 30-31 (sky and ground) and then the tank's columns
 * 0-29: so on the map the tank page stands 16 px right of its page, and those two columns, as the
 * ring has them then, fill the 16 px before it.
 */
export const TANK_CAMERA = 768;
export const TANK_END = 19400;
const TANK_SHIFT = 16;

function placeTank(run: Run, pic: ReturnType<typeof drawArea>) {
  run.to(TANK_END);
  const nt = run.m.ppu.snapshot().nametables;
  // The fight's own palette (the tank is brown in it, green in the forest's).
  const palette = run.m.ppu.palette.slice();
  const m = playerMap(5);
  const tank = drawArea({ ...m, pages: m.pages.map((p, i) => (i === 4 + 3 ? p : -1)) }, palette);
  const x0 = TANK_CAMERA; // the tank page's left edge on the area's map (page column 3, the upper row)
  // The page 16 px right of its place.
  for (let y = 0; y < 240; y++)
    for (let x = TANK_SHIFT; x < 256; x++) pic.pixels[y * pic.width + x0 + x] = tank.pixels[y * tank.width + x0 + x - TANK_SHIFT];
  // The ring's columns 30-31 on that frame (the tank page lies in its rows 0-29 as is), with the
  // page's CHR banks and the ring's own attributes.
  for (let ty = 0; ty < 30; ty++)
    for (let c = 30; c < 32; c++) {
      const tile = nt[ty * 32 + c];
      const attr = nt[0x3c0 + (ty >> 2) * 8 + (c >> 2)];
      const q = (attr >> ((((ty >> 1) & 1) << 2) | (((c >> 1) & 1) << 1))) & 3;
      const banks = pageChr(m, 96, ty);
      const base = banks[tile >> 6] * 0x400 + (tile & 63) * 16;
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const v = ((CHR[base + y] >> (7 - x)) & 1) | (((CHR[base + y + 8] >> (7 - x)) & 1) << 1);
          pic.pixels[(ty * 8 + y) * pic.width + x0 + (c - 30) * 8 + x] = NES_RGB[(v ? palette[q * 4 + v] : palette[0]) & 0x3f];
        }
    }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const all = pieces();
  const seen: Seen[] = JSON.parse(readFileSync('out/levels/seen.json', 'utf8'));
  const levels = [];
  const drawn = new Map<number, ReturnType<typeof drawArea>>();
  let tankPlaced = false;
  for (let area = 0; area < LOOK.length; area++) {
    // Area 5's tank where the fight leaves it, read off the ring on the fight's last frame (on the way
    // to the next area's look: the run only goes forward).
    if (!tankPlaced && drawn.has(5) && LOOK[area] > TANK_END) {
      placeTank(run, drawn.get(5)!);
      tankPlaced = true;
    }
    run.to(LOOK[area]);
    const m = playerMap(area);
    const pic = drawArea(m, run.m.ppu.palette.slice());
    if (area === 1) {
      // The chopper (event page $0A) over the sky of the roof's page: its tiles that are not blank,
      // at the columns the ring shows them (page column 1 of the upper row).
      const ev = areaMap(1);
      ev.pages[4 + 1] = 0x0a;
      const chopper = drawArea({ ...ev, pages: ev.pages.map((p, i) => (i === 5 ? p : -1)) }, run.m.ppu.palette.slice());
      for (let i = 0; i < pic.pixels.length; i++) {
        const y = Math.floor(i / pic.width);
        const x = i % pic.width;
        if (x >= 256 && x < 512 && y < 240 && chopper.pixels[i] !== chopper.pixels[0]) pic.pixels[i] = chopper.pixels[i];
      }
    }
    drawn.set(area, pic);
  }
  for (const ms of MISSIONS) {
    const list = all.get(ms.n)!;
    const base = list.filter((p) => !p.overlay);
    const w = Math.max(...base.map((p) => p.x + p.w));
    const h = Math.max(...base.map((p) => p.y + p.h));
    /** A piece's pixels into `pixels` (`pw` wide), its top-left at ox, oy. */
    const put = (p: Piece, pixels: Uint32Array, pw: number, ox: number, oy: number) => {
      const pic = drawn.get(p.area)!;
      // A tile the run never shows stays clear (the lists' filler pages, seen.ts); area 14's first page
      // is area 13's.
      const masks = [p.area, ...(p.area === 14 ? [13] : [])].map((a) => seen.find((v) => v.area === a)!.mask);
      const shown = (tx: number, ty: number) => masks.some((mk) => mk[ty]?.[tx] === '1');
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++)
          if (shown((p.sx + x) >> 3, (p.sy + y) >> 3)) pixels[(oy + y) * pw + ox + x] = pic.pixels[(p.sy + y) * pic.width + p.sx + x];
    };
    const pixels = new Uint32Array(w * h).fill(0x1000000);
    for (const p of base) put(p, pixels, w, p.x, p.y);
    writeFileSync(`out/levels/${ms.n}.png`, encodePng(pixels, w, h, 1));
    // A room behind a door: its own picture (the page lays it over the map at x, y).
    for (const p of list.filter((q) => q.overlay)) {
      const own = new Uint32Array(p.w * p.h).fill(0x1000000);
      put(p, own, p.w, 0, 0);
      writeFileSync(`out/levels/${p.src}`, encodePng(own, p.w, p.h, 1));
    }
    levels.push({ n: ms.n, label: ms.label, src: `${ms.n}.png`, w, h, pieces: list });
    console.log(`${ms.n} ${ms.label}: ${w} × ${h}, areas ${ms.areas.join(', ')}${list.filter((p) => p.overlay).map((p) => `; area ${p.area} behind its door at ${p.x}, ${p.y}`).join('')}`);
  }
  writeFileSync('out/levels/maps.json', JSON.stringify({ levels }, null, 1) + '\n');
}
