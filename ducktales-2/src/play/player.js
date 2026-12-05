// DuckTales 2's run for the shared maps page (src/maps-run → libs/maps-run): McBobX's best-ending TAS
// over the maps. The run is packed by src/take-pack.ts from this NES's replay of the movie (in step
// with FCEUX, STATUS §3): per frame the page level, the field's place on the map (the camera,
// src/camera.ts), the PPU's control and mask, the field's first line, its scroll by lines, the sprite
// memory, the palette, the two nametables (side by side), the CHR-RAM, and the sound chip's writes.
// The field — from the line after the status bar to line 239 — is drawn as the PPU draws it and laid
// on the map.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';

const W = 256, LAST = 239;
const MAP = 2, SCROLL = 16, OAM = 48, PAL = 304, NT = 336, CHR = 2384;
const PUBLIC = !!window.TAKE_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
/** The field (from line 51: the status bar, then the split's three blank lines): the window's height. */
const TOP = 51, H = LAST + 1 - TOP;

let image, px;
const bgOpaque = new Uint8Array(W * H);
let data, frames, size, offsets, keys, state;

async function gunzip(url) {
  const res = await fetch(url);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

const rgb = (i) => { const c = NES_RGB[i & 0x3f]; return 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff); };
const pal = (i) => state[PAL + ((i & 0x13) === 0x10 ? i & 0x0f : i)];
const i16 = (lo, hi) => ((hi << 8) | lo) << 16 >> 16;
/** Drawing a cutscene: the frame off the map drawn as the game shows it. */
let scening = false;
/** The field's scroll on a frame line: [x, y at line 0], from src/take-pack.ts' runs. */
const scrollOf = (line) => {
  let b = SCROLL + 1;
  for (let k = 1; k < state[SCROLL]; k++) if (state[SCROLL + 1 + 5 * k] <= line) b = SCROLL + 1 + 5 * k;
  return [state[b + 1] | (state[b + 2] << 8), state[b + 3] | (state[b + 4] << 8)];
};

const run = {
  async load() {
    data = PUBLIC ? unpackTake(await gunzip(window.TAKE_PACK)) : await gunzip(LEVELS + 'take.bin.gz');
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
    // A level is played from the first frame its field is on the map to the last: the screens
    // between levels are left out; the frames inside without the field (a fade, a door's dark) are
    // shown's below (played on while lit, else cut or played as cutscenes).
    const first = new Map(), last = new Map();
    for (let f = 1; f < frames; f++) {
      if (!flag[f] || !lit[f] || !level[f]) continue;
      if (!first.has(level[f])) first.set(level[f], f);
      last.set(level[f], f);
    }
    const spans = [...first].map(([n, a]) => [n, a, last.get(n)]).sort((p, q) => p[1] - q[1]);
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
    // Off the map (the title, a story screen, a fade) the window keeps its place, dark — unless it is
    // drawn as a cutscene (scene below): then the game's own screen.
    if (!state[1] && !scening) {
      px.fill(0xff000000);
      ctx.putImageData(image, 0, 0);
      return run.last;
    }
    const ctrl = state[6], mask = state[7];
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    const first = state[8];
    for (let y = 0; y < H; y++) {
      const line = TOP + y;
      if (line < first) { px.fill(0, y * W, (y + 1) * W); bgOpaque.fill(0, y * W, (y + 1) * W); continue; }
      const [planeX, planeY] = scrollOf(line);
      const py = (planeY + line) % 240, row = py >> 3, fy = py & 7;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (x < 8 && !(mask & 0x02)) { px[i] = 0; bgOpaque[i] = 0; continue; }
        if (!(mask & 0x08)) { px[i] = backdrop; bgOpaque[i] = 0; continue; }
        const wx = (planeX + x) & 511, pxl = wx & 255, cx = pxl >> 3;
        const page = NT + (wx >> 8) * 0x400;
        const tile = state[page + row * 32 + cx];
        const attr = state[page + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
        const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
        const a = CHR + bgTable + tile * 16 + fy, b = 7 - (pxl & 7);
        const c = ((state[a] >> b) & 1) | (((state[a + 8] >> b) & 1) << 1);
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
          const lo = state[CHR + base + r], hi = state[CHR + base + r + 8];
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
    // The field's place on the map is its first line's; the window starts TOP − first lines above it
    // (a cutscene's place is the page's).
    if (!state[1]) return run.last;
    run.last = { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) - (first - TOP) };
    return run.last;
  },
  /** A frame off the map (the title, the story screens, a fade): the game's own screen. */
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

/** What the levels' lists place to open, the hidden treasures and the breakable blocks (src/items.ts):
 *  where each lies, when the run uses it up; `hidden` ones go to the "never seen" layer. */
const ITEMS = await fetch(LEVELS + 'items.json').then((r) => (r.ok ? r.json() : { items: [] })).then((j) => j.items);
/** What of each map the run never puts on screen (src/run-seen.ts): boxes per page level. */
const UNSEEN = await fetch(LEVELS + 'unseen.json').then((r) => (r.ok ? r.json() : { levels: {} })).then((j) => j.levels);

let page = null;

page = mountRunPage({
  title: 'DuckTales 2',
  css: '.isp{position:absolute;image-rendering:pixelated;pointer-events:none}.isp.glow{filter:drop-shadow(0 0 2px #ffcf3a) drop-shadow(0 0 4px #ffcf3a)}.isp.hid{filter:drop-shadow(0 0 2px #d070ff) drop-shadow(0 0 4px #d070ff)}.item{position:absolute;border:3px solid #ffcf3a;border-radius:50%;box-shadow:0 0 0 3px #0008,0 0 14px #ffcf3a;pointer-events:none}.item.hid{border-color:#d070ff;box-shadow:0 0 0 3px #0008,0 0 14px #d070ff}.item b{position:absolute;left:50%;top:-22px;transform:translateX(-50%);background:#ffcf3a;color:#000;font:bold 12px system-ui;padding:0 5px;border-radius:3px}.item.off{border-style:dashed;opacity:.8}.blk{position:absolute;box-sizing:border-box;border:2px solid #d070ff;box-shadow:0 0 6px #d070ff}.blk.up{border-style:dashed}.uns{position:absolute;background:repeating-linear-gradient(45deg,#0007 0 6px,#0003 6px 12px);outline:1px dashed #9aa4}',
  layersBelow: '<div id="unseenLayer"></div><div id="itemLayer"></div>',
  headerHtml:
    iconToggle({ id: 'itemBox', icon: `<img src="${LEVELS}kinds/66.png" alt="">`, label: 'items', colour: '#ffcf3a', count: 'itemN', checked: false, title: 'What the levels&#39; lists place to open: the chests and big chests as the game draws each, where it lies; numbered in the order McBobX&#39;s run opens them (a dashed ring: one the run leaves)' }) +
    iconToggle({ id: 'hidBox', icon: `<img src="${LEVELS}kinds/2f.png" alt="">`, label: 'never seen', colour: '#d070ff', count: 'hidN', checked: false, title: 'What a player does not see: the hidden treasures (never drawn until the cane or the pogo strikes the spot: diamonds, ice cream, chests), the big chests that hold the pieces of the treasure map, and the breakable blocks (boxes; a dashed box: only after Gyro&#39;s upgrade)' }) +
    iconToggle({ id: 'unsBox', icon: '<span style="display:inline-block;width:14px;height:14px;background:repeating-linear-gradient(45deg,#9aa 0 3px,#0000 3px 6px)"></span>', label: 'not in the run', colour: '#9aa4aa', count: 'unsN', checked: false, title: 'The parts of the map McBobX&#39;s run never puts on screen (the camera&#39;s window over every frame of the run joined): hatched' }),
  onPick: () => showItems(),
  onZoom: () => showItems(),
  levelWord: 'level',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => LEVELS + MAPS.find((l) => l.n === n).src,
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'McBobX’s best-ending TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'Best-ending TAS by McBobX (TASVideos 7098M), played in FCEUX and replayed here frame for frame: Scrooge&#39;s way' },
  runTitle: 'McBobX&#39;s best-ending TAS as the game plays it: the camera window shows the game&#39;s frame (the field under the status bar as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  onMouse: (x, y) => {
    const el = document.getElementById('pos');
    if (el) el.textContent = `x ${x} y ${y}`;
  },
});

/** Which items the frame last drawn shows (the layer is redrawn when it changes): one used up is
 *  gone from the frame it is used. */
let itemsKey = '';
const showing = (it, f) => f === undefined || !(it.taken !== null && it.taken <= f);
run.onFrame = () => {
  const f = window.takeFrame;
  const key = ITEMS.map((it) => +showing(it, f)).join('');
  if (key !== itemsKey) (itemsKey = key), showItems();
};

/** The items on the page's map, each switch its own: the picture with a glow and a ring. */
function showItems() {
  const lay = document.getElementById('itemLayer');
  if (!lay || !page) return;
  const z = page.z;
  const f = window.takeFrame;
  const here = ITEMS.filter((it) => it.level === page.cur && showing(it, f));
  const on = { item: document.getElementById('itemBox').checked, hid: document.getElementById('hidBox').checked };
  document.getElementById('itemN').textContent = `(${here.filter((it) => !it.hidden).length})`;
  document.getElementById('hidN').textContent = `(${here.filter((it) => it.hidden && it.kind !== -1).length} + ${here.filter((it) => it.kind === -1).length} blocks)`;
  const uns = UNSEEN[page.cur] ?? [];
  document.getElementById('unsN').textContent = `(${uns.length})`;
  document.getElementById('unseenLayer').innerHTML = document.getElementById('unsBox').checked
    ? uns.map(([x, y, w, h]) => `<div class="uns" style="left:${x * z}px;top:${y * z}px;width:${w * z}px;height:${h * z}px"></div>`).join('')
    : '';
  const ring = Math.max(32, 32 * z);
  lay.innerHTML = here
    .filter((it) => (it.hidden ? on.hid : on.item))
    .map((it) => {
      if (it.kind === -1) {
        const title = `${it.name} (block $${it.block.toString(16).toUpperCase()}) at x ${it.x}, y ${it.y}`;
        return `<div class="blk${it.block >= 0xf4 ? ' up' : ''}" style="left:${it.x * z}px;top:${it.y * z}px;width:${it.w * z}px;height:${it.h * z}px" title="${title}"></div>`;
      }
      const cls = it.hidden ? 'hid' : 'glow';
      const pic = `<img class="isp ${cls}" src="${LEVELS}${it.img}" alt="" style="left:${it.x * z}px;top:${it.y * z}px;width:${it.w * z}px;height:${it.h * z}px">`;
      const cx = it.x + it.w / 2;
      const cy = it.y + it.h / 2;
      const id = it.kind.toString(16).toUpperCase().padStart(2, '0');
      const title = `${it.name} ($${id})${it.note ? `: ${it.note}` : ''}, entry ${it.entry} of the level&#39;s row ${it.row} list, at x ${it.x}, y ${it.y}${it.taken !== null ? `, used by the run on frame ${it.taken}` : ', left by the run'}`;
      return pic + `<div class="item ${it.hidden ? 'hid' : ''}${it.n ? '' : ' off'}" style="left:${cx * z - ring / 2}px;top:${cy * z - ring / 2}px;width:${ring}px;height:${ring}px" title="${title}">${it.n ? `<b>${it.n}</b>` : ''}</div>`;
    })
    .join('');
}
document.getElementById('itemBox').onchange = showItems;
document.getElementById('hidBox').onchange = showItems;
document.getElementById('unsBox').onchange = showItems;
showItems();
