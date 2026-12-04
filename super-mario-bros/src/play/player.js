// Super Mario Bros.' run for the shared maps page (src/maps-run → libs/maps-run): HappyLee and
// Mars608's warpless TAS (TASVideos 3728M) over the 32 level maps. The run is packed by
// src/take-pack.ts from the run in step with FCEUX: per frame where the screen lies on its level's
// map, the sprite memory, the palette and both nametable pages, and the sound chip's writes with
// their owner. The frame is drawn as the PPU draws it — the status bar down to the split with its
// own scroll, the field below with the camera's (STATUS §11) — and laid on the map whole.
// The public build (src/public.ts, window.CART_PACK set) reads no ROM: cart.bin.gz holds the pattern
// tables; the files sit beside the bundled player.
import { NES_RGB } from '/xrom-libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/xrom-libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';
import { shifter } from '/src/play/places.js';

const OAM = 16, PAL = 272, CIRAM = 304;
const PUBLIC = !!window.CART_PACK;
/** The maps, the run and the path: out/levels in the workshop, beside the page when public. */
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json): every area of a level a piece of its own, whole. */
const MAPS = (await (await fetch(LEVELS + 'maps.json', PUBLIC ? {} : { cache: 'no-store' })).json()).levels;
/**
 * Where each piece lay when the run was packed (src/take-pack.ts): a piece moved since (the seams,
 * saved or still being moved here) takes its frames along at once (places.js). None on the site.
 */
const PLACES = PUBLIC ? null : await fetch(LEVELS + 'take-places.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null), () => null);
let shiftOf = shifter(PLACES?.places, MAPS);
/**
 * The run's spans per world and each level's first frame shown (src/take-pack.ts → run-marks.json):
 * the page has them before the run is loaded, so the slider lies over the world shown and the levels'
 * marks are on it before the run is first played. None, no marks (the slider as before).
 */
const MARKS = await fetch(LEVELS + 'run-marks.json', PUBLIC ? {} : { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null), () => null);
/** Per level (1-32) the first frame it is shown on (the marks on its world's slider). */
const levelStart = new Map(Object.entries(MARKS?.levels ?? {}).map(([n, f]) => [Number(n), f]));
/** The seam editor's hooks into the page's zoom and level switch (set further down, workshop only). */
const seamHooks = {};
let image, px;
/** Where the last frame with a level on screen was laid (kept while none is). */
let lastAt = { x: 0, y: 0 };
const bgOpaque = new Uint8Array(256 * 240);
let chr, data, frames, size, offsets, keys, state;
/** The state a frame is drawn from (the run's, or a level frame's rebuilt for a card), the frame whose
 * picture the canvas holds, and per frame the last one with a level on screen (0 none yet). */
let cur, drawnFrame = 0, lastShown;

async function gunzip(url) {
  const res = await fetch(url);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

const rgb = (i) => { const c = NES_RGB[i & 0x3f]; return 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff); };
const pal = (i) => cur[PAL + ((i & 0x13) === 0x10 ? i & 0x0f : i)];
/** Drawing a cutscene: a frame with no level on screen drawn as the game shows it, the place kept. */
let scening = false;

/** The state after frame f, rebuilt from the key before it. */
function stateOf(f) {
  f = Math.max(1, Math.min(frames, f));
  const k = Math.floor((f - 1) / 600);
  const st = keys[k].slice();
  for (let g = k * 600 + 2; g <= f; g++) {
    let p = offsets[g];
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let n = 0; n < count; n++, p += 3) st[data[p] | (data[p + 1] << 8)] = data[p + 2];
  }
  return st;
}

const run = {
  async load() {
    chr = PUBLIC ? await gunzip(window.CART_PACK) : new Uint8Array(await (await fetch('/chr')).arrayBuffer());
    data = PUBLIC ? unpackTake(await gunzip('take.pack.gz')) : await gunzip(LEVELS + 'take.bin.gz');
    frames = data[4] | (data[5] << 8) | (data[6] << 16) | (data[7] * 0x1000000);
    size = data[8] | (data[9] << 8);
    state = new Uint8Array(size);
    offsets = new Uint32Array(frames + 1);
    lastShown = new Uint32Array(frames + 1);
    keys = [];
    const s = new Uint8Array(size);
    const spans = new Map();
    const flag = new Uint8Array(frames + 1), lit = new Uint8Array(frames + 1);
    let o = 10;
    // Frame f (1 on) is the f-th record; the whole state every 600 frames, for seeking.
    for (let f = 1; f <= frames; f++) {
      offsets[f] = o;
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      if (f % 600 === 1) keys.push(s.slice());
      lastShown[f] = s[0] ? f : lastShown[f - 1];
      // A level on screen (the take's world) and the picture lit, for the shared page's shown
      // (shown.js): a pipe's black is cut, a world card between a world's levels played.
      flag[f] = s[0] ? 1 : 0;
      // No level on screen (the card before each level, a pipe's black) is a cutscene, not play off
      // the map: never lit, so the cards between a world's levels are cut too with the switch off.
      lit[f] = s[0] ? litOf(s[7], s.subarray(PAL, PAL + 16)) : 0;
      if (s[0]) {
        const span = spans.get(s[0]) ?? [s[0], f, f];
        span[2] = f;
        spans.set(s[0], span);
      }
    }
    setTimeout(levelTicks, 100);
    const list = [...spans.values()].sort((a, b) => a[0] - b[0]);
    return { frames: frames + 1, spans: list, shown: shownOf({ frames: frames + 1, spans: list, flag, lit }) };
  },
  seek(f) {
    state.set(stateOf(f));
  },
  apply(f) {
    if (f < 1 || f > frames) return;
    let p = offsets[f];
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let k = 0; k < count; k++, p += 3) state[data[p] | (data[p + 1] << 8)] = data[p + 2];
  },
  draw(f, ctx) {
    if (!image) { image = ctx.createImageData(256, 240); px = new Uint32Array(image.data.buffer); }
    // No level on screen (the world card between levels, a pipe's black): the last level frame stays
    // where it was, not drawn anew (user, 2026-11-27: the card showed in the map's corner, the view
    // jumping there — a world's span holds its four levels and the cards between them). The shared
    // page cuts such frames, or plays them as cutscenes (scene below: the card itself, where the
    // window last stood).
    let st = state;
    if (!state[0] && !scening) {
      // Sought into a card, or the canvas holds another frame: the last level frame is drawn again
      // (its state rebuilt from the keys), at its place.
      const g = lastShown[f];
      if (!g || g === drawnFrame) return lastAt;
      st = stateOf(g);
      f = g;
    }
    cur = st;
    // A cutscene leaves the canvas holding no level frame.
    drawnFrame = scening ? 0 : f;
    const mapX = st[2] | (st[3] << 8), mapY = st[4] | (st[5] << 8);
    const ctrl = st[6], mask = st[7], split = st[8];
    const hudX = st[9] | (st[10] << 8), fieldX = st[11] | (st[12] << 8);
    const bgTable = (ctrl & 0x10) << 8, backdrop = rgb(pal(0));
    for (let line = 0; line < 240; line++) {
      const sx0 = line < split ? hudX : fieldX, row = line >> 3, fy = line & 7;
      for (let x = 0; x < 256; x++) {
        const i = line * 256 + x;
        if (!(mask & 0x08) || (x < 8 && !(mask & 0x02))) { px[i] = backdrop; bgOpaque[i] = 0; continue; }
        const pxl = (sx0 + x) & 511, col = pxl >> 3, page = col >> 5, cx = col & 31;
        const tile = st[CIRAM + page * 0x400 + row * 32 + cx];
        const attr = st[CIRAM + page * 0x400 + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
        const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
        const a = bgTable + tile * 16 + fy, b = 7 - (pxl & 7);
        const c = ((chr[a] >> b) & 1) | (((chr[a + 8] >> b) & 1) << 1);
        bgOpaque[i] = c ? 1 : 0;
        px[i] = c ? rgb(pal(p * 4 + c)) : backdrop;
      }
    }
    // Sprites: the first eight on a line, earlier ones over later ones.
    if (mask & 0x10) {
      const tall = (ctrl & 0x20) !== 0, height = tall ? 16 : 8;
      for (let line = 0; line < 240; line++) {
        const found = [];
        for (let k = 0; k < 64 && found.length < 8; k++) {
          const r = line - (st[OAM + k * 4] + 1);
          if (r >= 0 && r < height) found.push(k);
        }
        for (let n = found.length - 1; n >= 0; n--) {
          const k = found[n], tile = st[OAM + k * 4 + 1], attr = st[OAM + k * 4 + 2], sx = st[OAM + k * 4 + 3];
          let r = line - (st[OAM + k * 4] + 1);
          if (attr & 0x80) r = height - 1 - r;
          let base;
          if (tall) { base = ((tile & 1) << 12) | ((tile & 0xfe) << 4); if (r >= 8) { base += 16; r -= 8; } }
          else base = ((ctrl & 0x08) << 9) | (tile << 4);
          for (let j = 0; j < 8; j++) {
            const x = sx + j;
            if (x > 255 || (x < 8 && !(mask & 0x04))) continue;
            const bit = attr & 0x40 ? j : 7 - j;
            const c = ((chr[base + r] >> bit) & 1) | (((chr[base + r + 8] >> bit) & 1) << 1);
            if (!c || (attr & 0x20 && bgOpaque[line * 256 + x])) continue;
            px[line * 256 + x] = rgb(pal(16 + (attr & 3) * 4 + c));
          }
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    if (scening) return lastAt;
    const [dx, dy] = shiftOf(st[0], mapX, mapY + 1);
    lastAt = { x: mapX + dx, y: mapY + dy };
    return lastAt;
  },
  /** A frame with no level on screen (the title, a world card, a pipe's black): the game's own screen. */
  scene(f, ctx) {
    scening = true;
    run.draw(f, ctx);
    scening = false;
    return true;
  },
  writesOf(f, each) {
    if (f < 1 || f > frames) return;
    let p = offsets[f];
    p += 2 + 3 * (data[p] | (data[p + 1] << 8));
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let i = 0; i < count; i++, p += 2) each(0x4000 + (data[p] & 0x3f), data[p + 1], data[p] & 0xc0);
  },
};


const page = mountRunPage({
  title: 'Super Mario Bros.',
  levelWord: 'world',
  levels: MAPS.map((m) => ({ n: m.n, label: m.label })),
  // A world: its four levels, every area a piece of its own, whole (the seams move them); with
  // "objects" on, each piece's objects layer (src/objects.ts) over it, after all the pieces (so the
  // seams editor's pieces keep their places in the list).
  image: (n) => {
    const m = MAPS[n - 1];
    const pieces = m.pieces.map((p) => ({ src: `${LEVELS}maps/${p.src}.png`, x: p.x, y: p.y, w: p.w, h: p.h }));
    if (document.getElementById('objBox')?.checked) {
      for (const p of m.pieces) pieces.push({ src: `${LEVELS}objects/${p.id}.png`, x: p.x, y: p.y, w: p.w, h: p.h });
    }
    return { w: m.w, h: m.h, pieces };
  },
  field: { w: 256, h: 240 },
  zoom: 'fith',
  run,
  spans: MARKS?.spans,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'HappyLee and Mars608’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'Warpless TAS by HappyLee and Mars608 (tasvideos 3728M, 18:36.78), played in FCEUX and here in step with it; Mario&#39;s way through each level' },
  runTitle: 'TASVideos 3728M as the game plays it: the camera window shows the game&#39;s frame (the status bar and the field as the PPU draws them)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs: the writes of the engine&#39;s music handler ($F694)',
  effectsTitle: 'The sound effects: the writes of the pulse 1, pulse 2 and noise effect handlers ($F41B, $F57C, $F667) and the pause jingle',
  // The workshop's seam editor (not on the site), after Mighty Final Fight's.
  headerHtml: iconToggle({
    id: 'objBox',
    label: 'objects',
    colour: '#ffb347',
    title: 'The objects each area&#39;s enemy data puts (first quest), drawn where the game puts them, as the game draws them: enemies, fire bars, lifts, Bowser',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-5 3-9 7-9s7 4 7 9z"/><circle cx="9.5" cy="14" r="1"/><circle cx="14.5" cy="14" r="1"/><path d="M4 19h16"/></svg>',
  }) + (PUBLIC
    ? ''
    : iconToggle({
        id: 'seamBox',
        label: 'seams',
        colour: '#4cc9f0',
        title: 'Set the seams by eye: click a piece (an area, whole), move it with the arrows (8 px; with Shift 1 px, with Alt 64 px) or snap it with the buttons on its sides (to the next piece, or the level edge) and corners (against the neighbour, tops or bottoms even), then Save',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h7v16H4zM13 4h7v16h-7z"/><path d="M9 12h6M13 10l2 2-2 2"/></svg>',
      }) + '<span id="seamUi" hidden><span id="seamInfo" class="legend"></span> <button id="seamSave">Save</button> <button id="seamUndo">Reset this piece</button></span>'),
  css: '#lvTicks{position:absolute;pointer-events:none}#lvTicks i{position:absolute;top:0;width:2px;margin-left:-1px;background:#e6e9ef;opacity:.55;border-radius:1px}#lvTicks b{position:absolute;transform:translateX(-50%);font:600 10px/1 system-ui,sans-serif;color:#cfc8dc;pointer-events:auto;cursor:pointer;padding:1px 2px;border-radius:3px;white-space:nowrap}#lvTicks b:hover{background:#b48cff;color:#160b26}' + (PUBLIC
    ? ''
    : '.pcap{position:absolute;color:#cfd4de;font:600 13px system-ui;background:#000a;padding:1px 6px;border-radius:4px;pointer-events:none;white-space:nowrap}#pieces img.sel{outline:2px solid #4cc9f0;opacity:.75;z-index:1}#pieces img.moved{outline:1px dashed #4cc9f0}#seamHandles{position:absolute;left:0;top:0;z-index:3}#seamHandles button{position:absolute;width:24px;height:24px;margin:-12px 0 0 -12px;padding:0;border:1px solid #0b1420;border-radius:50%;background:#4cc9f0;color:#0b1420;font:700 14px/22px system-ui,sans-serif;cursor:pointer;box-shadow:0 1px 4px #000a}#seamHandles button:hover{background:#fff}'),
  layersAbove: PUBLIC ? '' : '<div id="capLayer"></div><div id="seamHandles"></div>',
  onPick: () => (seamHooks.pick?.(), seamHooks.caps?.(), setTimeout(levelTicks)),
  onZoom: () => (seamHooks.zoom?.(), seamHooks.caps?.()),
  onMouse: (x, y) => {
    const el = document.getElementById('pos');
    if (el) el.textContent = `x ${x} y ${y}`;
  },
});
document.getElementById('objBox').onchange = () => page.relayout();
if (!PUBLIC) seams();
levelTicks();

// ---------------------------------------------------------------- the levels on the run's slider
// After Cliffhanger's sections: the slider runs over the world shown, a mark where each of its
// levels starts (its first frame shown), its name under it (1-1 … 8-4); a click on the name takes
// the run there — before the run was ever played too (the slider's drag starts it there).
function levelTicks() {
  const seek = document.getElementById('tkSeek');
  if (!seek) return;
  let lay = document.getElementById('lvTicks');
  if (!lay) {
    lay = document.createElement('div');
    lay.id = 'lvTicks';
    seek.parentElement.style.position = 'relative';
    seek.parentElement.append(lay);
    new ResizeObserver(() => levelTicks()).observe(seek);
    // The page sets the slider's ends to the world shown (with cutscenes on, from the end of the
    // world before: its cards and fades in front of it).
    new MutationObserver(() => levelTicks()).observe(seek, { attributes: true, attributeFilter: ['min', 'max'] });
  }
  const span = page.spans().find(([l]) => l === page.cur);
  if (!span || !levelStart.size || seek.offsetParent === null) { lay.hidden = true; return; }
  lay.hidden = false;
  // The slider's own ends where the page has set them to this world (they take in its cutscenes),
  // else the world's span.
  const world = span[0], [min, max] = +seek.min <= span[1] && +seek.max >= span[2] ? [+seek.min, +seek.max] : [span[1], span[2]];
  // Where a value sits on the track: the thumb's centre runs from half a thumb in at each end.
  const THUMB = 16;
  Object.assign(lay.style, { left: seek.offsetLeft + 'px', top: seek.offsetTop + 'px', width: seek.offsetWidth + 'px', height: seek.offsetHeight + 'px' });
  const at = (v) => THUMB / 2 + ((v - min) / (max - min || 1)) * (seek.offsetWidth - THUMB);
  lay.textContent = '';
  for (const [n, start] of levelStart) {
    if (((n - 1) >> 2) + 1 !== world || start < min || start > max) continue;
    const x = at(start);
    const line = document.createElement('i');
    Object.assign(line.style, { left: x + 'px', height: seek.offsetHeight + 'px' });
    const label = document.createElement('b');
    label.textContent = `${world}-${((n - 1) & 3) + 1}`;
    label.title = `Level ${label.textContent}`;
    Object.assign(label.style, { left: x + 'px', top: seek.offsetHeight + 1 + 'px' });
    label.onclick = () => {
      seek.value = String(start);
      seek.dispatchEvent(new Event('input'));
    };
    lay.append(line, label);
  }
}

// ---------------------------------------------------------------- the seams, set by eye (workshop)
// After Mighty Final Fight's editor (itself after Cliffhanger's and Jackie Chan's). A piece moves by
// the arrows. Save sends every piece's shift (the ones set before included) to the server:
// data/joins-user.json, maps.ts lays the levels anew, the run is re-packed in the background
// (src/play/server.ts). While the switch is on, each piece shows its name.
function seams() {
  const box = document.getElementById('seamBox');
  const ui = document.getElementById('seamUi');
  const info = document.getElementById('seamInfo');
  const cap = document.getElementById('capLayer');
  /** Every part's shift by the user, by id: as maps.json has them, plus what is moved here. */
  const user = {};
  const fromMaps = () => {
    for (const id of Object.keys(user)) delete user[id];
    for (const l of MAPS) for (const p of l.pieces) if (p.user) user[p.id] = { ...p.user };
  };
  fromMaps();
  const moved = new Set();
  let sel = -1;
  const imgs = () => [...document.querySelectorAll('#pieces img')];
  const lv = () => MAPS[page.cur - 1];
  /** The pieces glued to a piece (a level's intro, exit, rooms). */
  const followers = (id) => lv().pieces.filter((p) => p.gluedTo === id);
  /**
   * The pieces whose lock is open (user, 2026-11-27: "a lock on the piece picked, to fit by hand"):
   * such a piece moves alone — what is glued to it stays where it is, its own seam taking the move
   * back. Closed (the start): what is glued moves along.
   */
  const alone = new Set();
  /** The piece and the pieces glued to it, unless its lock is open. */
  const withGlued = (id) => new Set([id, ...(alone.has(id) ? [] : followers(id).map((p) => p.id))]);
  seamHooks.caps = () => {
    const z = page.z;
    cap.innerHTML = box.checked ? lv().pieces.map((p) => `<div class="pcap" style="left:${p.x * z}px;top:${p.y * z + 2}px">${p.label}</div>`).join('') : '';
  };
  // ------------------------------------------------ the snap buttons alevel the part picked
  // A side's arrow moves the part that way up to the nearest part in its way (one it overlaps across),
  // or to the level's edge when none is; a corner's sets it against the nearest part on that side, the
  // tops (↖ ↗) or the bottoms (↙ ↘) even. The parts glued after it move along and are not in the way.
  const handles = document.getElementById('seamHandles');
  const rect = (i) => {
    const p = lv().pieces[i];
    return { x: p.x, y: p.y, w: p.w, h: p.h };
  };
  const SIDES = [
    ['up', '↑', 0.5, 0, 'Up to the part above (or the level top)'],
    ['down', '↓', 0.5, 1, 'Down to the part below (or the level bottom)'],
    ['left', '←', 0, 0.5, 'Left to the part beside (or the level edge)'],
    ['right', '→', 1, 0.5, 'Right to the part beside (or the level edge)'],
    ['ul', '↖', 0, 0, 'Against the nearest part on the left, tops even'],
    ['ur', '↗', 1, 0, 'Against the nearest part on the right, tops even'],
    ['dl', '↙', 0, 1, 'Against the nearest part on the left, bottoms even'],
    ['dr', '↘', 1, 1, 'Against the nearest part on the right, bottoms even'],
  ];
  function snap(side) {
    const me = rect(sel);
    const group = withGlued(lv().pieces[sel].id);
    const others = lv().pieces.flatMap((p, i) => (group.has(p.id) ? [] : [rect(i)]));
    const acrossX = (q) => q.x < me.x + me.w && me.x < q.x + q.w;
    const acrossY = (q) => q.y < me.y + me.h && me.y < q.y + q.h;
    const cx = me.x + me.w / 2, cy = me.y + me.h / 2;
    let dx = 0, dy = 0;
    if (side === 'up') {
      const ends = others.filter((q) => acrossX(q) && q.y + q.h <= cy).map((q) => q.y + q.h);
      dy = (ends.length ? Math.max(...ends) : 0) - me.y;
    } else if (side === 'down') {
      const ends = others.filter((q) => acrossX(q) && q.y >= cy).map((q) => q.y);
      dy = (ends.length ? Math.min(...ends) : lv().h) - (me.y + me.h);
    } else if (side === 'left') {
      const ends = others.filter((q) => acrossY(q) && q.x + q.w <= cx).map((q) => q.x + q.w);
      dx = (ends.length ? Math.max(...ends) : 0) - me.x;
    } else if (side === 'right') {
      const ends = others.filter((q) => acrossY(q) && q.x >= cx).map((q) => q.x);
      dx = (ends.length ? Math.min(...ends) : lv().w) - (me.x + me.w);
    } else {
      // The corner: this part's corner on that side to the facing corner of the nearest part there.
      const right = side[1] === 'r', low = side[0] === 'd';
      const mine = [right ? me.x + me.w : me.x, low ? me.y + me.h : me.y];
      let best = null;
      for (const q of others) {
        if (right ? q.x + q.w / 2 <= cx : q.x + q.w / 2 >= cx) continue;
        const theirs = [right ? q.x : q.x + q.w, low ? q.y + q.h : q.y];
        const d = Math.hypot(theirs[0] - mine[0], theirs[1] - mine[1]);
        if (!best || d < best.d) best = { d, theirs };
      }
      if (!best) return;
      dx = best.theirs[0] - mine[0];
      dy = best.theirs[1] - mine[1];
    }
    if (dx || dy) move(dx, dy);
  }
  function placeHandles() {
    if (!box.checked || sel < 0) return void (handles.innerHTML = '');
    const me = rect(sel), z = page.z;
    const id = lv().pieces[sel].id;
    // The lock, in the middle of a piece that has pieces glued to it.
    const lock = followers(id).length
      ? [['lock', alone.has(id) ? '🔓' : '🔒', 0.5, 0.5, alone.has(id) ? 'Open: this piece moves alone, what is glued to it stays — click to close' : 'Closed: what is glued to this piece (its intro, exit, rooms) moves with it — click to open and move it alone']]
      : [];
    handles.innerHTML = [...SIDES, ...lock].map(([side, arrow, fx, fy, title]) => `<button data-side="${side}" title="${title}" style="left:${(me.x + me.w * fx) * z}px;top:${(me.y + me.h * fy) * z}px">${arrow}</button>`).join('');
  }
  // The buttons lie over the maps: their clicks must not pick the part under them.
  for (const ev of ['mousedown', 'click'])
    handles.addEventListener(ev, (e) => {
      const b = e.target.closest('button[data-side]');
      if (!b) return;
      e.stopPropagation();
      if (ev !== 'click') return;
      if (b.dataset.side === 'lock') {
        const id = lv().pieces[sel].id;
        if (alone.has(id)) alone.delete(id);
        else alone.add(id);
        show();
        return;
      }
      snap(b.dataset.side);
    });
  seamHooks.zoom = () => placeHandles();
  seamHooks.pick = () => {
    sel = -1;
    show();
  };
  const show = () => {
    placeHandles();
    seamHooks.caps();
    imgs().forEach((im, i) => {
      im.classList.toggle('sel', box.checked && i === sel);
      im.classList.toggle('moved', box.checked && !!user[lv().pieces[i]?.id]);
    });
    if (!box.checked) return void (info.textContent = '');
    if (sel < 0) return void (info.textContent = 'click a part');
    const p = lv().pieces[sel];
    const u = user[p.id] ?? { dx: 0, dy: 0 };
    const lockWord = followers(p.id).length ? (alone.has(p.id) ? ', alone 🔓' : ', with what is glued 🔒') : '';
    info.textContent = `${p.label} (piece ${p.id}): moved ${u.dx}, ${u.dy}${lockWord}${moved.size ? ` — ${moved.size} not saved` : ''}`;
  };
  box.onchange = () => {
    ui.hidden = !box.checked;
    sel = -1;
    show();
  };
  document.getElementById('stage').addEventListener('click', (e) => {
    if (!box.checked) return;
    const r = document.getElementById('stage').getBoundingClientRect();
    const x = (e.clientX - r.left) / page.z, y = (e.clientY - r.top) / page.z;
    // The topmost part under the click: the later one where two overlap.
    const list = lv().pieces;
    sel = -1;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) {
        sel = i;
        break;
      }
    }
    show();
  });
  const move = (ddx, ddy) => {
    const p = lv().pieces[sel];
    const u = (user[p.id] ??= { dx: 0, dy: 0 });
    u.dx += ddx;
    u.dy += ddy;
    moved.add(p.id);
    // The lock open: what is glued stays — its own seam takes the level's move back (maps.ts adds
    // the level's seam to the glued pieces').
    if (alone.has(p.id)) {
      for (const f of followers(p.id)) {
        const fu = (user[f.id] ??= { dx: 0, dy: 0 });
        fu.dx -= ddx;
        fu.dy -= ddy;
        moved.add(f.id);
      }
    }
    const group = withGlued(p.id);
    // The page's parts (maps.json as loaded) moved with it, so the page can lay them out anew.
    const L = lv();
    for (const q of L.pieces) if (group.has(q.id)) (q.x += ddx), (q.y += ddy);
    // A part moved past the level's top or left edge: the level grows that way (every part moves the
    // other way, the view with them). Its right and bottom edges follow the parts too. The server
    // lays the level anew from the seams on Save either way.
    const gx = Math.max(0, -Math.min(...L.pieces.map((q) => q.x))), gy = Math.max(0, -Math.min(...L.pieces.map((q) => q.y)));
    if (gx || gy) for (const q of L.pieces) (q.x += gx), (q.y += gy);
    L.w = Math.max(...L.pieces.map((q) => q.x + q.w));
    L.h = Math.max(...L.pieces.map((q) => q.y + q.h));
    shiftOf = shifter(PLACES?.places, MAPS);
    page.relayout();
    if (gx > 0 || gy > 0) document.getElementById('wrap').scrollBy(gx * page.z, gy * page.z);
    show();
  };
  addEventListener('keydown', (e) => {
    if (!box.checked || sel < 0 || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    // Shift: 1 px to set a seam exactly; Alt: 64 px to carry a part far.
    const step = e.shiftKey ? 1 : e.altKey ? 64 : 8;
    move(e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0);
  });
  document.getElementById('seamUndo').onclick = () => {
    if (sel < 0) return;
    const u = user[lv().pieces[sel].id];
    if (u) move(-u.dx, -u.dy);
  };
  document.getElementById('seamSave').onclick = async () => {
    const out = {};
    for (const [id, u] of Object.entries(user)) if (u.dx || u.dy) out[id] = u;
    info.textContent = 'saving…';
    const r = await fetch('/joins', { method: 'POST', body: JSON.stringify(out) });
    if (!r.ok) return void (info.textContent = `not saved: ${await r.text()}`);
    // The levels are laid anew on the server (maps.json); the page takes them in place, no reload: the
    // level, the zoom, the scroll, the run where it stands and the part picked stay. The frames and
    // the route follow the moved parts by take-places.json (the run's re-pack in the backglevel only
    // makes that exact again).
    const keep = lv().pieces[sel]?.id;
    const fresh = (await (await fetch(LEVELS + 'maps.json', { cache: 'no-store' })).json()).levels;
    MAPS.splice(0, MAPS.length, ...fresh);
    fromMaps();
    moved.clear();
    shiftOf = shifter(PLACES?.places, MAPS);
    page.relayout();
    await page.reloadTrail();
    sel = lv().pieces.findIndex((p) => p.id === keep);
    show();
    info.textContent += ' — saved';
  };
}
