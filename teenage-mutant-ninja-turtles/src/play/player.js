// Teenage Mutant Ninja Turtles' run for the shared maps page (src/maps-run → libs/maps-run):
// adelikat's TAS over the areas' maps. The run is packed by src/take-pack.ts from this NES's replay of
// the movie (in step with FCEUX, STATUS §3): per frame the page level, the frame's place on it, the
// PPU's control and mask, the scroll by lines, the CHR banks line by line, the sprite memory, the
// palette and the four nametables, and the sound chip's writes. The field (lines 4-195, above the
// status bar) is drawn as the PPU draws it and laid on the map.
//
// The page's levels are src/maps.ts's: each area's overhead map with its interiors under it (pieces),
// and the passages between them (a hatch or a door, where it leads) as a layer.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';
import { unpackTake } from '/src/maps-run/take-codec.js';

const W = 256, TOP = 4, H = 192;
const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88, SCROLL = 4480;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
/** The run's spans and its marks: each frame it comes onto another map (src/run-marks.ts). */
const MARKS = await fetch(LEVELS + 'run-marks.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);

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
    if (!scening) run.sceneFrame = -1;
    if (!image) { image = ctx.createImageData(W, H); px = new Uint32Array(image.data.buffer); }
    // Off the map (a fade, the screen between scenes) the window keeps its place, dark — unless it is
    // drawn as a cutscene (scene below): then the game's own screen.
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
    // Where the field lies on the scene's map: the camera (src/take-pack.ts); a cutscene's place is
    // the page's.
    if (!state[1]) return run.last;
    run.last = { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) };
    return run.last;
  },
  /** A frame off the map (the title, the screens between scenes, a fade): the game's own screen. */
  scene(f, ctx) {
    run.sceneFrame = f; // the 3D view lays it in the scene where it stands (below)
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
  title: 'Teenage Mutant Ninja Turtles',
  levelWord: 'map',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: { w: W, h: H },
  zoom: 'fitw',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'adelikat’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by adelikat (TASVideos 1594M), played in FCEUX and replayed here frame for frame: the turtle&#39;s way' },
  runTitle: 'adelikat&#39;s TAS as the game plays it: the camera window shows the game&#39;s field (as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  effectsTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  spans: MARKS?.spans,
  css: '#mapTicks{position:absolute;pointer-events:none}#mapTicks i{position:absolute;top:0;width:2px;margin-left:-1px;background:#e6e9ef;opacity:.55;border-radius:1px}#mapTicks b{position:absolute;transform:translateX(-50%);font:600 10px/1 system-ui,sans-serif;color:#cfc8dc;pointer-events:auto;cursor:pointer;padding:1px 2px;border-radius:3px;white-space:nowrap}#mapTicks b:hover{background:#3ad1ff;color:#06121a}.pcap{position:absolute;color:#cfd4de;font:600 13px system-ui;background:#000a;padding:1px 6px;border-radius:4px;pointer-events:none;white-space:nowrap}#passLayer svg{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}#passLayer .ln{fill:none;stroke:#3ad1ff;stroke-width:2.5;vector-effect:non-scaling-stroke;opacity:.9}#passLayer .ln.back{stroke:#ff9d3a;stroke-width:1.8;stroke-dasharray:6 5;opacity:.75}#passLayer .door.back{stroke:#ff9d3a;fill:#ff9d3a33}#passLayer .lnb{fill:none;stroke:#000;stroke-width:5;vector-effect:non-scaling-stroke;opacity:.5}#passLayer .door{fill:#3ad1ff33;stroke:#3ad1ff;stroke-width:2.5;vector-effect:non-scaling-stroke}#passLayer .out{fill:#ffcf3a;stroke:#000;stroke-width:1.5;vector-effect:non-scaling-stroke}#passLayer .num{font:bold 13px system-ui;fill:#fff;paint-order:stroke;stroke:#000;stroke-width:3px}',
  layersAbove: '<div id="passLayer"></div><div id="capLayer"></div>',
  headerHtml:
    iconToggle({
      id: 'passBox',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3.2"/><path d="M8.5 8.5 16 16"/><path d="M12 17h5v-5"/></svg>',
      label: 'passages',
      colour: '#3ad1ff',
      count: 'passN',
      checked: true,
      title: 'Where the hero goes through (a sewer hatch, a door, a ladder&#39;s end) and where it leads: a ring at the place with the interior&#39;s number it leads to (top: the overhead map), a line to the yellow dot where he comes out, blue going in, orange dashed coming back. The game&#39;s passage records (fixed bank, table at $E84F)',
    }) +
    iconToggle({
      id: 'capBox',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 7h16M4 12h10M4 17h13"/></svg>',
      label: 'names',
      colour: '#cfd4de',
      checked: true,
      title: 'Which map each piece is: the area&#39;s overhead map or an interior by its number in the area',
    }),
  onPick: () => showLayers(),
  onZoom: () => showLayers(),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});

/** The passages and the maps' names of the page level, scaled to the zoom. */
function showLayers() {
  if (!page) return;
  window.sceneAt?.(); // the 3D frame of the level picked (below)
  setTimeout(mapTicks); // the slider's marks of the level picked (below)
  const z = page.z;
  const lv = MAPS[page.cur - 1];
  const pass = document.getElementById('passLayer');
  const cap = document.getElementById('capLayer');
  document.getElementById('passN').textContent = `(${lv.links.length})`;
  if (document.getElementById('passBox').checked) {
    const r = 12;
    const lines = lv.links
      .map((l, i) => {
        const x1 = l.from.x * z, y1 = l.from.y * z, x2 = l.to.x * z, y2 = l.to.y * z;
        const mx = (x1 + x2) / 2 + (y2 - y1) * 0.15, my = (y1 + y2) / 2 - (x2 - x1) * 0.15;
        const d = `M${x1},${y1} Q${mx},${my} ${x2},${y2}`;
        return `<path class="lnb" d="${d}"/><path class="ln ${l.way === 'in' ? 'go' : 'back'}" d="${d}"><title>${l.way === 'in' ? 'in to' : 'back to'} ${l.to.piece} (record at PRG $${l.at.toString(16).toUpperCase()})</title></path>`;
      })
      .join('');
    // The ring's label: where it leads — the interior's number, or "top" for the overhead map.
    const dest = (id) => (id.startsWith('top') ? 'top' : id.split('-')[2]);
    const marks = lv.links
      .map((l) => `<circle class="door ${l.way === 'in' ? 'go' : 'back'}" cx="${l.from.x * z}" cy="${l.from.y * z}" r="${r}"/><text class="num" x="${l.from.x * z + r + 2}" y="${l.from.y * z - r}">→${dest(l.to.piece)}</text><circle class="out" cx="${l.to.x * z}" cy="${l.to.y * z}" r="4"/>`)
      .join('');
    pass.innerHTML = `<svg width="${lv.w * z}" height="${lv.h * z}">${lines}${marks}</svg>`;
  } else pass.innerHTML = '';
  cap.innerHTML = document.getElementById('capBox').checked
    ? lv.pieces.map((p) => `<div class="pcap" style="left:${p.x * z}px;top:${p.y * z - 22}px">${p.label}</div>`).join('')
    : '';
}
document.getElementById('passBox').onchange = showLayers;
document.getElementById('capBox').onchange = showLayers;
showLayers();

// The 2D / 3D switch (the user, 2026-12-10: as Terminator 2's Run has it). 3D: the area's scene
// (src/play/area-3d.html; on xrom the maps folder's 3d/) in a frame over the map (?remote), fed the
// run's frame each time one is drawn, so the run goes on inside the scene; 2D: the flat maps, one under
// another, as the page has them.
const frames3d = {};
let show3d = false;
// A level of one map with no way to another (the dam under water) is flat: no 3D, and no switch on it
// (the user, 2026-12-11: "если уровень не 3D, там не должно быть переключателя"). The Technodrome has no
// overhead map but its rooms open one into another: in 3D they stand door to door (the user, same day).
const has3d = (n) => !!MAPS[n - 1] && (MAPS[n - 1].pieces.some((p) => p.id.startsWith('top-')) || MAPS[n - 1].links.length > 0);
function sceneAt(f) {
  const n = page?.cur;
  const on = show3d && !!n && has3d(n);
  const seg = document.getElementById('v23');
  if (seg) seg.style.display = n && has3d(n) ? '' : 'none';
  for (const [k, fr] of Object.entries(frames3d)) fr.style.display = Number(k) === n && on ? 'block' : 'none';
  if (!on) return;
  let fr = frames3d[n];
  if (!fr) {
    fr = document.createElement('iframe');
    fr.src = `${PUBLIC ? '3d/index.html' : '/play/area-3d.html'}?n=${n}&remote`;
    fr.title = '3D';
    Object.assign(fr.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', border: '0', zIndex: 5, background: '#111317' });
    document.getElementById('mapBox').append(fr);
    frames3d[n] = fr;
    if (f === undefined) fr.addEventListener('load', () => fr.contentWindow?.postMessage({ xromFrame: window.takeFrame ?? 0 }, '*'));
  }
  const g = f ?? window.takeFrame;
  if (!g) return;
  // A cutscene (drawn by run.scene, below): its screen sent along with where it stands, to be laid
  // in the scene there (the 3D page draws only the field).
  const cut = run.sceneFrame === g && page?.at
    ? { x: page.at.x, y: page.at.y, data: document.getElementById('live').getContext('2d').getImageData(0, 0, W, H).data.buffer }
    : undefined;
  fr.contentWindow?.postMessage({ xromFrame: g, xromCut: cut }, '*', cut ? [cut.data] : []);
}
run.onFrame = (f) => sceneAt(f);
window.sceneAt = sceneAt;
{
  const seg = document.createElement('span');
  seg.className = 'grp seg';
  seg.id = 'v23';
  seg.innerHTML = '<button id="v2d" class="on" title="The flat maps, one under another">2D</button><button id="v3d" title="The area as a 3D scene: the street laid flat, its buildings stood up, the sewers and rooms under and in them; the run going through it">3D</button>';
  document.getElementById('lvlNav')?.after(seg);
  const set = (on) => {
    show3d = on;
    document.getElementById('v2d').classList.toggle('on', !on);
    document.getElementById('v3d').classList.toggle('on', on);
    sceneAt();
  };
  document.getElementById('v2d').onclick = (e) => (set(false), e.currentTarget.blur());
  document.getElementById('v3d').onclick = (e) => (set(true), e.currentTarget.blur());
  document.getElementById('lvl')?.addEventListener('change', () => sceneAt());
}

// ---------------------------------------------------------------- the maps on the run's slider
// (the user, 2026-12-11: as Cliffhanger's sections) a mark where the run comes onto another map of
// the area — the street, a sewer, a building's room, the Technodrome's next room — its name under it
// (the street; an interior's number; a click takes the run there). Before the run is first played
// too (the page's spans from run-marks.json).
function mapTicks() {
  const seek = document.getElementById('tkSeek');
  if (!seek || !MARKS) return;
  let lay = document.getElementById('mapTicks');
  if (!lay) {
    lay = document.createElement('div');
    lay.id = 'mapTicks';
    seek.parentElement.style.position = 'relative';
    seek.parentElement.append(lay);
    new ResizeObserver(() => mapTicks()).observe(seek);
  }
  const min = Number(seek.min), max = Number(seek.max);
  if (!page || seek.offsetParent === null || !(max > min)) { lay.hidden = true; return; }
  lay.hidden = false;
  const THUMB = 16;
  Object.assign(lay.style, { left: seek.offsetLeft + 'px', top: seek.offsetTop + 'px', width: seek.offsetWidth + 'px', height: seek.offsetHeight + 'px' });
  const at = (v) => THUMB / 2 + ((v - min) / (max - min)) * (seek.offsetWidth - THUMB);
  const lv = MAPS[page.cur - 1];
  lay.textContent = '';
  let lastX = -1e9;
  for (const [f, n, id] of MARKS.marks) {
    if (n !== page.cur || f < min || f > max) continue;
    const x = at(f);
    const line = document.createElement('i');
    Object.assign(line.style, { left: x + 'px', height: seek.offsetHeight + 'px' });
    lay.append(line);
    // A name where there is room for it (area 4 comes back to its street often).
    if (x - lastX < 22) continue;
    lastX = x;
    const piece = lv?.pieces.find((p) => p.id === id);
    const label = document.createElement('b');
    label.textContent = id.startsWith('top-') ? 'street' : id.split('-')[2];
    label.title = piece?.label ?? id;
    Object.assign(label.style, { left: x + 'px', top: seek.offsetHeight + 1 + 'px' });
    label.onclick = () => { seek.value = String(f); seek.dispatchEvent(new Event('input')); };
    lay.append(label);
  }
}
for (const id of ['lvl', 'tkScenes']) document.getElementById(id)?.addEventListener('change', () => setTimeout(mapTicks, 50));
document.getElementById('tkSeek')?.addEventListener('input', () => mapTicks());
setTimeout(mapTicks, 100);
