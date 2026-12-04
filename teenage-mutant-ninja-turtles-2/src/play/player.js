// TMNT II's run for the shared maps page (src/maps-run → libs/maps-run): Baxter's TAS over the
// maps. The run is packed by src/take-pack.ts from this NES's replay of the movie (in step with
// FCEUX, STATUS §3): per frame the page level, the field's place on the map, the PPU's control and
// mask, the field's scroll by lines, the MMC3's CHR banks line by line, the sprite memory, the
// palette and the four nametables, and the sound chip's writes. The field — frame lines 48-239,
// under the status bar — is drawn as the PPU draws it and laid on the map.
//
// The page's levels are src/maps.ts's in the game's order.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';
import { unpackTake } from '/src/maps-run/take-codec.js';

const W = 256, TOP = 48, H = 192;
const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88, SCROLL = 4480;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
/** The pizzas the scripts place (src/items.ts): where each lies, when it is placed and taken. */
const ITEMS = (await (await fetch(LEVELS + 'items.json')).json()).items;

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
/** The bank run a frame line is drawn with (its first byte: the run's first line). */
const runOf = (line) => {
  let r = 0;
  for (let k = 1; k < state[12]; k++) if (state[BANKS + 9 * k] <= line) r = k;
  return BANKS + 9 * r + 1;
};
/** The field's scroll on a frame line, from the runs of src/take-pack.ts: [x, y at line 0]. The
 *  street's field wraps (its rows count on mod 192: two runs); the scenes with a band of their own
 *  scroll have more. */
const scrollOf = (line) => {
  let b = SCROLL + 1;
  for (let k = 1; k < state[SCROLL]; k++) if (state[SCROLL + 1 + 5 * k] <= line) b = SCROLL + 1 + 5 * k;
  return [state[b + 1] | (state[b + 2] << 8), state[b + 3] | (state[b + 4] << 8)];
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
    const level = new Uint8Array(frames);
    const flag = new Uint8Array(frames), lit = new Uint8Array(frames), field = new Uint8Array(frames);
    let o = 10;
    for (let f = 0; f < frames; f++) {
      offsets[f] = o;
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      if (f % 600 === 0) keys.push(s.slice());
      level[f] = s[0];
      // The take's field flag and the picture lit (PPUMASK's background bit on, a background colour
      // not black): the level's field is on the map where both are (src/maps-run/shown.js).
      flag[f] = s[1];
      lit[f] = litOf(s[7], s.subarray(PAL, PAL + 16));
      field[f] = flag[f] & lit[f];
    }
    // A level is played from the first frame its field is on the map to the last: the screens
    // between scenes and the dark frames inside are the page's cutscenes — cut, or the game's own
    // screen (scene below); a lit frame inside off the map is the play, never cut.
    const first = new Map(), last = new Map();
    for (let f = 1; f < frames; f++) {
      if (!field[f] || !level[f]) continue;
      if (!first.has(level[f])) first.set(level[f], f);
      last.set(level[f], f);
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
    // Off the map (a fade, the screen between scenes) the window keeps its place, dark — unless it is
    // drawn as a cutscene (scene below): then the game's own screen, its lines 48-239.
    if (!state[1] && !scening) {
      px.fill(0xff000000);
      ctx.putImageData(image, 0, 0);
      return run.last;
    }
    const ctrl = state[6], mask = state[7];
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    // The lines above the field's first (state[13]) are drawn before the field's IRQ — on the street
    // 48-58, black under the status bar: left clear, the map showing through.
    const first = state[13] || TOP;
    for (let y = 0; y < H; y++) {
      const line = TOP + y;
      if (line < first) { px.fill(0, y * W, (y + 1) * W); bgOpaque.fill(0, y * W, (y + 1) * W); continue; }
      const bank = runOf(line);
      const [planeX, planeY] = scrollOf(line);
      const py = (planeY + line) % 480, row = (py % 240) >> 3, fy = py & 7, top = py >= 240 ? 2 : 0;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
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
      for (let y = 0; y < H; y++) {
        const line = TOP + y;
        if (line < first) continue;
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
            if (!c || (attr & 0x20 && bgOpaque[y * W + x])) continue;
            px[y * W + x] = rgb(pal(16 + (attr & 3) * 4 + c));
          }
        }
      }
    }
    // A cutscene is the game's whole screen: what is left clear for the map to show through on the
    // field (the hidden columns, the lines above the field's first) is black there, as the game
    // shows it.
    if (scening) for (let i = 0; i < px.length; i++) if (!px[i]) px[i] = 0xff000000;
    ctx.putImageData(image, 0, 0);
    // Where the field lies on the scene's map: the camera (src/take-pack.ts); a cutscene's place is
    // the page's.
    if (!state[1]) return run.last;
    run.last = { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) };
    // The Technodrome's escalator laid out (src/escalator.ts): while the walls slide the field goes
    // down the shaft with them, and after it the rest of the Technodrome lies the shaft's way on.
    const o = escalatorWay(state[0], f);
    run.last.x += o;
    run.last.y += o;
    return run.last;
  },
  /** A frame off the map (the title, the screens between scenes, a fade): the game's own screen. */
  scene(f, ctx) {
    scening = true;
    run.draw(f, ctx);
    scening = false;
    return true;
  },
  writesOf(f, each) {
    let p = offsets[f];
    p += 2 + 3 * (data[p] | (data[p + 1] << 8));
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let i = 0; i < count; i++, p += 2) each(0x4000 + (data[p] & 0x3f), data[p + 1], data[p] & 0xc0);
  },
};

/** The Technodrome's escalator (src/escalator.ts): the scene's map with the shaft laid out. */
const ESC = await (await fetch(LEVELS + 'escalator.json')).json();
let unrolled = false;
/** How far down and right the field lies on the laid-out map on frame f of page level n. */
function escalatorWay(n, f) {
  if (!unrolled || n !== ESC.page || f === undefined || f < ESC.from) return 0;
  return f <= ESC.to ? ESC.t[f - ESC.from] : ESC.d;
}

/** The route is off on every scene when the page opens (the user's choice for this game); the
 *  switch then keeps what the viewer sets. */
let pathOn = false;
function pathFor() {
  const box = document.getElementById('trailBox');
  if (!box) return;
  box.onclick ??= () => {
    pathOn = box.checked;
  };
  if (box.checked !== pathOn) (box.checked = pathOn), box.dispatchEvent(new Event('change'));
}

let page = null;
page = mountRunPage({
  title: 'Teenage Mutant Ninja Turtles II',
  levelWord: 'scene',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => LEVELS + (unrolled && n === ESC.page ? `${ESC.scene}-unrolled.png` : MAPS[n - 1].src),
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'Baxter’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by Baxter (TASVideos 571M), played in FCEUX and replayed here frame for frame: Donatello&#39;s way' },
  runTitle: 'Baxter&#39;s TAS as the game plays it: the camera window shows the game&#39;s frame (the field under the status bar as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs: the writes of the sound driver&#39;s slots that play a song (pulse 1 and 2, the triangle, the noise and the samples)',
  effectsTitle: 'The sound effects: the writes of the slots that play an effect (pulse 1 and the noise, now and then pulse 2)',
  css: '.isp{position:absolute;image-rendering:pixelated;pointer-events:none}.isp.glow{filter:drop-shadow(0 0 2px #ffcf3a) drop-shadow(0 0 4px #ffcf3a)}.item{position:absolute;border:3px solid #ffcf3a;border-radius:50%;box-shadow:0 0 0 3px #0008,0 0 14px #ffcf3a;pointer-events:none;animation:ipulse 1.2s ease-in-out infinite}.item b{position:absolute;left:50%;top:-22px;transform:translateX(-50%);background:#ffcf3a;color:#000;font:bold 12px system-ui;padding:0 5px;border-radius:3px}.item.off{border-style:dashed;animation:none;opacity:.8}@keyframes ipulse{50%{opacity:.55}}',
  layersBelow: '<div id="itemLayer"></div>',
  headerHtml:
    iconToggle({
      id: 'escBox',
      icon: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 2l12 12M14 8v6H8"/></svg>',
      label: 'escalator laid out',
      colour: '#4fc3f7',
      title: `The Technodrome&#39;s escalator laid out: while the camera stands at x ${ESC.x0} (movie frames ${ESC.from}-${ESC.to}) the game redraws the shaft&#39;s walls sliding up and left, ${ESC.d} px in all. On: the map shows the shaft that long, down and to the right, the walls in the colour the ride showed most at each point, and the run goes down it`,
    }) +
    iconToggle({ id: 'itemBox', icon: `<img src="${LEVELS}kinds/8b.png" alt="">`, label: 'pizzas', colour: '#ffcf3a', count: 'itemN', checked: true, title: 'The pizzas the scenes&#39; scripts place: the game&#39;s own picture where it lies in Baxter&#39;s run, numbered in the order the run takes them (a dashed ring: one the run leaves); while the run plays a pizza shows from the frame it is placed to the frame it is taken' }),
  onPick: (n) => {
    pathFor();
    showItems();
    const label = document.getElementById('escBox')?.closest('label');
    if (label) label.style.display = n === ESC.page ? '' : 'none';
  },
  onZoom: () => showItems(),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});

/** Which pizzas the frame last drawn shows (the layer is redrawn when it changes). */
let itemsKey = '';
const showing = (it, f) => f === undefined || (it.frame <= f && !(it.taken !== null && it.taken <= f));
run.onFrame = () => {
  const f = window.takeFrame;
  const key = ITEMS.map((it) => +showing(it, f)).join('');
  if (key !== itemsKey) (itemsKey = key), showItems();
};

/** The pizzas on the page's map: the picture always, the switch adding a glow and a ring. */
function showItems() {
  const lay = document.getElementById('itemLayer');
  if (!lay || !page) return;
  const z = page.z;
  const f = window.takeFrame;
  const list = ITEMS.filter((it) => it.level === page.cur && showing(it, f));
  document.getElementById('itemN').textContent = `(${list.length})`;
  const mark = document.getElementById('itemBox').checked;
  const ring = Math.max(36, 36 * z);
  lay.innerHTML = list
    .map((it) => {
      // On the laid-out shaft a pizza placed after the ride lies the shaft's way on.
      const o = escalatorWay(it.level, it.frame);
      const x = it.x + o;
      const y = it.y + o;
      const cx = x + it.w / 2;
      const cy = y + it.h / 2;
      const pic = `<img class="isp${mark ? ' glow' : ''}" src="${LEVELS}${it.img}" alt="" style="left:${x * z}px;top:${y * z}px;width:${it.w * z}px;height:${it.h * z}px">`;
      if (!mark) return pic;
      const title = `pizza ($8B): placed on frame ${it.frame} at x ${it.x}, y ${it.y}${it.taken !== null ? `, taken on frame ${it.taken}` : ', left by the run'}`;
      return pic + `<div class="item${it.n ? '' : ' off'}" style="left:${cx * z - ring / 2}px;top:${cy * z - ring / 2}px;width:${ring}px;height:${ring}px" title="${title}">${it.n ? `<b>${it.n}</b>` : ''}</div>`;
    })
    .join('');
}
document.getElementById('itemBox').onchange = showItems;
showItems();

// The escalator switch: the Technodrome's map swaps for the laid-out one, the run's place with it.
document.getElementById('escBox').checked = false;
document.getElementById('escBox').onchange = (e) => {
  unrolled = e.target.checked;
  page.pick(page.cur);
};
const escLabel = document.getElementById('escBox').closest('label');
if (escLabel) escLabel.style.display = page.cur === ESC.page ? '' : 'none';
