/**
 * The pictures of xrom.dev's chapter cards from the run on this NES (Predator's previews.ts made
 * generic, 2026-12-05):
 *   run.mp4 + run.png — the game's own frames `runFrom` … `runFrom + 300` (the field: `fieldTop`,
 *     `fieldLines`), ×2 by nearest pixels, no sound; the poster is frame `cover`;
 *   maps.webp — pieces of the maps laid on the site's dark (`mapsCard`), scaled;
 *   objects.webp — every pictured kind of out/levels/kinds.json once, seven to a row, ×2 sharp.
 *
 *   node --experimental-strip-types --no-warnings libs/kit/maps/previews.ts <dir>   (~/xrom/public/art/<slug>)
 *
 * game.json `finish.previews`: { runFrom, cover, mapsCard: { canvas: [w, h], scale, quality,
 * pieces: [{ src: "stage-00.png", crop: [x, y, w, h], at: [x, y] }, …] } }; `maps.fieldTop` and
 * `maps.fieldLines`. The run starts from a cached state (states.ts), not from power-on.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from '../src/run.ts';
import { game, inGame, isMain } from '../src/game.ts';

interface Card {
  canvas: [number, number];
  scale?: number;
  quality?: number;
  pieces: { src: string; crop: [number, number, number, number]; at: [number, number] }[];
}

export function buildPreviews(dir: string, only?: string[]) {
  const g = game();
  const maps = (g.maps ?? {}) as { fieldTop?: number; fieldLines?: number; levels?: string };
  const cfg = ((g.finish ?? {}) as { previews?: { runFrom?: number; cover?: number; mapsCard?: Card } }).previews ?? {};
  const levels = inGame(maps.levels ?? 'out/levels');
  const out = resolve(dir);
  mkdirSync(out, { recursive: true });
  const want = (k: string) => !only || only.includes(k);

  if (want('run')) {
    const FROM = Number(process.env.FROM ?? cfg.runFrom ?? 600), TO = FROM + 300, TOP = maps.fieldTop ?? 0, LINES = maps.fieldLines ?? 240 - TOP, S = 2;
    const COVER = Number(process.env.COVER ?? cfg.cover ?? FROM + 150);
    const run = new Run();
    run.to(FROM - 1);
    const parts: Buffer[] = [];
    for (let f = FROM; f <= TO; f++) {
      run.to(f);
      const px = run.m.ppu.pixels.subarray(0, WIDTH * 240);
      const W = 256 * S, H = LINES * S, b = Buffer.alloc(W * H * 3);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const p = px[(TOP + ((y / S) | 0)) * 256 + ((x / S) | 0)], o = (y * W + x) * 3;
          (b[o] = (p >> 16) & 0xff), (b[o + 1] = (p >> 8) & 0xff), (b[o + 2] = p & 0xff);
        }
      parts.push(b);
      if (f === COVER) writeFileSync(resolve(out, 'run.png'), encodePng(px.subarray(TOP * 256, (TOP + LINES) * 256), 256, LINES, 1));
    }
    const ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${256 * S}x${LINES * S}`, '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, 'run.mp4')], { input: Buffer.concat(parts), maxBuffer: 1 << 30 });
    if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);
    console.log(`run.mp4: frames ${FROM}-${TO}, poster ${COVER}`);
  }

  if (want('maps') && cfg.mapsCard) {
    const c = cfg.mapsCard;
    const im = spawnSync('python3', ['-c', `
import json, sys
from PIL import Image
c = json.loads(sys.argv[2])
can = Image.new('RGB', tuple(c['canvas']), (17, 17, 17))
for p in c['pieces']:
    x, y, w, h = p['crop']
    can.paste(Image.open(sys.argv[3] + '/' + p['src']).convert('RGB').crop((x, y, x + w, y + h)), tuple(p['at']))
s = c.get('scale', 0.5)
can.resize((round(can.width * s), round(can.height * s)), Image.NEAREST).save(sys.argv[1], quality=c.get('quality', 82))
`, resolve(out, 'maps.webp'), JSON.stringify(c), levels]);
    if (im.status) throw new Error(`maps.webp: ${im.stderr}`);
    console.log('maps.webp');
  }

  if (want('objects') && existsSync(resolve(levels, 'kinds.json'))) {
    const raw = JSON.parse(readFileSync(resolve(levels, 'kinds.json'), 'utf8'));
    const kinds = (raw.kinds ?? raw.objects ?? []) as { id: string; picture?: string | null; img?: string | null }[];
    const pics = kinds
      .filter((k) => k.picture ?? k.img)
      .sort((a, b) => (a.id[0] === b.id[0] ? a.id.localeCompare(b.id) : a.id[0] === 'o' ? -1 : 1))
      .map((k) => resolve(levels, (k.picture ?? k.img)!));
    const ob = spawnSync('python3', ['-c', `
import sys
from PIL import Image
out, files = sys.argv[1], sys.argv[2:]
cell, cols = 80, 7
rows = (len(files) + cols - 1) // cols
can = Image.new('RGB', (cols * cell, rows * cell), (17, 17, 17))
for i, f in enumerate(files):
    im = Image.open(f).convert('RGBA')
    im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
    x = (i % cols) * cell + (cell - im.width) // 2
    y = (i // cols) * cell + (cell - im.height) // 2
    can.paste(im, (x, y), im)
can.save(out, quality=88)
`, resolve(out, 'objects.webp'), ...pics]);
    if (ob.status) throw new Error(`objects.webp: ${ob.stderr}`);
    console.log(`objects.webp: ${pics.length} kinds`);
  }
  console.log(`out: ${out}`);
}

if (isMain(import.meta.url)) {
  const [dir, only] = process.argv.slice(2);
  if (!dir) throw new Error('usage: previews.ts <dir> [run,maps,objects]');
  buildPreviews(dir, only?.split(','));
}
