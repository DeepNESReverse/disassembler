// Double Dragon II: The Revenge's run for the shared maps page (src/maps-run → libs/maps-run):
// Xipo's TAS over the mission maps. The run is packed by src/take-pack.ts from this NES's replay of the
// movie (in step with FCEUX, STATUS §3): per frame the mission, the frame's place on the map, the
// PPU's control and mask, the scroll by lines, the CHR banks line by line, the sprite memory, the
// palette and the four nametables, and the sound chip's writes. The field (lines 0-185, above the
// status bar) is drawn as the PPU draws it and laid on the map.
//
// The page's levels are src/maps.ts's missions in the game's order.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { isBlack, litOf, shownOf } from '/src/maps-run/shown.js';

const W = 256, TOP = 0, H = 186, OVERSCAN = 8;
const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88, SCROLL = 4480;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;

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
      // The take's field flag, and the picture lit (shown.js; the 1 / 2 / 0 below) — here also lit
      // while the background is all black but the sprites are drawn in colours that are not:
      // mission 8's flash and mission 9's fight in the dark (the fighters lit); a fade darkens both.
      flag[f] = s[1] ? 1 : 0;
      lit[f] = litOf(s[7], s.subarray(PAL, PAL + 16)) || (s[7] & 0x18) === 0x18 && !s.subarray(PAL + 16, PAL + 32).every((c, i) => !(i & 3) || isBlack(c)) ? 1 : 0;
    }
    // A level is played from the first frame its field is on the map to the last: the screens
    // between scenes are left out, the run jumping from scene to scene; the frames inside without the
    // field (the fades between areas) are shown's below (played on while lit, else cut or played as
    // cutscenes).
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
    // Off the map (a fade, the screen between scenes) the window keeps its place, dark — unless it is
    // drawn as a cutscene (scene below): then the game's own screen, from its line 0.
    if (!state[1] && !scening) {
      px.fill(0xff000000);
      ctx.putImageData(image, 0, 0);
      return run.last;
    }
    const ctrl = state[6], mask = state[7];
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    // The lines above the field's first (state[13]) are drawn before the field's IRQ — on the street
    // 48-58, black under the status bar: left clear, the map showing through. So are lines 0-7, the
    // ones a TV (and FCEUX's NTSC picture) cuts off: while the camera climbs onto the other
    // nametable, the game's old copy of the status bar is still there for a few frames (frames
    // 2252, 3037, 5932, 16967: "HI SCORE" at the top; src/experiments/take-on-map.ts PNG=16969).
    const first = Math.max(state[13] || TOP, OVERSCAN);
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
    ctx.putImageData(image, 0, 0);
    // Where the field lies on the scene's map: the camera (src/take-pack.ts); a cutscene's place is
    // the page's.
    if (!state[1]) return run.last;
    run.last = { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) };
    return run.last;
  },
  /** A frame off the map (the title, the story screens between missions, a fade): the game's own screen. */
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

// A room behind a door (src/maps.ts DOORS: mission 4's escalator room, entered through the door at
// the corridor's end): its own picture, laid where the corridor's frame stood at the door. While the
// run is in it (the take's area, byte 14) the room shows and the corridor in front of it turns
// see-through; the blend slider holds either plan at will ("auto" follows the run again).
const blend = { manual: false, value: 0 };
const roomOf = (n) => MAPS[n - 1]?.pieces.find((p) => p.overlay) ?? null;
/** The room's picture and the map's opacity for a blend of `v` (0 the corridor, 1 the room). */
function showRoom(v) {
  const room = document.getElementById('room'), map = document.getElementById('iLevel');
  if (!room || !map) return;
  room.style.opacity = String(v);
  map.style.opacity = String(1 - 0.65 * v);
}
function placeRoom() {
  const o = page && roomOf(page.cur), room = document.getElementById('room');
  if (!room) return;
  room.hidden = !o;
  document.getElementById('blendGrp').hidden = !o;
  if (!o) { document.getElementById('iLevel').style.opacity = ''; return; }
  if (room.dataset.src !== o.src) (room.dataset.src = o.src), (room.src = LEVELS + o.src);
  Object.assign(room.style, { left: o.x * page.z + 'px', top: o.y * page.z + 'px', width: o.w * page.z + 'px', height: o.h * page.z + 'px' });
}
run.onFrame = () => {
  if (blend.manual || !page) return;
  const o = roomOf(page.cur);
  const v = o && state[1] && state[14] === o.area ? 1 : 0;
  if (v === blend.value) return;
  blend.value = v;
  document.getElementById('blend').value = String(v * 100);
  showRoom(v);
};

page = mountRunPage({
  title: 'Double Dragon II: The Revenge',
  levelWord: 'mission',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => LEVELS + MAPS[n - 1].src,
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'Xipo\u2019s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by Xipo (TASVideos 2481M, Supreme Master), played in FCEUX and replayed here frame for frame: Billy&#39;s way' },
  runTitle: 'Xipo&#39;s TAS as the game plays it: the camera window shows the game&#39;s frame (as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  effectsTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  layersBelow: '<img id="room" alt="" hidden>',
  css: '#room{position:absolute;image-rendering:pixelated;pointer-events:none;opacity:0;transition:opacity .35s}#iLevel{transition:opacity .35s}#blendGrp[hidden]{display:none}#blend{width:110px;accent-color:#dfe4ee}#blendAuto{padding:2px 8px;font-size:12px}',
  headerHtml:
    '<span class="grp" id="blendGrp" hidden title="The room behind the door at the corridor&#39;s end: how much of it shows over the corridor (the corridor turning see-through)"><span class="cap">Corridor</span><input type="range" id="blend" min="0" max="100" value="0"><span class="cap">Room</span><button id="blendAuto" class="on" title="Follow the run: the room while Billy is in it">auto</button></span>',
  onPick: () => {
    placeRoom();
    if (!blend.manual) (blend.value = 0), (document.getElementById('blend').value = '0'), showRoom(0);
  },
  onZoom: () => placeRoom(),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});

// The blend slider: moved, it holds the room's plan at its opacity; "auto" lets go.
{
  const slider = document.getElementById('blend'), auto = document.getElementById('blendAuto');
  slider.oninput = () => {
    blend.manual = true;
    auto.classList.remove('on');
    showRoom(+slider.value / 100);
  };
  auto.onclick = () => {
    blend.manual = false;
    auto.classList.add('on');
    blend.value = -1;
    if (window.takeFrame === undefined) (blend.value = 0), (slider.value = '0'), showRoom(0);
    else run.onFrame();
  };
  placeRoom();
}
