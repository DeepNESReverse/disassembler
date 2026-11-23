/**
 * The maps' page on 127.0.0.1 (after TMNT's src/play/server.ts).
 *
 *   node --experimental-strip-types src/play/server.ts [--port 4385]
 *
 * GET / the page (src/play/index.html); /levels/… the maps and the packed run (out/levels);
 * /rom the cartridge;
 * /src/… this repo's modules; /xrom-libs/nes/… the palette and @xromdev/apu; /chr the cartridge's
 * pattern tables, read in place (the ROM is never copied).
 *
 * POST /joins (after Cliffhanger's): the seams set by eye on the page ({ "<piece id>": { dx, dy } })
 * into data/joins-user.json; src/maps.ts lays the stages anew at once (the maps move), then
 * src/take-pack.ts re-packs the run in the background (about 4 minutes; the run's frames and route
 * follow when it is done: runs/take-pack-joins.log). GET /joins/state: whether that re-pack runs.
 * Till then the frames and the path follow the moved maps by take-places.json: GET /levels/tas.json
 * is served shifted, the page shifts the frame (player.js).
 */
import { createServer, type ServerResponse } from 'node:http';
import { existsSync, mkdirSync, openSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { extname, resolve, sep } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { romFile } from '../rom.ts';

const args = process.argv.slice(2);
const port = Number(args.includes('--port') ? args[args.indexOf('--port') + 1] : 4385);
const repo = resolve(import.meta.dirname, '../..');
const xrom = resolve(repo, 'libs/nes');

const TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.html': 'text/html; charset=utf-8',
  '.ts': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.gz': 'application/gzip',
};

function send(res: ServerResponse, status: number, body: string | Uint8Array, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

/** A file under `root` (never outside it), TypeScript stripped of its types. */
function file(res: ServerResponse, root: string, rel: string) {
  const path = resolve(root, '.' + decodeURIComponent(rel));
  if (path !== root && !path.startsWith(root + sep)) return send(res, 403, 'outside');
  if (!existsSync(path) || !statSync(path).isFile()) return send(res, 404, 'not found');
  const ext = extname(path);
  if (ext === '.ts') return send(res, 200, stripTypeScriptTypes(readFileSync(path, 'utf8'), { mode: 'strip' }), TYPES['.ts']);
  return send(res, 200, readFileSync(path), TYPES[ext] ?? 'application/octet-stream');
}

const node = (script: string) => [process.execPath, ['--experimental-strip-types', '--no-warnings', script]] as const;
let packing: ChildProcess | null = null;
let packAgain = false;
/** Re-pack the run for the moved maps; one at a time, the last save wins. */
function repack() {
  if (packing) return void (packAgain = true);
  mkdirSync(resolve(repo, 'runs'), { recursive: true });
  const log = openSync(resolve(repo, 'runs/take-pack-joins.log'), 'w');
  const [cmd, a] = node('src/take-pack.ts');
  packing = spawn(cmd, a, { cwd: repo, stdio: ['ignore', log, log] });
  packing.on('exit', () => {
    packing = null;
    // take-pack.ts writes seen.json: lay the stages once more for the never-seen boxes.
    const [c2, a2] = node('src/maps.ts');
    try {
      execFileSync(c2, a2, { cwd: repo });
    } catch {}
    if (packAgain) (packAgain = false), repack();
  });
}

/**
 * Where each map stands now (maps.json) less where it stood when the run was packed
 * (take-places.json), for the map a frame lies on: a seam saved since moves the run's frames and
 * path along without waiting for the re-pack.
 */
function placeShift() {
  const at = (f: string) => JSON.parse(readFileSync(resolve(repo, 'out/levels', f), 'utf8'));
  if (!existsSync(resolve(repo, 'out/levels/take-places.json'))) return () => [0, 0];
  const { places, runs } = at('take-places.json') as { places: Record<string, [number, number, number]>; runs: [number, string | null][] };
  const now = new Map<string, [number, number]>();
  for (const l of at('maps.json').levels) for (const p of l.pieces) now.set(p.id, [p.x, p.y]);
  return (f: number): [number, number] => {
    let lo = 0, hi = runs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (runs[mid][0] <= f) lo = mid;
      else hi = mid - 1;
    }
    const id = runs[lo]?.[1];
    const was = id && places[id], is = id && now.get(id);
    return was && is ? [is[0] - was[1], is[1] - was[2]] : [0, 0];
  };
}

createServer((req, res) => {
  const p = new URL(req.url ?? '/', 'http://localhost').pathname;
  if (p === '/joins' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      try {
        const joins = JSON.parse(body) as Record<string, { dx: number; dy: number }>;
        for (const [k, v] of Object.entries(joins))
          if (!/^[0-9a-f]{2}(-\d+)?$/.test(k) || !Number.isFinite(v.dx) || !Number.isFinite(v.dy)) throw new Error(`bad join ${k}`);
        mkdirSync(resolve(repo, 'data'), { recursive: true });
        writeFileSync(resolve(repo, 'data/joins-user.json'), JSON.stringify(joins, null, 1) + '\n');
        const [cmd, a] = node('src/maps.ts');
        const out = execFileSync(cmd, a, { cwd: repo, encoding: 'utf8' });
        repack();
        send(res, 200, out + 'the run is being re-packed (about 4 minutes)\n');
      } catch (e) {
        send(res, 400, String(e));
      }
    });
    return;
  }
  if (p === '/joins/state') return send(res, 200, JSON.stringify({ packing: !!packing }), TYPES['.json']);
  if (p === '/' || p === '/index.html') return file(res, resolve(repo, 'src/play'), '/index.html');
  if (p === '/levels/tas.json' && existsSync(resolve(repo, 'out/levels/tas.json'))) {
    const tas = JSON.parse(readFileSync(resolve(repo, 'out/levels/tas.json'), 'utf8'));
    const by = placeShift();
    for (const l of Object.values(tas.levels) as { segments: number[][][] }[])
      for (const seg of l.segments) for (const pt of seg) {
        const [dx, dy] = by(pt[2]);
        (pt[0] += dx), (pt[1] += dy);
      }
    return send(res, 200, JSON.stringify(tas), TYPES['.json']);
  }
  if (p.startsWith('/levels/')) return file(res, resolve(repo, 'out/levels'), p.slice('/levels'.length));
  // The cartridge, read in place, on 127.0.0.1 only.
  if (p === '/rom') return send(res, 200, romFile(), 'application/octet-stream');
  if (p === '/chr') {
    const rom = romFile();
    return send(res, 200, rom.subarray(16 + rom[4] * 0x4000), 'application/octet-stream');
  }
  if (p.startsWith('/src/')) return file(res, resolve(repo, 'src'), p.slice(4));
  if (p.startsWith('/xrom-libs/nes/src/')) return file(res, resolve(xrom, 'src'), p.slice('/xrom-libs/nes/src'.length));
  if (p.startsWith('/xrom-libs/nes/node_modules/@xromdev/'))
    return file(res, resolve(xrom, 'node_modules/@xromdev'), p.slice('/xrom-libs/nes/node_modules/@xromdev'.length));
  if (p.startsWith('/libs/')) return file(res, repo, p);
  send(res, 404, 'not found');
}).listen(port, '127.0.0.1', () => console.log(`Jackie Chan's Action Kung Fu maps: http://127.0.0.1:${port}/`));
