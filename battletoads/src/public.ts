/**
 * The maps for xrom.dev: a folder of static files with no ROM in it (after TMNT II's).
 *   node --experimental-strip-types --no-warnings src/public.ts <dir>   (~/xrom/public/maps/battletoads)
 *
 * The page is the shared maps page bundled with the run (src/play/player.js → one module,
 * player.js). It needs no part of the cartridge: Battletoads draws from CHR RAM, and the take
 * carries the CHR RAM as the game filled it (take-pack.ts). Beside it: the workshop's level maps
 * (src/maps.ts; read in place there, copied here under the same paths), maps.json, the run packed
 * (take.pack.gz, maps-run's take-codec.js), the toad's path (tas.trail.gz), the sound's worklet and
 * levels.json (what the site's page says of each map, as text for search engines).
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { LEVELS_DIR } from './maps.ts';
import { NT, OAM, PAL, SIZE } from './take-pack-layout.ts';

const repo = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? resolve(repo, 'out/public/battletoads'));
const levels = resolve(repo, 'out/levels');
mkdirSync(resolve(out, 'maps-run'), { recursive: true });

const maps = JSON.parse(readFileSync(resolve(levels, 'maps.json'), 'utf8')).levels as {
  n: number;
  label: string;
  w: number;
  h: number;
  pieces: { file: string }[];
}[];
for (const l of maps)
  for (const p of l.pieces) {
    mkdirSync(dirname(resolve(out, p.file)), { recursive: true });
    copyFileSync(resolve(LEVELS_DIR, p.file), resolve(out, p.file));
  }
copyFileSync(resolve(levels, 'maps.json'), resolve(out, 'maps.json'));
const { packTrail } = await import(resolve(import.meta.dirname, 'maps-run/trail-codec.js'));
const trailPacked = gzipSync(packTrail(JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8'))), { level: 9 });
writeFileSync(resolve(out, 'tas.trail.gz'), trailPacked);
console.log(`tas.trail.gz: ${(trailPacked.length / 1024) | 0} KB`);
const take = gunzipSync(readFileSync(resolve(levels, 'take.bin.gz')));
if (take.readUInt16LE(8) !== SIZE) throw new Error(`take.bin.gz state is ${take.readUInt16LE(8)} bytes, the layout ${SIZE}`);
const { packTake } = await import(resolve(import.meta.dirname, 'maps-run/take-codec.js'));
const packed = gzipSync(packTake(take, { oam: OAM, pal: PAL, nt: NT, ntSize: 2048 }).bytes, { level: 9 });
writeFileSync(resolve(out, 'take.pack.gz'), packed);
console.log(`take.pack.gz: ${(packed.length / 1024) | 0} KB`);
copyFileSync(resolve(repo, 'src/maps-run/sound.js'), resolve(out, 'maps-run/sound.js'));

const ways = JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8')).levels as Record<string, { frames: number }>;
writeFileSync(
  resolve(out, 'levels.json'),
  JSON.stringify(
    {
      word: 'level',
      levels: maps.map((l) => ({
        n: l.n,
        name: l.label,
        image: l.pieces[0].file,
        width: Math.round(l.w),
        height: Math.round(l.h),
        run: Math.round((ways[l.n]?.frames ?? 0) / 60.0988),
      })),
    },
    null,
    1,
  ),
);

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
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Battletoads — maps</title></head>
<body><script>window.PUBLIC_PAGE=true</script><script type="module" src="player.js"></script></body></html>
`,
);
console.log(`out: ${out}`);
