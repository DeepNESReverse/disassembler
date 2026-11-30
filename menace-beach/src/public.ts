/**
 * The maps for xrom.dev: a folder of static files with no ROM in it (after Double Dragon's).
 *   node --experimental-strip-types --no-warnings src/public.ts <dir>   (~/xrom/public/maps/menace-beach)
 *
 * The page is the shared maps page (src/play/player.js → one module, player.js) with the twelve
 * worlds' pictures (render.ts, maps.json) and no run on it yet; beside it the objects table
 * (kinds.json, kinds/: the Objects chapter's) and levels.json (what the site's page says of each
 * map, as text for search engines).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

const repo = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? resolve(repo, 'out/public/menace-beach'));
const levels = resolve(repo, 'out/levels');
mkdirSync(out, { recursive: true });

const maps = JSON.parse(readFileSync(resolve(levels, 'maps.json'), 'utf8')).levels as { n: number; label: string; src: string; w: number; h: number }[];
for (const l of maps) copyFileSync(resolve(levels, l.src), resolve(out, l.src));
for (const f of ['maps.json', 'kinds.json']) if (existsSync(resolve(levels, f))) copyFileSync(resolve(levels, f), resolve(out, f));
if (existsSync(resolve(levels, 'kinds'))) {
  mkdirSync(resolve(out, 'kinds'), { recursive: true });
  for (const f of readdirSync(resolve(levels, 'kinds'))) copyFileSync(resolve(levels, 'kinds', f), resolve(out, 'kinds', f));
}

// levels.json: each map's picture, its size, its name; no run on them yet.
writeFileSync(
  resolve(out, 'levels.json'),
  JSON.stringify(
    {
      word: 'world',
      levels: maps.map((l) => ({ n: l.n, name: l.label, image: l.src, width: l.w, height: l.h, run: 0 })),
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
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Menace Beach — maps</title></head>
<body><script>window.MAPS_PUBLIC=1</script><script type="module" src="player.js"></script></body></html>
`,
);
console.log(`out: ${out}`);
