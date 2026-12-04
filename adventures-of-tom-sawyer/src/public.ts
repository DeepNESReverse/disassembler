/**
 * The maps for xrom.dev: a folder of static files with no ROM in it (after Total Recall's).
 *   node --experimental-strip-types --no-warnings src/public.ts <dir>   (~/xrom/public/maps/adventures-of-tom-sawyer)
 *
 * The page is the shared maps page bundled with src/play/player.js (one module, player.js); there is
 * no run (STATUS §2: the TAS parts from FCEUX), so it needs only the maps' pictures (src/render.ts,
 * src/maps.ts → maps.json) and levels.json (what the site's page says of each map, as text for search
 * engines).
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

const repo = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? resolve(repo, 'out/public/adventures-of-tom-sawyer'));
const levels = resolve(repo, 'out/levels');
mkdirSync(out, { recursive: true });

const maps = JSON.parse(readFileSync(resolve(levels, 'maps.json'), 'utf8')).levels as {
  n: number;
  label: string;
  w: number;
  h: number;
  pieces: { src: string }[];
}[];
for (const l of maps) for (const p of l.pieces) copyFileSync(resolve(levels, p.src), resolve(out, p.src));
copyFileSync(resolve(levels, 'maps.json'), resolve(out, 'maps.json'));
writeFileSync(
  resolve(out, 'levels.json'),
  JSON.stringify(
    {
      word: 'stage',
      levels: maps.map((l) => ({ n: l.n, name: l.label, image: l.pieces[0].src, width: l.w, height: l.h, run: 0 })),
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
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Adventures of Tom Sawyer — maps</title></head>
<body><script>window.MAPS_PUBLIC=1</script><script type="module" src="player.js"></script></body></html>
`,
);
console.log(`out: ${out}`);
