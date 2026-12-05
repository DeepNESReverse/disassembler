// The default run adapter for the shared maps page (libs/maps-run's run-page.js, its "The adapter"
// contract): a take packed by take-pack.ts (layout.ts) drawn as the PPU drew it — the field's
// background from the four nametables with the scroll by lines and the CHR banks by lines, the
// sprites from the sprite memory, laid on the map at the frame's place; off the map (cards, loads,
// fades, the title: the page's "cutscenes") the game's whole screen. Predator's player.js made
// generic (2026-12-05); a game's player.js now holds only its layers and its page's words:
//
//   import { ppuRun, sectionTicks, fetchJson, LEVELS, PUBLIC } from '/libs/kit/maps/adapter.js';
//   const run = ppuRun({ top: 32, h: 208 });            // the field: lines 32-239
//   const page = mountRunPage({ …, field: run.field, run, spans: MARKS?.spans, … });
//
// Locally (src/play, served by serve.ts) the run is out/levels/take.bin.gz and the CHR is /chr, read
// from the cartridge in place; on xrom.dev (public.ts sets window.CART_PACK) the run is take.pack.gz
// and the CHR is cart.bin.gz — only the banks the run draws with, no PRG. A take of a CHR RAM cart
// (game.json maps.chrRam; its header's state size is layout.ts SIZE_CHR) carries the CHR itself: the
// tiles are read from the frame's state, and neither /chr nor cart.bin.gz is fetched.
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { litOf, shownOf } from '../libs/maps-run/src/shown.js';
import { unpackTake } from '../libs/maps-run/src/take-codec.js';

const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88, SCROLL = 4480, CHR = 4512, SIZE_CHR = CHR + 0x2000;
export const PUBLIC = typeof window !== 'undefined' && !!window.CART_PACK;
/** Where the page's files are: beside the page on xrom, /levels/ (out/levels) locally. */
export const LEVELS = PUBLIC ? '' : '/levels/';

/** A JSON file of the page's (null when missing); locally never from the browser's cache. */
export function fetchJson(name) {
  return fetch(LEVELS + name, PUBLIC ? {} : { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null), () => null);
}

async function gunzip(url) {
  const res = await fetch(url);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

const i16 = (lo, hi) => (((hi << 8) | lo) << 16) >> 16;

/**
 * The run for mountRunPage. `top`: the field's first line (under a status bar), `h` its lines
 * (240 - top by default). The run's `field` is { w: 256, h } for mountRunPage's `field`.
 */
// `perVisit` (Defenders of Dynatron City, 2026-12-05; game.json `maps.spansPerVisit` packs the same):
// a span for each visit of a level — the run back on a street it left — not one from the level's
// first frame to its last on the map, which would play every place between two visits inside the
// first one's frame as its cutscenes. Off: as before.
export function ppuRun({ top = 0, h = 240 - top, perVisit = false } = {}) {
  const W = 256, TOP = top, H = h;
  let image, px;
  const bgOpaque = new Uint8Array(W * H);
  let chr, data, frames, size, offsets, keys, state;
  /** Per level: the frame its field is first on its map and where (its card is shown there). */
  const startAt = new Map();
  /** Per level on the map: [n, its first frame there, its last] in the run's order. */
  let onMap = [];
  let scening = false;

  const rgb = (i) => {
    const c = NES_RGB[i & 0x3f];
    return 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff);
  };
  const pal = (i) => state[PAL + ((i & 0x13) === 0x10 ? i & 0x0f : i)];
  const runOf = (line) => {
    let r = 0;
    for (let k = 1; k < state[12]; k++) if (state[BANKS + 9 * k] <= line) r = k;
    return BANKS + 9 * r + 1;
  };
  const scrollOf = (line) => {
    let b = SCROLL + 1;
    for (let k = 1; k < state[SCROLL]; k++) if (state[SCROLL + 1 + 5 * k] <= line) b = SCROLL + 1 + 5 * k;
    return [state[b + 1] | (state[b + 2] << 8), state[b + 3] | (state[b + 4] << 8)];
  };
  /** A byte of $0000-$1FFF: through the line's banks from the cart, or the take's own CHR RAM. */
  let chrAt = (bank, a) => chr[state[bank + (a >> 10)] * 0x400 + (a & 0x3ff)];
  /** The frames' deltas applied to `s` one by one, `each(f, s)` after each. */
  const walk = (s, each) => {
    s.fill(0);
    for (let f = 0, o = 10; f < frames; f++) {
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      each(f, s);
    }
  };

  const run = {
    field: { w: W, h: H },
    async load() {
      data = PUBLIC ? unpackTake(await gunzip('take.pack.gz')) : await gunzip(LEVELS + 'take.bin.gz');
      frames = (data[4] | (data[5] << 8) | (data[6] << 16) | (data[7] * 0x1000000)) + 1;
      size = data[8] | (data[9] << 8);
      if (size === SIZE_CHR) chrAt = (bank, a) => state[CHR + a];
      else chr = PUBLIC ? await gunzip(window.CART_PACK) : new Uint8Array(await (await fetch('/chr')).arrayBuffer());
      state = new Uint8Array(size);
      offsets = new Uint32Array(frames);
      keys = [];
      const level = new Uint8Array(frames);
      const flag = new Uint8Array(frames), lit = new Uint8Array(frames), field = new Uint8Array(frames);
      let o = 10;
      const s = new Uint8Array(size);
      for (let f = 0; f < frames; f++) {
        offsets[f] = o;
        const count = data[o] | (data[o + 1] << 8);
        o += 2;
        for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
        o += 2 + 2 * (data[o] | (data[o + 1] << 8));
        if (f % 600 === 0) keys.push(s.slice());
        level[f] = s[0];
        flag[f] = s[1];
        lit[f] = litOf(s[7], s.subarray(PAL, PAL + 16));
        field[f] = flag[f] & lit[f];
      }
      // A level is played from its first frame (its card and loads) to the last frame it is on the
      // map; what lies outside is the page's cutscenes (maps-run's shown.js).
      const first = new Map(), last = new Map();
      for (let f = 1; f < frames; f++) {
        if (!level[f]) continue;
        if (!first.has(level[f])) first.set(level[f], f);
        if (field[f]) last.set(level[f], f);
      }
      walk(s, (f, st) => {
        if (field[f] && st[0] && !startAt.has(st[0])) startAt.set(st[0], { frame: f, x: i16(st[MAP], st[MAP + 1]), y: i16(st[MAP + 2], st[MAP + 3]) });
      });
      onMap = [...startAt].map(([n, a]) => [n, a.frame, last.get(n)]).sort((p, q) => p[1] - q[1]);
      let spans = [...first].map(([n, a]) => [n, a, last.get(n)]).sort((p, q) => p[1] - q[1]);
      if (perVisit) {
        // A visit opens where the level turns to another; it ends at its last frame on the map.
        const visits = [];
        for (let f = 1; f < frames; f++) {
          if (!level[f]) continue;
          const v = visits[visits.length - 1];
          if (!v || v[0] !== level[f]) visits.push([level[f], f, -1]);
          if (field[f]) visits[visits.length - 1][2] = f;
        }
        spans = visits.filter((v) => v[2] >= 0);
      }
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
    /** The state of the frame last applied (layout.ts), for a game's own layers. */
    get state() {
      return state;
    },
    draw(f, ctx) {
      if (!image) {
        image = ctx.createImageData(W, H);
        px = new Uint32Array(image.data.buffer);
      }
      const ctrl = state[6], mask = state[7];
      const backdrop = rgb(pal(0));
      const bgTable = (ctrl & 0x10) << 8;
      const first = Math.max(state[13], TOP);
      for (let y = 0; y < H; y++) {
        const line = TOP + y;
        if (line < first) {
          px.fill(0, y * W, (y + 1) * W);
          bgOpaque.fill(0, y * W, (y + 1) * W);
          continue;
        }
        const bank = runOf(line);
        const [planeX, planeY] = scrollOf(line);
        const py = (planeY + line) % 480, row = (py % 240) >> 3, fy = py & 7, tp = py >= 240 ? 2 : 0;
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          if (x < 8 && !(mask & 0x02)) {
            px[i] = 0;
            bgOpaque[i] = 0;
            continue;
          }
          if (!(mask & 0x08)) {
            px[i] = backdrop;
            bgOpaque[i] = 0;
            continue;
          }
          const pxl = (planeX + x) & 511, cx = (pxl & 255) >> 3, base = NT + (tp | (pxl >> 8)) * 0x400;
          const tile = state[base + row * 32 + cx];
          const attr = state[base + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
          const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
          const a = bgTable + tile * 16 + fy, b = 7 - (pxl & 7);
          const c = ((chrAt(bank, a) >> b) & 1) | (((chrAt(bank, a + 8) >> b) & 1) << 1);
          bgOpaque[i] = c ? 1 : 0;
          px[i] = c ? rgb(pal(p * 4 + c)) : backdrop;
        }
      }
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
          for (let q = found.length - 1; q >= 0; q--) {
            const k = found[q], tile = state[OAM + k * 4 + 1], attr = state[OAM + k * 4 + 2], sx = state[OAM + k * 4 + 3];
            let r = line - (state[OAM + k * 4] + 1);
            if (attr & 0x80) r = height - 1 - r;
            let base;
            if (tall) {
              base = ((tile & 1) << 12) | ((tile & 0xfe) << 4);
              if (r >= 8) {
                base += 16;
                r -= 8;
              }
            } else base = ((ctrl & 0x08) << 9) | (tile << 4);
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
      if (scening) for (let i = 0; i < px.length; i++) if (!px[i]) px[i] = 0xff000000;
      ctx.putImageData(image, 0, 0);
      if (state[1]) run.last = { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) };
      return run.last;
    },
    /** A frame off the map: the game's own screen, the window where the level begins (or stays). */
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
  return run;
}

/** The CSS of `sectionTicks`' marks, for mountRunPage's `css`. */
export const SECTION_TICKS_CSS =
  '#secTicks{position:absolute;pointer-events:none}#secTicks i{position:absolute;top:0;width:2px;margin-left:-1px;background:#e6e9ef;opacity:.55;border-radius:1px}#secTicks b{position:absolute;transform:translateX(-50%);font:600 10px/1 system-ui,sans-serif;color:#cfc8dc;pointer-events:auto;cursor:pointer;padding:1px 2px;border-radius:3px;white-space:nowrap}#secTicks b:hover{background:#b48cff;color:#160b26}';

/**
 * Marks on the run's slider where the run first enters each part of a level (run-marks.json
 * `sections`, from take-pack's `section`), the part's name under it, clickable to seek — shown before
 * the run is first played (the user's rule, nes-level-maps "Marks on the run's slider"). Call it from
 * mountRunPage's `onPick` (in a setTimeout) and once after mounting. `name(k)`: the part's label.
 */
export function sectionTicks(page, marks, { word = 'section', name = (k) => `${word} ${k + 1}`, short = (k) => `${k + 1}` } = {}) {
  const seek = document.getElementById('tkSeek');
  if (!seek || !marks || !page) return;
  let lay = document.getElementById('secTicks');
  if (!lay) {
    lay = document.createElement('div');
    lay.id = 'secTicks';
    seek.parentElement.style.position = 'relative';
    seek.parentElement.append(lay);
    const again = () => sectionTicks(page, marks, { word, name, short });
    new ResizeObserver(again).observe(seek);
    new MutationObserver(again).observe(seek, { attributes: true, attributeFilter: ['min', 'max'] });
  }
  const min = Number(seek.min), max = Number(seek.max);
  const starts = marks.sections?.[page.cur] ?? [];
  if (!(max > min) || seek.offsetParent === null || starts.length < 2) {
    lay.hidden = true;
    return;
  }
  lay.hidden = false;
  const THUMB = 16;
  Object.assign(lay.style, { left: seek.offsetLeft + 'px', top: seek.offsetTop + 'px', width: seek.offsetWidth + 'px', height: seek.offsetHeight + 'px' });
  const at = (v) => THUMB / 2 + ((v - min) / (max - min)) * (seek.offsetWidth - THUMB);
  lay.textContent = '';
  let lastX = -1e9;
  for (const [k, start] of starts) {
    if (start < min || start > max) continue;
    const x = at(start);
    const line = document.createElement('i');
    Object.assign(line.style, { left: x + 'px', height: seek.offsetHeight + 'px' });
    const label = document.createElement('b');
    label.textContent = x - lastX < 60 ? short(k) : name(k);
    lastX = x;
    label.title = `${name(k)}: the run's first frame in it`;
    Object.assign(label.style, { left: x + 'px', top: seek.offsetHeight + 1 + 'px' });
    label.onclick = () => {
      seek.value = String(start);
      seek.dispatchEvent(new Event('input'));
    };
    lay.append(line, label);
  }
}
