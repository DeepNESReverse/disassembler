// The Terminator's run for the shared maps page (libs/maps-run's run-page.js): the drawing is the kit's
// default adapter (libs/kit/maps/adapter.js, the take packed by libs/kit/maps/take-pack.ts with
// src/place.ts). This file holds only the page's words and the game's own layers — the worked example
// is ~/disassembler/predator/src/play/v2.js (objects from the levels' lists, the sections' names).
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { ppuRun, sectionTicks, fetchJson, SECTION_TICKS_CSS, LEVELS, PUBLIC } from '/libs/kit/maps/adapter.js';

const MAPS = (await fetchJson('maps.json')).levels;
const MARKS = await fetchJson('run-marks.json');
// A section is the record (src/place.ts): records 0-3 are the sewer's floors, bottom up, record 4 the
// ruins over it; records 8-11 Los Angeles' street, the shop (the user's word) and the two floors over
// it; any other level is one record, its mark the run's start there.
const SECTIONS = { 4: 'the ruins', 8: 'the street', 9: 'the shop', 10: 'over the shop', 11: 'the top', 15: 'part 1', 16: 'part 2' };
const tickNames = {
  name: (k) => (typeof k === 'string' ? k : k < 4 ? `sewer ${k + 1}` : (SECTIONS[k] ?? 'start')),
  short: (k) => (typeof k === 'string' ? '!' : k < 4 ? `${k + 1}` : '▸'),
};
const SEAM_CSS = '#pieces img.sel { outline: 2px solid #4cc9f0; outline-offset: -2px; z-index: 2 } #pieces img.moved { outline: 1px dashed #4cc9f0aa; outline-offset: -1px } #seamUi button { margin-left: 4px }';
let seamPicked = null;
// The field: lines 32-239, under the status bar (game.json maps.fieldTop; src/camera.ts).
const run = ppuRun({ top: 32, h: 208 });

const page = mountRunPage({
  title: 'The Terminator',
  spans: MARKS?.spans,
  levelWord: 'level',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  // A level the take names but the maps do not (0 between levels): the first map, not a throw.
  image: (n) => {
    const l = MAPS[n - 1] ?? MAPS[0];
    return { w: l.w, h: l.h, pieces: l.pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) };
  },
  field: run.field,
  zoom: 'fitw',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'AKheon’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by AKheon (TASVideos 1725M), played in FCEUX and replayed here frame for frame' },
  runTitle: 'AKheon&#39;s TAS as the game plays it: the camera window shows the game&#39;s field (as the PPU draws it, from our replay of the movie)',
  css: SECTION_TICKS_CSS + SEAM_CSS,
  // The workshop's seams (never on xrom): a map's piece moved by eye, then saved (below).
  headerHtml: PUBLIC
    ? ''
    : iconToggle({
        id: 'seamBox',
        label: 'seams',
        colour: '#4cc9f0',
        title: 'Set the seams by eye: click a map, move it with the arrows (8 px; with Shift 1 px, with Alt 64 px), then Save — the maps are laid anew and the run re-packed',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h7v16H4zM13 4h7v16h-7z"/><path d="M9 12h6M13 10l2 2-2 2"/></svg>',
      }) + '<span id="seamUi" hidden><span id="seamInfo" class="legend"></span> <button id="seamSave">Save</button> <button id="seamUndo">Reset this map</button></span>',
  onPick: () => {
    setTimeout(() => (sectionTicks(page, MARKS, tickNames), shadeAt(), sceneAt()));
    seamPicked?.();
  },
});
sectionTicks(page, MARKS, tickNames);

// A piece darkened while the run is in some other records of its level (maps.json `shade`, src/maps.ts):
// Los Angeles' street while the hero is inside the shop and the floors over it. The record a frame
// is in: the last of the level's sections (run-marks.json, the record's first frame) begun by then.
// The pieces of the record the run is in are drawn over the others (the user, 2026-12-05: Los
// Angeles' street at the start, not the far side of the building the hero comes down later); before
// the run is played, the level's first record. The camera window and the route stay over all.
const shadeStyle = document.createElement('style');
shadeStyle.textContent = '#pieces img { transition: filter .25s; z-index: 0 } #pieces img.now { z-index: 1 } #live, #trail { z-index: 3 }';
document.head.append(shadeStyle);
// A record cut into rooms (record 11's, the police station's): of its pieces the one under the camera
// window is the room the run is in (the take's map place, layout.ts MAP = 88); the others are dark.
const MAP_AT = 88;
function shadeAt(f) {
  const level = MAPS[page.cur - 1];
  const imgs = document.getElementById('pieces')?.children ?? [];
  if (!level || level.pieces.length < 2) return;
  const starts = (MARKS?.sections?.[level.n] ?? []).filter(([k]) => typeof k === 'number');
  let rec = starts[0]?.[0] ?? level.records[0];
  for (const [k, start] of starts) if (f !== undefined && start <= f) rec = k;
  const st = f !== undefined ? run.state : null;
  let room = -1;
  if (st && st[1]) {
    const cx = (st[MAP_AT] | (st[MAP_AT + 1] << 8)) + 128, cy = (st[MAP_AT + 2] | (st[MAP_AT + 3] << 8)) + 104;
    room = level.pieces.findIndex((p, i) => level.records[i] === rec && cx >= p.x && cx < p.x + p.w && cy >= p.y && cy < p.y + p.h);
  }
  const dark = new Set();
  for (const { piece, during } of level.shade ?? []) if (during.includes(rec)) dark.add(piece);
  const cut = level.records.filter((r) => r === rec).length > 1;
  level.records.forEach((r, i) => {
    const now = r === rec && (!cut || room < 0 || i === room);
    imgs[i]?.classList.toggle('now', now);
    if (cut && r === rec && room >= 0 && i !== room) dark.add(i);
  });
  level.records.forEach((_, i) => imgs[i] && (imgs[i].style.filter = dark.has(i) ? 'brightness(0.45)' : ''));
}
// Levels the run shows as a 3D scene: the scene's page (the workshop's src/play/*-3d.html; on xrom
// the maps folder's 3d/, src/public-3d.ts) in a frame over the map (?remote), fed the run's frame each time one is drawn — the main run turns
// into the 3D scene there; the "3D" switch in the header puts the flat map back.
const SCENES = PUBLIC
  ? { 'Los Angeles, 1984': '3d/la.html', 'The police station': '3d/index.html' }
  : { 'Los Angeles, 1984': '/src/play/la-3d.html', 'The police station': '/src/play/police-3d.html' };
const scenes = {};
let show3d = true;
function sceneAt(f) {
  const file = SCENES[MAPS[page.cur - 1]?.label];
  // The 3D switch only on a level that has a scene.
  const sw = document.getElementById('v3d');
  if (sw) sw.style.display = file ? '' : 'none';
  for (const [k, fr] of Object.entries(scenes)) fr.style.display = k === file && show3d ? 'block' : 'none';
  if (!file || !show3d) return;
  let fr = scenes[file];
  if (!fr) {
    fr = document.createElement('iframe');
    fr.src = `${file}?remote`;
    Object.assign(fr.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', border: '0', zIndex: 5, background: 'var(--bg, #111)' });
    document.getElementById('mapBox').append(fr);
    scenes[file] = fr;
  }
  if (f !== undefined) fr.contentWindow?.postMessage({ xromFrame: f }, '*');
}
run.onFrame = (f) => (shadeAt(f), sceneAt(f));
{
  const b = document.createElement('button');
  b.id = 'v3d';
  b.textContent = '3D';
  b.title = 'Los Angeles and the police station as 3D scenes (off: the flat map)';
  b.className = 'on';
  b.onclick = () => {
    show3d = !show3d;
    b.classList.toggle('on', show3d);
    sceneAt();
  };
  document.getElementById('lvlNav')?.after(b);
  sceneAt();
}

// The workshop only (never on xrom, PUBLIC): a button beside the level picker that copies the
// level's name, as the picker shows it.
if (!PUBLIC) {
  const nav = document.getElementById('lvlNav');
  const pick = document.getElementById('lvl');
  if (nav && pick) {
    const copy = document.createElement('button');
    copy.id = 'copyLvl';
    copy.title = copy.ariaLabel = 'Copy the level’s name';
    const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
    const done = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>';
    copy.innerHTML = icon;
    copy.onclick = async () => {
      const name = pick.options[pick.selectedIndex]?.text ?? '';
      try {
        await navigator.clipboard.writeText(name);
        copy.innerHTML = done;
        copy.title = `Copied: ${name}`;
      } catch {
        copy.title = 'Could not copy';
      }
      setTimeout(() => ((copy.innerHTML = icon), (copy.title = 'Copy the level’s name')), 1200);
    };
    nav.append(copy);
  }
}

// ---------------------------------------------------------------- the seams, set by eye (workshop)
// After Jackie Chan's (itself after Cliffhanger's), without its snap buttons: a map of several records
// shows a piece per record (src/maps.ts); click one, move it with the arrows, Save sends every piece's
// shift to the kit's server (POST /seams, game.json maps.seams): seams.json, maps.ts lays the maps
// anew, the run is re-packed in the background (reload the page when it is done, ~1 min).
if (!PUBLIC) {
  const box = document.getElementById('seamBox');
  const ui = document.getElementById('seamUi');
  const info = document.getElementById('seamInfo');
  const user = {};
  for (const l of MAPS) for (const p of l.pieces) if (p.user) user[p.id] = { ...p.user };
  const moved = new Set();
  let sel = -1;
  const imgs = () => [...document.querySelectorAll('#pieces img')];
  const lv = () => MAPS[page.cur - 1];
  const show = () => {
    imgs().forEach((im, i) => {
      im.classList.toggle('sel', box.checked && i === sel);
      im.classList.toggle('moved', box.checked && !!user[lv().pieces[i]?.id]);
    });
    if (!box.checked) return void (info.textContent = '');
    if (lv().pieces.length < 2) return void (info.textContent = 'one map here: nothing to move');
    if (sel < 0) return void (info.textContent = 'click a map');
    const p = lv().pieces[sel];
    const u = user[p.id] ?? { dx: 0, dy: 0 };
    info.textContent = `${p.id}: moved ${u.dx}, ${u.dy}${moved.size ? ` — ${moved.size} not saved` : ''}`;
  };
  seamPicked = () => ((sel = -1), show());
  box.onchange = () => {
    ui.hidden = !box.checked;
    // The camera window and the route stand where the run was packed (the maps as before the move,
    // until Save re-packs it): hidden while the maps are moved, so only the maps are seen.
    for (const id of ['live', 'trail']) {
      const el = document.getElementById(id);
      if (el) el.style.visibility = box.checked ? 'hidden' : '';
    }
    sel = -1;
    show();
  };
  document.getElementById('stage').addEventListener('click', (e) => {
    if (!box.checked) return;
    const r = document.getElementById('stage').getBoundingClientRect();
    const x = (e.clientX - r.left) / page.z, y = (e.clientY - r.top) / page.z;
    const list = imgs();
    sel = -1;
    // The topmost map under the click: the later one where two overlap.
    for (let i = list.length - 1; i >= 0; i--) {
      const q = lv().pieces[i];
      if (x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h) {
        sel = i;
        break;
      }
    }
    show();
  });
  const move = (dx, dy) => {
    const L = lv();
    const p = L.pieces[sel];
    const u = (user[p.id] ??= { dx: 0, dy: 0 });
    u.dx += dx;
    u.dy += dy;
    moved.add(p.id);
    p.x += dx;
    p.y += dy;
    // Past the map's top or left edge: every piece moves the other way (the server lays it anew on Save).
    const gx = Math.max(0, -Math.min(...L.pieces.map((q) => q.x))), gy = Math.max(0, -Math.min(...L.pieces.map((q) => q.y)));
    if (gx || gy) for (const q of L.pieces) (q.x += gx), (q.y += gy);
    L.w = Math.max(...L.pieces.map((q) => q.x + q.w));
    L.h = Math.max(...L.pieces.map((q) => q.y + q.h));
    page.relayout();
    show();
  };
  addEventListener('keydown', (e) => {
    if (!box.checked || sel < 0 || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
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
    const r = await fetch('/seams', { method: 'POST', body: JSON.stringify(out) });
    if (!r.ok) return void (info.textContent = `not saved: ${await r.text()}`);
    const keep = lv().pieces[sel]?.id;
    const fresh = (await (await fetch(LEVELS + 'maps.json', { cache: 'no-store' })).json()).levels;
    MAPS.splice(0, MAPS.length, ...fresh);
    for (const id of Object.keys(user)) delete user[id];
    for (const l of MAPS) for (const p of l.pieces) if (p.user) user[p.id] = { ...p.user };
    moved.clear();
    page.relayout();
    sel = lv().pieces.findIndex((p) => p.id === keep);
    show();
    info.textContent += ' — saved; the run re-packs in the background (~1 min), then reload the page';
  };
}
