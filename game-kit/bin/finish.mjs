#!/usr/bin/env node
/**
 * The mechanical finish of a /game-v2 game in one run (COST.md point 5), after its maps, objects
 * and hacks are checked by the user — like /pub's publish-game.mjs: the model writes only what
 * needs a judgement (the blurbs, the bios) and glances at the result.
 *
 *   node ~/disassembler/game-kit/bin/finish.mjs [<game dir>] [options]      (default: the current dir)
 *
 * Steps, each idempotent (a rerun redoes nothing that is already right; --force redoes):
 *   pack      libs/kit/maps/take-pack.ts → out/levels/{take.bin.gz,tas.json,run-marks.json}
 *             (skipped while newer than game.json, the place module, maps.json, the movie, the kit)
 *   public    libs/kit/maps/public.ts → <xrom>/public/maps/<slug> (no ROM)
 *   repack    <xrom>/scripts/repack-maps-png.mjs public/maps/<slug> (palette PNGs, the same pixels)
 *   previews  libs/kit/maps/previews.ts → <xrom>/public/art/<slug>/{run.mp4,run.png,maps.webp,objects.webp}
 *             (only those missing or older than game.json)
 *   art       <xrom>/scripts/game-art.mjs <slug> when logo/hero/cover are missing (a recipe needed)
 *   tile      <xrom>/scripts/tile-media.mjs (run.tile.mp4 for the home page's Maps tile)
 *   vgmaps    libs/kit/maps/vgmaps.py → posts/vgmaps/<slug>/ + xrom-maps-<slug>.zip (made, never sent)
 *   entry     games.ts: a stub entry (run, maps, objects, hacks chapters from what exists; blurbs
 *             TODO) unless the slug is there; RELEASES in model.ts (today)
 *   i18n      es.json / ru.json: a stub (TODO) unless the slug is there
 *   build     NODE_ENV=production next build in <xrom> (--no-build skips it)
 *   seo       <xrom>/scripts/seo-check.mjs <slug> on out/
 *   commit    in ~/disassembler only this game's tracked outputs (out/levels/run-marks.json, …) —
 *             never git add -A, never a push; <xrom> is left for /deploy-queue
 *
 * Options: --xrom <dir> (default ~/xrom; a worktree or a scratch copy for a trial), --posts <dir>
 * (default ~/battletoads_mega_hack copy/posts/vgmaps), --only a,b, --skip a,b, --force, --no-build,
 * --no-commit, --out <dir> (the log; default a temp folder).
 *
 * Exit: 0 done; 1 a step failed; 3 TODOs left in games.ts / es / ru (write the blurbs, run again).
 * One line a step on the console; everything else in <out>/log.txt. Run it in the background:
 * the build takes minutes.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = resolve(KIT, '..');
const argv = process.argv.slice(2);
const flag = (k) => argv.includes(k);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const WITH_VALUE = new Set(['--xrom', '--posts', '--only', '--skip', '--out']);
const positional = argv.filter((a, i) => !a.startsWith('--') && !WITH_VALUE.has(argv[i - 1]));
const GAME = resolve(positional[0] ?? process.cwd());
const game = JSON.parse(readFileSync(join(GAME, 'game.json'), 'utf8'));
const SLUG = game.slug;
const XROM = resolve(opt('--xrom', join(homedir(), 'xrom')));
const POSTS = resolve(opt('--posts', join(homedir(), 'battletoads_mega_hack copy/posts/vgmaps')));
const ONLY = opt('--only') ? new Set(opt('--only').split(',')) : null;
const SKIP = new Set((opt('--skip') ?? '').split(',').filter(Boolean));
if (flag('--no-build')) SKIP.add('build'), SKIP.add('seo');
if (flag('--no-commit')) SKIP.add('commit');
const FORCE = flag('--force');
const OUT = resolve(opt('--out', mkdtempSync(join(tmpdir(), `finish-${SLUG}-`))));
mkdirSync(OUT, { recursive: true });
const LOG = join(OUT, 'log.txt');
const log = (s) => appendFileSync(LOG, s.endsWith('\n') ? s : s + '\n');
const LEVELS = join(GAME, game.maps?.levels ?? 'out/levels');
const MAPS_OUT = join(XROM, 'public/maps', SLUG);
const ART = join(XROM, 'public/art', SLUG);
const TS = ['node', '--experimental-strip-types', '--no-warnings'];

const run = (cmd, args, options = {}) => {
  log(`$ ${cmd} ${args.join(' ')}  (in ${options.cwd ?? process.cwd()})`);
  const out = execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 << 20, cwd: GAME, ...options });
  log(out.trimEnd());
  return out;
};
const mtime = (p) => (existsSync(p) ? statSync(p).mtimeMs : 0);
/** Every output exists and is newer than every input. */
const fresh = (outs, ins) => !FORCE && outs.every((o) => existsSync(o)) && Math.min(...outs.map(mtime)) > Math.max(...ins.map(mtime));
const lastLine = (s) => s.trim().split('\n').filter(Boolean).pop() ?? '';

let exitCode = 0;
const todos = [];
async function step(name, body) {
  if ((ONLY && !ONLY.has(name)) || SKIP.has(name)) return;
  const t = Date.now();
  try {
    const said = (await body()) ?? 'ok';
    console.log(`✓ ${name.padEnd(9)} ${said}  (${((Date.now() - t) / 1000).toFixed(1)}s)`);
  } catch (e) {
    log(`✗ ${name}: ${e.stack ?? e}\n${e.stderr ?? ''}`);
    console.log(`✗ ${name.padEnd(9)} ${String(e.message).split('\n')[0]}  — ${LOG}`);
    exitCode = 1;
    throw e;
  }
}

const placeFile = join(GAME, game.maps?.place ?? 'src/place.ts');
/** Maps only (no TAS: game.json maps.run false) — no pack, no Run chapter, no run.mp4. */
const NO_RUN = game.maps?.run === false;
const take = join(LEVELS, 'take.bin.gz');

try {
  await step('pack', () => {
    if (NO_RUN) return 'maps only: no run to pack';
    const ins = [join(GAME, 'game.json'), placeFile, join(LEVELS, 'maps.json'), join(GAME, game.fm2), join(KIT, 'maps/take-pack.ts'), join(KIT, 'src/machine.ts')];
    if (fresh([take, join(LEVELS, 'tas.json'), join(LEVELS, 'run-marks.json')], ins)) return 'up to date';
    return lastLine(run(TS[0], [...TS.slice(1), join(KIT, 'maps/take-pack.ts')]).split('\n   page level')[0]);
  });

  await step('public', () => {
    const player = join(GAME, game.maps?.player ?? 'src/play/player.js');
    const ins = [take, join(LEVELS, 'maps.json'), join(LEVELS, 'objects.json'), join(LEVELS, 'kinds.json'), player, join(KIT, 'maps/adapter.js'), join(KIT, 'maps/public.ts')].filter(existsSync);
    if (fresh([...(NO_RUN ? [] : [join(MAPS_OUT, 'take.pack.gz')]), join(MAPS_OUT, 'player.js'), join(MAPS_OUT, 'levels.json')], ins)) return 'up to date';
    const out = run(TS[0], [...TS.slice(1), join(KIT, 'maps/public.ts'), MAPS_OUT]);
    return out.split('\n').filter((l) => /^(cart|take\.pack)/.test(l)).join('; ');
  });

  await step('repack', () => lastLine(run('node', ['scripts/repack-maps-png.mjs', MAPS_OUT], { cwd: XROM })) || 'ok');

  await step('previews', () => {
    const want = [];
    const cfgTime = mtime(join(GAME, 'game.json'));
    const stale = (f) => FORCE || mtime(join(ART, f)) < Math.max(cfgTime, mtime(take));
    if (!NO_RUN && (stale('run.mp4') || stale('run.png'))) want.push('run');
    if (game.finish?.previews?.mapsCard && stale('maps.webp')) want.push('maps');
    if (existsSync(join(LEVELS, 'kinds.json')) && stale('objects.webp')) want.push('objects');
    if (!want.length) return 'up to date';
    run(TS[0], [...TS.slice(1), join(KIT, 'maps/previews.ts'), ART, want.join(',')]);
    return `made ${want.join(', ')}`;
  });

  await step('art', () => {
    const missing = ['logo.png', 'hero.png', 'cover.png'].filter((f) => !existsSync(join(ART, f)));
    if (!missing.length) return 'logo, hero, cover there';
    try {
      run('node', ['scripts/game-art.mjs', SLUG], { cwd: XROM });
      return 'game-art.mjs ran';
    } catch (e) {
      todos.push(`art: ${missing.join(', ')} missing and game-art.mjs failed (${String(e.stderr ?? e.message).split('\n')[0]}) — write its recipe`);
      return `TODO: ${missing.join(', ')} (no recipe?)`;
    }
  });

  await step('tile', () => lastLine(run('node', ['scripts/tile-media.mjs'], { cwd: XROM })) || 'ok');

  await step('vgmaps', () => {
    if (game.finish?.vgmaps === false) return 'off in game.json';
    const zip = join(POSTS, `xrom-maps-${SLUG}.zip`);
    const pics = JSON.parse(readFileSync(join(LEVELS, 'maps.json'), 'utf8')).levels.flatMap((l) => l.pieces.map((p) => join(LEVELS, p.src)));
    if (fresh([zip], [join(LEVELS, 'maps.json'), join(GAME, 'game.json'), ...pics])) return 'up to date';
    return lastLine(run('python3', [join(KIT, 'maps/vgmaps.py'), join(POSTS, SLUG), zip]));
  });

  await step('entry', () => {
    const file = join(XROM, 'src/content/games.ts');
    let s = readFileSync(file, 'utf8');
    const said = [];
    if (!s.includes(`slug: '${SLUG}',`)) {
      const q = (t) => `'${String(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
      const tas = game.tas ?? {};
      const chapters = [
        NO_RUN ? null : `      {\n        slug: 'run',\n        title: 'Run',\n        blurb: 'TODO',\n        status: 'live',\n        maps: 'maps/${SLUG}',\n        view: 'run',\n        preview: 'art/${SLUG}/run.mp4',\n        credit: [\n          ${q(`Speedrun: the TAS by ${tas.author ?? 'TODO'} (TASVideos ${tas.id ?? 'TODO'}), played in FCEUX.`)},\n          ${q(tas.url || `https://tasvideos.org/${tas.id ?? ''}`)},\n        ],\n      },`,
        `      {\n        slug: 'maps',\n        title: 'Maps',\n        blurb: 'TODO',\n        status: 'live',\n        maps: 'maps/${SLUG}',\n        view: 'map',\n        preview: 'art/${SLUG}/maps.webp',\n      },`,
      ].filter(Boolean);
      if (existsSync(join(XROM, 'public/hacks', SLUG, 'hacks.json')))
        chapters.push(`      {\n        slug: 'hacks',\n        title: 'Hacks',\n        blurb: 'TODO',\n        status: 'live',\n        hacks: 'hacks/${SLUG}/hacks.json',\n        preview: 'TODO',\n      },`);
      if (existsSync(join(LEVELS, 'kinds.json')))
        chapters.push(`      {\n        slug: 'objects',\n        title: 'Objects',\n        blurb: 'TODO',\n        status: 'live',\n        objects: 'maps/${SLUG}/kinds.json',\n        preview: 'art/${SLUG}/objects.webp',\n      },`);
      const entry = `  {\n    slug: '${SLUG}',\n    title: ${q(game.title)},\n    year: 0, // TODO\n    developer: 'TODO',\n    blurb: 'TODO',\n    chapters: [\n${chapters.join('\n')}\n    ],\n  },\n`;
      const start = s.indexOf('export const GAMES');
      const end = s.indexOf('\n];', start);
      s = s.slice(0, end + 1) + entry + s.slice(end + 1);
      writeFileSync(file, s);
      said.push('stub entry written');
    }
    const model = join(XROM, 'src/components/site/model.ts');
    let ms = readFileSync(model, 'utf8');
    if (!ms.includes(`{ slug: '${SLUG}', date:`)) {
      const at = ms.indexOf('\n', ms.indexOf('export const RELEASES'));
      ms = ms.slice(0, at + 1) + `  { slug: '${SLUG}', date: '${new Date().toLocaleDateString('sv-SE')}' },\n` + ms.slice(at + 1);
      writeFileSync(model, ms);
      said.push('RELEASES row');
    }
    const block = s.slice(s.indexOf(`slug: '${SLUG}',`), s.indexOf('\n  },\n', s.indexOf(`slug: '${SLUG}',`)));
    const left = (block.match(/TODO/g) ?? []).length;
    if (left) todos.push(`games.ts: ${left} TODO in ${SLUG}'s entry (blurbs, year, developer, previews)`);
    return [...said, left ? `${left} TODO left` : 'entry complete'].join('; ');
  });

  await step('i18n', () => {
    const said = [];
    for (const lang of ['es', 'ru']) {
      const file = join(XROM, `src/content/i18n/${lang}.json`);
      const text = readFileSync(file, 'utf8');
      const d = JSON.parse(text);
      if (!d[SLUG]) {
        // Written only where the file's own format comes back from JSON.stringify unchanged.
        if (JSON.stringify(d, null, 2) + '\n' !== text) {
          todos.push(`${lang}.json: add "${SLUG}" by hand (the file is not in JSON.stringify's format)`);
          said.push(`${lang}: by hand`);
          continue;
        }
        const chapters = Object.fromEntries([...(NO_RUN ? [] : ['run']), 'maps', ...(existsSync(join(XROM, 'public/hacks', SLUG, 'hacks.json')) ? ['hacks'] : []), ...(existsSync(join(LEVELS, 'kinds.json')) ? ['objects'] : [])].map((c) => [c, 'TODO']));
        d[SLUG] = { blurb: 'TODO', chapters };
        writeFileSync(file, JSON.stringify(d, null, 2) + '\n');
        said.push(`${lang}: stub`);
      }
      if (JSON.stringify(JSON.parse(readFileSync(file, 'utf8'))[SLUG] ?? {}).includes('TODO')) todos.push(`${lang}.json: TODO in "${SLUG}"`);
    }
    return said.join(', ') || 'es, ru there';
  });

  await step('build', () => {
    run('npx', ['next', 'build'], { cwd: XROM, env: { ...process.env, NODE_ENV: 'production' } });
    return 'built';
  });

  await step('seo', () => lastLine(run('node', ['scripts/seo-check.mjs', SLUG], { cwd: XROM })));

  await step('commit', () => {
    const rel = (p) => p.slice(REPO.length + 1);
    const mine = [join(LEVELS, 'run-marks.json'), join(LEVELS, 'maps.json'), join(LEVELS, 'objects.json'), join(LEVELS, 'kinds.json')]
      .filter(existsSync)
      .map(rel);
    const changed = run('git', ['-C', REPO, 'status', '--porcelain', '--', ...mine]).trim();
    if (!changed) return 'nothing to commit';
    run('git', ['-C', REPO, 'add', '--', ...mine]);
    run('git', ['-C', REPO, 'commit', '-q', '-m', `${game.title}: the run packed for the maps again (game-kit finish)`, '--', ...mine]);
    return `committed ${mine.length} file(s) in ~/disassembler (not pushed)`;
  });
} catch {
  // the step said why
}

if (todos.length) {
  writeFileSync(join(OUT, 'todos.txt'), todos.join('\n') + '\n');
  console.log(`TODO:\n  ${todos.join('\n  ')}`);
  if (!exitCode) exitCode = 3;
}
console.log(`log: ${LOG}`);
process.exit(exitCode);
