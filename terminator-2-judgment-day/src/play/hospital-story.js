// The hospital's short (src/play/hospital-story.html): level 3 as the 3D chapter's scene, the camera
// pulled out of the game's own frame to the whole building, a flight along it, the elevator, the key
// cards' four offices a floor (STATUS §64: `$0736` cards held, `$072F` = (RNG & 3) × 2 the office), then
// goofydylan8's TAS through the level on the scene — the corridors sped up, the doors and the cards at
// their own speed. Music: the workshop's /music/terminator2 #05 "Level 3 (Mental Hospital)", copied to
// out/levels/hospital-story/music.json by src/hospital-story.ts (the run's own writes cannot be sped up).
import { Scene3d } from '../../../../xrom-libs/player/src/scene3d.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { unpackTake } from '../maps-run/take-codec.js';
import { renderNotes } from '../../libs/nes/node_modules/@xromdev/apu/dist/index.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const SHORT = q.has('short');
if (q.has('clean') || q.has('r')) document.body.classList.add('clean');
const LEVELS = '/levels/', HERE = '/levels/hospital-story/';

// ------------------------------------------------------------------ the stage fits the window
const stage = $('stage');
const fit = () => {
  const s = Math.min(document.documentElement.clientWidth / 540, document.documentElement.clientHeight / 960);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
};
addEventListener('resize', fit);
fit();

// ------------------------------------------------------------------ the take and the RAM (t2-3d.js)
const W = 256, H = 220, TRANSPARENT = 0x1000000;
const BANKS = 16, MAP = 88, OAM = 96, PAL = 352, NT = 384;
/** The hospital's stretch of the run (STATUS §12). */
const FROM = 12770, TO = 17442;

async function gunzip(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

async function loadTake() {
  const chr = await gunzip(HERE + 'cart.bin.gz');
  const data = unpackTake(await gunzip(HERE + 'take.pack.gz'));
  const frames = (data[4] | (data[5] << 8) | (data[6] << 16) | (data[7] * 0x1000000)) + 1;
  const size = data[8] | (data[9] << 8);
  const state = new Uint8Array(size), offsets = new Uint32Array(frames), keys = [];
  const s = new Uint8Array(size);
  for (let f = 0, o = 10; f < frames; f++) {
    offsets[f] = o;
    const count = data[o] | (data[o + 1] << 8);
    o += 2;
    for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
    o += 2 + 2 * (data[o] | (data[o + 1] << 8));
    if (f % 600 === 0) keys.push(s.slice());
  }
  let at = -1;
  const apply = (f) => {
    let p = offsets[f];
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let k = 0; k < count; k++, p += 3) state[data[p] | (data[p + 1] << 8)] = data[p + 2];
    at = f;
  };
  const go = (f) => {
    f = Math.max(0, Math.min(frames - 1, f));
    if (f === at) return;
    if (f === at + 1) return apply(f);
    const k = Math.floor(f / 600);
    state.set(keys[k]);
    at = k * 600;
    for (let g = at + 1; g <= f; g++) apply(g);
  };
  return { chr, state, frames, go };
}

function drawer(take) {
  const { chr, state } = take;
  const pixels = new Uint32Array(W * 240), sprites = new Uint32Array(W * 240), bgOpaque = new Uint8Array(W);
  const pal = (i) => state[PAL + ((i & 0x13) === 0x10 ? i & 0x0f : i)];
  const runOf = (line) => {
    let r = 0;
    for (let k = 1; k < state[12]; k++) if (state[BANKS + 9 * k] <= line) r = k;
    return BANKS + 9 * r + 1;
  };
  const chrAt = (bank, a) => chr[state[bank + (a >> 10)] * 0x400 + (a & 0x3ff)];
  return () => {
    const ctrl = state[6], mask = state[7];
    const planeX = state[8] | (state[9] << 8), planeY = state[10] | (state[11] << 8);
    const backdrop = NES_RGB[pal(0) & 0x3f], bgTable = (ctrl & 0x10) << 8;
    const tall = (ctrl & 0x20) !== 0, height = tall ? 16 : 8;
    for (let line = 0; line < H; line++) {
      const bank = runOf(line);
      const py = (planeY + line) % 480, row = (py % 240) >> 3, fy = py & 7, top = py >= 240 ? 2 : 0;
      bgOpaque.fill(0);
      for (let x = 0; x < W; x++) {
        const i = line * W + x;
        sprites[i] = TRANSPARENT;
        if (!(mask & 0x08) || (x < 8 && !(mask & 0x02))) { pixels[i] = backdrop; continue; }
        const pxl = (planeX + x) & 511, cx = (pxl & 255) >> 3, base = NT + (top | (pxl >> 8)) * 0x400;
        const tile = state[base + row * 32 + cx];
        const attr = state[base + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
        const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
        const a = bgTable + tile * 16 + fy, b = 7 - (pxl & 7);
        const c = ((chrAt(bank, a) >> b) & 1) | (((chrAt(bank, a + 8) >> b) & 1) << 1);
        bgOpaque[x] = c ? 1 : 0;
        pixels[i] = c ? NES_RGB[pal(p * 4 + c) & 0x3f] : backdrop;
      }
      if (!(mask & 0x10)) continue;
      const found = [];
      for (let k = 0; k < 64 && found.length < 8; k++) {
        const r = line - (state[OAM + k * 4] + 1);
        if (r >= 0 && r < height) found.push(k);
      }
      for (let m = found.length - 1; m >= 0; m--) {
        const k = found[m], tile = state[OAM + k * 4 + 1], attr = state[OAM + k * 4 + 2], sx = state[OAM + k * 4 + 3];
        let r = line - (state[OAM + k * 4] + 1);
        if (attr & 0x80) r = height - 1 - r;
        let base;
        if (tall) { base = ((tile & 1) << 12) | ((tile & 0xfe) << 4); if (r >= 8) { base += 16; r -= 8; } }
        else base = ((ctrl & 0x08) << 9) | (tile << 4);
        const lo = chrAt(bank, base + r), hi = chrAt(bank, base + r + 8);
        for (let j = 0; j < 8; j++) {
          const x = sx + j;
          if (x > 255 || (x < 8 && !(mask & 0x04))) continue;
          const bit = attr & 0x40 ? j : 7 - j;
          const c = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
          if (!c) continue;
          const colour = NES_RGB[pal(16 + (attr & 3) * 4 + c) & 0x3f];
          sprites[line * W + x] = colour;
          if (!(attr & 0x20 && bgOpaque[x])) pixels[line * W + x] = colour;
        }
      }
    }
    return { pixels, sprites };
  };
}

/** The RAM track (src/ram3d.ts): a frame's cells into the RAM the scene reads, and any cell of any frame. */
async function loadRam(ram) {
  const b = await gunzip(LEVELS + 'ram3d.bin.gz');
  const dv = new DataView(b.buffer);
  const frames = dv.getUint32(4, true), n = b[8];
  const cells = Array.from({ length: n }, (_, k) => dv.getUint16(9 + 2 * k, true));
  const at = 9 + 2 * n;
  return {
    fill: (f) => cells.forEach((a, k) => (ram[a] = b[at + Math.min(f, frames - 1) * n + k])),
    get: (f, a) => b[at + Math.min(f, frames - 1) * n + cells.indexOf(a)],
  };
}

// ------------------------------------------------------------------ the scene
const file = await (await fetch(HERE + 'world.json')).json();
const SCENE = file.scenes.hospital;
// Seamless (the user: "as if he ran on the 3D map"): in the corridors and the offices only the game's
// sprites are laid on the scene — the T-800, the guards, the card — over the cartridge's own map, which
// is the same picture; the energy bar's sprites (lines 21-28) left out. The ride keeps its picture (the
// car is drawn in tiles, its black already clear). The player's own world.json is not touched.
for (const key of ['2', '3'])
  for (const pl of [SCENE.places[key]].flat()) Object.assign(pl, { sprites: true, top: 32 });
const asset = (p) => LEVELS + p.replace(/^out\/levels\//, '');
// Every picture the scene shows, loaded before the first picture is taken (__short.ready).
const pictures = [...new Set([...SCENE.planes.map((p) => p.src), ...(SCENE.marks ?? []).map((m) => m.image)].filter(Boolean))].map((p) => {
  const im = new Image();
  im.src = asset(p);
  return im;
});
const ram = new Uint8Array(0x800);
/** Where the game's frame stands on the stage: the scene's middle (the engine reads its place off a canvas). */
const CX = 270, CY = 450;
const anchor = { getBoundingClientRect: () => ({ width: 256 }), offsetLeft: CX - 128, offsetTop: CY - H / 2, style: {} };
const sc = new Scene3d(stage, anchor, file, asset, ram);
sc.setBright(0.85);
sc.setMarks(true);
const take = await loadTake();
const draw = drawer(take);
const track = await loadRam(ram);

const word = (lo, hi) => ((ram[lo] | (ram[hi] << 8)) << 16) >> 16;
const i16 = (lo, hi) => (((hi << 8) | lo) << 16) >> 16;
/** Frame g into the scene (t2-3d.js's show). */
function show(g) {
  take.go(g);
  track.fill(g);
  const st = take.state;
  const { pixels, sprites } = draw();
  const key = String(ram[0xd1]);
  const shift = file.levels[key]?.shift ?? [0, 0];
  const raw = { x: word(0xc4, 0xc5), y: word(0xc6, 0xc7) };
  const exact = st[1] && key !== '8' && key !== '4';
  const cam = exact ? { x: i16(st[MAP], st[MAP + 1]), y: i16(st[MAP + 2], st[MAP + 3]) } : { x: raw.x + shift[0], y: raw.y + shift[1] };
  // The game's frame not outlined (the user: no highlighted viewport): it is part of the building.
  sc.win.style.outline = 'none';
  const on = sc.frame(key, cam, raw, pixels, !!st[1], true, sprites);
  // Through a door or into the lift the engine moves the picture at once (the corridors' wall z 0, the
  // offices' −128, the shaft's −64 and its middle): the jump is kept as an offset that render() lets die
  // away, so the T-800 glides in instead of leaping. Moves within a place (a step, the scroll) are left
  // as they are: a jump is a new depth or more than 48 px in one frame.
  const w = sc.win3;
  // Into an office and out of it no glide: the office is the corridor's wall seen from the other side
  // (the mirror room below), the picture stays at the wall.
  const office = winPrev && Math.min(w.z, winPrev.z) <= -127;
  if (winPrev && !office && (Math.abs(w.z - winPrev.z) > 0.5 || Math.hypot(w.x - winPrev.x, w.y - winPrev.y) > 48))
    for (const k of ['x', 'y', 'z']) winOff.p[k] += winPrev[k] - w[k];
  winPrev = { x: w.x, y: w.y, z: w.z };
  return on;
}
/** The picture's last place, and the jump still being glided out (with its speed). */
let winPrev = null;
const winOff = { p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } };
const resetGlide = () => { winPrev = null; winOff.p = { x: 0, y: 0, z: 0 }; winOff.v = { x: 0, y: 0, z: 0 }; };

// The level's first frame on the map; the scene settled on it (the engine holds the picture a few calls
// after the level cell changes).
// Past the level's "GET READY" (a black field): the first frame whose field is mostly lit.
const lit = (g) => {
  take.go(g);
  const { pixels } = draw();
  let n = 0;
  for (let i = 0; i < W * H; i += 7) if ((pixels[i] & 0xff) + ((pixels[i] >> 8) & 0xff) + ((pixels[i] >> 16) & 0xff) > 60) n++;
  return n / ((W * H) / 7) > 0.5;
};
// Then the frame before the T-800's first step (the field scrolled in whole by then, he is drawn).
let G0 = FROM;
while (G0 < TO && !(lit(G0) && take.state[1])) G0++;
const px = (f) => track.get(f, 0x427) | (track.get(f, 0x428) << 8);
while (G0 < TO && px(G0 + 1) === px(G0)) G0++;
show(G0);
for (let k = 0; k < 40; k++) show(G0);
const AIM = { x: sc.aim.x, y: sc.aim.y, z: sc.win3.z };
const built = sc.scene;

// The cards the TAS takes (`$0736` going up) and the office each was in (`$072F` just before).
const CARDS = [];
for (let f = FROM + 1; f <= TO; f++) if (track.get(f, 0x736) > track.get(f - 1, 0x736)) CARDS.push({ f, place: track.get(f - 1, 0x72f) / 2 });
// The doors with a card behind them (world.json: floor = `$0736` + 1, office = `$072F` / 2), and the lifts.
const doors = built.marks.filter((m) => m.mark.kind === 'card' && m.mark.label).map((m) => ({
  ...m, floor: m.mark.when.find((w) => w.address === '$0736').value, place: m.mark.when.find((w) => w.address === '$072F').value / 2,
}));
const lifts = built.marks.filter((m) => m.mark.kind === 'lift');

// ------------------------------------------------------------------ the run's clock
// The corridors ×2.5, the offices ×1.5, the elevator's rides ×2.5; a card taken (1 s before, ½ s after) and a
// door gone through (½ s either side) at the game's own speed. Eased over a second, so the run speeds
// up and slows down without a jolt.
const rawSpeed = new Float32Array(TO - G0 + 1);
const doorsAt = [];
for (let f = G0 + 1; f <= TO; f++) if (track.get(f, 0xd1) !== track.get(f - 1, 0xd1)) doorsAt.push(f);
for (let f = G0; f <= TO; f++) {
  const area = track.get(f, 0xd1);
  // The way up to a door at the game's speed too (1¼ s before it: the user found the run to the doors too fast).
  const card = CARDS.some((c) => f >= c.f - 60 && f <= c.f + 30), door = doorsAt.some((d) => f >= d - 75 && f <= d + 30);
  rawSpeed[f - G0] = card || door ? 1 : area === 2 ? 1.5 : area === 4 ? 2.5 : 2.5;
}
const speedOf = new Float32Array(rawSpeed.length);
for (let i = 0; i < rawSpeed.length; i++) {
  let s = 0, n = 0;
  for (let j = Math.max(0, i - 30); j <= Math.min(rawSpeed.length - 1, i + 30); j++) (s += 1 / rawSpeed[j]), n++;
  speedOf[i] = n / s;
}
/** Per tick of the video (1/60 s) from the run's start: the game's frame then. */
const runTicks = [];
for (let p = G0; p <= TO; p += speedOf[Math.floor(p) - G0]) runTicks.push(Math.floor(p));
runTicks.push(TO);

// ------------------------------------------------------------------ the timeline
const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => (v < 0.5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2);
const easeOut = (v) => 1 - (1 - v) ** 3;
const seg = (t, t0, t1) => ease(clamp((t - t0) / (t1 - t0)));
const lerp = (p, r, s) => p + (r - p) * s;

const RUN_T = 18.0, RUN_LEN = runTicks.length / 60;
const RUN_CAM = { rx: -8, ry: -22, zoom: 1.5 };
const CARD_T = RUN_T + RUN_LEN + 0.4, LENGTH = CARD_T + 4;
/** The view's perspective outside the shaft (the engine's default). */
const FAR = 1500;
/**
 * The camera before the run: [t, rx, ry, zoom, x, y, z, perspective] (the point looked at in the scene's
 * pixels), one smooth curve through them (a cubic with the speed carried through each point, never a
 * stop between two moves). First inside the shaft as from the car, looking up it: tilted 82° up, 100 px
 * from the point looked at (perspective 250 / zoom 2.5), so the eye stays in the middle of the 76 × 128
 * column whatever the turn (100 · cos 82° = 14 px off its axis); rising and turning round. Then out of it to the shaft alone, back as the
 * offices and the floors are built round it, along the building for the doors, down to the T-800.
 */
const CAM = [
  [0, 83, -20, 2.5, 368, 450, -64, 250],
  [3.4, 82, 50, 2.5, 368, 200, -64, 250],
  [5.6, -6, -40, 0.95, 368, 320, -64, FAR],
  [8.8, -12, -36, 0.5, 620, 320, -64, FAR],
  [11.8, -9, -54, 0.6, 770, 345, -64, FAR],
  [16.0, -8, -56, 0.62, 800, 330, -64, FAR],
  [17.0, -8, -40, 0.9, (800 + AIM.x) / 2, (330 + AIM.y) / 2, -32, FAR],
  [RUN_T, RUN_CAM.rx, RUN_CAM.ry, RUN_CAM.zoom, AIM.x, AIM.y, AIM.z, FAR],
];
function camAt(t) {
  t = Math.max(0, Math.min(RUN_T, t));
  let i = 0;
  while (i < CAM.length - 2 && t >= CAM[i + 1][0]) i++;
  const [t0, ...p] = CAM[i], [t1, ...r] = CAM[i + 1];
  const h = t1 - t0, u = (t - t0) / h;
  // Hermite: the tangents from the neighbours (by time), still at both ends.
  const tangent = (j, k) => {
    if (j === 0 || j === CAM.length - 1) return 0;
    const a = CAM[j - 1], b = CAM[j + 1];
    return (b[k + 1] - a[k + 1]) / (b[0] - a[0]);
  };
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
  // The perspective and the zoom eased by their logarithms (the eye's distance is their ratio).
  const LOG = new Set([2, 6]);
  return p.map((v, k) => {
    const f = (x) => (LOG.has(k) ? Math.log(x) : x);
    const tg = (j) => {
      if (j === 0 || j === CAM.length - 1) return 0;
      return (f(CAM[j + 1][k + 1]) - f(CAM[j - 1][k + 1])) / (CAM[j + 1][0] - CAM[j - 1][0]);
    };
    const val = h00 * f(v) + h10 * h * (LOG.has(k) ? tg(i) : tangent(i, k)) + h01 * f(r[k]) + h11 * h * (LOG.has(k) ? tg(i + 1) : tangent(i + 1, k));
    return LOG.has(k) ? Math.exp(val) : val;
  });
}

const CAPTIONS = [
  [0.1, 3.4, 'Inside the elevator shaft', 'Terminator 2 on the NES'],
  [3.6, 5.8, 'Terminator 2’s hospital', 'rebuilt in 3D from the cartridge'],
  [5.8, 8.8, 'Six floors of offices', 'round the elevator'],
  [8.8, 11.8, 'The corridors in front', ''],
  [11.8, 14.6, 'Key cards are hidden behind the doors', 'the elevator won’t go up without them'],
  [14.6, 17.2, 'Let’s light up the right ones', ''],
  [RUN_T, RUN_T + 4, 'The speedrun through it', 'goofydylan8’s TAS · TASVideos 2123M'],
];

// ------------------------------------------------------------------ the building put together
// The shaft from the start; the offices (their walls, partitions and floors) from 5.8 s and the corridors
// (their walls and slabs) from 8.8 s, a floor at a time from the bottom, each dropping into place.
const FLOOR_OF = (y) => 5 - Math.min(5, Math.floor(y / 100));
const pieces = built.planes.map(({ plane, el }) => {
  const g = plane.group;
  const phase = g === 'shaft' || g === 'shaftSide' || g === 'shaftFront' ? null
    : g === 'rooms' || g === 'partition' || (g === 'floor' && plane.src === 'out/levels/1.png') ? 5.8 : 8.8;
  return { el, base: el.style.transform, from: phase === null ? null : phase + 0.42 * FLOOR_OF(plane.at[1]) };
});
const BUILD = 0.9;
/** 0 … 1: how far the piece has come in at t. */
const inAt = (p, t) => (p.from === null ? 1 : easeOut(clamp((t - p.from) / BUILD)));

// ------------------------------------------------------------------ the doors
// Every office door of floors 1-5 (world.ts cardMarks' `doors`: objects `$03` of area 2, by the floor's
// feet), outlined white from 11.8 s; from 14.6 s the five with the TAS's cards behind them lit, floor by
// floor, the others dimmed.
const OFFICE_DOORS = { 592: [16, 224, 544, 752, 976, 1248, 1440], 496: [16, 240, 480, 752, 928, 1120, 1328], 400: [16, 272, 528, 752, 992, 1232, 1424], 304: [144, 272, 480, 736, 992, 1200, 1344], 208: [112, 224, 448, 752, 1072, 1296] };
const outlines = Object.entries(OFFICE_DOORS).flatMap(([feet, xs]) => xs.map((x) => {
  const el = document.createElement('div');
  el.style.cssText = `position:absolute;left:0;top:0;width:36px;height:48px;box-sizing:border-box;border:3px solid #fff;border-radius:4px;box-shadow:0 0 12px rgba(255,255,255,.8);transform:translate3d(${x - 6}px, ${feet - 48}px, 2px);opacity:0;pointer-events:none`;
  sc.add(el);
  return el;
}));
const LIGHT_T = 14.6, LIGHT_STEP = 0.35;
const picked = doors.filter((d) => CARDS[d.floor]?.place === d.place);

// ------------------------------------------------------------------ the mirror room
// The user (2026-12-08): the door the game draws in an office is the very door of the corridor, so the
// office's wall with it stands right against the corridor's wall. In the run the office the T-800 goes
// into is laid just behind the corridors' wall (z −2), as the game draws it (its door on the corridor's
// door), and that floor's corridor wall turns see-through while he is inside; the camera does not move.
// (A mirrored room with the camera turning round inside was tried first and turned down.) The scene's
// offices at z −128 stay for the views from outside.
const FLOORS = [[12, 96], [112, 208], [220, 304], [316, 400], [412, 496], [508, 592]];
// Loaded by onload, not decode(): decode() never settles in a page that is not shown (a hidden pane).
const officePic = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = asset('out/levels/1.png'); });
const officeRows = document.createElement('canvas');
officeRows.width = 1536;
officeRows.height = 608;
const officeCtx = officeRows.getContext('2d', { willReadFrequently: true });
officeCtx.drawImage(officePic, 0, 0);
const roomEl = document.createElement('div');
roomEl.className = 'p3';
roomEl.style.cssText += `background-image:url("${asset('out/levels/1.png')}");background-size:1536px 608px;display:none;transition:none`;
sc.add(roomEl);
/** The office the T-800 is in: its doorway's middle `dc` (the mirror's axis), its walls l … r, its rows. */
let room = null;
function roomAt(mapX, feet) {
  const f = FLOORS.find(([, ft]) => Math.abs(ft - feet) < 12);
  if (!f) return null;
  const [top, ft] = f;
  // The doorway: the black run (16-48 px) on the row 24 px over the feet nearest the T-800.
  const row = officeCtx.getImageData(0, ft - 24, 1536, 1).data;
  const black = (x) => row[x * 4] + row[x * 4 + 1] + row[x * 4 + 2] < 30;
  let dc = null;
  for (let x = Math.max(0, Math.round(mapX) - 80); x < Math.min(1536, Math.round(mapX) + 80); x++) {
    if (!black(x) || (x > 0 && black(x - 1))) continue;
    let e = x;
    while (e < 1536 && black(e)) e++;
    const c = (x + e) / 2;
    if (e - x >= 16 && e - x <= 48 && (dc === null || Math.abs(c - mapX) < Math.abs(dc - mapX))) dc = c;
  }
  if (dc === null) dc = mapX;
  const cuts = [0, 1536, ...built.planes.filter(({ plane }) => plane.group === 'partition' && plane.at[1] === top).map(({ plane }) => plane.at[0])];
  const l = Math.max(...cuts.filter((c) => c <= dc)), r = Math.min(...cuts.filter((c) => c > dc));
  const h = built.planes.find(({ plane }) => plane.group === 'rooms' && plane.at[1] === top)?.plane.size[1] ?? ft - top;
  return { dc, l, r, top, h };
}
/** How far the room is shown (0 corridor … 1 inside), with its speed. */
const inside = { p: 0, v: 0 };
let fadedForRoom = false;

// ------------------------------------------------------------------ one moment
const caption = $('caption'), hud = $('hud'), card = $('card');
const pips = hud.querySelector('.pips'), speedEl = hud.querySelector('.speed');
for (let k = 0; k < CARDS.length; k++) pips.append(Object.assign(document.createElement('span'), { className: 'pip' }));
let shownCaption = '', at = -1;
/** The run brought to frame g: frame by frame from where it is (the engine eases along), or settled anew. */
function runTo(g) {
  const seek = at < G0 || g < at || g - at > 400;
  if (seek) {
    room = null;
    inside.p = inside.v = 0;
    at = Math.max(G0, g - 45);
    for (let k = at === G0 ? 40 : 0; k > 0; k--) show(G0);
    show(at);
  }
  while (at < g) show(++at);
  // After a seek the engine held the picture where it was for a while: no glide out of that.
  if (seek) (resetGlide(), (winPrev = { ...sc.win3 }));
}
const worldEl = () => built.root.parentElement;
const view = worldEl().parentElement;
/** A lit door: thick and filled, to be seen from across the building (`k` its light, 0 … 1). */
const bold = (el, k) => {
  el.style.borderWidth = k ? '4px' : '';
  el.style.background = k ? `rgba(255, 209, 102, ${0.5 * k})` : '';
  el.style.boxShadow = k ? `0 0 ${22 * k}px #ffd166, inset 0 0 10px #ffd166` : '';
};
const place = ([rx, ry, zoom, x, y, z, persp = FAR]) => {
  view.style.perspective = `${persp}px`;
  worldEl().style.transform = `scale(${zoom}) rotateX(${rx}deg) rotateY(${ry}deg) translate3d(${-x}px, ${-y}px, ${-z}px)`;
};
/** The run's camera: a spring after the engine's aim, eased in time, not frame by frame. */
let follow = null, followT = 0;

function render(t) {
  if (t < RUN_T) {
    // The game held on its first frame, its picture away till the end of the flight; the camera ours.
    view.classList.add('story');
    view.classList.remove('run');
    for (const m of built.marks) { m.el.style.visibility = ''; if (m.ghost) m.ghost.style.visibility = ''; }
    room = null;
    roomEl.style.display = 'none';
    if (at !== G0) { at = -1; runTo(G0); }
    show(G0);
    sc.look = { ...AIM };
    place(camAt(t));
    follow = null;
    sc.win.style.opacity = String(seg(t, 16.6, 17.7));
    for (const p of pieces) {
      const k = inAt(p, t);
      p.el.style.opacity = String(k);
      p.el.style.transform = k < 1 ? `translate3d(0, ${-70 * (1 - k)}px, 0) ${p.base}` : p.base;
    }
    // The lifts: not inside the shaft (their frames would fill the view); lit as it is seen from outside.
    const liftIn = seg(t, 3.6, 4.6), glow = 1 - seg(t, 5.4, 6.4);
    for (const l of lifts) {
      l.el.style.opacity = String(liftIn);
      l.el.style.filter = glow > 0.01 ? `brightness(${1 + glow})` : '';
    }
    // The doors: all outlined, then the TAS's five lit floor by floor and the rest dimmed.
    const show1 = seg(t, 11.8, 12.4), dimmed = seg(t, LIGHT_T, LIGHT_T + 0.6), gone = seg(t, 17.0, RUN_T);
    for (const el of outlines) el.style.opacity = String(show1 * (1 - 0.7 * dimmed) * (1 - gone));
    for (const d of doors) {
      const i = picked.indexOf(d);
      const k = i < 0 ? 0 : easeOut(clamp((t - LIGHT_T - LIGHT_STEP * i) / 0.4)) * (d.floor === 0 ? 1 : 1 - gone);
      d.el.classList.toggle('gone', k < 0.01);
      d.el.classList.remove('off');
      d.ghost?.classList.add('gone');
      d.el.style.opacity = k ? String(k) : '';
      bold(d.el, k);
    }
    for (const m of built.marks) if ((m.mark.kind === 'card' && !m.mark.label) || m.mark.kind === 'exit') { m.el.classList.add('gone'); m.ghost?.classList.add('gone'); }
    hud.style.opacity = 0;
  } else {
    if (view.classList.contains('story')) {
      view.classList.remove('story');
      view.style.perspective = '';
      sc.win.style.opacity = '';
      for (const p of pieces) (p.el.style.opacity = ''), (p.el.style.transform = p.base);
      for (const l of lifts) (l.el.style.filter = ''), (l.el.style.opacity = '');
      for (const el of outlines) el.style.opacity = '0';
      for (const d of doors) { d.el.style.opacity = ''; bold(d.el, 0); d.el.style.transform = `translate3d(${d.mark.x}px, ${d.mark.y}px, 2px)`; }
      roomEl.style.display = 'none';
    }
    // The scene's own opacity transitions (½ s) off in the run: the page switches walls itself.
    view.classList.add('run');
    const k = Math.min(runTicks.length - 1, Math.floor((t - RUN_T) * 60));
    const g = runTicks[k];
    Object.assign(sc, { rx: RUN_CAM.rx, ry: RUN_CAM.ry, zoomBy: RUN_CAM.zoom, pan: { x: 0, y: 0 } });
    runTo(g);
    // Where the engine would look (the picture's middle, on a ride the car), followed smoothly.
    // The jump glided out: a critically damped spring on the offset (ω 8/s: most of it gone in 0.4 s).
    {
      const dt = Math.max(0, Math.min(0.1, t - followT)), W1 = 8, n = Math.max(1, Math.round(dt * 240)), h = dt / n;
      for (let i = 0; i < n; i++)
        for (const k of ['x', 'y', 'z']) {
          winOff.v[k] += (-W1 * W1 * winOff.p[k] - 2 * W1 * winOff.v[k]) * h;
          winOff.p[k] += winOff.v[k] * h;
        }
      const w = sc.win3, o = winOff.p;
      sc.win.style.transform = `translate3d(${w.x + o.x}px, ${w.y + o.y}px, ${w.z + o.z + 1.5}px)`;
      // Out of an office or the lift the picture still comes forward from behind the corridors' wall:
      // that wall (the lift's doors too, and the side walls across the picture) stays see-through, as
      // it was inside, till the picture is in front of it — else the T-800 is hidden on his way out.
      if (w.z + o.z < -3) {
        const x0 = w.x + o.x - 2, x1 = w.x + o.x + 258;
        for (const { plane, el } of built.planes)
          if (plane.group === 'corridor' || plane.group === 'shaftFront' || ((plane.group === 'partition' || plane.group === 'shaftSide') && plane.at[0] > x0 && plane.at[0] < x1))
            el.classList.add('faded');
      }
    }
    // The mirror room: found as the picture goes to the offices' depth, kept till the camera is back.
    // Inside or not by the game's own cell (the engine holds its picture for a while through a door); the
    // offices share the corridors' coordinates (STATUS §11), so only the depth is ours to set.
    const w3 = sc.win3, officeNow = ram[0xd1] === 2;
    const hx = (ram[0x427] | (ram[0x428] << 8)), hy = (ram[0x447] | (ram[0x448] << 8));
    // The T-800's place on the offices' map: his own cells (the map lies 14-16 px right of the camera's x).
    if (officeNow && !room) room = roomAt(hx + 15, hy);
    // At once, as the game switches (the user: the corridor's wall must be gone the moment he is in, the
    // room the moment he is out).
    inside.p = officeNow && room ? 1 : 0;
    inside.v = 0;
    if (!officeNow) room = null;
    const ins = inside.p;
    if (room) {
      roomEl.style.display = '';
      roomEl.style.width = `${room.r - room.l}px`;
      roomEl.style.height = `${room.h}px`;
      roomEl.style.backgroundPosition = `${-room.l}px ${-room.top}px`;
      roomEl.style.transform = `translate3d(${room.l}px, ${room.top}px, -2px)`;
      roomEl.style.opacity = String(ins);
      // The T-800 between the room and the corridor's wall: at the wall, never back at −128.
      if (officeNow || w3.z <= -127) sc.win.style.transform = `translate3d(${w3.x + winOff.p.x}px, ${w3.y + winOff.p.y}px, ${officeNow ? -1 : 1.5}px)`;
      // That floor's corridor wall (and the lift's doors, the side walls) see-through; the scene's own
      // office of that floor (at −128) away; the rest of the building as it is outside.
      for (const { plane, el } of built.planes) {
        const here = plane.at[1] === room.top;
        el.style.opacity = !here ? '1'
          : plane.group === 'corridor' || plane.group === 'shaftFront' ? String(1 - 0.92 * ins)
          : plane.group === 'rooms' || plane.group === 'partition' || plane.group === 'shaftSide' ? String(1 - ins) : '1';
      }
      fadedForRoom = true;
    } else {
      roomEl.style.display = 'none';
      if (fadedForRoom) { for (const { el } of built.planes) el.style.opacity = ''; fadedForRoom = false; }
    }
    // In the room no marks at all: the lit door and the lifts' frames would lie over it (the user).
    for (const m of built.marks) {
      m.el.style.visibility = room ? 'hidden' : '';
      if (m.ghost) m.ghost.style.visibility = room ? 'hidden' : '';
    }
    // The camera after the picture where it is drawn (the glide included); in an office, the mirrored one.
    const want = room && (officeNow || w3.z <= -127)
      ? { x: w3.x + winOff.p.x + 128, y: w3.y + winOff.p.y + 110, z: -1 }
      : { x: sc.aim.x + winOff.p.x, y: sc.aim.y + winOff.p.y, z: (sc.frameMap ? sc.aimZ : sc.win3.z) + winOff.p.z };
    // A critically damped spring (ω 9/s, settled in about half a second): its speed never jumps, so a door
    // or a lift moving the aim at once starts the camera gently.
    const dt = t - followT;
    if (!follow || dt < 0 || dt > 0.5) follow = { p: followT < RUN_T || !follow ? { ...AIM } : { ...want }, v: { x: 0, y: 0, z: 0 } };
    const W0 = 9, steps = Math.max(1, Math.round(Math.max(0, dt) * 240)), h = Math.max(0, dt) / steps;
    for (let n = 0; n < steps; n++)
      for (const k of ['x', 'y', 'z']) {
        follow.v[k] += (W0 * W0 * (want[k] - follow.p[k]) - 2 * W0 * follow.v[k]) * h;
        follow.p[k] += follow.v[k] * h;
      }
    place([RUN_CAM.rx, RUN_CAM.ry, RUN_CAM.zoom, follow.p.x, follow.p.y, follow.p.z]);
    window.storyLag = { x: follow.p.x - want.x, y: follow.p.y - want.y, z: follow.p.z - want.z };
    // The office with the card behind it lit as in the flight.
    for (const d of doors) {
      const lit = !d.el.classList.contains('gone');
      bold(d.el, lit ? 1 : 0);
      // The door's frame stays on the door: the room's doorway is the same door.
      if (lit && room && Math.abs(hy - (d.mark.y + d.mark.h)) < 24) d.el.classList.remove('off');
      d.el.style.transform = `translate3d(${d.mark.x}px, ${d.mark.y}px, 2px)`;
    }
    hud.style.opacity = seg(t, RUN_T + 0.3, RUN_T + 0.8) * (1 - seg(t, CARD_T, CARD_T + 0.4));
    const held = ram[0x736];
    [...pips.children].forEach((p, i) => p.classList.toggle('on', i < held));
    // Fast-forward shown as it is, without a number that would flicker as the speed eases.
    const s = speedOf[Math.min(speedOf.length - 1, g - G0)];
    speedEl.textContent = '▶▶';
    speedEl.style.opacity = String(clamp((s - 1.2) / 1.5));
  }
  followT = t;
  const c = CAPTIONS.find(([t0, t1]) => t >= t0 && t < t1);
  const html = c ? `${c[2]}${c[3] ? `<span class="small">${c[3]}</span>` : ''}` : '';
  if (html !== shownCaption) caption.innerHTML = shownCaption = html;
  caption.style.opacity = c ? Math.min(seg(t, c[0], c[0] + 0.35), 1 - seg(t, c[1] - 0.35, c[1])) : 0;
  card.style.opacity = seg(t, CARD_T, CARD_T + 0.6);
}

// ------------------------------------------------------------------ the sound
// The level's music from its first note under the whole short (the run is sped up, so not its own
// writes), at −18 dB, faded over the last 2.5 s.
let soundCache = null;
async function sound() {
  if (soundCache) return soundCache;
  const song = await (await fetch(HERE + 'music.json')).json();
  const out = renderNotes(song);
  const sr = out.sampleRate;
  const x = new Float32Array(Math.ceil(LENGTH * sr));
  x.set(out.samples.subarray(0, x.length));
  let q = 0;
  const i0 = sr, i1 = Math.floor((LENGTH - 3) * sr);
  for (let i = i0; i < i1; i++) q += x[i] * x[i];
  const norm = 10 ** (-18 / 20) / Math.max(1e-6, Math.sqrt(q / (i1 - i0)));
  for (let i = 0; i < x.length; i++) {
    const s = i / sr;
    const g = norm * (s > LENGTH - 2.5 ? Math.max(0, (LENGTH - s) / 2.5) : 1);
    x[i] = Math.max(-0.97, Math.min(0.97, x[i] * g));
  }
  return (soundCache = { samples: x, sampleRate: sr });
}

// ------------------------------------------------------------------ play, seek, take
const seekEl = $('seek'), timeEl = $('time'), playBtn = $('play');
seekEl.max = LENGTH;
let t = Number(q.get('t') ?? 0), playing = !q.has('t') && !SHORT, last = performance.now();
let actx = null, node = null, srcAt = 0, srcFrom = 0;
const stopSound = () => { try { node?.stop(); } catch { /* not started */ } node = null; };
async function startSound() {
  stopSound();
  const { samples, sampleRate } = await sound();
  actx ??= new AudioContext();
  const buf = actx.createBuffer(1, samples.length, sampleRate);
  buf.copyToChannel(samples, 0);
  node = actx.createBufferSource();
  node.buffer = buf;
  node.connect(actx.destination);
  srcFrom = t;
  srcAt = actx.currentTime + 0.05;
  node.start(srcAt, t);
}
const paint = () => { render(t); seekEl.value = t; timeEl.textContent = `${t.toFixed(1)} s`; };
seekEl.oninput = () => { t = Number(seekEl.value); paint(); if (playing) startSound(); };
playBtn.onclick = () => {
  playing = !playing;
  playBtn.textContent = playing ? '❚❚' : '▶';
  if (playing) startSound(); else stopSound();
};
playBtn.textContent = playing ? '❚❚' : '▶';
addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); playBtn.click(); } });
function tick(now) {
  if (playing) {
    if (node && actx) t = Math.max(srcFrom, srcFrom + actx.currentTime - srcAt);
    else t += (now - last) / 1000;
    if (t >= LENGTH) { t = 0; if (node) startSound(); }
    paint();
  }
  last = now;
  requestAnimationFrame(tick);
}
window.storyAt = (s) => ((playing = false), stopSound(), (t = s), paint());
window.storyLength = LENGTH;
window.storyFacts = { G0, cards: CARDS, doors: doors.length, runSeconds: RUN_LEN, length: LENGTH };
window.storyDebug = { take, draw, track, sc, ram };
// The workshop's cover script (short-thumb.mjs, `{ page: true }`) takes the stage as #shStage.
if (SHORT) stage.id = 'shStage';
window.__short = {
  plan: () => ({ game: 'terminator-2-hospital', duration: LENGTH, music: CARD_T }),
  start: () => {},
  at: (s) => { playing = false; t = s; paint(); },
  ready: () => pictures.every((im) => im.complete),
  async audio() {
    const { samples, sampleRate } = await sound();
    const pcm = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) pcm[i] = Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767)));
    const bytes = new Uint8Array(pcm.buffer);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { pcm: btoa(bin), sampleRate };
  },
  // The cover: the five doors lit along the building, a hook over it.
  // The cover (the user: the whole building was too small to read; "zoom on a room, the lift, the
  // corridor"): floor 2 close up at 27.5 s — the T-800 just out of the lift (its cyan doors on the left,
  // the shaft's column going up), walking to the lit door with the card (right); floors above and below.
  cover() {
    playing = false;
    t = 27.5;
    paint();
    caption.style.opacity = 0;
    hud.style.opacity = 0;
    $('title').style.display = 'none';
    $('cover').style.display = 'block';
    view.style.perspective = '900px';
    worldEl().style.transform = 'scale(3.0) rotateX(-12deg) rotateY(-28deg) translate3d(-445px, -452px, 0px)';
    sc.win.style.filter = 'drop-shadow(0 0 2px #fff) drop-shadow(0 0 8px #ff4b4b)';
  },
};
$('loading').remove();
paint();
requestAnimationFrame(tick);
