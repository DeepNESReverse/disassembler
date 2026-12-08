/**
 * world.json — what the NES player (~/xrom-libs/player) needs to lay Terminator 2's levels 3 and 4
 * around the game being played: flat under the picture (2D, as Alien 3), or as a 3D building whose
 * walls and floors are pieces of the cartridge's maps (the user, 2026-12-07: "дополненная реальность").
 *
 *   node --experimental-strip-types --no-warnings src/world.ts
 *
 * Facts (STATUS §5, §6, §8, §11, §13, §15, §30; trace of the TAS, 2026-12-07):
 * - `$D1` is the area: 3 hospital corridors (out/levels/2.png), 2 offices (1.png), 4 elevator shaft
 *   (3.png, black: the car is a window of CHR banks), 5 Cyberdyne corridors (4.png), 7 labs (7.png).
 * - The camera is `$C4/$C5`, `$C6/$C7`; the map is at camera + (16, 0) (the shaft: + (40, 0)).
 * - The player is `$0427/$0428` X, `$0447/$0448` Y (the feet), in the maps' coordinates.
 * - Through a door the player and the camera keep their places: an office (a lab) lies behind its
 *   corridor at the same x and y. So in 3D the rooms' plan stands behind the corridors' plan.
 * - A floor is 96 px: the feet stand on a slab (the hospital's at y 96, 208, 304, 400, 496, 592,
 *   Cyberdyne's at 96 … 576), the wall above it up to the slab of the floor above.
 * - The hospital's elevator: the doors (`$06`) at x 352 on floors 592 … 208; a ride is area 4, the
 *   player's Y in the shaft starts at the floor's feet y and rises 48 px a floor, the corridors' 96
 *   — so the shaft's s is the corridors' E - 2 (E - s) (with the elevator cheat the car goes on up,
 *   floor after floor, the same way; the top floor's feet are 96).
 *   The car is in the middle of the frame's player column (39.5 px right of X - camera - 40).
 * - Cyberdyne's elevator rides inside its corridors (area 5, `$E8` = 16: a red screen with the floor,
 *   the bombs held and left; Up / Down ride, the camera following) in the column of grey doors at
 *   x 510-545.
 * - Key cards `$0736` (one an office: the TAS's entries at 218,592 474,496 1226,400 278,304
 *   1066,208, frames 13 107 … 16 162 — the card counts up as the office opens).
 * - Bombs: out/levels/bombs.json (x, y, area); taken = gone when the player touches one (12 px).
 *   The deposit `$8E3F` at 328, 96 (corridors).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';

const here = resolve(import.meta.dirname, '..');
const L = 'out/levels/';
const bombs = JSON.parse(readFileSync(resolve(here, L, 'bombs.json'), 'utf8')).bombs as { x: number; y: number; area: number; num: number }[];

/** A plane of a scene: a piece of a map (or a colour) stood in space; see the player's scene3d.ts. */
type Plane = {
  src?: string; color?: string;
  crop?: [number, number, number, number];
  at: [number, number, number];
  size: [number, number];
  face: 'wall' | 'floor' | 'side';
  group?: string;
  shade?: number;
  /** A plane placed by its own CSS matrix3d (16 numbers) in the scene's coordinates, not by face/at. */
  matrix?: number[];
};

/** An 8-bit RGB or RGBA PNG (out/levels' pictures), not interlaced: its pixels as RGB. */
function readPng(path: string): { w: number; h: number; rgb: Uint8Array } {
  const b = readFileSync(path);
  let p = 8, w = 0, h = 0, type = 0;
  const idat: Buffer[] = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), kind = b.toString('latin1', p + 4, p + 8), data = b.subarray(p + 8, p + 8 + len);
    if (kind === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); type = data[9]; if (data[8] !== 8 || data[12]) throw new Error(`${path}: not 8-bit plain`); }
    if (kind === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const n = type === 6 ? 4 : type === 2 ? 3 : 0;
  if (!n) throw new Error(`${path}: colour type ${type}`);
  const raw = inflateSync(Buffer.concat(idat)), stride = w * n, img = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= n ? img[y * stride + x - n] : 0, up = y ? img[(y - 1) * stride + x] : 0, c = x >= n && y ? img[(y - 1) * stride + x - n] : 0;
      const pa = Math.abs(up - c), pb = Math.abs(a - c), pc = Math.abs(a + up - 2 * c);
      const pred = f === 1 ? a : f === 2 ? up : f === 3 ? (a + up) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? up : c) : 0;
      img[y * stride + x] = (row[x] + pred) & 255;
    }
  }
  const rgb = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i++) rgb.set(img.subarray(i * n, i * n + 3), i * 3);
  return { w, h, rgb };
}

/**
 * The walls between rooms on a rooms' plan, floor by floor: the columns that run from the floor to
 * the ceiling — they differ, on nearly every row of the floor's wall, from that row's commonest colour
 * (the bare wall and its trims), where a door, a window or furniture covers only some rows. A run of
 * such columns `width` wide is a wall (the offices' dark pillars are 6 px, the labs' light walls 12; a
 * pair of 4 px is a door's frame, 9 px a lab's lamp). Its middle's x; and the floor's barest 24 px of
 * wall (the fewest pixels off the rows' colours, away from `skip`), the picture a wall between rooms gets.
 */
function roomWalls(path: string, floors: [number, number][], width: [number, number], skip: [number, number]): { xs: number[]; bare: number }[] {
  const { w, rgb } = readPng(resolve(here, path));
  const at = (x: number, y: number) => (rgb[(y * w + x) * 3] << 16) | (rgb[(y * w + x) * 3 + 1] << 8) | rgb[(y * w + x) * 3 + 2];
  return floors.map(([top, feet]) => {
    const rows: number[] = [];
    for (let y = top + 2; y < feet - 2; y++) rows.push(y);
    const mode = rows.map((y) => {
      const n = new Map<number, number>();
      for (let x = 0; x < w; x++) n.set(at(x, y), (n.get(at(x, y)) ?? 0) + 1);
      return [...n].sort((a, b) => b[1] - a[1])[0][0];
    });
    const off = Array.from({ length: w }, (_, x) => rows.filter((y, i) => at(x, y) !== mode[i]).length);
    const wall = (x: number) => off[x] >= rows.length * 0.85;
    let bare = 16, least = Infinity;
    for (let x = 16; x + 24 < w - 16; x++) {
      if (x + 24 > skip[0] - 8 && x < skip[1] + 8) continue;
      let n = 0;
      for (let k = 0; k < 24; k++) n += off[x + k];
      if (n < least) { least = n; bare = x; }
    }
    const xs: number[] = [];
    for (let x = 0; x < w; ) {
      if (!wall(x)) { x++; continue; }
      const s = x;
      while (x < w && wall(x)) x++;
      if (x - s >= width[0] && x - s <= width[1]) xs.push(Math.round((s + x) / 2));
    }
    return { xs, bare };
  });
}

/** A building: floors [top of the wall, feet], a corridor plan in front, a rooms plan behind, a shaft. */
function building(o: {
  corridor: string; rooms: string; w: number; h: number;
  floors: [number, number][];
  shaft: [number, number];
  room: number; front: number;
  /** How wide a wall between two rooms is on the rooms' plan (roomWalls). */
  walls: [number, number];
}): Plane[] {
  const planes: Plane[] = [];
  const { corridor, rooms, w, floors, room: R, front: C } = o;
  const [s0, s1] = o.shaft;
  const slabOf = (i: number) => (i + 1 < floors.length ? floors[i + 1][0] - floors[i][1] : o.h - floors[i][1]);
  const between = roomWalls(rooms, floors, o.walls, o.shaft);
  floors.forEach(([top, feet], i) => {
    const hgt = feet - top;
    const slab = slabOf(i);
    // The corridor's wall, cut where the shaft stands behind it (that piece fades on a ride).
    for (const [a, b, group] of [[0, s0, 'corridor'], [s0, s1, 'shaftFront'], [s1, w, 'corridor']] as const)
      planes.push({ src: corridor, crop: [a, top, b - a, hgt], at: [a, top, 0], size: [b - a, hgt], face: 'wall', group });
    // The rooms' back wall, without the shaft's column.
    for (const [a, b] of [[0, s0], [s1, w]])
      planes.push({ src: rooms, crop: [a, top, b - a, hgt], at: [a, top, -R], size: [b - a, hgt], face: 'wall', group: 'rooms', shade: 0.85 });
    // The floor: the slab's rows under the feet, laid flat — in front of the wall (the corridor) and
    // behind it (the rooms, cut at the shaft) — and its front edge standing.
    planes.push({ src: corridor, crop: [0, feet, w, slab], at: [0, feet, C], size: [w, C], face: 'floor', group: 'floor' });
    for (const [a, b] of [[0, s0], [s1, w]])
      planes.push({ src: rooms, crop: [a, feet, b - a, slab], at: [a, feet, 0], size: [b - a, R], face: 'floor', group: 'floor', shade: 0.8 });
    planes.push({ src: corridor, crop: [0, feet, w, slab], at: [0, feet, C], size: [w, slab], face: 'wall', group: 'floor' });
    // The rooms' ends at the shaft: the wall beside the shaft's column, turned to run back (gone
    // while the player is in a room: the game's room goes on behind the shaft, and they would cut it).
    for (const x of [s0, s1])
      planes.push({ src: rooms, crop: [x === s0 ? s0 - 24 : s1, top, 24, hgt], at: [x, top, 0], size: [R, hgt], face: 'side', group: 'shaftSide', shade: 0.6 });
    // The walls between the rooms (the user: "внутри должны быть перегородки"), and the building's two
    // ends: each turned to run back from the corridors' wall, its picture the floor's barest piece of
    // the rooms' wall (its trims and baseboard, no window or furniture stretched over it). Not in the
    // shaft's column nor at the plan's edges, where the ends stand.
    const { xs, bare } = between[i];
    for (const x of [0, ...xs.filter((x) => x > 16 && x < w - 16 && (x < s0 - 10 || x > s1 + 10)), w])
      planes.push({ src: rooms, crop: [bare, top, 24, hgt], at: [x, top, 0], size: [R, hgt], face: 'side', group: 'partition', shade: 0.6 });
  });
  // The shaft: dark at the back, the floors' slabs crossing it as beams.
  const top = floors[0][0], bottom = o.h;
  planes.push({ color: '#06080c', at: [s0, top, -R], size: [s1 - s0, bottom - top], face: 'wall', group: 'shaft' });
  floors.forEach(([, feet], i) => {
    planes.push({ src: corridor, crop: [s0, feet, s1 - s0, slabOf(i)], at: [s0, feet, -R + 1], size: [s1 - s0, slabOf(i)], face: 'wall', group: 'shaft', shade: 0.5 });
  });
  return planes;
}

const ROOM = 128, FRONT = 64;

/**
 * The elevator's key card (the user: light the door the card is behind, not the TAS's). Found on the
 * live game (src/experiments: the card is object `$2D`, made as the player goes into any office by
 * `$FC87`, fixed bank): with `$0736` cards held (0-4, the floor the next is on, from the bottom) its x is
 * the word at `$FCC7 + 8 × $0736 + $072F` and its y `$FCEF/$FCF4 + $0736`; `$072F` (0, 2, 4, 6) is drawn
 * at random (`$FC7E`: the RNG `& 3`, × 2) at the elevator — so a floor's card is in one of four offices,
 * a new draw each game (the TAS's 0, 0, 6, 0, 4: the offices behind doors 224, 480, 1232, 272, 1072;
 * a game started by the hospital cheat had 2 on the first floor: x 656, behind door 544). Per place: the door of the
 * office it lies in (between the offices' walls, roomWalls) and the card itself in the office, each
 * shown while `$0736` and `$072F` say it is that one.
 */
function cardMarks() {
  const xs = [[400, 656, 896, 1321], [640, 832, 1236, 1477], [456, 880, 1146, 1304], [232, 664, 924, 1428], [32, 970, 1032, 1328]];
  const ys = [560, 480, 392, 296, 200];
  const feet = [592, 496, 400, 304, 208];
  // The offices' doors (objects `$03` of area 2, src/objects.ts), by the floor's feet.
  const doors: Record<number, number[]> = { 592: [16, 224, 544, 752, 976, 1248, 1440], 496: [16, 240, 480, 752, 928, 1120, 1328], 400: [16, 272, 528, 752, 992, 1232, 1424], 304: [144, 272, 480, 736, 992, 1200, 1344], 208: [112, 224, 448, 752, 1072, 1296] };
  const floors: [number, number][] = [[12, 96], [112, 208], [220, 304], [316, 400], [412, 496], [508, 592]];
  const walls = roomWalls(L + '1.png', floors, [5, 8], [330, 406]);
  const marks: object[] = [];
  xs.forEach((row, f) => row.forEach((x, k) => {
    const fi = floors.findIndex(([, ft]) => ft === feet[f]);
    // The shaft is no wall here: the game's office goes on behind it.
    const cuts = [0, ...walls[fi].xs, 1536].sort((a, b) => a - b);
    const l = Math.max(...cuts.filter((c) => c <= x)), r = Math.min(...cuts.filter((c) => c > x));
    const inside = doors[feet[f]].filter((d) => d >= l - 8 && d < r);
    const door = (inside.length ? inside : doors[feet[f]]).reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
    const when = [{ address: '$0736', value: f }, { address: '$072F', value: 2 * k }];
    marks.push(
      { kind: 'card', x: door - 6, y: feet[f] - 48, w: 36, h: 48, z: 0, label: 'card', title: `The elevator's key card is in the office behind this door (floor ${f + 1})`, when },
      // The card where the game draws it: its sprite's top left is (x − 6, y − 15) in the camera's
      // pixels (OAM, frames 13 180 and 13 760), and the offices' map lies 14-16 px right of the camera
      // (the level's shift): at x − 8 the mark stood a card's width left of the game's own card.
      { kind: 'card', x: x + 8, y: ys[f] - 15, w: 16, h: 16, z: -ROOM, image: L + 'kinds/2d.png', title: `The elevator's key card (floor ${f + 1})`, when },
    );
  }));
  return marks;
}
const hospital = {
  name: 'The hospital in 3D',
  size: [1536, 608],
  images: { [L + '2.png']: [1536, 608], [L + '1.png']: [1536, 608] },
  planes: building({
    corridor: L + '2.png', rooms: L + '1.png', w: 1536, h: 608,
    floors: [[12, 96], [112, 208], [220, 304], [316, 400], [412, 496], [508, 592]],
    shaft: [330, 406], room: ROOM, front: FRONT, walls: [5, 8],
  }),
  /** Where the picture stands, by the area (`$D1`): its z, the planes faded in front of it. */
  places: {
    // At a door (`$E8` = 14) the game shows the place in red with the mission's text: kept in 3D.
    '3': [{ when: { address: '$00E8', value: 14 }, z: 0 }, { z: 0 }],
    '2': [14, -1].map((v) => ({ ...(v > 0 ? { when: { address: '$00E8', value: v } } : {}), z: -ROOM, fade: ['corridor', 'shaftFront'], clip: ['shaftSide', 'partition'] })),
    '4': {
      z: -ROOM / 2, fade: ['shaftFront'], dim: ['corridor'], clear: true, top: 32,
      ride: { x: 368, scale: 2, range: [96, 592] },
    },
  },
  marks: [
    ...[591, 495, 399, 303, 207].map((y, i) => ({ kind: 'lift', x: 346, y: y - 46, w: 44, h: 46, z: 0, title: `Elevator, floor ${6 - i}` })),
    ...cardMarks(),
    { kind: 'exit', x: 1470, y: 44, w: 50, h: 52, z: 0, label: 'exit', title: 'The way out: Sarah, the end of the level' },
  ],
  view: { rx: -8, ry: -22 },
  // The still views of the 3D chapter (the first is the one it opens on): `at` the point looked at.
  views: { overview: { rx: -16, ry: -32, zoom: 0.42, at: [768, 304, -64] }, offices: { rx: -6, ry: -62, zoom: 0.7, at: [300, 450, -64] } },
};

const cyberdyne = {
  name: 'Cyberdyne in 3D',
  size: [1536, 592],
  images: { [L + '4.png']: [1536, 592], [L + '7.png']: [1536, 592] },
  planes: building({
    corridor: L + '4.png', rooms: L + '7.png', w: 1536, h: 592,
    floors: [[16, 96], [112, 192], [208, 288], [304, 384], [400, 480], [496, 576]],
    shaft: [498, 562], room: ROOM, front: FRONT, walls: [10, 14],
  }),
  places: {
    // In the elevator the game shows the corridors themselves in red, the camera riding up and down
    // the column: the picture stays on the corridors' wall, shown whatever the 2D check says.
    // At a lab's door (`$E8` = 14) the game shows the same red corridors with the mission's text.
    '5': [{ when: { address: '$00E8', value: 16 }, z: 0 }, { when: { address: '$00E8', value: 14 }, z: 0 }, { z: 0 }],
    '7': { z: -ROOM, fade: ['corridor', 'shaftFront'], clip: ['shaftSide', 'partition'] },
  },
  marks: [
    ...bombs.map((b) => ({
      kind: 'bomb', x: b.x - 6, y: b.y - 18, w: 20, h: 20, z: b.area === 7 ? -ROOM : 0, label: String(b.num),
      title: `Bomb ${b.num} (${b.area === 7 ? 'in a lab' : 'in the corridor'}; the TAS takes it ${b.num}th)`,
      touch: 14, image: L + 'bomb.png',
    })),
    { kind: 'deposit', x: 316, y: 52, w: 40, h: 44, z: 0, label: 'deposit', title: 'The deposit: bring the bombs here' },
    { kind: 'exit', x: 30, y: 528, w: 48, h: 48, z: 0, label: 'exit', title: 'The way out once the bombs are set' },
  ],
  view: { rx: -8, ry: -22 },
  views: { overview: { rx: -16, ry: -32, zoom: 0.42, at: [768, 296, -64] }, labs: { rx: -6, ry: -62, zoom: 0.7, at: [400, 440, -64] } },
};

/**
 * Level 2, the flood channel (STATUS §7): the game draws it at an angle — along the channel 2 px right
 * for 1 up, across it 2 right for 1 down, a wall's height straight up. So the corridor's map is a
 * picture of a floor, and the inverse of that drawing lays it flat: map (x, y) → floor (x/2 - y,
 * x/2 + y), along the channel the floor's x, across it its y (the scene's `ground`, z up from it).
 * Seen from 45° round and 30° down (the scene's view) the floor looks as the game drew it; turned, the
 * channel runs off into the distance behind the bike. The map (12 056 × 6 144, the band the camera saw)
 * is cut into 512 px tiles where it has anything, its black outside the band (reached from its edges)
 * clear, into out/levels/channel/. The live picture lies on the floor the same way, its black clear
 * too (what shows through is the same map). Riding: `$A6` = $A1 (the channel's tile tables loaded;
 * the mission's screens before and after have others).
 */
function channel() {
  const T = 512;
  const { w, h, rgb } = readPng(resolve(here, L, '6-corridor.png'));
  // Floor coordinates of the map: fx = x/2 − y along the channel, fy = x/2 + y across it (the
  // inverse of the game's drawing); a point `up` px of the drawing higher shows at (fx + up, fy − up).
  const mapAt = (fx: number, fy: number) => {
    const x = Math.round(fx + fy), y = Math.round((fy - fx) / 2);
    if (x < 0 || y < 0 || x >= w || y >= h) return -1;
    const i = y * w + x;
    return (rgb[i * 3] << 16) | (rgb[i * 3 + 1] << 8) | rgb[i * 3 + 2];
  };
  // The cross-section (measured across the floor: the same all along the channel): the fence stands
  // on FENCE_BASE, FENCE px high; the ground (the rail, the walkway); the trough from WALL_TOP to NEAR,
  // its far bank DEPTH rows of the drawing (its near bank faces away: never drawn). The banks slope:
  // their joints, square to the channel, lean 23 px in 56 rows unsheared — R = 2/3 across for each
  // px down; the trough is DROP = DEPTH / (1 + R) ≈ 40 px deep.
  const FENCE_BASE = 5932, FENCE = 60, WALL_TOP = 6017, DEPTH = 67, NEAR = 6174;
  const R = 2 / 3, DROP = DEPTH / (1 + R), RUN = R * DROP;
  // A px of height in the drawing is K of the scene's length (the view of 45° round, 30° down, ×√2,
  // shows a height H as 1.2247 H: the drawing's 2:1 is not an isometric's 1:1.22).
  const K = 1 / (Math.cos(Math.PI / 6) * Math.SQRT2);
  // The trough's lengths: the far wall's white panels (joints merged), 114 px of ground between two.
  const segments: [number, number][] = [];
  {
    let s: number | null = null, last = -1e9;
    for (let fx = -6400; fx <= 6200; fx++) {
      const c = mapAt(fx, WALL_TOP + 33);
      const wall = c === 0xffffff || c === 0;
      if (wall) { if (s === null || fx - last > 8) { if (s !== null && last - s > 100) segments.push([s + 33, last + 33]); s = fx; } last = fx; }
    }
    if (s !== null && last - s > 100) segments.push([s + 33, last + 33]);
  }
  // What is no longer flat: the fence's band and each trough's (its far wall, its floor, its far end).
  const cut = (fx: number, fy: number) => {
    if (fy >= FENCE_BASE - FENCE && fy < FENCE_BASE) return true;
    if (fy < WALL_TOP || fy >= NEAR) return false;
    return segments.some(([a, b]) => fx >= a - DEPTH && fx <= b);
  };
  const out = new Uint8Array(w * h);
  const stack: number[] = [];
  const black = (i: number) => rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2] === 0;
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const i = stack.pop()!;
    if (out[i] || !black(i)) continue;
    out[i] = 1;
    const x = i % w;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (i >= w) stack.push(i - w);
    if (i < w * (h - 1)) stack.push(i + w);
  }
  mkdirSync(resolve(here, L, 'channel'), { recursive: true });
  const planes: Plane[] = [];
  const images: Record<string, [number, number]> = {};
  const write = (name: string, px: number[], tw: number, th: number) => {
    const src = `${L}channel/${name}.png`;
    writeFileSync(resolve(here, src), encodePng(px, tw, th));
    images[src] = [tw, th];
    return src;
  };
  // The ground: the map's tiles, without what stands up or lies lower.
  for (let ty = 0; ty < h; ty += T)
    for (let tx = 0; tx < w; tx += T) {
      const tw = Math.min(T, w - tx), th = Math.min(T, h - ty);
      const px = new Array<number>(tw * th);
      let any = false;
      for (let y = 0; y < th; y++)
        for (let x = 0; x < tw; x++) {
          const X = tx + x, Y = ty + y, i = Y * w + X;
          const gone = out[i] || cut(X / 2 - Y, X / 2 + Y);
          px[y * tw + x] = gone ? -1 : (rgb[i * 3] << 16) | (rgb[i * 3 + 1] << 8) | rgb[i * 3 + 2];
          if (!gone) any = true;
        }
      if (!any) continue;
      planes.push({ src: write(`${tx}-${ty}`, px, tw, th), at: [tx, ty, 0], size: [tw, th], face: 'wall', group: 'ground' });
    }
  // A plane of the floor's space: its texel (s, t) at floor (P + s U + t V), U/V/P as [fx, fy, height];
  // the scene's root takes the map's pixels, so the floor's point goes back through the drawing's
  // inverse: map x = fx + fy, y = (fy − fx) / 2, z = the height.
  const toMap = ([fx, fy, z]: number[]) => [fx + fy, (fy - fx) / 2, z];
  const matrix = (P: number[], U: number[], V: number[]) => {
    const [u, v, p] = [toMap(U), toMap(V), toMap(P)];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    return [...u, 0, ...v, 0, ...n.map((c) => c / l), 0, ...p, 1].map((c) => Math.round(c * 1e4) / 1e4);
  };
  const solid = (fx0: number, len: number, th: number, texel: (s: number, t: number) => number, name: string) => {
    const px = new Array<number>(len * th);
    for (let t = 0; t < th; t++) for (let s = 0; s < len; s++) px[t * len + s] = texel(fx0 + s, t);
    return write(name, px, len, th);
  };
  const F0 = WALL_TOP + RUN, LANE = Math.round(NEAR - WALL_TOP - 2 * RUN);
  for (const [a, b] of segments) {
    for (let fx0 = a; fx0 < b; fx0 += T) {
      const len = Math.min(T, b - fx0);
      // The far bank, sloping down and in: the drawing's row t of it is t / (1 + R) px down, so its
      // point shows at (fx − t / (1 + R), WALL_TOP + t); its joints come out square.
      const bank = solid(fx0, len, DEPTH, (fx, t) => mapAt(fx - t / (1 + R), WALL_TOP + t), `wall-${fx0}`);
      planes.push({ src: bank, at: [0, 0, 0], size: [len, DEPTH], face: 'wall', group: 'trough', matrix: matrix([fx0, WALL_TOP, 0], [1, 0, 0], [0, R / (1 + R), -K / (1 + R)]) });
      // The near bank (the drawing never shows it): the far one's picture, sloping the other way.
      planes.push({ src: bank, at: [0, 0, 0], size: [len, DEPTH], face: 'wall', group: 'trough', shade: 0.7, matrix: matrix([fx0, NEAR, 0], [1, 0, 0], [0, -R / (1 + R), -K / (1 + R)]) });
      // The floor, DROP down from F0: shown at (fx − DROP, fy + DROP); its strip under the near bank
      // is not drawn, the last row drawn goes on under it.
      const floor = solid(fx0, len, LANE, (fx, t) => mapAt(fx - DROP, Math.min(F0 + t + DROP, NEAR - 1)), `floor-${fx0}`);
      planes.push({ src: floor, at: [0, 0, 0], size: [len, LANE], face: 'wall', group: 'trough', matrix: matrix([fx0, F0, -K * DROP], [1, 0, 0], [0, 1, 0]) });
    }
  }
  // The gates: a length ends at a bridge, its far end a wall with two grilles and the way through (the
  // drawing shows that face, at the far end only): its point dd px down shows at (b − dd, fy + dd),
  // clear outside the trough's cross-section at that depth (the banks'). The bridge's other face, never
  // drawn, gets the same picture; under the bridge the trough goes on, dark.
  const ENDW = NEAR - WALL_TOP, ENDH = Math.round(DROP);
  let gate = '';
  const gated: number[] = [];
  segments.forEach(([, b], k) => {
    const px: number[] = [];
    let any = 0;
    for (let dd = 0; dd < ENDH; dd++)
      for (let t = 0; t < ENDW; t++) {
        const inside = t >= R * dd - 1 && t <= ENDW - R * dd + 1;
        const c = inside ? mapAt(b - dd, WALL_TOP + t + dd) : -1;
        if (c >= 0) any++;
        px.push(c);
      }
    if (any > ENDW * ENDH * 0.5) gated.push(b);
    if (!gate && any > ENDW * ENDH * 0.5) gate = write(`gate-${k}`, px, ENDW, ENDH);
  });
  segments.forEach(([a, b], k) => {
    for (const fx of [a, b])
      planes.push(gate
        ? { src: gate, at: [0, 0, 0], size: [ENDW, ENDH], face: 'wall', group: 'trough', matrix: matrix([fx, WALL_TOP, 0], [0, 1, 0], [0, 0, -K]) }
        : { color: '#3c3e42', at: [0, 0, 0], size: [ENDW, ENDH], face: 'wall', group: 'trough', matrix: matrix([fx, WALL_TOP, 0], [0, 1, 0], [0, 0, -K]) });
    const next = segments[k + 1];
    if (!next) return;
    // Under the bridge: the floor and the banks, plain.
    const len = next[0] - b;
    planes.push({ color: '#2a2c30', at: [0, 0, 0], size: [len, LANE], face: 'wall', group: 'trough', matrix: matrix([b, F0, -K * DROP], [1, 0, 0], [0, 1, 0]) });
    for (const [fy, dir] of [[WALL_TOP, 1], [NEAR, -1]] as const)
      planes.push({ color: '#34363b', at: [0, 0, 0], size: [len, DEPTH], face: 'wall', group: 'trough', matrix: matrix([b, fy, 0], [1, 0, 0], [0, (dir * R) / (1 + R), -K / (1 + R)]) });
  });
  // The fence, upright on its base (its holes clear): its point h px up shows at (fx + h, BASE − h).
  {
    let fxMin = Infinity, fxMax = -Infinity;
    for (let fx = -6400; fx <= 6200; fx++) if (mapAt(fx, FENCE_BASE + 30) > 0) { fxMin = Math.min(fxMin, fx); fxMax = Math.max(fxMax, fx); }
    for (let fx0 = fxMin; fx0 < fxMax; fx0 += T) {
      const len = Math.min(T, fxMax - fx0);
      const src = solid(fx0, len, FENCE, (fx, r) => { const up = FENCE - r; const c = mapAt(fx + up, FENCE_BASE - up); return c <= 0 ? -1 : c; }, `fence-${fx0}`);
      planes.push({ src, at: [0, 0, 0], size: [len, FENCE], face: 'wall', group: 'fence', matrix: matrix([fx0, FENCE_BASE, K * FENCE], [1, 0, 0], [0, 0, -K]) });
    }
  }
  return {
    name: 'The flood channel in 3D',
    size: [w, h],
    images,
    ground: [0.5, 0.5, -1, 1],
    planes,
    // The live picture: its sprites only (the bike, the truck, the bikers — the road's cars and crates
    // are the map's; the energy bar above line 32 left out), laid on the trough's floor: a map point
    // DROP lower is DROP up the map.
    // The gates' leaves are sprites too (`$34`, with black ones over the way through), drawn on a
    // length's far end: there they go onto that end's wall — a drawing's point (fx, fy) of it is the
    // wall's (b, fy + fx − b) at b − fx px down, i.e. scene x = X, y = X/2 − b, z = K (X/2 − Y − b).
    // The black ones only hide the bike under the bridge: dropped (the bridge hides it here).
    places: {
      '1': {
        when: { address: '$00A6', value: 0xa1 }, z: -K * DROP, shift: [0, -DROP], sprites: true, top: 32,
        decals: gated.map((b) => ({ fx: [b - DROP - 4, b + 14], fy: [WALL_TOP - 8, NEAR + DROP + 4], map: [1, 0, 0, 0.5, 0, -b, K / 2, -K, -K * b], noBlack: true })),
      },
    },
    marks: [],
    view: { rx: -30, ry: 45, zoom: Math.SQRT2 },
    // The still views (the floor's point in the map's pixels): as the game draws it, and along the channel.
    views: { 'as the game': { rx: -30, ry: 45, zoom: 0.9, at: [1100, 5560, 0] }, chase: { rx: -14, ry: 90, zoom: 1.4, at: [1000, 5600, -30] } },
  };
}

/**
 * Level 1, the truck stop and the bar (STATUS §10, §31): the truck stop a long street (`$D1` 6,
 * out/levels/5.png), its last screen the bar's porch; up at its step (the T-800's x $09C0-$09CF) the
 * game goes into the bar (`$D1` 8, 8.png). The flat map lays the bar after the street; here the bar is
 * a room behind the door, turned 90°: its back wall stands square to the street at the door, running in
 * (−z), as large as on the flat map (74/112, its ceiling and floor on the porch's roof and floor). In the
 * bar the picture goes onto that wall, and the camera turns round 90° to face it and comes closer. The
 * camera is the scene's (`locked`): the street square to the screen, no turning it by hand.
 */
function roadhouse() {
  const DOOR = 2512, K = 74 / 112, DY = 128 - 66 * K;
  // The bar's pixel (s, t) → the scene's (DOOR, DY + K t, −K s).
  const bar = [0, 0, DOOR, 0, K, DY, -K, 0, 0];
  const m3 = (u: number[], v: number[], o: number[]) => {
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    return [...u, 0, ...v, 0, ...n.map((c) => c / l), 0, ...o, 1].map((c) => Math.round(c * 1e4) / 1e4);
  };
  const planes: Plane[] = [
    // The street: the truck stop. No road laid out before it (the user: seen level, it lay over the
    // picture's own road), nor a floor before the bar's wall.
    { src: L + '5.png', at: [0, 0, 0], size: [2560, 224], face: 'wall', group: 'street' },
    // The bar's back wall, square to the street at the door.
    { src: L + '8.png', at: [0, 0, 0], size: [768, 224], face: 'wall', group: 'bar', matrix: m3([0, 0, -K], [0, K, 0], [DOOR, DY, 0]) },
  ];
  return {
    name: 'The truck stop and the bar in 3D',
    size: [2560, 224],
    images: { [L + '5.png']: [2560, 224], [L + '8.png']: [768, 224] },
    planes,
    places: {
      '6': { z: 0 },
      // In the bar: the picture on the bar's wall, the camera round 90° to face it, closer.
      '8': { z: 0, frame: bar, turn: -90, zoom: 1 / K },
    },
    // No mark on the bar's door (the user: it is plain where to go).
    marks: [],
    // The user: in the game the truck stop is strictly level — square to the screen, no tilt, and not
    // turned by hand either (`locked`: the player's only; the scene itself may be turned elsewhere, a page
    // of the site); only the scene turns, at the bar's door.
    view: { rx: 0, ry: 0 },
    views: { overview: { rx: -12, ry: -58, zoom: 0.42, at: [2250, 120, -200] }, bar: { rx: -4, ry: -90, zoom: 0.8, at: [2512, 157, -250] } },
    locked: true,
  };
}

const world = {
  game: 'Terminator 2: Judgment Day',
  for: 'the USA cartridge',
  roms: ['dbf35d2f94d0f5f6b39621e8a29e864eeaede173'],
  source: '~/disassembler/terminator-2-judgment-day STATUS §5, §6, §11, §13, §15, §30 (made by src/world.ts)',
  level: '$00D1',
  camera: { x: '$00C4', y: '$00C6' },
  field: { x: 0, y: 0, w: 256, h: 220 },
  player: { x: ['$0427', '$0428'], y: ['$0447', '$0448'] },
  marks: {
    lift: { name: 'Elevator', color: '#4cc9f0' },
    card: { name: 'Key cards', color: '#ffd166' },
    exit: { name: 'Exit', color: '#7fd18b' },
    bomb: { name: 'Bombs', color: '#ff9f43' },
    deposit: { name: 'Deposit', color: '#ff6b9a' },
  },
  levels: {
    '3': { name: 'Level 3 — hospital corridors', image: L + '2.png', shift: [16, 0], scene: 'hospital' },
    '2': { name: 'Level 3 — hospital offices', image: L + '1.png', shift: [16, 0], scene: 'hospital' },
    '4': { name: 'Level 3 — the elevator', image: L + '3.png', shift: [40, 0], scene: 'hospital' },
    '5': { name: 'Level 4 — Cyberdyne corridors', image: L + '4.png', shift: [16, 0], scene: 'cyberdyne' },
    '7': { name: 'Level 4 — Cyberdyne labs', image: L + '7.png', shift: [16, 0], scene: 'cyberdyne' },
    // The corridor's map starts at the world's x 416 (6-corridor.json); no flat map (12 056 px wide,
    // too large for the player's check), 3D only.
    '1': { name: 'Level 2 — the flood channel', shift: [16 - 416, 0], scene: 'channel' },
    '6': { name: 'Level 1 — the truck stop', image: L + '5.png', shift: [16, 0], scene: 'roadhouse' },
    '8': { name: 'Level 1 — the bar', image: L + '8.png', shift: [16, 0], scene: 'roadhouse' },
  },
  scenes: { hospital, cyberdyne, channel: channel(), roadhouse: roadhouse() },
};

writeFileSync(resolve(here, 'world.json'), JSON.stringify(world, null, 1) + '\n');
console.log(`world.json: ${hospital.planes.length} + ${cyberdyne.planes.length} planes, ${hospital.marks.length} + ${cyberdyne.marks.length} marks`);
