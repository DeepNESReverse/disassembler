// Bart vs. the World's run for the shared maps page (src/maps-run → libs/maps-run): ktwo's best-ending
// TAS over the maps. The run is packed by src/take-pack.ts from this NES's replay of the movie (in
// step with FCEUX, STATUS §3): per frame the map, where its field lies on the map (the camera, to the
// pixel: STATUS §5), the PPU's control and mask, the field's scroll, the MMC3's CHR banks line by
// line, the sprite memory, the palette and the four nametables, and the sound chip's writes with
// their owner (STATUS §7). The field (all 240 lines) is drawn as the PPU draws it and laid on the map.
//
// The page's levels are the maps of src/maps.ts in the game's order: one map each, or two glued where
// the game lays them in one world (the take's camera and path are already on the level); the maps the
// run never enters come last, without a run.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';
import { unpackTake } from '/src/maps-run/take-codec.js';

const W = 256, H = 240;
const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json): per level its maps and where each lies, its picture and size. */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
const levelOf = new Map(MAPS.flatMap((l) => l.pieces.map((p) => [p.map, l.n])));
const placeOf = new Map(MAPS.flatMap((l) => l.pieces.map((p) => [p.map, p])));
/**
 * The things the maps lay out for Bart to take (src/items.ts → items.json): per entry its map, its
 * place there (laid on the level at the map's place), its picture (items/<pic>.png at dx, dy from the
 * place) and the frame the run takes it — numbered in that order per map. The group gives the ring's colour.
 */
const ITEMS = await (await fetch(LEVELS + 'items.json')).json();
const GROUPS = {
  collectible: ['#ffcc33', 'Krusty heads: what Krusty’s card counts at a level’s end'],
  points: ['#5fd3ff', 'points: Krusty faces, cups and busts'],
  power: ['#ff5cc8', 'Bartman, extra lives, rocket packs'],
  sign: ['#9be37a', 'signs'],
  family: ['#9be37a', 'family'],
  other: ['#9be37a', 'other'],
};
/** How many items the run had taken on the frame last drawn (the layer is redrawn when it changes). */
let itemsTaken = -1;

let image, px;
const bgOpaque = new Uint8Array(W * H);
let chr, data, frames, size, offsets, keys, state;

async function gunzip(url) {
  const res = await fetch(url);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

const rgb = (i) => { const c = NES_RGB[i & 0x3f]; return 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff); };
const pal = (i) => state[PAL + ((i & 0x13) === 0x10 ? i & 0x0f : i)];
const i16 = (lo, hi) => ((hi << 8) | lo) << 16 >> 16;
/** The bank run a line is drawn with (its first byte: the run's first line). */
const runOf = (line) => {
  let r = 0;
  for (let k = 1; k < state[12]; k++) if (state[BANKS + 9 * k] <= line) r = k;
  return BANKS + 9 * r + 1;
};
/** A CHR byte at PPU address `a` through the banks of the run at `bank`. */
const chrAt = (bank, a) => chr[state[bank + (a >> 10)] * 0x400 + (a & 0x3ff)];

/** Drawing a cutscene: the frame off the map drawn as the game shows it. */
let scening = false;

const run = {
  async load() {
    chr = PUBLIC ? await gunzip(window.CART_PACK) : new Uint8Array(await (await fetch('/chr')).arrayBuffer());
    data = PUBLIC ? unpackTake(await gunzip('take.pack.gz')) : await gunzip(LEVELS + 'take.bin.gz');
    frames = (data[4] | (data[5] << 8) | (data[6] << 16) | (data[7] * 0x1000000)) + 1;
    size = data[8] | (data[9] << 8);
    state = new Uint8Array(size);
    offsets = new Uint32Array(frames);
    keys = [];
    const s = new Uint8Array(size);
    const map = new Uint8Array(frames);
    const flag = new Uint8Array(frames), lit = new Uint8Array(frames), field = new Uint8Array(frames);
    let o = 10;
    for (let f = 0; f < frames; f++) {
      offsets[f] = o;
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      if (f % 600 === 0) keys.push(s.slice());
      map[f] = s[0];
      // The take's field flag and the picture lit (PPUMASK's background bit on, a background colour
      // not black): the level's field is on the map where both are (src/maps-run/shown.js).
      flag[f] = s[1];
      lit[f] = litOf(s[7], s.subarray(PAL, PAL + 16));
      field[f] = flag[f] & lit[f];
    }
    // A level is played from the first frame its field is on the map to the last, as the Alien 3 page
    // has it: the screens between levels (the cards, Krusty's count, the fades) and the dark frames
    // inside a level are the page's cutscenes — cut, or the game's own screen (scene below); a lit
    // frame inside off the map (a shaking screen) is the play, never cut.
    const first = new Map(), last = new Map();
    for (let f = 1; f < frames; f++) {
      if (!field[f] || !levelOf.has(map[f])) continue;
      const n = levelOf.get(map[f]);
      if (!first.has(n)) first.set(n, f);
      last.set(n, f);
    }
    const spans = [...first].map(([n, a]) => [n, a, last.get(n)]).sort((p, q) => p[1] - q[1]);
    // Per frame 1 on the map, 2 the game playing off it inside a span (never cut, drawn by scene),
    // 0 dark, between the spans or before a span's first frame on the map (src/maps-run/shown.js).
    const shown = shownOf({ frames, spans, flag, lit });
    return { frames, spans, shown };
  },
  seek(f) {
    const k = Math.floor(f / 600);
    state.set(keys[k]);
    for (let g = k * 600 + 1; g <= f; g++) run.apply(g);
  },
  apply(f) {
    let p = offsets[f];
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let k = 0; k < count; k++, p += 3) state[data[p] | (data[p + 1] << 8)] = data[p + 2];
  },
  last: { x: 0, y: 0 },
  draw(f, ctx) {
    if (!image) { image = ctx.createImageData(W, H); px = new Uint32Array(image.data.buffer); }
    // Off the map (a card, a fade) the window keeps its place, dark — unless it is drawn as a
    // cutscene (scene below): then the game's own screen.
    if (!state[1] && !scening) {
      px.fill(0xff000000);
      ctx.putImageData(image, 0, 0);
      return run.last;
    }
    const ctrl = state[6], mask = state[7];
    const planeX = state[8] | (state[9] << 8), planeY = state[10] | (state[11] << 8);
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    for (let line = 0; line < H; line++) {
      const bank = runOf(line);
      // From line 224 the game's IRQ gives the background the empty CHR bank $1C (all zeros): the
      // bottom is backdrop, black, not the map. Those lines are left clear, the map showing through.
      const slot = bank + (bgTable >> 10);
      if (state[slot] === 0x1c && state[slot + 1] === 0x1c && state[slot + 2] === 0x1c && state[slot + 3] === 0x1c) {
        px.fill(0, line * W, line * W + W);
        bgOpaque.fill(0, line * W, line * W + W);
        continue;
      }
      const py = (planeY + line) % 480, row = (py % 240) >> 3, fy = py & 7, top = py >= 240 ? 2 : 0;
      for (let x = 0; x < W; x++) {
        const i = line * W + x;
        // The left 8 columns the game hides (PPUMASK bit 1 clear) are left clear, the map showing through.
        if (x < 8 && !(mask & 0x02)) { px[i] = 0; bgOpaque[i] = 0; continue; }
        if (!(mask & 0x08)) { px[i] = backdrop; bgOpaque[i] = 0; continue; }
        const pxl = (planeX + x) & 511, cx = (pxl & 255) >> 3, base = NT + (top | (pxl >> 8)) * 0x400;
        const tile = state[base + row * 32 + cx];
        const attr = state[base + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
        const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
        const a = bgTable + tile * 16 + fy, b = 7 - (pxl & 7);
        const c = ((chrAt(bank, a) >> b) & 1) | (((chrAt(bank, a + 8) >> b) & 1) << 1);
        bgOpaque[i] = c ? 1 : 0;
        px[i] = c ? rgb(pal(p * 4 + c)) : backdrop;
      }
    }
    // Sprites from the sprite memory: the first eight on a line, earlier ones over later ones.
    if (mask & 0x10) {
      const tall = (ctrl & 0x20) !== 0, height = tall ? 16 : 8;
      for (let line = 0; line < H; line++) {
        const bank = runOf(line);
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
            if (!c || (attr & 0x20 && bgOpaque[line * W + x])) continue;
            px[line * W + x] = rgb(pal(16 + (attr & 3) * 4 + c));
          }
        }
      }
    }
    // A cutscene is the game's whole screen: what is left clear for the map to show through on the
    // field (the hidden columns, the lines of bank $1C) is black there, as the game shows it.
    if (scening) for (let i = 0; i < px.length; i++) if (!px[i]) px[i] = 0xff000000;
    ctx.putImageData(image, 0, 0);
    // Where the field lies on the level's map: the camera (src/take-pack.ts); a cutscene's place is
    // the page's.
    if (!state[1]) return run.last;
    run.last = { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) };
    return run.last;
  },
  /** A frame off the map (a card, Krusty's count, a fade): the game's own screen. */
  scene(f, ctx) {
    scening = true;
    run.draw(f, ctx);
    scening = false;
    return true;
  },
  onFrame() {
    const lvl = MAPS[(page?.cur ?? 1) - 1];
    const taken = ITEMS.items.filter((i) => levelOf.get(i.map) === lvl?.n && i.taken !== null && i.taken <= window.takeFrame).length;
    if (taken !== itemsTaken) (itemsTaken = taken), showItems();
  },
  writesOf(f, each) {
    let p = offsets[f];
    p += 2 + 3 * (data[p] | (data[p + 1] << 8));
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let i = 0; i < count; i++, p += 2) each(0x4000 + (data[p] & 0x3f), data[p + 1], data[p] & 0xc0);
  },
};

let page = null;
page = mountRunPage({
  title: 'The Simpsons: Bart vs. the World',
  levelWord: 'map',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => LEVELS + MAPS[n - 1].src,
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'ktwo’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by ktwo (TASVideos 6760M, best ending), played in FCEUX and replayed here frame for frame: Bart&#39;s way' },
  runTitle: 'ktwo&#39;s TAS as the game plays it: the camera window shows the game&#39;s frame (the field as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes (the same as FCEUX&#39;s), played through @xromdev/apu. At ×1 only',
  musicTitle: 'The music: what the driver writes when it steps its songs (its entry $80B0)',
  effectsTitle: 'The sound effects: what the driver writes when it steps its effects (its entries $863A, $8666)',
  css: '.isp{position:absolute;image-rendering:pixelated;pointer-events:none}.ring{position:absolute;border:3px solid var(--c);border-radius:50%;box-shadow:0 0 0 3px #0008,0 0 12px var(--c);pointer-events:auto;animation:ipulse 1.2s ease-in-out infinite}.ring b{position:absolute;left:50%;top:-22px;transform:translateX(-50%);background:var(--c);color:#000;font:bold 12px system-ui;padding:0 5px;border-radius:3px}.isp.glow{filter:drop-shadow(0 0 2px var(--c)) drop-shadow(0 0 3px var(--c))}@keyframes ipulse{50%{opacity:.55}}',
  layersBelow: '<div id="itemLayer"></div>',
  onZoom: () => showItems(),
  onPick: () => ((itemsTaken = -1), showItems()),
  headerHtml: iconToggle({ id: 'itemBox', icon: '<svg viewBox="0 0 24 24" fill="#ffcc33"><circle cx="12" cy="12" r="7"/></svg>', label: 'items', colour: '#ffcc33', count: 'itemN', checked: true, title: 'What the map lays out for Bart to take, each as the game draws it where the cartridge places it: gold the Krusty heads Krusty&#39;s card counts, blue points, pink Bartman, lives and rocket packs, green the rest; numbered in the order ktwo&#39;s run takes them; taken ones leave the map while the run plays' }),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});

/** The level's items on its map: the game's own picture always, a ring with the take's number on the switch. */
function showItems() {
  const lay = document.getElementById('itemLayer');
  const box = document.getElementById('itemBox');
  if (!lay || !page) return;
  const lvl = MAPS[page.cur - 1];
  const z = page.z, f = window.takeFrame;
  const list = ITEMS.items
    .filter((i) => levelOf.get(i.map) === lvl.n && !(i.taken !== null && f !== undefined && i.taken <= f))
    .map((i) => ({ ...i, x: i.x + placeOf.get(i.map).x, y: i.y + placeOf.get(i.map).y }));
  document.getElementById('itemN').textContent = `(${list.length})`;
  const mark = box.checked;
  lay.innerHTML = list.map((i) => {
    const lk = i.pic ? ITEMS.looks[i.pic] : { w: 8, h: 8, dx: 0, dy: 0 };
    const [c, what] = GROUPS[i.group] ?? GROUPS.other;
    const cx = i.x + lk.dx + lk.w / 2, cy = i.y + lk.dy + lk.h / 2;
    const ring = Math.max(34, (Math.max(lk.w, lk.h) + 14) * z);
    const pic = i.pic ? `<img class="isp${mark ? ' glow' : ''}" src="${LEVELS}items/${i.pic}.png" alt="" style="--c:${c};left:${(i.x + lk.dx) * z}px;top:${(i.y + lk.dy) * z}px;width:${lk.w * z}px">` : '';
    const title = `${i.name} (${what}): x ${i.x}, y ${i.y}${i.taken !== null ? `, taken on frame ${i.taken}` : ''}`;
    return pic + (mark || !i.pic ? `<div class="ring" style="--c:${c};left:${cx * z - ring / 2}px;top:${cy * z - ring / 2}px;width:${ring}px;height:${ring}px" title="${title}">${i.num ? `<b>${i.num}</b>` : ''}</div>` : '');
  }).join('');
}
document.getElementById('itemBox').onchange = showItems;
showItems();
