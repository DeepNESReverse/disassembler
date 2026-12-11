/**
 * The areas in 3D for xrom.dev (the Run page's 2D / 3D switch opens `3d/index.html?n=<level>&remote`
 * beside the maps): src/play/area-3d.html as a static page in the public maps folder's 3d/, its
 * module bundled by esbuild (3d/area.js), its base the maps folder (`<base href="../">`, so the kit
 * adapter's PUBLIC paths — '' for the pictures, maps.json, buildings.json, take.pack.gz,
 * window.CART_PACK — find the maps' files). Run after src/public.ts, which writes those.
 *
 *   node src/public-3d.ts ~/xrom/public/maps/teenage-mutant-ninja-turtles
 *
 * (As The Terminator's src/public-3d.ts does for its police station.)
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

const REPO = resolve(import.meta.dirname, '..');
const out = process.argv[2];
if (!out) throw new Error('usage: public-3d.ts <dir>  (~/xrom/public/maps/teenage-mutant-ninja-turtles)');
const dir = resolve(out);
mkdirSync(resolve(dir, '3d'), { recursive: true });
// The street's buildings the scene stands up (src/buildings.ts).
copyFileSync(resolve(REPO, 'out/levels/buildings.json'), resolve(dir, 'buildings.json'));

const esbuild = createRequire(resolve(REPO, 'libs/nes/package.json'))('esbuild');
const roots = {
  name: 'roots',
  setup(b: { onResolve: (o: { filter: RegExp }, f: (a: { path: string }) => { path: string }) => void }) {
    b.onResolve({ filter: /^\/(src|libs)\// }, (a) =>
      // The kit (the dev server's /libs/kit/ is ~/disassembler/game-kit), else this repo's own.
      a.path.startsWith('/libs/kit/')
        ? { path: resolve(process.env.GAME_KIT ?? resolve(homedir(), 'disassembler/game-kit'), a.path.slice('/libs/kit/'.length)) }
        : { path: resolve(REPO, a.path.slice(1)) },
    );
    // The one 3D engine: the browser player's scene3d.ts.
    b.onResolve({ filter: /^\/xrom-libs\/player\// }, (a) => ({ path: resolve(process.env.XROM_PLAYER ?? resolve(homedir(), 'xrom-libs/player'), a.path.slice('/xrom-libs/player/'.length)) }));
  },
};
const MODULE = /<script type="module">([\s\S]*?)<\/script>/;
const page = 'src/play/area-3d.html';
const source = readFileSync(resolve(REPO, page), 'utf8');
const code = source.match(MODULE)?.[1];
if (!code) throw new Error(`${page}: no module script`);
await esbuild.build({
  stdin: { contents: code, resolveDir: resolve(REPO, 'src/play'), loader: 'js', sourcefile: page },
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: resolve(dir, '3d', 'area.js'),
  logLevel: 'warning',
  target: 'es2022',
  plugins: [roots],
});
// The page as written, its comment dropped, its module the bundle; based on the maps folder.
const html = source
  .replace(/<!--[\s\S]*?-->\n?/, '')
  .replace('<head>', `<head>\n<base href="../">\n<script>window.CART_PACK='cart.bin.gz'</script>`)
  .replace(MODULE, '<script type="module" src="3d/area.js"></script>');
writeFileSync(resolve(dir, '3d', 'index.html'), html);
console.log(`${dir}/3d: index.html (?n=<level>), area.js; buildings.json`);
