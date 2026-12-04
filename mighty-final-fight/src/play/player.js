// Mighty Final Fight's run for the shared maps page (src/maps-run → libs/maps-run):
// Xipo's TAS over the round maps. The run is packed by src/take-pack.ts from this NES's replay of the
// movie (in step with FCEUX, STATUS §3): per frame the round, the frame's place on the map, the
// PPU's control and mask, the scroll by lines, the CHR banks line by line, the sprite memory, the
// palette and the four nametables, and the sound chip's writes. The field (lines 32-191, between the
// status bars) is drawn as the PPU draws it and laid on the map.
//
// The page's levels are src/maps.ts's rounds in the game's order.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { shifter } from '/src/play/places.js';

const W = 256, TOP = 32, H = 160;
const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88, SCROLL = 4480;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json', PUBLIC ? {} : { cache: 'no-store' })).json()).levels;
/**
 * Where each part lay when the run was packed (src/take-pack.ts): a part moved since (the seams, saved
 * or still being moved here) takes its frames along at once (places.js). The site's run is packed
 * after its maps: none there.
 */
const PLACES = PUBLIC ? null : await fetch(LEVELS + 'take-places.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null), () => null);
let shiftOf = shifter(PLACES?.places, MAPS);
/** The seam editor's hooks into the page's zoom and level switch (set further down, workshop only). */
const seamHooks = {};

let image, px;
const bgOpaque = new Uint8Array(W * H);
let chr, data, frames, size, offsets, keys, state, placeX, placeY, placed;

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
    placeX = new Int16Array(frames);
    placeY = new Int16Array(frames);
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
      placeX[f] = i16(s[MAP], s[MAP + 1]);
      placeY[f] = i16(s[MAP + 2], s[MAP + 3]);
    }
    // A round is played from its first frame to its last. Its card (the Metro City map), the falls
    // and fades between its parts, the frames whose background is dark are the page's cutscenes:
    // cut, or the game's frame as it is (scene below), lying where the round's field last was
    // (before the first: where it will first be); a lit frame off the map after the round's first
    // field frame is the play, never cut.
    const first = new Map(), last = new Map();
    for (let f = 1; f < frames; f++) {
      if (!level[f]) continue;
      if (!first.has(level[f])) first.set(level[f], f);
      last.set(level[f], f);
    }
    placed = new Uint8Array(frames);
    for (let f = 1; f < frames; f++) placed[f] = field[f] && level[f] ? 1 : 0;
    const take = (f, g) => { placeX[f] = placeX[g]; placeY[f] = placeY[g]; placed[f] = 1; };
    for (let f = 2; f < frames; f++) if (!placed[f] && level[f] && placed[f - 1] && level[f - 1] === level[f]) take(f, f - 1);
    for (let f = frames - 2; f > 0; f--) if (!placed[f] && level[f] && placed[f + 1] && level[f + 1] === level[f]) take(f, f + 1);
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
    const ctrl = state[6], mask = state[7];
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    // The lines above the field's first (state[13]) are drawn before the field's IRQ — on the street
    // 48-58, black under the status bar: left clear, the map showing through.
    const first = state[13] || TOP;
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
    // A cutscene is the game's whole screen: the hidden columns, left clear on the field for the map
    // to show through, are black there, as the game shows them.
    if (scening) for (let i = 0; i < px.length; i++) if (!px[i]) px[i] = 0xff000000;
    ctx.putImageData(image, 0, 0);
    // Where the field lies on the scene's map: the camera (src/take-pack.ts). Off the map (the card,
    // a fall, a fade) the frame's lines 32-191 are drawn as the PPU drew them where the round's field
    // last was (load); the place the run last stood moves only on the map.
    const at = state[1] ? { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) } : { x: placeX[f], y: placeY[f] };
    const [dx, dy] = shiftOf(state[0], at.x);
    if (!state[1]) return { x: at.x + dx, y: at.y + dy };
    run.last = { x: at.x + dx, y: at.y + dy };
    return run.last;
  },
  /** A frame off the map (the title, a round's card, a fall, a fade): the game's own screen, where the
   *  round's field last was — between rounds where the page puts it. */
  scene(f, ctx) {
    scening = true;
    const at = run.draw(f, ctx);
    scening = false;
    return placed[f] ? at : true;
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
  title: 'Mighty Final Fight',
  levelWord: 'round',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  // The workshop lays a round's parts as maps of their own (the seams move them); the site its picture.
  image: (n) => {
    const l = MAPS[n - 1];
    return PUBLIC ? LEVELS + l.src : { w: l.w, h: l.h, pieces: l.pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) };
  },
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'Xipo\u2019s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by Xipo (TASVideos 3538M), played in FCEUX and replayed here frame for frame: the player&#39;s way' },
  runTitle: 'Xipo&#39;s TAS as the game plays it: the camera window shows the game&#39;s frame (as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  effectsTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  // The workshop's seam editor (not on the site), after Cliffhanger's and Jackie Chan's.
  headerHtml: PUBLIC
    ? ''
    : iconToggle({
        id: 'seamBox',
        label: 'seams',
        colour: '#4cc9f0',
        title: 'Set the seams by eye: click a part, move it with the arrows (8 px; with Shift 1 px, with Alt 64 px) or snap it with the buttons on its sides (to the next part, or the round edge) and corners (against the neighbour, tops or bottoms even) — the parts after it move along, but the first part moves alone — then Save',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h7v16H4zM13 4h7v16h-7z"/><path d="M9 12h6M13 10l2 2-2 2"/></svg>',
      }) + '<span id="seamUi" hidden><span id="seamInfo" class="legend"></span> <button id="seamSave">Save</button> <button id="seamUndo">Reset this part</button></span>',
  css: PUBLIC
    ? ''
    : '.pcap{position:absolute;color:#cfd4de;font:600 13px system-ui;background:#000a;padding:1px 6px;border-radius:4px;pointer-events:none;white-space:nowrap}#pieces img.sel{outline:2px solid #4cc9f0;opacity:.75;z-index:1}#pieces img.moved{outline:1px dashed #4cc9f0}#seamHandles{position:absolute;left:0;top:0;z-index:3}#seamHandles button{position:absolute;width:24px;height:24px;margin:-12px 0 0 -12px;padding:0;border:1px solid #0b1420;border-radius:50%;background:#4cc9f0;color:#0b1420;font:700 14px/22px system-ui,sans-serif;cursor:pointer;box-shadow:0 1px 4px #000a}#seamHandles button:hover{background:#fff}',
  layersAbove: PUBLIC ? '' : '<div id="capLayer"></div><div id="seamHandles"></div>',
  onPick: () => (seamHooks.pick?.(), seamHooks.caps?.()),
  onZoom: () => (seamHooks.zoom?.(), seamHooks.caps?.()),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});
if (!PUBLIC) seams();


// ---------------------------------------------------------------- the seams, set by eye (workshop)
// After Cliffhanger's and Jackie Chan's editors. A part of the round moves by the arrows; the parts
// after it (maps.ts `gluedTo`, followed on) move along — the first part alone (it would carry the whole
// round). Save sends every part's shift (the ones set
// before included) to the server: data/joins-user.json, maps.ts lays the rounds anew, the run is
// re-packed in the background (src/play/server.ts). While the switch is on, each part shows its name.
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
  /** The part and every part glued after it, on and on. */
  const withGlued = (id) => {
    const out = new Set([id]);
    for (let grew = true; grew; ) {
      grew = false;
      for (const p of lv().pieces) if (p.gluedTo && out.has(p.gluedTo) && !out.has(p.id)) out.add(p.id), (grew = true);
    }
    return out;
  };
  seamHooks.caps = () => {
    const z = page.z;
    cap.innerHTML = box.checked ? lv().pieces.map((p) => `<div class="pcap" style="left:${p.x * z}px;top:${p.y * z + 2}px">${p.label}</div>`).join('') : '';
  };
  // ------------------------------------------------ the snap buttons around the part picked
  // A side's arrow moves the part that way up to the nearest part in its way (one it overlaps across),
  // or to the round's edge when none is; a corner's sets it against the nearest part on that side, the
  // tops (↖ ↗) or the bottoms (↙ ↘) even. The parts glued after it move along and are not in the way.
  const handles = document.getElementById('seamHandles');
  const rect = (i) => {
    const p = lv().pieces[i];
    return { x: p.x, y: p.y, w: p.w, h: p.h };
  };
  const SIDES = [
    ['up', '↑', 0.5, 0, 'Up to the part above (or the round top)'],
    ['down', '↓', 0.5, 1, 'Down to the part below (or the round bottom)'],
    ['left', '←', 0, 0.5, 'Left to the part beside (or the round edge)'],
    ['right', '→', 1, 0.5, 'Right to the part beside (or the round edge)'],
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
    handles.innerHTML = SIDES.map(([side, arrow, fx, fy, title]) => `<button data-side="${side}" title="${title}" style="left:${(me.x + me.w * fx) * z}px;top:${(me.y + me.h * fy) * z}px">${arrow}</button>`).join('');
  }
  // The buttons lie over the maps: their clicks must not pick the part under them.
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
    seamHooks.caps();
    imgs().forEach((im, i) => {
      im.classList.toggle('sel', box.checked && i === sel);
      im.classList.toggle('moved', box.checked && !!user[lv().pieces[i]?.id]);
    });
    if (!box.checked) return void (info.textContent = '');
    if (sel < 0) return void (info.textContent = 'click a part');
    const p = lv().pieces[sel];
    const u = user[p.id] ?? { dx: 0, dy: 0 };
    info.textContent = `${p.label} (part $${p.id}): moved ${u.dx}, ${u.dy}${moved.size ? ` — ${moved.size} not saved` : ''}`;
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
    const group = withGlued(p.id);
    // The page's parts (maps.json as loaded) moved with it, so the page can lay them out anew.
    const L = lv();
    for (const q of L.pieces) if (group.has(q.id)) (q.x += ddx), (q.y += ddy);
    // A part moved past the round's top or left edge: the round grows that way (every part moves the
    // other way, the view with them). Its right and bottom edges follow the parts too. The server
    // lays the round anew from the seams on Save either way.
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
    // The rounds are laid anew on the server (maps.json); the page takes them in place, no reload: the
    // round, the zoom, the scroll, the run where it stands and the part picked stay. The frames and
    // the route follow the moved parts by take-places.json (the run's re-pack in the background only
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
