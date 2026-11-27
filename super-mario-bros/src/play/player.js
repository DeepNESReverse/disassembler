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
import { mountRunPage } from '/src/maps-run/run-page.js';
import { unpackTake } from '/src/maps-run/take-codec.js';

const OAM = 16, PAL = 272, CIRAM = 304;
const PUBLIC = !!window.CART_PACK;
/** The maps, the run and the path: out/levels in the workshop, beside the page when public. */
const LEVELS = PUBLIC ? '' : '/levels/';
let image, px;
const bgOpaque = new Uint8Array(256 * 240);
let chr, data, frames, size, offsets, keys, state;

async function gunzip(url) {
  const res = await fetch(url);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

const rgb = (i) => { const c = NES_RGB[i & 0x3f]; return 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff); };
const pal = (i) => state[PAL + ((i & 0x13) === 0x10 ? i & 0x0f : i)];

const run = {
  async load() {
    chr = PUBLIC ? await gunzip(window.CART_PACK) : new Uint8Array(await (await fetch('/chr')).arrayBuffer());
    data = PUBLIC ? unpackTake(await gunzip('take.pack.gz')) : await gunzip(LEVELS + 'take.bin.gz');
    frames = data[4] | (data[5] << 8) | (data[6] << 16) | (data[7] * 0x1000000);
    size = data[8] | (data[9] << 8);
    state = new Uint8Array(size);
    offsets = new Uint32Array(frames + 1);
    keys = [];
    const s = new Uint8Array(size);
    const spans = new Map();
    let o = 10;
    // Frame f (1 on) is the f-th record; the whole state every 600 frames, for seeking.
    for (let f = 1; f <= frames; f++) {
      offsets[f] = o;
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      if (f % 600 === 1) keys.push(s.slice());
      if (s[0]) {
        const span = spans.get(s[0]) ?? [s[0], f, f];
        span[2] = f;
        spans.set(s[0], span);
      }
    }
    return { frames: frames + 1, spans: [...spans.values()].sort((a, b) => a[0] - b[0]) };
  },
  seek(f) {
    f = Math.max(1, Math.min(frames, f));
    const k = Math.floor((f - 1) / 600);
    state.set(keys[k]);
    for (let g = k * 600 + 2; g <= f; g++) run.apply(g);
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
    const mapX = state[2] | (state[3] << 8), mapY = state[4] | (state[5] << 8);
    const ctrl = state[6], mask = state[7], split = state[8];
    const hudX = state[9] | (state[10] << 8), fieldX = state[11] | (state[12] << 8);
    const bgTable = (ctrl & 0x10) << 8, backdrop = rgb(pal(0));
    for (let line = 0; line < 240; line++) {
      const sx0 = line < split ? hudX : fieldX, row = line >> 3, fy = line & 7;
      for (let x = 0; x < 256; x++) {
        const i = line * 256 + x;
        if (!(mask & 0x08) || (x < 8 && !(mask & 0x02))) { px[i] = backdrop; bgOpaque[i] = 0; continue; }
        const pxl = (sx0 + x) & 511, col = pxl >> 3, page = col >> 5, cx = col & 31;
        const tile = state[CIRAM + page * 0x400 + row * 32 + cx];
        const attr = state[CIRAM + page * 0x400 + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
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
          const r = line - (state[OAM + k * 4] + 1);
          if (r >= 0 && r < height) found.push(k);
        }
        for (let n = found.length - 1; n >= 0; n--) {
          const k = found[n], tile = state[OAM + k * 4 + 1], attr = state[OAM + k * 4 + 2], sx = state[OAM + k * 4 + 3];
          let r = line - (state[OAM + k * 4] + 1);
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
    return { x: mapX, y: mapY };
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

const maps = await (await fetch(LEVELS + 'maps.json')).json();
const page = mountRunPage({
  title: 'Super Mario Bros.',
  levelWord: 'level',
  levels: maps.map((m) => ({ n: m.n, label: m.label })),
  image: (n) => {
    const m = maps[n - 1];
    return { w: m.w, h: m.h, pieces: m.pieces.map((p) => ({ src: `${LEVELS}maps/${p.src}.png`, x: p.x, y: p.y, w: p.w, h: 240 })) };
  },
  field: { w: 256, h: 240 },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'HappyLee and Mars608’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'Warpless TAS by HappyLee and Mars608 (tasvideos 3728M, 18:36.78), played in FCEUX and here in step with it; Mario&#39;s way through each level' },
  runTitle: 'TASVideos 3728M as the game plays it: the camera window shows the game&#39;s frame (the status bar and the field as the PPU draws them)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs: the writes of the engine&#39;s music handler ($F694)',
  effectsTitle: 'The sound effects: the writes of the pulse 1, pulse 2 and noise effect handlers ($F41B, $F57C, $F667) and the pause jingle',
  onMouse: (x, y) => { const el = document.getElementById('pos'); if (el) el.textContent = `x ${x} y ${y}`; },
});
void page;
