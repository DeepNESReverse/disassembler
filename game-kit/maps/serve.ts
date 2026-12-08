/**
 * The game's maps page on 127.0.0.1 (every game's src/play/server.ts, made one; 2026-12-05).
 *
 *   node --experimental-strip-types libs/kit/maps/serve.ts [--port 43xx]   (game.json maps.port)
 *
 * GET / the page (game.json maps.index, default src/play/index.html); /levels/… out/levels (the maps, the packed run);
 * /rom and /chr the cartridge read in place (127.0.0.1 only; the ROM is never copied); /xrom-libs/player/src/…
 * the browser player's modules (its scene3d.ts is the one 3D engine, scene3d.js); /src/… the
 * game's modules (TypeScript stripped); /libs/… the game's libraries (libs/kit, libs/nes,
 * libs/maps-run); /xrom-libs/nes/… the NES library's palette and @xromdev/apu (older players' paths).
 * The game's launch.json entry (bin/new-game.mjs writes it) runs this with its port.
 *
 * game.json `maps.seams: true` (off by default; The Terminator): POST /seams — the maps moved by eye
 * on the page ({ "<piece id>": { dx, dy } }) — writes the game's seams.json, lays the maps anew
 * (`maps.mapsScript`, default src/maps.ts) and answers, then re-packs the run in the background
 * (libs/kit/maps/take-pack.ts; one at a time, the last save wins) — not for a game without a run
 * (`maps.run: false`).
 *
 * game.json `maps.files: ["rooms.json", …]`: GET /file/<name> reads such a file of the game folder
 * ({} while there is none), POST /file/<name> writes it (JSON) — a workshop page's own data.
 */
import { createServer, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { extname, resolve, sep } from 'node:path';
import { homedir } from 'node:os';
import { stripTypeScriptTypes } from 'node:module';
import { romFile } from '../src/rom.ts';
import { game, inGame } from '../src/game.ts';

/** The browser player's sources (its scene3d.ts: the one 3D engine), XROM_PLAYER to change it. */
const PLAYER_SRC = resolve(process.env.XROM_PLAYER ?? resolve(homedir(), 'xrom-libs/player'), 'src');

const TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.webp': 'image/webp',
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

/** A file under `root` (never outside it by its path), TypeScript stripped of its types. */
function file(res: ServerResponse, root: string, rel: string) {
  const path = resolve(root, '.' + decodeURIComponent(rel));
  if (path !== root && !path.startsWith(root + sep)) return send(res, 403, 'outside');
  if (!existsSync(path) || !statSync(path).isFile()) return send(res, 404, 'not found');
  const ext = extname(path);
  if (ext === '.ts') return send(res, 200, stripTypeScriptTypes(readFileSync(path, 'utf8'), { mode: 'strip' }), TYPES['.ts']);
  return send(res, 200, readFileSync(path), TYPES[ext] ?? 'application/octet-stream');
}

export function serveMaps(port?: number) {
  const g = game();
  const cfg = (g.maps ?? {}) as { port?: number; levels?: string; index?: string; seams?: boolean; mapsScript?: string; files?: string[] };
  const repo = g.dir;
  const xrom = resolve(repo, 'libs/nes');
  const at = port ?? cfg.port ?? 4300;
  const node = (script: string) => [process.execPath, ['--experimental-strip-types', '--no-warnings', script]] as const;
  let packing: ChildProcess | null = null;
  let again = false;
  const pack = () => {
    if (packing) return void (again = true);
    const [bin, args] = node('libs/kit/maps/take-pack.ts');
    packing = spawn(bin, args, { cwd: repo, stdio: 'ignore' });
    packing.on('exit', () => {
      packing = null;
      console.log('seams: the run re-packed');
      if (again) (again = false), pack();
    });
  };
  createServer((req, res) => {
    const p = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (cfg.seams && p === '/seams' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          const seams = JSON.parse(body) as Record<string, { dx: number; dy: number }>;
          for (const [id, v] of Object.entries(seams))
            if (!/^[\w-]+$/.test(id) || !Number.isInteger(v?.dx) || !Number.isInteger(v?.dy)) throw new Error(`bad seam ${id}`);
          writeFileSync(resolve(repo, 'seams.json'), JSON.stringify(seams, null, 1) + '\n');
          const [bin, args] = node(cfg.mapsScript ?? 'src/maps.ts');
          execFileSync(bin, args, { cwd: repo, stdio: 'ignore' });
          // A maps-only game (game.json maps.run false: Dirty Harry) has no run to re-pack.
          if ((g.maps as { run?: boolean } | undefined)?.run === false) return send(res, 200, 'saved');
          pack();
          send(res, 200, 'saved; the run re-packs in the background');
        } catch (e) {
          send(res, 400, String((e as Error).message));
        }
      });
      return;
    }
    // game.json `maps.files`: the game's own JSON files a workshop page reads and writes (Dirty Harry's
    // rooms.json, its room page): GET /file/<name> (an empty {} while there is none), POST /file/<name>.
    const named = /^\/file\/([\w.-]+\.json)$/.exec(p)?.[1];
    if (named && cfg.files?.includes(named)) {
      const path = resolve(repo, named);
      if (req.method === 'POST') {
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          try {
            writeFileSync(path, JSON.stringify(JSON.parse(body), null, 1) + '\n');
            send(res, 200, 'saved');
          } catch (e) {
            send(res, 400, String((e as Error).message));
          }
        });
        return;
      }
      return send(res, 200, existsSync(path) ? readFileSync(path) : '{}', 'application/json; charset=utf-8');
    }
    if (p === '/' || p === '/index.html') return send(res, 200, readFileSync(inGame(cfg.index ?? 'src/play/index.html')), TYPES['.html']);
    if (p.startsWith('/levels/')) return file(res, inGame(cfg.levels ?? 'out/levels'), p.slice('/levels'.length));
    if (p === '/rom') return send(res, 200, romFile(), 'application/octet-stream');
    if (p === '/chr') {
      const rom = romFile();
      const start = 16 + (rom[6] & 4 ? 512 : 0) + rom[4] * 0x4000;
      return send(res, 200, rom.subarray(start, start + rom[5] * 0x2000), 'application/octet-stream');
    }
    if (p.startsWith('/src/')) return file(res, resolve(repo, 'src'), p.slice(4));
    if (p.startsWith('/xrom-libs/nes/src/')) return file(res, resolve(xrom, 'src'), p.slice('/xrom-libs/nes/src'.length));
    if (p.startsWith('/xrom-libs/nes/node_modules/@xromdev/'))
      return file(res, resolve(xrom, 'node_modules/@xromdev'), p.slice('/xrom-libs/nes/node_modules/@xromdev'.length));
    // The one 3D engine (scene3d.js shows its scenes with it): the browser player's own modules.
    if (p.startsWith('/xrom-libs/player/src/')) return file(res, PLAYER_SRC, p.slice('/xrom-libs/player/src'.length));
    if (p.startsWith('/libs/')) return file(res, repo, p);
    send(res, 404, 'not found');
  }).listen(at, '127.0.0.1', () => console.log(`${g.title} maps: http://127.0.0.1:${at}/`));
}

const args = process.argv.slice(2);
serveMaps(args.includes('--port') ? Number(args[args.indexOf('--port') + 1]) : undefined);
