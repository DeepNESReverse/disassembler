/**
 * The game's maps page on 127.0.0.1 (every game's src/play/server.ts, made one; 2026-12-05).
 *
 *   node --experimental-strip-types libs/kit/maps/serve.ts [--port 43xx]   (game.json maps.port)
 *
 * GET / the page (game.json maps.index, default src/play/index.html); /levels/… out/levels (the maps, the packed run);
 * /rom and /chr the cartridge read in place (127.0.0.1 only; the ROM is never copied); /src/… the
 * game's modules (TypeScript stripped); /libs/… the game's libraries (libs/kit, libs/nes,
 * libs/maps-run); /xrom-libs/nes/… the NES library's palette and @xromdev/apu (older players' paths).
 * The game's launch.json entry (bin/new-game.mjs writes it) runs this with its port.
 */
import { createServer, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { romFile } from '../src/rom.ts';
import { game, inGame } from '../src/game.ts';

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
  const cfg = (g.maps ?? {}) as { port?: number; levels?: string; index?: string };
  const repo = g.dir;
  const xrom = resolve(repo, 'libs/nes');
  const at = port ?? cfg.port ?? 4300;
  createServer((req, res) => {
    const p = new URL(req.url ?? '/', 'http://localhost').pathname;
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
    if (p.startsWith('/libs/')) return file(res, repo, p);
    send(res, 404, 'not found');
  }).listen(at, '127.0.0.1', () => console.log(`${g.title} maps: http://127.0.0.1:${at}/`));
}

const args = process.argv.slice(2);
serveMaps(args.includes('--port') ? Number(args[args.indexOf('--port') + 1]) : undefined);
