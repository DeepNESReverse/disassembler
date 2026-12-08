/**
 * Level 1 in 3D for xrom.dev's 3D chapter (the user, 2026-12-06): src/play/level1-3d.html as a static
 * page in the public maps folder's 3d/ — run after the kit's public.ts, which writes the pictures and
 * maps.json it uses. After The Terminator's src/public-3d.ts.
 *
 *   node --experimental-strip-types --no-warnings src/public-3d.ts ~/xrom/public/maps/dirty-harry
 *
 * <dir>/3d/index.html + 3d/level1.js (the page's module bundled by esbuild), its base the maps folder
 * (`<base href="../">`; window.CART_PACK set so the adapter takes the public paths — no cart is read,
 * the scene has no run), and out/levels/level1-3d.json (src/level1-3d.ts) as <dir>/level1-3d.json.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { homedir } from 'node:os';

const REPO = resolve(import.meta.dirname, '..');
const out = process.argv[2];
if (!out) throw new Error('usage: public-3d.ts <dir>  (~/xrom/public/maps/dirty-harry)');
const dir = resolve(out);
mkdirSync(resolve(dir, '3d'), { recursive: true });
copyFileSync(resolve(REPO, 'out/levels/level1-3d.json'), resolve(dir, 'level1-3d.json'));

const esbuild = createRequire(resolve(REPO, 'libs/nes/package.json'))('esbuild');
const roots = {
  name: 'roots',
  setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => { path: string }) => void }) {
    b.onResolve({ filter: /^\/(src|libs)\// }, (a) => ({ path: resolve(REPO, a.path.slice(1)) }));
    // The one 3D engine: the browser player's scene3d.ts (the kit's serve.ts serves it at this path).
    b.onResolve({ filter: /^\/xrom-libs\/player\// }, (a) => ({ path: resolve(process.env.XROM_PLAYER ?? resolve(homedir(), 'xrom-libs/player'), a.path.slice('/xrom-libs/player/'.length)) }));
  },
};
const MODULE = /<script type="module">([\s\S]*?)<\/script>/;
const page = 'src/play/level1-3d.html';
const source = readFileSync(resolve(REPO, page), 'utf8');
const code = source.match(MODULE)?.[1];
if (!code) throw new Error(`${page}: no module script`);
await esbuild.build({
  stdin: { contents: code, resolveDir: resolve(REPO, 'src/play'), loader: 'js', sourcefile: page },
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: resolve(dir, '3d', 'level1.js'),
  logLevel: 'warning',
  target: 'es2022',
  plugins: [roots],
});
writeFileSync(
  resolve(dir, '3d', 'index.html'),
  source
    .replace(/<!--[\s\S]*?-->\n?/, '')
    .replace('<head>', `<head>\n<base href="../">\n<script>window.CART_PACK='none'</script>`)
    .replace(MODULE, `<script type="module" src="3d/level1.js"></script>`),
);
console.log(`${dir}/3d: index.html (level 1 in 3D), level1-3d.json`);
