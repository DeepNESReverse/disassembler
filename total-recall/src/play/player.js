// Total Recall's run for the shared maps page (src/maps-run → libs/maps-run): MESHUGGAH's TAS over
// the areas' maps. The run is packed by src/take-pack.ts from this NES's replay of the movie (in
// step with FCEUX, STATUS §3): per frame the page level, the field's place on the map, the PPU's
// control and mask, the field's first line, its scroll by lines, the sprite memory, the palette,
// the two nametables (side by side), the CHR RAM, and the sound chip's writes. The field — lines
// 39-239, under the status bar's split — is drawn as the PPU draws it and laid on the map.
// After DuckTales' player (~/disassembler/ducktales/src/play/player.js). An area laid as pieces
// (src/maps.ts: the city's roofs over its street, the building's rooms) is drawn piece by piece, and
// the run's places on the area's row are put on the pieces (places.js). The workshop's "seams"
// switch moves the pieces by eye (after Mighty Final Fight's editor).
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { placer } from '/src/play/places.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';

const W = 256, LAST = 239;
const MAP = 2, SCROLL = 16, OAM = 48, PAL = 304, NT = 336, CHR = 2384;
const PUBLIC = !!window.TAKE_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
/** A place on an area's row → on its laid map (reads MAPS as it is now: the seams move it). */
const placeOf = placer(MAPS);
/** The seam editor's hooks into the page's zoom and level switch (set further down, workshop only). */
const seamHooks = {};
/** The field starts at line 39, under the status bar: the window's height. */
const TOP = 39, H = LAST + 1 - TOP;

let image, px;
const bgOpaque = new Uint8Array(W * H);
let data, frames, size, offsets, keys, state;
/** Per frame the page level whose span holds it; per level its first frame on the map and its place there. */
let owner, playFrom, startAt;

async function gunzip(url) {
  const res = await fetch(url);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

const rgb = (i) => { const c = NES_RGB[i & 0x3f]; return 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff); };
const pal = (i) => state[PAL + ((i & 0x13) === 0x10 ? i & 0x0f : i)];
const i16 = (lo, hi) => ((hi << 8) | lo) << 16 >> 16;
/** The field's scroll on a frame line: [x, y at line 0], from src/take-pack.ts' runs. */
const scrollOf = (line) => {
  let b = SCROLL + 1;
  for (let k = 1; k < state[SCROLL]; k++) if (state[SCROLL + 1 + 5 * k] <= line) b = SCROLL + 1 + 5 * k;
  return [state[b + 1] | (state[b + 2] << 8), state[b + 3] | (state[b + 4] << 8)];
};

const run = {
  async load() {
    data = PUBLIC ? unpackTake(await gunzip(window.TAKE_PACK)) : await gunzip(LEVELS + 'take.bin.gz');
    frames = (data[4] | (data[5] << 8) | (data[6] << 16) | (data[7] * 0x1000000)) + 1;
    size = data[8] | (data[9] << 8);
    state = new Uint8Array(size);
    offsets = new Uint32Array(frames);
    keys = [];
    const s = new Uint8Array(size);
    const level = new Uint8Array(frames);
    const shown = new Uint8Array(frames);
    const lit = new Uint8Array(frames);
    const firstAt = new Map();
    // Where each area's own columns end on its row (maps.json: past them only block 0, src/level.ts
    // usedColumns): a frame whose camera reaches past it shows the nametable's stale columns, not
    // the map (the subway's end, frames 4 170-4 219: the camera runs on to 1 232 as the picture
    // fades, no columns built) — not a frame on the map.
    const rowEnd = new Map(MAPS.map((l) => [l.n, (Math.max(...l.pieces.map((p) => p.to)) + 1) * 16]));
    let o = 10;
    for (let f = 0; f < frames; f++) {
      offsets[f] = o;
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      if (f % 600 === 0) keys.push(s.slice());
      level[f] = s[0];
      shown[f] = s[1] && i16(s[MAP], s[MAP + 1]) + 256 <= (rowEnd.get(s[0]) ?? Infinity) ? 1 : 0;
      // The picture lit: PPUMASK's background bit (off for 6-14 frames as the camera jumps) and a
      // background colour not black (the fades at a jump's ends: the palette all $0F).
      lit[f] = litOf(s[7], [...s.subarray(PAL, PAL + 16)]);
      if (shown[f] && s[0] && !firstAt.has(s[0])) firstAt.set(s[0], [i16(s[MAP], s[MAP + 1]), i16(s[MAP + 2], s[MAP + 3])]);
    }
    // A level is played from the first frame its field is on the map to the last; the dark frames
    // inside (the game turns its picture off as the camera jumps, STATUS §7) are `shown` 0: the
    // shared page cuts them, or with its cutscenes switch on plays them dark. The story scenes
    // before a level (the title and Rekall's ad before the first, the faces on screens, the subway
    // ride, "Quaid goes to Mars...", STATUS §8) are drawn by `scene`, in the window at the place the
    // level starts: the frames from the end of the level before (`owner`).
    const first = new Map(), last = new Map();
    for (let f = 1; f < frames; f++) {
      if (!shown[f] || !level[f]) continue;
      if (!first.has(level[f])) first.set(level[f], f);
      last.set(level[f], f);
    }
    const spans = [...first].map(([n, a]) => [n, a, last.get(n)]).sort((p, q) => p[1] - q[1]);
    owner = new Uint8Array(frames);
    playFrom = first;
    startAt = firstAt;
    spans.forEach((sp, k) => owner.fill(sp[0], k ? spans[k - 1][2] + 1 : 0, k === spans.length - 1 ? frames : sp[2] + 1));
    const flag = shown.map((v, f) => (v && level[f] ? 1 : 0));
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
  draw(f, ctx) {
    paint(ctx);
    // The field's place on the map is its first line's (line TOP).
    const [x, y] = placeOf(state[0], i16(state[MAP], state[MAP + 1]), i16(state[MAP + 2], state[MAP + 3]));
    return { x, y };
  },
  /**
   * A frame off the map, drawn as the game draws it: before a level's play a story scene, at the
   * level's start; inside it (dark, or lit off the map) where the field last stood (the page's).
   */
  scene(f, ctx) {
    const n = owner[f];
    paint(ctx);
    if (!n || f >= playFrom.get(n)) return true;
    const [x, y] = placeOf(n, ...startAt.get(n));
    return { x, y };
  },
  writesOf(f, each) {
    let p = offsets[f];
    p += 2 + 3 * (data[p] | (data[p + 1] << 8));
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let i = 0; i < count; i++, p += 2) each(0x4000 + (data[p] & 0x3f), data[p + 1], data[p] & 0xc0);
  },
};

/** The game's picture of the frame the state holds, lines TOP-LAST, into `ctx`. */
function paint(ctx) {
  if (!image) { image = ctx.createImageData(W, H); px = new Uint32Array(image.data.buffer); }
  const ctrl = state[6], mask = state[7];
  const backdrop = rgb(pal(0));
  const bgTable = (ctrl & 0x10) << 8;
  for (let y = 0; y < H; y++) {
    const line = TOP + y;
    const [planeX, planeY] = scrollOf(line);
    const py = (planeY + line) % 240, row = py >> 3, fy = py & 7;
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (x < 8 && !(mask & 0x02)) { px[i] = 0xff000000; bgOpaque[i] = 0; continue; }
      if (!(mask & 0x08)) { px[i] = backdrop; bgOpaque[i] = 0; continue; }
      const wx = (planeX + x) & 511, pxl = wx & 255, cx = pxl >> 3;
      const page = NT + (wx >> 8) * 0x400;
      const tile = state[page + row * 32 + cx];
      const attr = state[page + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
      const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
      const a = CHR + bgTable + tile * 16 + fy, b = 7 - (pxl & 7);
      const c = ((state[a] >> b) & 1) | (((state[a + 8] >> b) & 1) << 1);
      bgOpaque[i] = c ? 1 : 0;
      px[i] = c ? rgb(pal(p * 4 + c)) : backdrop;
    }
  }
  // Sprites from the sprite memory: the first eight on a line, earlier ones over later ones.
  if (mask & 0x10) {
    const tall = (ctrl & 0x20) !== 0, height = tall ? 16 : 8;
    for (let y = 0; y < H; y++) {
      const line = TOP + y;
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
          if (!c || (attr & 0x20 && bgOpaque[y * W + x])) continue;
          px[y * W + x] = rgb(pal(16 + (attr & 3) * 4 + c));
        }
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

let page = null;
page = mountRunPage({
  title: 'Total Recall',
  levelWord: 'area',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  // An area of one piece is its picture; one laid as pieces their pictures, each where it stands.
  image: (n) => {
    const l = MAPS[n - 1];
    return l.pieces.length < 2 ? LEVELS + l.src : { w: l.w, h: l.h, pieces: l.pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) };
  },
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'MESHUGGAH’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by MESHUGGAH (TASVideos 2476M), played in FCEUX and replayed here frame for frame: Quaid&#39;s way' },
  runTitle: 'MESHUGGAH&#39;s TAS as the game plays it: the camera window shows the game&#39;s frame (the field under the status bar as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  // The workshop's seam editor (not on the site).
  headerHtml: PUBLIC
    ? ''
    : iconToggle({
        id: 'seamBox',
        label: 'seams',
        colour: '#4cc9f0',
        title: 'Set the seams by eye: click a piece (the city&#39;s street or roofs, a room of the building), move it with the arrows (8 px; with Shift 1 px, with Alt 64 px) or snap it with the buttons on its sides (to the next piece, or the area&#39;s edge) and corners (against the neighbour, tops or bottoms even), then Save',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v7H4zM4 13h16v7H4z"/><path d="M12 9v6M10 13l2 2 2-2"/></svg>',
      }) + '<span id="seamUi" hidden><span id="seamInfo" class="legend"></span> <button id="seamSave">Save</button> <button id="seamUndo">Reset this piece</button></span>',
  css: 'body.norun #poster{display:none}' + (PUBLIC
    ? ''
    : '.pcap{position:absolute;color:#cfd4de;font:600 13px system-ui;background:#000a;padding:1px 6px;border-radius:4px;pointer-events:none;white-space:nowrap}#pieces img.sel{outline:2px solid #4cc9f0;opacity:.75;z-index:1}#pieces img.moved{outline:1px dashed #4cc9f0}#seamHandles{position:absolute;left:0;top:0;z-index:3}#seamHandles button{position:absolute;width:24px;height:24px;margin:-12px 0 0 -12px;padding:0;border:1px solid #0b1420;border-radius:50%;background:#4cc9f0;color:#0b1420;font:700 14px/22px system-ui,sans-serif;cursor:pointer;box-shadow:0 1px 4px #000a}#seamHandles button:hover{background:#fff}'),
  layersAbove: PUBLIC ? '' : '<div id="capLayer"></div><div id="seamHandles"></div>',
  // A level the run never plays (the sewer, STATUS §9): its map alone, no "watch the speedrun" card.
  onPick: (n) => {
    document.body.classList.toggle('norun', !!MAPS[n - 1]?.offRun);
    // The sewer's own columns start at 16 (0-15 hold a theatre its camera never shows): open there.
    // (After the map's picture is laid out: the first pick runs before mountRunPage returns.)
    if (MAPS[n - 1]?.offRun) setTimeout(() => page && (document.getElementById('wrap').scrollLeft = 256 * page.z), 400);
    seamHooks.pick?.();
    seamHooks.caps?.();
  },
  onZoom: () => (seamHooks.zoom?.(), seamHooks.caps?.()),
  onMouse: (x, y) => {
    const el = document.getElementById('pos');
    const l = MAPS[page?.cur - 1];
    const p = l?.pieces.length > 1 && l.pieces.find((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
    if (el) el.textContent = p ? `${p.label} · area x ${p.from * 16 + x - p.x} y ${y - p.y}` : `x ${x} y ${y}`;
  },
});
if (!PUBLIC) seams();

// ---------------------------------------------------------------- the seams, set by eye (workshop)
// After Mighty Final Fight's editor (~/disassembler/mighty-final-fight/src/play/player.js). A piece
// moves by the arrows or the snap buttons; Save sends every piece's shift (the ones set before
// included) to the server: data/joins-user.json, maps.ts lays the areas anew. The frames and the
// route follow at once (places.js reads the pieces where they stand). While the switch is on, each
// piece shows its name.
function seams() {
  const box = document.getElementById('seamBox');
  const ui = document.getElementById('seamUi');
  const info = document.getElementById('seamInfo');
  const cap = document.getElementById('capLayer');
  /** Every piece's shift by the user, by id: as maps.json has them, plus what is moved here. */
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
  const laid = () => lv().pieces.length > 1;
  seamHooks.caps = () => {
    const z = page.z;
    cap.innerHTML = box.checked && laid() ? lv().pieces.map((p) => `<div class="pcap" style="left:${p.x * z}px;top:${p.y * z + 2}px">${p.label}</div>`).join('') : '';
  };
  // ------------------------------------------------ the snap buttons around the piece picked
  // A side's arrow moves the piece that way up to the nearest piece in its way (one it overlaps
  // across), or to the area's edge when none is; a corner's sets it against the nearest piece on that
  // side, the tops (↖ ↗) or the bottoms (↙ ↘) even.
  const handles = document.getElementById('seamHandles');
  const rect = (i) => {
    const p = lv().pieces[i];
    return { x: p.x, y: p.y, w: p.w, h: p.h };
  };
  const SIDES = [
    ['up', '↑', 0.5, 0, 'Up to the piece above (or the area top)'],
    ['down', '↓', 0.5, 1, 'Down to the piece below (or the area bottom)'],
    ['left', '←', 0, 0.5, 'Left to the piece beside (or the area edge)'],
    ['right', '→', 1, 0.5, 'Right to the piece beside (or the area edge)'],
    ['ul', '↖', 0, 0, 'Against the nearest piece on the left, tops even'],
    ['ur', '↗', 1, 0, 'Against the nearest piece on the right, tops even'],
    ['dl', '↙', 0, 1, 'Against the nearest piece on the left, bottoms even'],
    ['dr', '↘', 1, 1, 'Against the nearest piece on the right, bottoms even'],
  ];
  function snap(side) {
    const me = rect(sel);
    const others = lv().pieces.flatMap((p, i) => (i === sel ? [] : [rect(i)]));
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
      // The corner: this piece's corner on that side to the facing corner of the nearest piece there.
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
  // The buttons lie over the maps: their clicks must not pick the piece under them.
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
    if (!laid()) return void (info.textContent = 'this area is one piece');
    if (sel < 0) return void (info.textContent = 'click a piece');
    const p = lv().pieces[sel];
    const u = user[p.id] ?? { dx: 0, dy: 0 };
    info.textContent = `${p.label}: moved ${u.dx}, ${u.dy}${moved.size ? ` — ${moved.size} not saved` : ''}`;
  };
  box.onchange = () => {
    ui.hidden = !box.checked;
    sel = -1;
    show();
  };
  document.getElementById('stage').addEventListener('click', (e) => {
    if (!box.checked || !laid()) return;
    const r = document.getElementById('stage').getBoundingClientRect();
    const x = (e.clientX - r.left) / page.z, y = (e.clientY - r.top) / page.z;
    // The topmost piece under the click: the later one where two overlap.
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
    const L = lv();
    p.x += ddx;
    p.y += ddy;
    // A piece moved past the area's top or left edge: the area grows that way (every piece moves the
    // other way, the view with them). Its right and bottom edges follow the pieces too. The server
    // lays the area anew from the seams on Save either way.
    const gx = Math.max(0, -Math.min(...L.pieces.map((q) => q.x))), gy = Math.max(0, -Math.min(...L.pieces.map((q) => q.y)));
    if (gx || gy) for (const q of L.pieces) (q.x += gx), (q.y += gy);
    L.w = Math.max(...L.pieces.map((q) => q.x + q.w));
    L.h = Math.max(...L.pieces.map((q) => q.y + q.h));
    page.relayout();
    if (gx > 0 || gy > 0) document.getElementById('wrap').scrollBy(gx * page.z, gy * page.z);
    show();
  };
  addEventListener('keydown', (e) => {
    if (!box.checked || sel < 0 || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    // Shift: 1 px to set a seam exactly; Alt: 64 px to carry a piece far.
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
    // The areas are laid anew on the server (maps.json); the page takes them in place, no reload:
    // the area, the zoom, the scroll, the run where it stands and the piece picked stay.
    const keep = lv().pieces[sel]?.id;
    const fresh = (await (await fetch(LEVELS + 'maps.json', { cache: 'no-store' })).json()).levels;
    MAPS.splice(0, MAPS.length, ...fresh);
    fromMaps();
    moved.clear();
    page.relayout();
    await page.reloadTrail();
    sel = lv().pieces.findIndex((p) => p.id === keep);
    show();
    info.textContent += ' — saved';
  };
}
