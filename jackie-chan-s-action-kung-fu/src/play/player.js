// Jackie Chan's Action Kung Fu's run for the shared maps page (src/maps-run → libs/maps-run):
// DreamYao's TAS over the stages' maps. The run is packed by src/take-pack.ts from this NES's replay of the movie (in
// step with FCEUX, STATUS §3): per frame the page level, the frame's place on it, the PPU's control
// and mask, the scroll by lines, the CHR banks line by line, the sprite memory, the palette and the
// four nametables, and the sound chip's writes. The field (lines 0-191, above the status bar) is
// drawn as the PPU draws it and laid on the map.
//
// The page's levels are src/maps.ts's: one per stage (and one for the bonus stages), its areas' and
// sections' maps (pieces); what a player never sees as a layer.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';

const W = 256, TOP = 0, H = 192;
const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88, SCROLL = 4480;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
/**
 * From which frame the field lies on which map, and where each map stood when the run was packed
 * (src/take-pack.ts): a map moved since (the seams, saved or still being moved here) takes its frames
 * along at once. The site's run is packed after its maps: none there.
 */
/** The seam editor's hooks into the page's zoom and level switch (set further down, workshop only). */
const seamHooks = {};
const PLACES = await fetch(LEVELS + 'take-places.json', PUBLIC ? {} : { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null), () => null);
/**
 * The run's spans: take-pack.ts writes them into take-places.json (the ending's credits, off the maps,
 * are the last stage's); else, as the adapter's load works them out — a stage from the first frame shown on its
 * maps to the last — from take-places.json alone (a frame is shown exactly when it lies on a map
 * there): the page gets them before the run is loaded, so the slider and its area marks are there
 * before the run is first played.
 */
const SPANS = PLACES?.spans ?? (PLACES && (() => {
  const first = new Map(), last = new Map();
  PLACES.runs.forEach(([f, id], i) => {
    if (!id) return;
    const n = PLACES.places[id][0];
    if (!first.has(n)) first.set(n, Math.max(1, f));
    last.set(n, PLACES.runs[i + 1] ? PLACES.runs[i + 1][0] - 1 : (PLACES.last ?? f));
  });
  return [...first].map(([n, a]) => [n, a, last.get(n)]).sort((p, q) => p[1] - q[1]);
})());
function followMap(f, at) {
  if (!PLACES) return at;
  const runs = PLACES.runs;
  let lo = 0, hi = runs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (runs[mid][0] <= f) lo = mid;
    else hi = mid - 1;
  }
  // A frame off the maps keeps the place of the map before it (take-pack.ts keeps it there).
  const id = runs[lo]?.[1] ?? runs[lo - 1]?.[1], was = id && PLACES.places[id];
  if (!was) return at;
  const pieces = MAPS[was[0] - 1]?.pieces ?? [];
  const i = pieces.findIndex((p) => p.id === id);
  if (i < 0) return at;
  // The level shown: where its map lies on the page now (moved here, not saved yet, included).
  const im = page?.cur === was[0] ? document.querySelectorAll('#pieces img')[i] : null;
  const x = im ? +im.dataset.x : pieces[i].x, y = im ? +im.dataset.y : pieces[i].y;
  return { x: at.x + x - was[1], y: at.y + y - was[2] };
}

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
/** Drawing a cutscene: a frame off the maps drawn as the game shows it, opaque, the place kept. */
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
    const flag = new Uint8Array(frames), lit = new Uint8Array(frames), inStage = new Uint8Array(frames);
    let o = 10;
    for (let f = 0; f < frames; f++) {
      offsets[f] = o;
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      if (f % 600 === 0) keys.push(s.slice());
      level[f] = s[0];
      inStage[f] = s[1];
      // The field on a map (take-pack.ts's 1) and the picture lit, for the shared page's shown
      // (shown.js). The credits (take-pack.ts's 2) are a cutscene, not play: neither, so they stay 0
      // (cut with the switch off) though they come inside the last stage's span.
      flag[f] = s[1] === 1 ? 1 : 0;
      lit[f] = s[1] === 2 ? 0 : litOf(s[7], s.subarray(PAL, PAL + 16));
    }
    // A level is played from the first frame its field is on the map to the last (the ending's
    // credits, flagged 2, the last stage's): the screens between stages are left out, the run
    // jumping from stage to stage; inside, a dark frame is the page's to cut, a lit one off the maps
    // (a story screen, the walk between areas) the game's own picture, never cut (shown.js).
    const first = new Map(), last = new Map();
    for (let f = 1; f < frames; f++) {
      if (!inStage[f] || !level[f]) continue;
      if (!first.has(level[f])) first.set(level[f], f);
      last.set(level[f], f);
    }
    const spans = [...first].map(([n, a]) => [n, a, last.get(n)]).sort((p, q) => p[1] - q[1]);
    return { frames, spans, shown: shownOf({ frames, spans, flag, lit }) };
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
    // Off the map (a fade between areas, stage 1's story screen, the credits) the window keeps the
    // last place it had on the maps (take-pack.ts) and shows what the game shows there.
    const ctrl = state[6], mask = state[7];
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    // The credits (the ending's frames off the maps, take-pack.ts flags them 2) write the names under
    // the picture, lines 200-225, below the field's 192: their window shows lines 40-231 instead.
    const fieldTop = state[1] === 2 ? TOP + 40 : TOP;
    const first = Math.max(state[13], fieldTop);
    let bgLit = 0, bgAll = 0;
    for (let y = 0; y < H; y++) {
      const line = fieldTop + y;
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
        bgAll++;
        if (px[i] & 0xffffff) bgLit++;
      }
    }
    // A background the game leaves black, or all but a few dim pixels (a fade between areas, stage
    // 1's walk off after the boss, area $20's dark rooms): the map shows through its black, the
    // sprites over it, rather than a black box. A dark place of a lit frame (stage 2's caves) stays.
    // (No background drawn at all — the game's rendering off mid-fade — counts as black.)
    // A cutscene (scene below) keeps its black: it is the game's own screen, not the field.
    if (!scening && bgLit <= bgAll * 0.15) for (let i = 0; i < px.length; i++) if (!(px[i] & 0xffffff)) px[i] = 0;
    // Sprites from the sprite memory: the first eight on a line, earlier ones over later ones.
    if (mask & 0x10) {
      const tall = (ctrl & 0x20) !== 0, height = tall ? 16 : 8;
      for (let y = 0; y < H; y++) {
        const line = fieldTop + y;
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
    ctx.putImageData(image, 0, 0);
    // Where the field lies on the scene's map: the camera (src/take-pack.ts); a cutscene's place is
    // the page's.
    if (scening) return run.last;
    run.last = followMap(f, { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) });
    return run.last;
  },
  /** A frame off the maps (a fade, the story screens, the credits): the game's own screen. */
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

let page = null;

page = mountRunPage({
  title: 'Jackie Chan’s Action Kung Fu',
  levelWord: 'stage',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: { w: W, h: H },
  zoom: 'fitw',
  run,
  spans: SPANS ?? undefined,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'DreamYao’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by DreamYao (TASVideos 4632M), played in FCEUX and replayed here frame for frame: Jackie&#39;s way' },
  runTitle: 'DreamYao&#39;s TAS as the game plays it: the camera window shows the game&#39;s field (as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  effectsTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  css: '#areaTicks{position:absolute;pointer-events:none}#areaTicks i{position:absolute;top:0;width:2px;margin-left:-1px;background:#e6e9ef;opacity:.55;border-radius:1px}#areaTicks b{position:absolute;transform:translateX(-50%);font:600 10px/1 system-ui,sans-serif;color:#cfc8dc;pointer-events:auto;cursor:pointer;padding:1px 2px;border-radius:3px;white-space:nowrap}#areaTicks b:hover{background:#b48cff;color:#160b26}.pcap{position:absolute;color:#cfd4de;font:600 13px system-ui;background:#000a;padding:1px 6px;border-radius:4px;pointer-events:none;white-space:nowrap}#passLayer svg{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}#passLayer .ln{fill:none;stroke:#3ad1ff;stroke-width:2.5;vector-effect:non-scaling-stroke;opacity:.9}#passLayer .lnb{fill:none;stroke:#000;stroke-width:5;vector-effect:non-scaling-stroke;opacity:.5}#passLayer .door{fill:#3ad1ff33;stroke:#3ad1ff;stroke-width:2.5;vector-effect:non-scaling-stroke}#passLayer .goal{fill:#ffcf3a44;stroke:#ffcf3a;stroke-width:2.5;vector-effect:non-scaling-stroke}#passLayer .out{fill:#ffcf3a;stroke:#000;stroke-width:1.5;vector-effect:non-scaling-stroke}#passLayer .num{font:bold 13px system-ui;fill:#fff;paint-order:stroke;stroke:#000;stroke-width:3px}#hidLayer div{position:absolute;pointer-events:none;border:2px dashed #d070ff;background:repeating-linear-gradient(45deg,#d070ff55 0 6px,#0000 6px 12px)}#pieces img.sel{outline:2px solid #4cc9f0;opacity:.75;z-index:1}#pieces img.moved{outline:1px dashed #4cc9f0}#seamHandles{position:absolute;left:0;top:0;z-index:3}#seamHandles button{position:absolute;width:24px;height:24px;margin:-12px 0 0 -12px;padding:0;border:1px solid #0b1420;border-radius:50%;background:#4cc9f0;color:#0b1420;font:700 14px/22px system-ui,sans-serif;cursor:pointer;box-shadow:0 1px 4px #000a}#seamHandles button:hover{background:#fff}',
  layersAbove: '<div id="hidLayer"></div><div id="passLayer"></div><div id="capLayer"></div><div id="seamHandles"></div>',
  headerHtml:
    iconToggle({
      id: 'hidBox',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><path d="M4 20 20 4"/></svg>',
      label: 'never seen',
      colour: '#d070ff',
      count: 'hidN',
      checked: false,
      title: 'What a player never sees: the parts of the maps the camera never showed during the TAS, the areas it never enters, and the bonus stages, reached only from a bell',
    }) +
    iconToggle({
      id: 'capBox',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 7h16M4 12h10M4 17h13"/></svg>',
      label: 'names',
      colour: '#cfd4de',
      checked: true,
      title: 'Which area each map is: the stage, and the area cell $C5 as the cartridge numbers it (a part: a section the game switches to midway); and, as blue lines, the steps of the run where one map could not be glued to the next',
    }) +
    // The workshop's seam editor (not on the site), after Cliffhanger's.
    (PUBLIC
      ? ''
      : iconToggle({
          id: 'seamBox',
          label: 'seams',
          colour: '#4cc9f0',
          title: 'Set the seams by eye: click a map, move it with the arrows (8 px; with Shift 1 px, with Alt 64 px) or snap it with the buttons on its sides (to the next map, or the stage edge) and corners (against the neighbour, tops or bottoms even) — the maps glued after it move along — then Save',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h7v16H4zM13 4h7v16h-7z"/><path d="M9 12h6M13 10l2 2-2 2"/></svg>',
        }) + '<span id="seamUi" hidden><span id="seamInfo" class="legend"></span> <button id="seamSave">Save</button> <button id="seamUndo">Reset this map</button></span>'),
  // The workshop keeps the stage in the address (#level=n, which the page opens on): a reload, the
  // seams' Save's included, comes back to the same stage.
  onPick: (n) => (showLayers(), seamHooks.pick?.(), PUBLIC || history.replaceState(null, '', `#level=${n}`)),
  onZoom: () => (showLayers(), seamHooks.zoom?.()),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});

/** What a player never sees and the maps' names of the page level, scaled to the zoom. */
function showLayers() {
  if (!page) return;
  const z = page.z;
  const lv = MAPS[page.cur - 1];
  const pass = document.getElementById('passLayer');
  const cap = document.getElementById('capLayer');
  // The steps of the run that could not be glued (maps.ts): a line from where Jackie leaves a map to
  // the yellow dot where the next one takes him in; shown with the names.
  if (document.getElementById('capBox').checked && lv.links.length) {
    const arcs = lv.links.map((l) => {
      const x1 = l.from.x * z, y1 = l.from.y * z, x2 = l.to.x * z, y2 = l.to.y * z;
      const mx = (x1 + x2) / 2 + (y2 - y1) * 0.15, my = (y1 + y2) / 2 - (x2 - x1) * 0.15;
      const d = `M${x1},${y1} Q${mx},${my} ${x2},${y2}`;
      return `<path class="lnb" d="${d}"/><path class="ln" d="${d}"><title>${l.from.piece} → ${l.to.piece}</title></path><circle class="out" cx="${x2}" cy="${y2}" r="4"/>`;
    });
    pass.innerHTML = `<svg width="${lv.w * z}" height="${lv.h * z}">${arcs.join('')}</svg>`;
  } else pass.innerHTML = '';
  const hid = document.getElementById('hidLayer');
  const unseen = lv.pieces.flatMap((p) => p.unseen.map((u) => ({ ...u, x: p.x + u.x, y: p.y + u.y })));
  document.getElementById('hidN').textContent = `(${unseen.length})`;
  hid.innerHTML = document.getElementById('hidBox').checked
    ? unseen
        .map((u) => {
          // A small place stays at least 12 px wide on any zoom, around its centre.
          const w = Math.max(u.w * z, 12), h = Math.max(u.h * z, 12);
          const x = (u.x + u.w / 2) * z - w / 2, y = (u.y + u.h / 2) * z - h / 2;
          return `<div title="${u.why}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`;
        })
        .join('')
    : '';
  cap.innerHTML = document.getElementById('capBox').checked
    ? lv.pieces.map((p) => `<div class="pcap" style="left:${p.x * z}px;top:${p.y * z + 2}px">${p.label}</div>`).join('')
    : '';
}
document.getElementById('capBox').onchange = showLayers;
document.getElementById('hidBox').onchange = showLayers;
showLayers();

// ---------------------------------------------------------------- the seams, set by eye (workshop)
// After Cliffhanger's editor. A map of the stage moves by the arrows; the maps glued after it (maps.ts
// `gluedTo`, followed on) move along. Save sends every map's shift (the ones set before included) to
// the server: data/joins-user.json, maps.ts lays the stages anew, the run is re-packed in the
// background (src/play/server.ts).
if (!PUBLIC) {
  const box = document.getElementById('seamBox');
  const ui = document.getElementById('seamUi');
  const info = document.getElementById('seamInfo');
  /** Every map's shift by the user, by id: as maps.json has them, plus what is moved here. */
  const user = {};
  for (const l of MAPS) for (const p of l.pieces) if (p.user) user[p.id] = { ...p.user };
  const moved = new Set();
  let sel = -1;
  const imgs = () => [...document.querySelectorAll('#pieces img')];
  const lv = () => MAPS[page.cur - 1];
  /** The map and every map glued after it, on and on. */
  const withGlued = (id) => {
    const out = new Set([id]);
    for (let grew = true; grew; ) {
      grew = false;
      for (const p of lv().pieces) if (p.gluedTo && out.has(p.gluedTo) && !out.has(p.id)) out.add(p.id), (grew = true);
    }
    return out;
  };
  // ------------------------------------------------ the snap buttons around the map picked
  // A side's arrow moves the map that way up to the nearest map in its way (one it overlaps across),
  // or to the stage's edge when none is; a corner's sets it against the nearest map on that side, the
  // tops (↖ ↗) or the bottoms (↙ ↘) even. The maps glued after it move along and are not in the way.
  const handles = document.getElementById('seamHandles');
  const rect = (i, list) => ({ x: +list[i].dataset.x, y: +list[i].dataset.y, w: +list[i].dataset.w, h: lv().pieces[i].h });
  const SIDES = [
    ['up', '↑', 0.5, 0],
    ['down', '↓', 0.5, 1],
    ['left', '←', 0, 0.5],
    ['right', '→', 1, 0.5],
    ['ul', '↖', 0, 0],
    ['ur', '↗', 1, 0],
    ['dl', '↙', 0, 1],
    ['dr', '↘', 1, 1],
  ];
  const TITLES = {
    up: 'Up to the map above (or the stage top)',
    down: 'Down to the map below (or the stage bottom)',
    left: 'Left to the map beside (or the stage edge)',
    right: 'Right to the map beside (or the stage edge)',
    ul: 'Against the nearest map on the left, tops even',
    ur: 'Against the nearest map on the right, tops even',
    dl: 'Against the nearest map on the left, bottoms even',
    dr: 'Against the nearest map on the right, bottoms even',
  };
  function snap(side) {
    const list = imgs();
    const me = rect(sel, list);
    const group = withGlued(lv().pieces[sel].id);
    const others = lv().pieces.flatMap((p, i) => (group.has(p.id) ? [] : [rect(i, list)]));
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
      // The corner: this map's corner on that side to the facing corner of the nearest map there.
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
    if (!box.checked || sel < 0 || !imgs()[sel]) return void (handles.innerHTML = '');
    const me = rect(sel, imgs()), z = page.z;
    handles.innerHTML = SIDES.map(([side, arrow, fx, fy]) => `<button data-side="${side}" title="${TITLES[side]}" style="left:${(me.x + me.w * fx) * z}px;top:${(me.y + me.h * fy) * z}px">${arrow}</button>`).join('');
  }
  // The buttons lie over the maps: their clicks must not pick the map under them.
  for (const ev of ['mousedown', 'click'])
    handles.addEventListener(ev, (e) => {
      const b = e.target.closest('button[data-side]');
      if (!b) return;
      e.stopPropagation();
      if (ev === 'click') snap(b.dataset.side);
    });
  seamHooks.zoom = () => placeHandles();
  seamHooks.pick = () => {
    sel = -1;
    show();
  };
  const show = () => {
    placeHandles();
    imgs().forEach((im, i) => {
      im.classList.toggle('sel', box.checked && i === sel);
      im.classList.toggle('moved', box.checked && !!user[lv().pieces[i]?.id]);
    });
    if (!box.checked) return void (info.textContent = '');
    if (sel < 0) return void (info.textContent = 'click a map');
    const p = lv().pieces[sel];
    const u = user[p.id] ?? { dx: 0, dy: 0 };
    info.textContent = `${p.label} (${p.id}): moved ${u.dx}, ${u.dy}${moved.size ? ` — ${moved.size} not saved` : ''}`;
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
    // The topmost map under the click: the later one where two overlap.
    const list = imgs();
    sel = -1;
    for (let i = list.length - 1; i >= 0; i--) {
      const im = list[i];
      const px = +im.dataset.x, py = +im.dataset.y, w = +im.dataset.w, h = lv().pieces[i].h;
      if (x >= px && x < px + w && y >= py && y < py + h) {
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
    const group = withGlued(p.id);
    // The page's maps (maps.json as loaded) moved with it, so the page can lay them out anew.
    for (const q of lv().pieces) if (group.has(q.id)) (q.x += ddx), (q.y += ddy);
    // A map moved past the stage's top or left edge: the stage grows that way (every map moves the
    // other way, the view with them) — it went off the page, out of reach (the clouds of area $16
    // part 3 taken up). Its right and bottom edges follow the maps too. The server lays the stage
    // anew from the seams on Save either way.
    const L = lv();
    const gx = Math.max(0, -Math.min(...L.pieces.map((q) => q.x))), gy = Math.max(0, -Math.min(...L.pieces.map((q) => q.y)));
    if (gx || gy) for (const q of L.pieces) (q.x += gx), (q.y += gy);
    L.w = Math.max(...L.pieces.map((q) => q.x + q.w));
    L.h = Math.max(...L.pieces.map((q) => q.y + q.h));
    page.relayout();
    if (gx || gy) document.getElementById('wrap').scrollBy(gx * page.z, gy * page.z);
    show();
  };
  addEventListener('keydown', (e) => {
    if (!box.checked || sel < 0 || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    // Shift: 1 px to set a seam exactly; Alt: 64 px to carry a map far.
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
    // The maps are laid anew on the server (maps.json); the page takes them in place, no reload: the
    // stage, the zoom, the scroll, the run where it stands and the map picked stay. The frames and
    // the path follow the moved maps by take-places.json (the run's re-pack in the background only
    // makes that exact again).
    const keep = lv().pieces[sel]?.id;
    const fresh = (await (await fetch(LEVELS + 'maps.json', { cache: 'no-store' })).json()).levels;
    MAPS.splice(0, MAPS.length, ...fresh);
    for (const id of Object.keys(user)) delete user[id];
    for (const l of MAPS) for (const p of l.pieces) if (p.user) user[p.id] = { ...p.user };
    moved.clear();
    page.relayout();
    await page.reloadTrail();
    sel = lv().pieces.findIndex((p) => p.id === keep);
    show();
    info.textContent += ' — saved';
  };
}

// ---------------------------------------------------------------- the areas on the run's slider
// After Cliffhanger's sections. The slider runs over the stage the run is on: a mark where the run
// comes into an area (take-places.json: the map each frame lies on), the area's number under it; a
// click on the number takes the run there.
function areaTicks() {
  const seek = document.getElementById('tkSeek');
  if (!seek || !PLACES) return;
  let lay = document.getElementById('areaTicks');
  if (!lay) {
    lay = document.createElement('div');
    lay.id = 'areaTicks';
    seek.parentElement.style.position = 'relative';
    seek.parentElement.append(lay);
    new ResizeObserver(() => areaTicks()).observe(seek);
    // The page sets the slider's ends to the stage the run is on.
    new MutationObserver(() => areaTicks()).observe(seek, { attributes: true, attributeFilter: ['min', 'max'] });
  }
  const min = +seek.min, max = +seek.max;
  const pieces = MAPS[page?.cur - 1]?.pieces ?? [];
  if (!page || !(max > min) || seek.offsetParent === null) return void (lay.hidden = true);
  lay.hidden = false;
  // Where a value sits on the track: the thumb's centre runs from half a thumb in at each end.
  const THUMB = 16;
  Object.assign(lay.style, { left: seek.offsetLeft + 'px', top: seek.offsetTop + 'px', width: seek.offsetWidth + 'px', height: seek.offsetHeight + 'px' });
  const at = (v) => THUMB / 2 + ((v - min) / (max - min)) * (seek.offsetWidth - THUMB);
  lay.textContent = '';
  let prev = null, lastRight = -1e9;
  for (const [f, id] of PLACES.runs) {
    // The screens between areas (no map) do not part an area from itself.
    if (!id || id === prev) continue;
    prev = id;
    if (f < min || f > max) continue;
    const p = pieces.find((q) => q.id === id);
    if (!p) continue;
    const x = at(f);
    const line = document.createElement('i');
    Object.assign(line.style, { left: x + 'px', height: seek.offsetHeight + 'px' });
    lay.append(line);
    // A number where there is room for it, by its own width (the sky ride goes back and forth; stage
    // 2's "0a part 2" and "0a part 3" are 6 s apart and were written over each other).
    const label = document.createElement('b');
    label.textContent = p.label.replace(/^.*area \$?/, '');
    label.title = `${p.label} from ${clockOf(f - min)}`;
    Object.assign(label.style, { left: x + 'px', top: seek.offsetHeight + 1 + 'px' });
    lay.append(label);
    const half = label.offsetWidth / 2;
    if (x - half < lastRight + 4) {
      label.remove();
      continue;
    }
    lastRight = x + half;
    label.onclick = () => {
      seek.value = String(f);
      seek.dispatchEvent(new Event('input'));
    };
  }
}
/** m:ss of a count of frames, as the page's clock. */
function clockOf(n) {
  const t = Math.max(0, Math.round(n / 60.0988));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
areaTicks();
