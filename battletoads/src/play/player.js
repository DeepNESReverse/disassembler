// Battletoads' run for the shared maps page (src/maps-run → libs/maps-run): feos, Alyosha and
// Samsara's warpless TAS over the workshop's level maps. The run is packed by src/take-pack.ts from
// this NES's replay of the movie (in step with FCEUX, STATUS §3): per frame the page level, the
// frame's place on the map (the camera as the frame before left it, STATUS §4), the field's first
// line under the status bar, the sprite memory, the palette, the two nametables, the CHR RAM, and
// per line its scroll, PPUCTRL, PPUMASK and nametable page; and the sound chip's writes. The frame
// is drawn line by line as the PPU drew it and laid on the map; the status bar is left out.
//
// The page's levels are src/maps.ts's (out/levels/maps.json) in the game's order, Karnath's Lair's
// four rooms four maps.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage } from '/src/maps-run/run-page.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';

const W = 256, H = 240;
const MAP = 2, FIELD_TOP = 6, OAM = 16, PAL = 272, NT = 304, CHR = 2352, X = 10544, Y = 10784, CTRL = 11024, LMASK = 11264;
const PUBLIC = !!window.PUBLIC_PAGE;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json): one a map. */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
const MAPS_URL = PUBLIC ? '' : '/maps/';

let image, px;
const bgOpaque = new Uint8Array(W * H);
let data, frames, size, offsets, keys, state;

async function gunzip(url) {
  const res = await fetch(url);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

const rgb = (i) => { const c = NES_RGB[i & 0x3f]; return 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff); };
const pal = (i) => state[PAL + i];
const i16 = (lo, hi) => ((hi << 8) | lo) << 16 >> 16;

/** Drawing a cutscene: the frame off the map drawn whole as the game shows it. */
let scening = false;

const run = {
  async load() {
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
      // The field on the map (the take's flag) and the picture lit (PPUMASK's background bit, a
      // background colour not black): the page's shown below (shown.js).
      flag[f] = s[1];
      lit[f] = litOf(s[LMASK + 120], s.subarray(PAL, PAL + 16));
    }
    // A map is played from the first frame its field lies on it to the last: the cards between
    // levels lie outside, before the next level's span. Karnath's Lair's rooms come one after
    // another, each its own span.
    const spans = [];
    for (let f = 1; f < frames; f++) {
      if (!(flag[f] && lit[f]) || !level[f]) continue;
      const last = spans[spans.length - 1];
      if (last && last[0] === level[f]) last[2] = f;
      else spans.push([level[f], f, f]);
    }
    // One span a level: a map met twice (none here) keeps its first.
    const seen = new Set();
    const one = spans.filter((sp) => (seen.has(sp[0]) ? false : (seen.add(sp[0]), true)));
    // Shown (shown.js): 1 the field on the map, 2 the game playing off it inside a span (never cut,
    // drawn by scene), 0 dark, between the spans or before a span's first field frame.
    return { frames, spans: one, shown: shownOf({ frames, spans: one, flag, lit }) };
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
    // Off the map (a card, a fade) the window keeps its place, dark — unless it is drawn as a
    // cutscene (scene below): then the game's own screen, the status bar too.
    if (!state[1] && !scening) {
      px.fill(0xff000000);
      ctx.putImageData(image, 0, 0);
      return run.last;
    }
    const top = scening ? 0 : state[FIELD_TOP];
    const backdrop = rgb(pal(0));
    for (let line = 0; line < H; line++) {
      const row0 = line * W;
      if (line < top) { px.fill(0, row0, row0 + W); bgOpaque.fill(0, row0, row0 + W); continue; }
      const ctrl = state[CTRL + line], mask = state[LMASK + line];
      const nt = NT + (mask & 1) * 0x400;
      const sx = state[X + line], sy = state[Y + line];
      const row = sy >> 3, fy = sy & 7;
      const bgTable = (ctrl & 0x10) << 8;
      for (let x = 0; x < W; x++) {
        const i = row0 + x;
        // The left 8 columns the game hides (PPUMASK bit 1 clear) are left clear, the map showing through.
        if (x < 8 && !(mask & 0x02)) { px[i] = 0; bgOpaque[i] = 0; continue; }
        if (!(mask & 0x08)) { px[i] = backdrop; bgOpaque[i] = 0; continue; }
        const wx = (sx + x) & 255, cx = wx >> 3;
        const tile = state[nt + row * 32 + cx];
        const attr = state[nt + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
        const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
        const a = CHR + bgTable + tile * 16 + fy, b = 7 - (wx & 7);
        const c = ((state[a] >> b) & 1) | (((state[a + 8] >> b) & 1) << 1);
        bgOpaque[i] = c ? 1 : 0;
        px[i] = c ? rgb(pal(p * 4 + c)) : backdrop;
      }
    }
    // Sprites from the sprite memory: the first eight on a line, earlier ones over later ones.
    for (let line = Math.max(top, 0); line < H; line++) {
      const ctrl = state[CTRL + line], mask = state[LMASK + line];
      if (!(mask & 0x10)) continue;
      const tall = (ctrl & 0x20) !== 0, height = tall ? 16 : 8;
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
          if (!c || (attr & 0x20 && bgOpaque[line * W + x])) continue;
          px[line * W + x] = rgb(pal(16 + (attr & 3) * 4 + c));
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    // Where the field lies on the map (a cutscene's place is the page's).
    if (!state[1]) return run.last;
    const wide = MAPS[state[0] - 1]?.w >= 0x8000;
    run.last = { x: wide ? state[MAP] | (state[MAP + 1] << 8) : i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) };
    return run.last;
  },
  /** A frame off the map (the title, a level's card, a fade): the game's own screen. */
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

mountRunPage({
  title: 'Battletoads',
  levelWord: 'level',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => {
    const l = MAPS[n - 1];
    if (l.pieces.length === 1) return MAPS_URL + l.pieces[0].file;
    return { w: l.w, h: l.h, pieces: l.pieces.map((p) => ({ src: MAPS_URL + p.file, x: p.x, y: p.y, w: p.w, h: p.h })) };
  },
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'the warpless TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'path', title: 'Warpless TAS by feos, Alyosha and Samsara (TASVideos 3124M), played in FCEUX and replayed here frame for frame: the toad&#39;s way' },
  runTitle: 'The warpless TAS as the game plays it: the camera window shows the game&#39;s frame (the field under the status bar as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The music and the effects together (not split yet)',
  effectsTitle: 'The music and the effects together (not split yet)',
  onMouse: (x, y) => {
    const el = document.getElementById('pos');
    if (el) el.textContent = `x ${x} y ${y}`;
  },
});
