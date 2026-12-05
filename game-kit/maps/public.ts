/**
 * The maps for xrom.dev: a folder of static files with no ROM in it (Predator's public.ts made
 * generic, 2026-12-05).
 *
 *   node --experimental-strip-types --no-warnings libs/kit/maps/public.ts <dir>   (~/xrom/public/maps/<slug>)
 *
 * In <dir>: the page (index.html + player.js: the game's player bundled by esbuild into one
 * module, with the shared page and the kit's adapter), cart.bin.gz instead of the ROM — the CHR with
 * only the 1 KB banks the run draws with on any frame (the rest zero), no PRG — the maps' pictures
 * and maps.json, the run (take.pack.gz, maps-run's take-codec), its route (tas.trail.gz), the
 * slider's marks (run-marks.json), objects.json and the Objects chapter's kinds.json + kinds/, the
 * sound's worklet, and levels.json (each map's name, size and the run's time on it, for the site's
 * text). A take that carries its CHR RAM (game.json maps.chrRam, layout.ts SIZE_CHR) needs no cart:
 * no cart.bin.gz is written, and the CHR goes in take.pack.gz with the rest of the state.
 *
 * game.json `maps`: `player` (default src/play/player.js), `levelWord` ("level"), `objects` — a module
 * of the game's exporting `kindsPublic(levelsDir)` → the kinds.json object (xrom's objectKinds `Raw`),
 * when the game's own out/levels/kinds.json is not already in that form; `levels` (out/levels).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { romFile } from '../src/rom.ts';
import { game, inGame, isMain } from '../src/game.ts';
import { BANKS, NT, OAM, PAL, SIZE, SIZE_CHR } from './layout.ts';

const KIT = resolve(import.meta.dirname, '..');

export interface PublicOptions {
  out: string;
  /** Where take-pack and maps.ts wrote (default out/levels). */
  levels?: string;
}

export async function buildPublic({ out, levels: levelsDir }: PublicOptions) {
  const g = game();
  const cfg = (g.maps ?? {}) as { player?: string; levelWord?: string; objects?: string; levels?: string };
  const repo = g.dir;
  const levels = resolve(levelsDir ?? inGame(cfg.levels ?? 'out/levels'));
  out = resolve(out);
  mkdirSync(resolve(out, 'maps-run'), { recursive: true });

  // Maps only (no TAS: game.json maps.run false, no take.bin.gz): the pictures, maps.json and the
  // page — no cart, no run, no route.
  const withRun = existsSync(resolve(levels, 'take.bin.gz')) && (g.maps as { run?: boolean } | undefined)?.run !== false;
  let take: Buffer = Buffer.alloc(0);
  if (withRun) take = gunzipSync(readFileSync(resolve(levels, 'take.bin.gz')));
  if (withRun && take.readUInt16LE(8) === SIZE_CHR) {
    // The take carries the CHR RAM (maps.chrRam): no cart, nothing of the ROM but what the take holds.
    console.log('the take carries its CHR RAM: no cart.bin.gz, no PRG');
  } else if (withRun) {
  const rom = romFile();
  const prgStart = 16 + (rom[6] & 4 ? 512 : 0);
  const chr = rom.subarray(prgStart + rom[4] * 0x4000, prgStart + rom[4] * 0x4000 + rom[5] * 0x2000);
  if (!chr.length) throw new Error('CHR RAM: set game.json maps.chrRam true and pack the take again (take-pack.ts)');
  const keep = new Uint8Array(chr.length / 0x400);
  const frames = take.readUInt32LE(4), size = take.readUInt16LE(8);
  if (size !== SIZE) throw new Error(`take.bin.gz state is ${size} bytes, the layout ${SIZE}`);
  const s = new Uint8Array(size);
  s.fill(0);
  for (let f = 0, o = 10; f <= frames; f++) {
    const count = take.readUInt16LE(o);
    o += 2;
    for (let k = 0; k < count; k++, o += 3) s[take.readUInt16LE(o)] = take[o + 2];
    o += 2 + 2 * take.readUInt16LE(o);
    // Every bank of every frame's runs: the page may play them all (cutscenes). A bank past the
    // cartridge's (a transition's stray write) is none.
    for (let r = 0; r < s[12]; r++) for (let i = 0; i < 8; i++) if (s[BANKS + 9 * r + 1 + i] < keep.length) keep[s[BANKS + 9 * r + 1 + i]] = 1;
  }
  const chrOut = new Uint8Array(chr.length);
  for (let b = 0; b < keep.length; b++) if (keep[b]) chrOut.set(chr.subarray(b * 0x400, b * 0x400 + 0x400), b * 0x400);
  writeFileSync(resolve(out, 'cart.bin.gz'), gzipSync(chrOut, { level: 9 }));
  const kept = keep.reduce((a, b) => a + b, 0);
  console.log(`cart.bin.gz: ${kept} of ${keep.length} CHR banks kept (${((100 * kept) / keep.length).toFixed(0)} %), no PRG`);
  } else console.log('maps only: no cart, no run');

  const maps = JSON.parse(readFileSync(resolve(levels, 'maps.json'), 'utf8')).levels as { n: number; label: string; w: number; h: number; pieces: { src: string }[] }[];
  for (const l of maps) for (const p of l.pieces) copyFileSync(resolve(levels, p.src), resolve(out, p.src));
  for (const f of ['maps.json', 'run-marks.json', 'objects.json']) if (existsSync(resolve(levels, f))) copyFileSync(resolve(levels, f), resolve(out, f));
  if (cfg.objects) {
    const { kindsPublic } = await import(pathToFileURL(inGame(cfg.objects)).href);
    writeFileSync(resolve(out, 'kinds.json'), JSON.stringify(await kindsPublic(levels), null, 1) + '\n');
  } else if (existsSync(resolve(levels, 'kinds.json'))) copyFileSync(resolve(levels, 'kinds.json'), resolve(out, 'kinds.json'));
  if (existsSync(resolve(levels, 'kinds'))) {
    mkdirSync(resolve(out, 'kinds'), { recursive: true });
    for (const f of readdirSync(resolve(levels, 'kinds'))) copyFileSync(resolve(levels, 'kinds', f), resolve(out, 'kinds', f));
  }
  const mapsRun = resolve(KIT, 'libs/maps-run/src');
  if (withRun) {
  const { packTrail } = await import(pathToFileURL(resolve(mapsRun, 'trail-codec.js')).href);
  const trail = gzipSync(packTrail(JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8'))), { level: 9 });
  writeFileSync(resolve(out, 'tas.trail.gz'), trail);
  console.log(`tas.trail.gz: ${(trail.length / 1024) | 0} KB`);
  const { packTake } = await import(pathToFileURL(resolve(mapsRun, 'take-codec.js')).href);
  const packed = gzipSync(packTake(take, { oam: OAM, pal: PAL, nt: NT }).bytes, { level: 9 });
  writeFileSync(resolve(out, 'take.pack.gz'), packed);
  console.log(`take.pack.gz: ${(packed.length / 1024) | 0} KB`);
  copyFileSync(resolve(mapsRun, 'sound.js'), resolve(out, 'maps-run/sound.js'));
  }

  const ways = (withRun ? JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8')).levels : {}) as Record<string, { frames: number }>;
  writeFileSync(
    resolve(out, 'levels.json'),
    JSON.stringify(
      {
        word: cfg.levelWord ?? 'level',
        levels: maps.map((l) => ({
          n: l.n,
          name: l.label,
          image: l.pieces[0].src,
          width: Math.round(l.w),
          height: Math.round(l.h),
          run: Math.round((ways[l.n]?.frames ?? 0) / 60.0988),
        })),
      },
      null,
      1,
    ),
  );

  // The player in one module: '/src/…' is the game's, '/libs/…' the game's libraries (libs/kit,
  // libs/nes, libs/maps-run — links into game-kit for a v2 game).
  const esbuild = createRequire(resolve(KIT, 'libs/nes/package.json'))('esbuild');
  await esbuild.build({
    entryPoints: [resolve(repo, cfg.player ?? 'src/play/player.js')],
    bundle: true,
    format: 'esm',
    minify: true,
    outfile: resolve(out, 'player.js'),
    logLevel: 'warning',
    target: 'es2022',
    plugins: [
      {
        name: 'roots',
        setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => { path: string }) => void }) {
          b.onResolve({ filter: /^\/src\// }, (a) => ({ path: resolve(repo, a.path.slice(1)) }));
          b.onResolve({ filter: /^\/libs\// }, (a) => ({ path: resolve(repo, a.path.slice(1)) }));
        },
      },
    ],
  });
  writeFileSync(
    resolve(out, 'index.html'),
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${g.title} — maps</title></head>
<body><script>window.CART_PACK='cart.bin.gz'</script><script type="module" src="player.js"></script></body></html>
`,
  );
  console.log(`out: ${out}`);
}

if (isMain(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) throw new Error('usage: public.ts <dir>  (~/xrom/public/maps/<slug>)');
  await buildPublic({ out: dir });
}
