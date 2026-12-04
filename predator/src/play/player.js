// Predator's run for the shared maps page (src/maps-run → libs/maps-run): Tompa's TAS over the
// stages' maps (after Tiny Toon Adventures' player). The run is packed by src/take-pack.ts from this
// NES's replay of the movie (in step with FCEUX, STATUS §3): per frame the page level, the frame's
// place on it, the PPU's control and mask, the scroll by lines, the CHR banks line by line, the
// sprite memory, the palette and the four nametables, and the sound chip's writes. The field (lines
// 32-239, under the status bar) is drawn as the PPU draws it and laid on the map.
//
// The page's levels are src/maps.ts's: one per stage, named as the stage's card names it; a stage of
// several sections has them one under another. The big stages have no map: the run passes them by.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';
import { unpackTake } from '/src/maps-run/take-codec.js';

const W = 256, TOP = 32, H = 208;
const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88, SCROLL = 4480;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
/**
 * The run's span on each stage and the frame it first enters each section (src/take-pack.ts →
 * run-marks.json): the slider lies over the stage before the run is first played, with a mark and
 * the section's name where the run enters it (as Thexder's maps).
 */
/** What stands in each stage, from its column records (src/objects.ts → objects.json). */
const OBJECTS = await fetch(LEVELS + 'objects.json', PUBLIC ? {} : { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null), () => null);
const MARKS = await fetch(LEVELS + 'run-marks.json', PUBLIC ? {} : { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null), () => null);

let image, px;
const bgOpaque = new Uint8Array(W * H);
let chr, data, frames, size, offsets, keys, state;
/** Per stage: the frame its field is first on its map and where (the card is shown there). */
const startAt = new Map();
/** Per stage on the map: [its first frame there, its last] in the run's order. */
let onMap = [];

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
/** The field's scroll on a frame line, from the runs of src/take-pack.ts: [x, y at line 0]. */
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
    // A stage is played from its first frame — its card ("STAGE n / LIVES n") and the loads around
    // it (src/take-pack.ts) — to the last frame it is on the map. The card, the loads, the fades and
    // the story screens and big stages before it are the page's cutscenes: cut, or the game's own
    // screen (scene below), the window standing where the stage begins (`startAt`); a lit frame off
    // the map after the stage's first field frame is the play, never cut.
    const first = new Map(), last = new Map();
    for (let f = 1; f < frames; f++) {
      if (!level[f]) continue;
      if (!first.has(level[f])) first.set(level[f], f);
      if (field[f]) last.set(level[f], f);
    }
    // Where each stage's field first stands on its map (the state's MAP on its first field frame).
    s.fill(0);
    for (let f = 0, o = 10; f < frames; f++) {
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      if (field[f] && s[0] && !startAt.has(s[0])) startAt.set(s[0], { frame: f, x: i16(s[MAP], s[MAP + 1]), y: i16(s[MAP + 2], s[MAP + 3]) });
    }
    onMap = [...startAt].map(([n, a]) => [n, a.frame, last.get(n)]).sort((p, q) => p[1] - q[1]);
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
    // Off the map (a stage's card, a section loading, a fade: drawn by scene) the window shows
    // what the game shows there: the frame is drawn from the PPU's state all the same.
    const ctrl = state[6], mask = state[7];
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    const first = Math.max(state[13], TOP);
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
    // Where the field lies on the stage's map: the camera (src/take-pack.ts); off the map the place
    // it last stood (a cutscene's place is scene's).
    if (state[1]) run.last = { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) };
    return run.last;
  },
  /**
   * A frame off the map: the game's own screen — a stage's card and the loads around it, a fade, the
   * title, the story screens, the big stages. Inside a stage's time on the map (a fade) the window
   * stays where the page last had it; before it (the card, the screens since the stage before) it
   * stands where the stage begins (`startAt`).
   */
  scene(f, ctx) {
    scening = true;
    run.draw(f, ctx);
    scening = false;
    if (onMap.some(([, a, b]) => f >= a && f <= b)) return true;
    const next = onMap.find(([, a]) => a > f);
    return next ? { x: startAt.get(next[0]).x, y: startAt.get(next[0]).y } : true;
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
  title: 'Predator',
  spans: MARKS?.spans,
  levelWord: 'stage',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: { w: W, h: H },
  zoom: 'fitw',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'Tompa’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by Tompa (TASVideos 6861M), played in FCEUX and replayed here frame for frame: Dutch&#39;s way' },
  runTitle: 'Tompa&#39;s TAS as the game plays it: the camera window shows the game&#39;s field (as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  effectsTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  css: '#secTicks{position:absolute;pointer-events:none}#secTicks i{position:absolute;top:0;width:2px;margin-left:-1px;background:#e6e9ef;opacity:.55;border-radius:1px}#secTicks b{position:absolute;transform:translateX(-50%);font:600 10px/1 system-ui,sans-serif;color:#cfc8dc;pointer-events:auto;cursor:pointer;padding:1px 2px;border-radius:3px;white-space:nowrap}#secTicks b:hover{background:#b48cff;color:#160b26}#objLayer{position:absolute;left:0;top:0;pointer-events:none}#objLayer img,#objLayer i{position:absolute;image-rendering:pixelated;pointer-events:auto}#objLayer img{filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 2px #f2b36b)}#objLayer img.item{filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 3px #7cf27c)}#objLayer i{border:1px dashed #f2b36b;color:#f2b36b;font:600 9px/1 system-ui;font-style:normal;padding:1px}.pcap{position:absolute;color:#cfd4de;font:600 13px system-ui;background:#000a;padding:1px 6px;border-radius:4px;pointer-events:none;white-space:nowrap}',
  layersAbove: '<div id="objLayer"></div><div id="capLayer"></div>',
  headerHtml: iconToggle({
    id: 'objBox',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="8" cy="8" r="3.5"/><circle cx="16" cy="16" r="3.5"/><path d="M14 5h6M17 2v6"/></svg>',
    label: 'objects',
    colour: '#f2b36b',
    checked: true,
    title: 'What stands in the stage, from its column records: the enemies where each first appears and the item boxes (weapons PUNCH, MC.GUN, PINE, LASER; a life; LIFE + 1; LIFE full), each as the game draws it. Hover one for its name',
  }) + iconToggle({
    id: 'capBox',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 7h16M4 12h10M4 17h13"/></svg>',
    label: 'sections',
    colour: '#cfd4de',
    checked: true,
    title: 'A stage&#39;s sections: floors one under another, glued where the game joins them (falling out of one is coming into the next), and where the stage leads',
  }),
  onPick: () => (showLayers(), showObjects(), setTimeout(sectionTicks)),
  onZoom: () => (showLayers(), showObjects()),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});

/** The sections' names and the way out, scaled to the zoom. */
function showLayers() {
  if (!page) return;
  const z = page.z;
  const lv = MAPS[page.cur - 1];
  const cap = document.getElementById('capLayer');
  if (!document.getElementById('capBox').checked) return void (cap.innerHTML = '');
  const many = lv.tops.length > 1;
  const names = lv.tops.map((t, k) => (many ? `<div class="pcap" style="left:4px;top:${t * z + 4}px">section ${k + 1}</div>` : '')).join('');
  const out = `<div class="pcap" style="left:${lv.w * z - 4}px;transform:translateX(-100%);top:${lv.h * z + 4}px">on to ${lv.next.join(' or ')}</div>`;
  cap.innerHTML = names + out;
}
document.getElementById('capBox').onchange = showLayers;

/** The stage's objects and item boxes, each kind's picture where its column puts it (src/objects.ts). */
function showObjects() {
  if (!page) return;
  const lay = document.getElementById('objLayer');
  lay.textContent = '';
  if (!OBJECTS || !document.getElementById('objBox').checked) return;
  const z = page.z;
  for (const t of OBJECTS.levels[page.cur] ?? []) {
    const k = OBJECTS.kinds[t.id];
    const title = `${k.name}${k.note ? ' — ' + k.note : ''} (${t.id[0] === 'o' ? 'object' : 'item box'} $${t.id.slice(1).toUpperCase()}, x ${t.x} y ${t.y})`;
    let el;
    if (k.picture) {
      el = document.createElement('img');
      el.src = LEVELS + k.picture;
      Object.assign(el.style, { width: k.w * z + 'px', height: k.h * z + 'px' });
      if (t.id[0] === 'i') el.className = 'item';
    } else {
      el = document.createElement('i');
      el.textContent = t.id.slice(1).toUpperCase();
      Object.assign(el.style, { width: 16 * z + 'px', height: 16 * z + 'px' });
    }
    el.title = title;
    Object.assign(el.style, { left: t.x * z + 'px', top: t.y * z + 'px' });
    lay.append(el);
  }
}
document.getElementById('objBox').onchange = showObjects;
showObjects();
showLayers();

// ---------------------------------------------------------------- the sections on the run's slider
// As Thexder's maps: on a stage of several sections a mark where the run first enters each, its name
// under it; a click on the name takes the run there, before it was ever played too.
sectionTicks();
function sectionTicks() {
  const seek = document.getElementById('tkSeek');
  if (!seek || !MARKS || !page) return;
  let lay = document.getElementById('secTicks');
  if (!lay) {
    lay = document.createElement('div');
    lay.id = 'secTicks';
    seek.parentElement.style.position = 'relative';
    seek.parentElement.append(lay);
    new ResizeObserver(() => sectionTicks()).observe(seek);
    new MutationObserver(() => sectionTicks()).observe(seek, { attributes: true, attributeFilter: ['min', 'max'] });
  }
  const min = Number(seek.min), max = Number(seek.max);
  const starts = MARKS.sections[page.cur] ?? [];
  if (!(max > min) || seek.offsetParent === null || MAPS[page.cur - 1].tops.length < 2) { lay.hidden = true; return; }
  lay.hidden = false;
  // Where a value sits on the track: the thumb's centre runs from half a thumb in at each end.
  const THUMB = 16;
  Object.assign(lay.style, { left: seek.offsetLeft + 'px', top: seek.offsetTop + 'px', width: seek.offsetWidth + 'px', height: seek.offsetHeight + 'px' });
  const at = (v) => THUMB / 2 + ((v - min) / (max - min)) * (seek.offsetWidth - THUMB);
  lay.textContent = '';
  // A section the run passes through quickly (stage 4's third: 74 frames) keeps its mark, its name
  // only the number, so the names do not run into each other.
  let lastX = -1e9;
  for (const [k, start] of starts) {
    if (start < min || start > max) continue;
    const x = at(start);
    const line = document.createElement('i');
    Object.assign(line.style, { left: x + 'px', height: seek.offsetHeight + 'px' });
    const label = document.createElement('b');
    label.textContent = x - lastX < 60 ? `${k + 1}` : `section ${k + 1}`;
    lastX = x;
    label.title = `Section ${k + 1}: the run's first frame in it`;
    Object.assign(label.style, { left: x + 'px', top: seek.offsetHeight + 1 + 'px' });
    label.onclick = () => {
      seek.value = String(start);
      seek.dispatchEvent(new Event('input'));
    };
    lay.append(line, label);
  }
}
