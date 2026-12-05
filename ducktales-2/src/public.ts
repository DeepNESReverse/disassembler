/**
 * The maps for xrom.dev: a folder of static files with no ROM in it (after DuckTales's).
 *   node --experimental-strip-types --no-warnings src/public.ts <dir>   (~/xrom/public/maps/ducktales-2)
 *
 * The page is the shared maps page bundled with the run (src/play/player.js → one module, player.js).
 * The game keeps its tiles in CHR-RAM, which the take carries frame by frame (src/take-pack.ts), so
 * there is no cart.bin: the maps are pictures (src/maps.ts). Beside it: the maps (maps.json), the run
 * packed (take.pack.gz), Scrooge's way (tas.trail.gz), the items on the maps (items.json), the
 * objects table (kinds.json, kinds/: the Objects chapter's), the sound's worklet, levels.json (what
 * the site's page says of each map, as text for search engines).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { NT, OAM, PAL, SIZE } from './take-pack-layout.ts';

const repo = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? resolve(repo, 'out/public/ducktales-2'));
const levels = resolve(repo, 'out/levels');
mkdirSync(resolve(out, 'maps-run'), { recursive: true });

const take = gunzipSync(readFileSync(resolve(levels, 'take.bin.gz')));
if (take.readUInt16LE(8) !== SIZE) throw new Error(`take.bin.gz state is ${take.readUInt16LE(8)} bytes, the layout ${SIZE}`);

const maps = JSON.parse(readFileSync(resolve(levels, 'maps.json'), 'utf8')).levels as { n: number; label: string; src: string; w: number; h: number }[];
for (const l of maps) copyFileSync(resolve(levels, l.src), resolve(out, l.src));
for (const f of ['maps.json', 'kinds.json', 'items.json', 'unseen.json']) if (existsSync(resolve(levels, f))) copyFileSync(resolve(levels, f), resolve(out, f));
const { packTrail } = await import(resolve(import.meta.dirname, 'maps-run/trail-codec.js'));
const trailPacked = gzipSync(packTrail(JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8'))), { level: 9 });
writeFileSync(resolve(out, 'tas.trail.gz'), trailPacked);
console.log(`tas.trail.gz: ${(trailPacked.length / 1024) | 0} KB`);
// The run packed the way a cartridge keeps its data (maps-run's take-codec.js): the two nametables
// (2 KB, side by side); the CHR-RAM goes with "the rest", as changed bytes.
const { packTake } = await import(resolve(import.meta.dirname, 'maps-run/take-codec.js'));
const packed = gzipSync(packTake(take, { oam: OAM, pal: PAL, nt: NT, ntSize: 2048 }).bytes, { level: 9 });
writeFileSync(resolve(out, 'take.pack.gz'), packed);
console.log(`take.pack.gz: ${(packed.length / 1024) | 0} KB`);
mkdirSync(resolve(out, 'kinds'), { recursive: true });
if (existsSync(resolve(levels, 'kinds'))) for (const f of readdirSync(resolve(levels, 'kinds'))) copyFileSync(resolve(levels, 'kinds', f), resolve(out, 'kinds', f));
copyFileSync(resolve(repo, 'src/maps-run/sound.js'), resolve(out, 'maps-run/sound.js'));

const ways = JSON.parse(readFileSync(resolve(levels, 'tas.json'), 'utf8')).levels as Record<string, { frames: number }>;
writeFileSync(
  resolve(out, 'levels.json'),
  JSON.stringify(
    {
      word: 'level',
      levels: maps.map((l) => ({ n: l.n, name: l.label, image: l.src, width: Math.round(l.w), height: Math.round(l.h), run: Math.round((ways[l.n]?.frames ?? 0) / 60.0988) })),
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
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DuckTales 2 — maps</title></head>
<body><script>window.TAKE_PACK='take.pack.gz'</script><script type="module" src="player.js"></script></body></html>
`,
);
console.log(`out: ${out}`);
