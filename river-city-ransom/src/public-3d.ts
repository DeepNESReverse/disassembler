/**
 * The town in 3D for xrom.dev's 3D chapter (after The Terminator's src/public-3d.ts): src/play/city-3d.html
 * as a static page in the public maps folder's 3d/ — run after src/public.ts, which writes maps.json and
 * the run (take.pack.gz, cart.bin.gz) it plays.
 *
 *   node --experimental-strip-types --no-warnings src/public-3d.ts ~/xrom/public/maps/river-city-ransom
 *
 * <dir>/3d/index.html, its module bundled by esbuild (3d/city.js; the one 3D engine, the browser
 * player's scene3d.ts, inside it), its base the maps folder (`<base href="../">`, so the run's PUBLIC
 * paths find the maps' files); beside the maps: city3d.json (src/city3d.ts) and the areas' pictures
 * (out/levels/area-*.png, render.ts), the walls.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { homedir } from 'node:os';

const REPO = resolve(import.meta.dirname, '..');
const out = process.argv[2];
if (!out) throw new Error('usage: public-3d.ts <dir>  (~/xrom/public/maps/river-city-ransom)');
const dir = resolve(out);
mkdirSync(resolve(dir, '3d'), { recursive: true });

const levels = resolve(REPO, 'out/levels');
const city = JSON.parse(readFileSync(resolve(levels, 'city3d.json'), 'utf8')) as { areas: { src: string }[] };
for (const a of city.areas) copyFileSync(resolve(levels, a.src), resolve(dir, a.src));
copyFileSync(resolve(levels, 'city3d.json'), resolve(dir, 'city3d.json'));

const esbuild = createRequire(resolve(REPO, 'libs/nes/package.json'))('esbuild');
const roots = {
  name: 'roots',
  setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => { path: string }) => void }) {
    b.onResolve({ filter: /^\/(src|libs)\// }, (a) => ({ path: resolve(REPO, a.path.slice(1)) }));
    b.onResolve({ filter: /^\/xrom-libs\/player\// }, (a) => ({ path: resolve(process.env.XROM_PLAYER ?? resolve(homedir(), 'xrom-libs/player'), a.path.slice('/xrom-libs/player/'.length)) }));
  },
};
const MODULE = /<script type="module">([\s\S]*?)<\/script>/;
const page = 'src/play/city-3d.html';
const source = readFileSync(resolve(REPO, page), 'utf8');
const code = source.match(MODULE)?.[1];
if (!code) throw new Error(`${page}: no module script`);
await esbuild.build({
  stdin: { contents: code, resolveDir: resolve(REPO, 'src/play'), loader: 'js', sourcefile: page },
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: resolve(dir, '3d', 'city.js'),
  logLevel: 'warning',
  target: 'es2022',
  plugins: [roots],
});
const html = source
  .replace(/<!--[\s\S]*?-->\n?/, '')
  .replace('<head>', `<head>\n<base href="../">\n<script>window.CART_PACK='cart.bin.gz'</script>`)
  .replace(MODULE, `<script type="module" src="3d/city.js"></script>`);
writeFileSync(resolve(dir, '3d', 'index.html'), html);
const pictures = readdirSync(dir).filter((f) => /^area-..\.png$/.test(f)).length;
console.log(`${dir}/3d: index.html, city.js; city3d.json and ${pictures} areas' pictures beside the maps`);
