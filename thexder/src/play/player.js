// Thexder's run for the shared maps page (src/maps-run → libs/maps-run): our own run (no TAS of
// the NES game exists, STATUS §1) over the five maps. The run is packed by src/take-pack.ts from
// this NES playing fceux/route.fm2: per frame the level, where the frame lies on its map, the PPU's
// control and mask, the scroll, the sprite memory, the palette and the two nametables, and the
// sound chip's writes with their owner (music or effect). The frame (256 × 240, one scroll, no
// split) is drawn as the PPU draws it and laid on the map.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage } from '/src/maps-run/run-page.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';

const W = 256, H = 240;
const OAM = 16, PAL = 272, NT = 304;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/**
 * The run's span and the frame each map starts on (src/take-pack.ts → run-marks.json): the slider
 * lies over the run before it is first played, with a mark and the map's name where each begins.
 */
const MARKS = await fetch(LEVELS + 'run-marks.json', PUBLIC ? {} : { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null), () => null);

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
    const span = new Map();
    const flag = new Uint8Array(frames), lit = new Uint8Array(frames);
    let o = 10;
    for (let f = 0; f < frames; f++) {
      offsets[f] = o;
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      if (f % 600 === 0) keys.push(s.slice());
      if (s[0] && s[1]) { const sp = span.get(s[0]); if (sp) sp[2] = f; else span.set(s[0], [s[0], f, f]); }
      // The maps on screen (the take's flag) and the picture lit, for the shared page's shown (shown.js).
      flag[f] = s[1] ? 1 : 0;
      lit[f] = litOf(s[7], s.subarray(PAL, PAL + 16));
    }
    // A level the run only reaches (the movie ends as it comes under control) is not offered.
    const spans = [...span.values()].filter((sp) => sp[2] - sp[1] >= 60);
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
    const ctrl = state[6], mask = state[7];
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    const planeX = state[8] | (state[9] << 8), planeY = state[10] | (state[11] << 8);
    for (let y = 0; y < H; y++) {
      const py = (planeY + y) % 480, row = (py % 240) >> 3, fy = py & 7, nt = NT + (py >= 240 ? 0x400 : 0);
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        // The left 8 columns the game hides (PPUMASK bit 1 clear) are left clear, the map showing through.
        if (x < 8 && !(mask & 0x02)) { px[i] = 0; bgOpaque[i] = 0; continue; }
        if (!(mask & 0x08)) { px[i] = backdrop; bgOpaque[i] = 0; continue; }
        const pxl = (planeX + x) & 255, cx = pxl >> 3;
        const tile = state[nt + row * 32 + cx];
        const attr = state[nt + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
        const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
        const a = bgTable + tile * 16 + fy, b = 7 - (pxl & 7);
        const c = ((chr[a] >> b) & 1) | (((chr[a + 8] >> b) & 1) << 1);
        bgOpaque[i] = c ? 1 : 0;
        px[i] = c ? rgb(pal(p * 4 + c)) : backdrop;
      }
    }
    // Sprites from the sprite memory: the first eight on a line, earlier ones over later ones.
    if (mask & 0x10) {
      const tall = (ctrl & 0x20) !== 0, height = tall ? 16 : 8;
      for (let y = 0; y < H; y++) {
        const found = [];
        for (let k = 0; k < 64 && found.length < 8; k++) {
          const r = y - (state[OAM + k * 4] + 1);
          if (r >= 0 && r < height) found.push(k);
        }
        for (let m = found.length - 1; m >= 0; m--) {
          const k = found[m], tile = state[OAM + k * 4 + 1], attr = state[OAM + k * 4 + 2], sx = state[OAM + k * 4 + 3];
          let r = y - (state[OAM + k * 4] + 1);
          if (attr & 0x80) r = height - 1 - r;
          let base;
          if (tall) { base = ((tile & 1) << 12) | ((tile & 0xfe) << 4); if (r >= 8) { base += 16; r -= 8; } }
          else base = ((ctrl & 0x08) << 9) | (tile << 4);
          const lo = chr[base + r], hi = chr[base + r + 8];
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
    // Where the frame lies on the maps (src/take-pack.ts); off them (the title, the picture off) the
    // place it last had.
    if (state[1]) run.last = { x: i16(state[2], state[3]), y: i16(state[4], state[5]) };
    return run.last;
  },
  /** A frame off the maps (the title, the picture off): the game's own screen, the page's place. */
  scene(f, ctx) {
    run.draw(f, ctx);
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

// The five maps glued into the one tunnel they are, the flights between them dimmed (src/strip.ts:
// a map 2048 px, a flight 1024).
const MAP_W = 2048, PERIOD = 3072;
const page = mountRunPage({
  title: 'Thexder',
  spans: MARKS?.spans,
  css: '#mapTicks{position:absolute;pointer-events:none}#mapTicks i{position:absolute;top:0;width:2px;margin-left:-1px;background:#e6e9ef;opacity:.55;border-radius:1px}#mapTicks b{position:absolute;transform:translateX(-50%);font:600 10px/1 system-ui,sans-serif;color:#cfc8dc;pointer-events:auto;cursor:pointer;padding:1px 2px;border-radius:3px;white-space:nowrap}#mapTicks b:hover{background:#b48cff;color:#160b26}',
  levelWord: 'map',
  levels: [{ n: 1, label: 'Maps 1–5' }],
  image: () => `${LEVELS}all.png`,
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'our run',
  trail: { url: PUBLIC ? 'route.trail.gz' : LEVELS + 'route.json', label: 'route', title: 'Our own run (no TAS of the NES game exists): the robot&#39;s way, found on our NES with the game as the physics' },
  runTitle: 'Our run as the game plays it: the camera window shows the game&#39;s frame (as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The one tune, heard all through the game',
  effectsTitle: 'The sound effects: shots, hits, the robot turning into the jet',
  onMouse: (x, y) => {
    const n = Math.floor(x / PERIOD) + 1, inMap = x % PERIOD;
    const where = inMap < MAP_W ? `map ${n} column ${(inMap >> 3).toString(16)}` : `flight from map ${n} to ${n + 1}`;
    document.getElementById('pos').textContent = `x ${x} y ${y} · ${where} row ${(y >> 3).toString(16)}`;
  },
});
mapTicks();

// ---------------------------------------------------------------- the maps on the run's slider
// As Super Mario Bros.' levels: a mark where each map starts (the run's first frame on it), its
// name under it; a click on the name takes the run there, before it was ever played too.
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
    new MutationObserver(() => mapTicks()).observe(seek, { attributes: true, attributeFilter: ['min', 'max'] });
  }
  const min = Number(seek.min), max = Number(seek.max);
  if (!(max > min) || seek.offsetParent === null) { lay.hidden = true; return; }
  lay.hidden = false;
  // Where a value sits on the track: the thumb's centre runs from half a thumb in at each end.
  const THUMB = 16;
  Object.assign(lay.style, { left: seek.offsetLeft + 'px', top: seek.offsetTop + 'px', width: seek.offsetWidth + 'px', height: seek.offsetHeight + 'px' });
  const at = (v) => THUMB / 2 + ((v - min) / (max - min)) * (seek.offsetWidth - THUMB);
  lay.textContent = '';
  for (const [n, start] of Object.entries(MARKS.maps)) {
    if (start < min || start > max) continue;
    const x = at(start);
    const line = document.createElement('i');
    Object.assign(line.style, { left: x + 'px', height: seek.offsetHeight + 'px' });
    const label = document.createElement('b');
    // Where the run's cheat comes on (src/run.ts HOLD, the start of map 4): said on that map's mark.
    const cheat = MARKS.cheat != null && Math.abs(start - MARKS.cheat) < 60;
    label.textContent = cheat ? `Map ${n} · ∞ energy` : `Map ${n}`;
    label.title = cheat
      ? `Map ${n}: from here on the energy is held (a cheat): our search could not get through map 4 with the energy the run brings there`
      : `Map ${n}: the run's first frame on it`;
    Object.assign(label.style, { left: x + 'px', top: seek.offsetHeight + 1 + 'px' });
    label.onclick = () => {
      seek.value = String(start);
      seek.dispatchEvent(new Event('input'));
    };
    lay.append(line, label);
  }
}
