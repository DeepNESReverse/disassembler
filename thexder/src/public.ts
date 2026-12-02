/**
 * The maps for xrom.dev: a folder of static files with no ROM in it (after Front Line's).
 *   node --experimental-strip-types --no-warnings src/public.ts <dir>   (~/xrom/public/maps/thexder)
 *
 * The page is the shared maps page bundled with the run (src/play/player.js → one module,
 * player.js), fed cart.bin.gz instead of the ROM: the 8 KB of CHR (every tile the frame can draw;
 * no PRG); the maps themselves are one picture (src/strip.ts: the five maps glued, the flights
 * between them dimmed). Beside it: the run packed the way a cartridge keeps its data
 * (take.pack.gz), the robot's way (route.trail.gz), the maps' marks on the run's slider
 * (run-marks.json), the sound's worklet, and levels.json (what the site's page says of the map, as
 * text for search engines).
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { romFile } from './rom.ts';
import { NT, OAM, PAL, SIZE } from './take-pack-layout.ts';
import { STRIP_W } from './strip.ts';
import { ROWS } from './level.ts';

const repo = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? resolve(repo, 'out/public/thexder'));
const levels = resolve(repo, 'out/levels');
mkdirSync(resolve(out, 'maps-run'), { recursive: true });

const rom = romFile();
const chr = rom.subarray(16 + rom[4] * 0x4000, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);
writeFileSync(resolve(out, 'cart.bin.gz'), gzipSync(chr, { level: 9 }));
console.log(`cart.bin.gz: the ${chr.length / 1024} KB of CHR, no PRG`);

copyFileSync(resolve(levels, 'all.png'), resolve(out, 'all.png'));
copyFileSync(resolve(levels, 'run-marks.json'), resolve(out, 'run-marks.json'));
// The run's path packed (maps-run's trail-codec.js).
const { packTrail } = await import(resolve(import.meta.dirname, 'maps-run/trail-codec.js'));
const route = JSON.parse(readFileSync(resolve(levels, 'route.json'), 'utf8'));
writeFileSync(resolve(out, 'route.trail.gz'), gzipSync(packTrail(route), { level: 9 }));
// The run packed (maps-run's take-codec.js): the world from the state's own bytes (the level at 0,
// the frame's place on the strip at 2/4, the plane scroll at 8/10), the two nametables the console has.
const take = gunzipSync(readFileSync(resolve(levels, 'take.bin.gz')));
if (take.readUInt16LE(8) !== SIZE) throw new Error(`take.bin.gz state is ${take.readUInt16LE(8)} bytes, take-pack's ${SIZE}`);
const { packTake } = await import(resolve(import.meta.dirname, 'maps-run/take-codec.js'));
const packed = gzipSync(
  packTake(take, { oam: OAM, pal: PAL, nt: NT, ntSize: 2048, world: { area: 0, mapX: 2, mapY: 4, scrollX: 8, scrollY: 10 } }).bytes,
  { level: 9 },
);
writeFileSync(resolve(out, 'take.pack.gz'), packed);
console.log(`take.pack.gz: ${(packed.length / 1024) | 0} KB`);
copyFileSync(resolve(repo, 'src/maps-run/sound.js'), resolve(out, 'maps-run/sound.js'));

writeFileSync(
  resolve(out, 'levels.json'),
  JSON.stringify(
    {
      word: 'map',
      levels: [{ n: 1, name: 'Maps 1–5', image: 'all.png', width: STRIP_W, height: ROWS * 8, run: Math.round(route.levels[1].frames / 60.0988) }],
    },
    null,
    1,
  ),
);

// The player in one module: '/src/…' is this repo's, '/libs/…' the libraries'.
const esbuild = createRequire(resolve(repo, 'libs/nes/package.json'))('esbuild');
await esbuild.build({
  entryPoints: [resolve(repo, 'src/play/player.js')],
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
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Thexder — the maps</title></head>
<body><script>window.CART_PACK='cart.bin.gz'</script><script type="module" src="player.js"></script></body></html>
`,
);
console.log(`out: ${out}`);
