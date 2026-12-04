// RoboCop 3's run for the shared maps page (src/maps-run → libs/maps-run): dragonxyk's TAS over the
// maps. The run is packed by src/take-pack.ts from this NES's replay of the movie (in step with
// FCEUX, STATUS §3): per frame the page level, the camera (to the pixel: STATUS §5), the PPU's
// control and mask, the field's scroll, the MMC1's CHR banks line by line, the sprite memory, the
// palette and the four nametables, and the sound chip's writes with their owner (STATUS §7). The
// field — the map's 21 tile rows, frame lines 59-226, under the status bar — is drawn as the PPU
// draws it and laid on the map.
//
// The page's levels are src/maps.ts's in the game's order. The side areas behind the doors, which
// the TAS passes by, are played by a walk of ours (src/detours.ts), packed after the run's frames:
// the levels are played in the page's order, so the park follows level 1 and the refinery level 2.
//
// The pickups (src/items.ts → items.json): the game's own picture of each where its map's list puts
// it (src/objects-table.ts's kinds/<kind>.png, placed from the slot), and with the switch on a glow
// and a ring with the order dragonxyk's run takes it in; while the run plays, those it has taken by
// the frame shown leave the map.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';

const W = 256, TOP = 59, H = 168;
const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
/** The pickups on the maps (src/items.ts). */
const ITEMS = (await (await fetch(LEVELS + 'items.json')).json()).items;
/** What each pickup gives, by its kind (the status bar's message as the run takes one). */
const GIVES = { 0x21: 'fuel', 0x22: 'smart bomb', 0x23: 'repair', 0x25: 'fire power', 0x26: 'efficiency', 0x27: 'missiles' };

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
/** Drawing a cutscene: the frame off the map drawn as the game shows it. */
let scening = false;
/** The bank run a frame line is drawn with (its first byte: the run's first line). */
const runOf = (line) => {
  let r = 0;
  for (let k = 1; k < state[12]; k++) if (state[BANKS + 9 * k] <= line) r = k;
  return BANKS + 9 * r + 1;
};
/** A CHR byte at PPU address `a` through the banks of the run at `bank`. */
const chrAt = (bank, a) => chr[state[bank + (a >> 10)] * 0x400 + (a & 0x3ff)];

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
    const flag = new Uint8Array(frames), lit = new Uint8Array(frames);
    let o = 10;
    for (let f = 0; f < frames; f++) {
      offsets[f] = o;
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      if (f % 600 === 0) keys.push(s.slice());
      level[f] = s[0];
      // The take's field flag, and the picture lit (PPUMASK's background bit, a background colour not
      // black): shown.js makes the page's 1 / 2 / 0 of them below.
      flag[f] = s[1] ? 1 : 0;
      lit[f] = litOf(s[7], s.subarray(PAL, PAL + 16));
    }
    // A level is played from the first frame its field is on the map to the last: the screen
    // between levels is left out, the run jumping from level to level; the frames inside without the
    // field are shown's below (played on while lit, else cut or played as cutscenes).
    const first = new Map(), last = new Map();
    for (let f = 1; f < frames; f++) {
      if (!flag[f] || !lit[f] || !level[f]) continue;
      if (!first.has(level[f])) first.set(level[f], f);
      last.set(level[f], f);
    }
    const spans = [...first].map(([n, a]) => [n, a, last.get(n)]).sort((p, q) => p[0] - q[0]);
    // Shown (shown.js): 1 the field on the map; 2 the game lit but off the map inside a span, after its
    // first field frame — never cut, drawn by scene; 0 dark, or before a span's first field frame —
    // the page cuts those with its cutscenes switch off.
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
    // Off the map (a fade, the screen between levels) the window keeps its place, dark — unless it is
    // drawn as a cutscene (scene below): then the game's own screen, the same lines 59-226.
    if (!state[1] && !scening) {
      px.fill(0xff000000);
      ctx.putImageData(image, 0, 0);
      return run.last;
    }
    const ctrl = state[6], mask = state[7];
    const planeX = state[8] | (state[9] << 8), planeY = state[10] | (state[11] << 8);
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    for (let y = 0; y < H; y++) {
      const line = TOP + y;
      const bank = runOf(line);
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
    ctx.putImageData(image, 0, 0);
    // Where the field lies on the level's map: the camera (src/take-pack.ts); a cutscene's place is
    // the page's.
    if (!state[1]) return run.last;
    run.last = { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) };
    return run.last;
  },
  /** A frame off the map (the title, the screen between levels, a fade; before a side area, our walk's
   *  way to its door): the game's own screen. */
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

// Set once the page is up: its hooks (onPick, onZoom) may come while it is built.
let page = null;
page = mountRunPage({
  title: 'RoboCop 3',
  levelWord: 'map',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => LEVELS + MAPS[n - 1].src,
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'dragonxyk’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by dragonxyk (TASVideos 1178M), played in FCEUX and replayed here frame for frame: RoboCop&#39;s way' },
  runTitle: 'dragonxyk&#39;s TAS as the game plays it: the camera window shows the game&#39;s frame (the field under the status bar as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes (the same as FCEUX&#39;s), played through @xromdev/apu. At ×1 only',
  musicTitle: 'The music: the channels the level songs and the two tunes started (requests $1D, $1E, $22-$26)',
  effectsTitle: 'The sound effects: the channels every other request started',
  css: '.isp{position:absolute;image-rendering:pixelated;pointer-events:none}.isp.glow{filter:drop-shadow(0 0 2px #ffcf3a) drop-shadow(0 0 4px #ffcf3a)}.item{position:absolute;border:3px solid #ffcf3a;border-radius:50%;box-shadow:0 0 0 3px #0008,0 0 14px #ffcf3a;pointer-events:none;animation:ipulse 1.2s ease-in-out infinite}.item b{position:absolute;left:50%;top:-22px;transform:translateX(-50%);background:#ffcf3a;color:#000;font:bold 12px system-ui;padding:0 5px;border-radius:3px}.item.off{border-style:dashed;animation:none;opacity:.8}@keyframes ipulse{50%{opacity:.55}}',
  layersBelow: '<div id="itemLayer"></div>',
  headerHtml: iconToggle({ id: 'itemBox', icon: `<img src="${LEVELS}kinds/25.png" alt="">`, label: 'pickups', colour: '#ffcf3a', count: 'itemN', checked: true, title: 'What RoboCop picks up — fuel, fire power, missiles, efficiency: the game&#39;s own picture where the map&#39;s list puts it, numbered in the order dragonxyk&#39;s run takes them (a dashed ring: one the run passes by); taken ones leave the map while the run plays' }),
  onPick: () => showItems(),
  onZoom: () => showItems(),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});

/** How many pickups the run had taken on the frame last drawn (the layer is redrawn when it changes). */
let itemsTaken = -1;
run.onFrame = () => {
  const f = window.takeFrame;
  const taken = ITEMS.filter((it) => it.taken !== null && f !== undefined && it.taken <= f).length;
  if (taken !== itemsTaken) (itemsTaken = taken), showItems();
};

/** The pickups on the page's map: the picture always, the switch adding a glow and a ring. */
function showItems() {
  const lay = document.getElementById('itemLayer');
  if (!lay || !page) return;
  const map = MAPS[page.cur - 1]?.maps[0];
  const z = page.z;
  const f = window.takeFrame;
  const list = ITEMS.filter((it) => it.map === map && !(it.taken !== null && f !== undefined && it.taken <= f));
  document.getElementById('itemN').textContent = `(${list.length})`;
  const mark = document.getElementById('itemBox').checked;
  const ring = Math.max(36, 36 * z);
  lay.innerHTML = list
    .map((it) => {
      const cx = it.left + it.w / 2;
      const cy = it.top + it.h / 2;
      const what = `${GIVES[it.kind]} ($${it.kind.toString(16).toUpperCase()})`;
      const pic = `<img class="isp${mark ? ' glow' : ''}" src="${LEVELS}${it.img}" alt="" style="left:${it.left * z}px;top:${it.top * z}px;width:${it.w * z}px;height:${it.h * z}px">`;
      if (!mark) return pic;
      const title = `${what}: x ${it.left}, y ${it.top}${it.walk ? ', taken by our walk' : it.taken !== null ? `, taken on frame ${it.taken}` : it.map.endsWith('a1') ? ', on a ledge out of our walk’s reach' : ', not taken by the run'}`;
      return pic + `<div class="item${it.n || it.walk ? '' : ' off'}" style="left:${cx * z - ring / 2}px;top:${cy * z - ring / 2}px;width:${ring}px;height:${ring}px" title="${title}">${it.n ? `<b>${it.n}</b>` : ''}</div>`;
    })
    .join('');
}
document.getElementById('itemBox').onchange = showItems;
showItems();
