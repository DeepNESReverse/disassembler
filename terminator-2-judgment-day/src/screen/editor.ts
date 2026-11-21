/**
 * The screen swap's editor (STATUS §40): a page where the photo is laid over the game's screen by hand — moved,
 * scaled, cropped, faded at its edges, the repainted area set — saved (art/edits/<screen>.json and the layer the
 * page draws, <screen>-layer.png), then built into the cartridge (build-edits.ts) and shown as the ROM draws it.
 *   node --experimental-strip-types --no-warnings src/screen/editor.ts [port]   → http://localhost:4340
 */
import { execFile } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { asEdit, gamePalettes, layoutScreen, paintPalettes, type Capture } from './build-edits.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import type { Screen } from './screen.ts';
import { stillScreen } from './t2-screens.ts';

const root = resolve(fileURLToPath(import.meta.url), '../../..');
process.chdir(root);
const port = Number(process.argv[2] ?? 4340);

/** Where each screen starts when nothing is saved yet: the hand as it was built by hand, the title's head over the old one. */
const SEEDS: Record<string, object> = {
  title: {
    pieces: [{
      photo: 'art/title-clean.png', crop: { l: 0, t: 0, r: 0, b: 0 }, x: 34, y: 50, scale: 0.0889, rotate: 0,
      feather: { l: 4, t: 0, r: 4, b: 10 }, brightness: 0, contrast: 0, area: { x0: 32, y0: 48, x1: 144, y1: 160 },
    }],
    black: 30,
  },
  bike: {
    pieces: [{
      photo: 'art/bike.png', crop: { l: 0, t: 177, r: 0, b: 0 }, x: 72, y: 64, scale: 168 / 1143, rotate: 0,
      feather: { l: 0, t: 0, r: 0, b: 0 }, brightness: 0, contrast: 0, area: { x0: 72, y0: 64, x1: 240, y1: 240 },
    }],
    black: 12, pixelArt: true, zones: true,
  },
  hand: {
    pieces: [{
      photo: 'art/swear.png', crop: { l: 394, t: 104, r: 0, b: 171 }, x: 116, y: 14, scale: 0.1538, rotate: 0,
      feather: { l: 0, t: 0, r: 0, b: 0 }, brightness: 0, contrast: 0, area: { x0: 128, y0: 8, x1: 200, y1: 112 },
    }],
    black: 35, erase: '120,14,146,28;120,28,141,36;120,36,143,39;120,39,140,61',
  },
};
/** An edit saved before pieces (one photo's fields at the top) read as one piece. */
const asPieces = (e: Record<string, unknown>) => {
  if (e.pieces) return e;
  const { black, erase, ...piece } = e;
  return { pieces: [piece], black, erase };
};
const NAMES: Record<string, string> = { title: 'Титульный экран', hand: 'После 2-го уровня — рука', bike: 'Заставка — мотоцикл' };

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.js': 'text/javascript' };
let building: Promise<unknown> | null = null;

// The quick look: the screen as the ROM (with the edit's colours) draws it, kept per ROM — the emulator's run to
// the screen is the slow part (the first look at a screen ~20-40 s, then a few seconds: layout and converter).
const shots = new Map<string, Screen>();
const capture: Capture = (still, rom) => {
  const k = `${still.name}:${createHash('sha1').update(rom).digest('hex')}`;
  let s = shots.get(k);
  if (!s) { s = stillScreen(still, new Machine(rom)); if (shots.size > 16) shots.clear(); shots.set(k, s); }
  return s;
};
let game: Uint8Array | null = null;
let previewing = false;

const body = (req: import('node:http').IncomingMessage) => new Promise<string>((ok) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => ok(s)); });
const json = (res: import('node:http').ServerResponse, v: unknown, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(v)); };

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  const p = decodeURIComponent(url.pathname);
  try {
    if (p === '/' || p === '/index.html') {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      return res.end(readFileSync('src/screen/editor.html'));
    }
    if (p === '/api/edits' && req.method === 'GET') {
      const screens = Object.keys(SEEDS).map((name) => {
        const f = `art/edits/${name}.json`;
        const after = `out/screens/${name}-after.png`;
        return {
          name, title: NAMES[name],
          edit: existsSync(f) ? asPieces(JSON.parse(readFileSync(f, 'utf8'))) : SEEDS[name], saved: existsSync(f), seed: SEEDS[name],
          palettes: gamePalettes(name, game ??= romFile()), paints: paintPalettes(name),
          before: `/out/screens/${name}-before.png`, after: existsSync(after) ? `/out/screens/${name}-after.png?v=${statSync(after).mtimeMs}` : null,
        };
      });
      // The photos to choose from: art/'s pictures (not the editor's own layers).
      const photos = readdirSync('art').filter((f) => /\.(png|jpe?g)$/i.test(f)).sort().map((f) => `art/${f}`);
      return json(res, { screens, photos, nes: NES_RGB });
    }
    const save = p.match(/^\/api\/edits\/(\w+)$/);
    if (save && req.method === 'POST') {
      const name = save[1];
      if (!SEEDS[name]) return json(res, { error: 'no such screen' }, 404);
      const { edit, layer } = JSON.parse(await body(req)) as { edit: object; layer: string };
      mkdirSync('art/edits', { recursive: true });
      writeFileSync(`art/edits/${name}.json`, JSON.stringify(edit, null, 1));
      writeFileSync(`art/edits/${name}-layer.png`, Buffer.from(layer.replace(/^data:image\/png;base64,/, ''), 'base64'));
      return json(res, { ok: true });
    }
    const an = p.match(/^\/api\/anim\/(\w+)$/);
    if (an && req.method === 'GET') {
      // The last build's animation (runs/edit-<screen>/anim.json): each frame's NES picture and the timeline.
      const f = `runs/edit-${an[1]}/anim.json`;
      if (!existsSync(f)) return json(res, { frames: [] });
      const a = JSON.parse(readFileSync(f, 'utf8')) as { frames: unknown[]; timeline: [number, number][] };
      const v = statSync(f).mtimeMs;
      return json(res, { frames: a.frames.map((_, n) => `/out/screens/${an[1]}-anim-${String(n).padStart(2, '0')}.png?v=${v}`), timeline: a.timeline });
    }
    const look = p.match(/^\/api\/preview\/(\w+)$/);
    if (look && req.method === 'POST') {
      // Not saved, no ROM written: the page's current layer laid out and converted; the converter's picture is
      // what the cartridge draws (checked: 0 pixels apart from the built ROM's).
      const name = look[1];
      if (!SEEDS[name]) return json(res, { error: 'no such screen' }, 404);
      if (previewing || building) return json(res, { error: 'busy' }, 409);
      previewing = true;
      const t0 = Date.now();
      try {
        const { edit, layer } = JSON.parse(await body(req)) as { edit: Record<string, unknown>; layer: string };
        const dir = resolve(`runs/preview-${name}`);
        mkdirSync(dir, { recursive: true });
        writeFileSync(resolve(dir, 'layer.png'), Buffer.from(layer.replace(/^data:image\/png;base64,/, ''), 'base64'));
        const log: string[] = [];
        const r = layoutScreen(name, game ??= romFile(), asEdit(edit), resolve(dir, 'layer.png'), dir, (l) => { if (!l.startsWith('colour run')) log.push(l); }, capture);
        mkdirSync('out/screens', { recursive: true });
        writeFileSync(`out/screens/${name}-preview.png`, readFileSync(resolve(dir, 'preview.png')));
        return json(res, { ok: true, url: `/out/screens/${name}-preview.png?v=${Date.now()}`, log: log.join('\n'), given: r.given, wanted: r.wanted, ms: Date.now() - t0 });
      } finally { previewing = false; }
    }
    if (p === '/api/build' && req.method === 'POST') {
      if (building || previewing) return json(res, { error: 'already building' }, 409);
      const t0 = Date.now();
      building = new Promise((done) => execFile('node', ['--experimental-strip-types', '--no-warnings', 'src/screen/build-edits.ts'], { maxBuffer: 1 << 24 }, (err, out, errOut) => {
        done(null); building = null;
        const after = Object.fromEntries(Object.keys(SEEDS).map((n) => [n, `/out/screens/${n}-after.png?v=${Date.now()}`]));
        json(res, { ok: !err, log: out + (errOut ? `\n${errOut}` : ''), seconds: Math.round((Date.now() - t0) / 1000), after }, err ? 500 : 200);
      }));
      return;
    }
    // Files: the photos (art/) and the screens drawn by the NES (out/).
    if (p.startsWith('/art/') || p.startsWith('/out/')) {
      const f = resolve(root, '.' + p);
      if (!f.startsWith(root + '/') || !existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      return createReadStream(f).pipe(res);
    }
    res.writeHead(404); res.end();
  } catch (e) {
    json(res, { error: String(e) }, 500);
  }
}).listen(port, '127.0.0.1', () => console.log(`screen swap editor: http://localhost:${port}`));
