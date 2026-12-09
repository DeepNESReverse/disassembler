#!/usr/bin/env node
/**
 * A /game-v2 game's folder from the template (COST.md point 3):
 *
 *   node ~/disassembler/game-kit/bin/new-game.mjs <slug> <rom> <fm2> [--title "Name"] [--author tompa] [--tas 6861M] [--dry-run]
 *   node ~/disassembler/game-kit/bin/new-game.mjs <slug> <rom> -        (no TAS: maps only — fceux/own-<slug>.fm2,
 *                                                                       our own pad script, empty to start)
 *   node ~/disassembler/game-kit/bin/new-game.mjs <slug> <rom> --from <dir>   (a run captured already, by /ya
 *                        or an earlier pass: its run.json, ../RUN.md — the movie, the capture cloned in, the
 *                        TAS and the song starts; §2 needs no capture. Refused when that capture's PRG+CHR is
 *                        not this ROM's.) Without --from, a run.json of the slug (`run-json.mjs find`) stops
 *                        the script: pass --from <dir>, or --fresh to capture again.
 *
 * Writes ~/disassembler/<slug>/ (refuses if it exists):
 *   game.json            slug, title, the ROM read in place, the movie, the machine's flags for the
 *                        board (openBus on for boards without PRG RAM), a free maps port,
 *                        maps.chrRam on for a cart with no CHR ROM (the take carries the CHR RAM)
 *   package.json, tsconfig.json, .gitignore
 *   libs/kit, libs/nes, libs/maps-run, src/maps-run   links into ~/disassembler/game-kit (one copy
 *                        for every v2 game; a game that must freeze replaces a link with a submodule)
 *   src/rom.ts           romFile() from the kit (the ROM is never copied)
 *   src/place.ts         the maps' place(f) to fill in (libs/kit/maps/place.ts)
 *   src/play/index.html, src/play/player.js   the maps page on the kit's adapter
 *   fceux/<author>-<slug>.fm2   the movie, copied in
 *   fceux/movie_capture.play.txt, fceux/run.json   with --from: the capture (an APFS clone) and its run.json
 *   STATUS.md            §1: the cartridge (header, hashes of the file and of PRG+CHR) and the TAS
 *                        (its header, frames, pads, whether its romChecksum is this PRG+CHR)
 * and outside it:
 *   ~/disassembler/README.md                     the game's row in the table
 *   ~/battletoads_mega_hack copy/.claude/launch.json   "maps-<slug>" on the free 43xx port
 *
 * Nothing is committed: the last lines print the `git add` to run. Exit 2 when the movie's
 * romChecksum is not this cartridge's PRG+CHR (find the dump the TAS lists before going on).
 */
import { createHash } from 'node:crypto';
import { constants as fsConst, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findRuns, readRun, tilde, untilde } from './run-json.mjs';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// NEW_GAME_ROOT / NEW_GAME_LAUNCH: another repo folder and launch.json, for trying the script out.
const REPO = resolve(process.env.NEW_GAME_ROOT ?? resolve(KIT, '..'));
const WORKSHOP = resolve(homedir(), 'battletoads_mega_hack copy');
const LAUNCH = resolve(process.env.NEW_GAME_LAUNCH ?? resolve(WORKSHOP, '.claude/launch.json'));
const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const dry = argv.includes('--dry-run');
const WITH_VALUE = new Set(['--title', '--author', '--tas', '--from']);
const positional = [];
for (let i = 0; i < argv.length; i++) {
  if (WITH_VALUE.has(argv[i])) i++;
  else if (!argv[i].startsWith('--')) positional.push(argv[i]);
}
const [slug, romArg] = positional;
// --from <dir>: a run captured already (run.json beside the capture, ../RUN.md).
const fromDir = opt('--from') ? dirname(resolve(untilde(opt('--from')), 'run.json')) : null;
if (fromDir && !existsSync(resolve(fromDir, 'run.json'))) {
  console.error(`${fromDir}: no run.json there (run-json.mjs find ${slug ?? '<slug>'})`);
  process.exit(1);
}
const fromRun = fromDir ? readRun(fromDir) : null;
const fm2Arg = positional[2] ?? fromRun?.movie;
if (slug && !fromRun && !argv.includes('--fresh') && fm2Arg !== '-') {
  const runs = findRuns(slug);
  if (runs.length) {
    console.error(`${slug} has been captured already — start from it with --from <dir> (or --fresh to capture again):`);
    for (const { f, run } of runs) console.error(`  --from ${tilde(dirname(f))}   captured ${run.captured}, ${run.captureFrames} frames, ${basename(run.movie)}, music: ${run.music ? `${run.music.starts?.length ?? 0} song starts` : 'none'}`);
    process.exit(1);
  }
}
if (!slug || !romArg || !fm2Arg) {
  console.error('usage: new-game.mjs <slug> <rom> <fm2> [--title "Name"] [--author name] [--tas 1234M] [--dry-run]\n       new-game.mjs <slug> <rom> --from <dir with run.json>');
  process.exit(1);
}
const dir = resolve(REPO, slug);
if (existsSync(dir)) {
  console.error(`${dir} exists: not touched (a v2 game is made once; edit its game.json)`);
  process.exit(1);
}
const romPath = resolve(romArg.replace(/^~(?=\/)/, homedir()));
const rom = new Uint8Array(readFileSync(romPath));
if (rom[0] !== 0x4e || rom[1] !== 0x45 || rom[2] !== 0x53 || rom[3] !== 0x1a) throw new Error(`${romPath}: not an iNES file`);

// ---------------------------------------------------------------- the cartridge
const nes2 = (rom[7] & 0x0c) === 0x08;
const mapper = (rom[6] >> 4) | (rom[7] & 0xf0) | (nes2 ? (rom[8] & 0x0f) << 8 : 0);
const submapper = nes2 ? rom[8] >> 4 : null;
const trainer = rom[6] & 4 ? 512 : 0;
const prgSize = rom[4] * 0x4000, chrSize = rom[5] * 0x2000;
const body = rom.subarray(16 + trainer, 16 + trainer + prgSize + chrSize);
const hash = (alg, b) => createHash(alg).update(b).digest('hex');
const md5Body = createHash('md5').update(body).digest();
// FCEUX gives PRG RAM at $6000-$7FFF to these boards (MMC1, MMC3, MMC5, …); the rest read the open
// bus there (machine.ts openBus; DESYNC.md: Battletoads & Double Dragon, AxROM).
const PRG_RAM_BOARDS = new Set([1, 4, 5, 10, 16, 19, 21, 23, 24, 25, 26, 69, 73, 85, 118, 119, 153, 159]);
const openBus = !PRG_RAM_BOARDS.has(mapper);

// ---------------------------------------------------------------- the movie
// No TAS ('-'): our own movie, an .fm2 with the cartridge's header and no rows yet — the pad script the
// game's own tools write (Run plays it like a TAS; an empty one is power-on and no pads).
const noTas = fm2Arg === '-';
const ownMovie = () =>
  `version 3\nemuVersion 22020\nrerecordCount 0\npalFlag 0\nromFilename ${basename(romPath).replace(/\.nes$/i, '')}\nromChecksum base64:${md5Body.toString('base64')}\nguid 00000000-0000-0000-0000-000000000000\nfourscore 0\nmicrophone 0\nport0 1\nport1 0\nport2 0\nFDS 0\nNewPPU 0\ncomment author our own pad script (no TAS of this game exists), game-kit new-game.mjs\n`;
const fm2Text = noTas ? ownMovie() : readFileSync(resolve(fm2Arg.replace(/^~(?=\/)/, homedir())), 'utf8');
const header = {};
let frames = 0, pad2 = 0, resets = 0;
for (const line of fm2Text.split('\n')) {
  if (line[0] === '|') {
    frames++;
    const f = line.split('|');
    if (Number(f[1]) & 1 && frames > 1) resets++;
    if ((f[3] ?? '').replace(/[ .]/g, '')) pad2++;
  } else {
    const sp = line.indexOf(' ');
    if (sp > 0) header[line.slice(0, sp)] = line.slice(sp + 1).trim();
  }
}
const sum = header.romChecksum?.replace(/^base64:/, '');
const sumOk = sum ? Buffer.from(sum, 'base64').equals(md5Body) : null;
if (fromRun && createHash('sha1').update(readFileSync(untilde(fm2Arg))).digest('hex') !== fromRun.movieSha1) {
  console.error(`${fm2Arg}: not the movie ${fromDir}'s capture was made of (${fromRun.movie}): leave the movie out with --from`);
  process.exit(1);
}
if (fromRun && fromRun.prgChrMd5 !== md5Body.toString('hex')) {
  console.error(`${fromDir}: that capture was made on another dump (PRG+CHR MD5 ${fromRun.prgChrMd5}, this ROM ${md5Body.toString('hex')}): not reused`);
  process.exit(1);
}
const tasId = opt('--tas', fromRun?.tas?.id ?? '');
const author = noTas ? 'own' : opt('--author', fromRun?.tas?.author || basename(fm2Arg).split('-')[0].toLowerCase());
const fm2Name = noTas ? `own-${slug}.fm2` : basename(fm2Arg).toLowerCase().startsWith(`${author.toLowerCase()}-`) ? basename(fm2Arg) : `${author.toLowerCase()}-${slug}.fm2`;

// ---------------------------------------------------------------- the title
function titleOf() {
  if (opt('--title')) return opt('--title');
  const games = resolve(homedir(), 'xrom/src/content/games.ts');
  if (existsSync(games)) {
    const s = readFileSync(games, 'utf8');
    const m = s.match(new RegExp(`slug: '${slug}',\\s*title: '((?:[^'\\\\]|\\\\.)*)'`));
    if (m) return m[1].replace(/\\'/g, "'");
  }
  const idx = resolve(WORKSHOP, `battletoads-tools-next/public/tracks/${slug}/notes/index.json`);
  if (existsSync(idx)) {
    const j = JSON.parse(readFileSync(idx, 'utf8'));
    if (j.title || j.game) return j.title ?? j.game;
  }
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
const title = titleOf();

// ---------------------------------------------------------------- a free maps port
function freePort() {
  const used = new Set();
  if (existsSync(LAUNCH)) for (const c of JSON.parse(readFileSync(LAUNCH, 'utf8')).configurations) used.add(c.port);
  for (const d of readdirSync(REPO)) {
    const g = resolve(REPO, d, 'game.json');
    if (existsSync(g)) used.add(JSON.parse(readFileSync(g, 'utf8')).maps?.port);
  }
  let listening = '';
  try {
    listening = execFileSync('lsof', ['-iTCP', '-sTCP:LISTEN', '-n', '-P'], { encoding: 'utf8' });
  } catch {}
  for (let p = 4320; p < 4400; p++) if (!used.has(p) && !listening.includes(`:${p} `)) return p;
  throw new Error('no free port in 4320-4399');
}
const port = freePort();

const today = new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD, the local day
const music = fromRun?.music;
const reused = fromRun
  ? `- **The capture** (§2) was made already: \`${tilde(fromDir)}\` (captured ${fromRun.captured}, ${fromRun.captureFrames} frames${fromRun.fceux?.args || fromRun.fceux?.genie || fromRun.fceux?.ram ? `, FCEUX ${JSON.stringify(fromRun.fceux)}` : ''}), cloned into \`fceux/movie_capture.play.txt\` with its \`fceux/run.json\` (game-kit RUN.md).\n` +
    (music
      ? `- **The music** (${music.by ?? 'run.json'}): driver ${Object.entries(music.driver ?? {}).filter(([k, v]) => v && k !== 'how').map(([k, v]) => `${k} \`${v}\``).join(', ')}; ${music.driver?.how ?? ''}\n` +
        (music.starts ?? []).map((t) => `  - ${t.from === 'run' ? `frame ${t.frame}` : t.from}: song ${t.song}${t.track ? ` (track ${t.track}${t.name ? `, ${t.name}` : ''})` : ''} — ${t.screen ?? ''}${t.how ? `; ${t.how}` : ''}\n`).join('')
      : '')
  : '';
const files = new Map();
const put = (rel, text) => files.set(rel, text);

put(
  'game.json',
  JSON.stringify(
    {
      slug,
      title,
      rom: romPath.replace(homedir(), '~'),
      fm2: `fceux/${fm2Name}`,
      tas: { id: tasId, author: author, frames, url: tasId ? `https://tasvideos.org/${tasId}` : '' },
      machine: openBus ? { openBus: true } : {},
      run: { first: 0, stateEvery: 1000 },
      sync: { off: 0, at240: true, ignore: [] },
      maps: { port, levelWord: 'level', fieldTop: 0, levelCell: '', place: 'src/place.ts', player: 'src/play/player.js', ...(chrSize ? {} : { chrRam: true }), ...(noTas ? { run: false } : {}) },
      finish: { previews: { runFrom: 600 }, vgmaps: true },
    },
    null,
    2,
  ) + '\n',
);
put(
  'package.json',
  JSON.stringify(
    {
      name: `${slug}-levels`,
      private: true,
      type: 'module',
      description: `${title}: the levels drawn whole from the cartridge, with a TAS over them (/game-v2, ~/disassembler/game-kit).`,
      scripts: {
        setup: 'npm --prefix ../game-kit run setup && ln -sfn ../game-kit/node_modules node_modules',
        sync: 'node --experimental-strip-types --no-warnings libs/kit/src/sync.ts',
        maps: 'node --experimental-strip-types --no-warnings libs/kit/maps/serve.ts',
        finish: 'node ../game-kit/bin/finish.mjs .',
      },
    },
    null,
    2,
  ) + '\n',
);
put('tsconfig.json', readFileSync(resolve(KIT, 'template/tsconfig.json'), 'utf8'));
put('.gitignore', readFileSync(resolve(KIT, 'template/gitignore'), 'utf8'));
put('src/rom.ts', readFileSync(resolve(KIT, 'template/rom.ts'), 'utf8'));
put('src/place.ts', readFileSync(resolve(KIT, 'template/place.ts'), 'utf8'));
put('src/play/player.js', readFileSync(resolve(KIT, 'template/player.js'), 'utf8').replaceAll('{{TITLE}}', title));
put('src/play/index.html', readFileSync(resolve(KIT, 'template/index.html'), 'utf8').replaceAll('{{TITLE}}', title));
put(
  'STATUS.md',
  `# ${title} — status

Made by /game-v2 on ${today} (\`~/disassembler/game-kit/bin/new-game.mjs\`). Each section's claims are
proved by an experiment in \`src/experiments/\` or a kit tool (\`libs/kit/src/\`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): \`${romPath.replace(homedir(), '~')}\`
  - ${nes2 ? 'NES 2.0' : 'iNES'} header: mapper ${mapper}${submapper !== null ? `, submapper ${submapper}` : ''}, PRG ${prgSize / 1024} KB, CHR ${chrSize ? `${chrSize / 1024} KB` : 'RAM'}${trainer ? ', a trainer' : ''}, ${rom[6] & 8 ? 'four-screen' : rom[6] & 1 ? 'vertical' : 'horizontal'} mirroring${rom[6] & 2 ? ', battery' : ''}.
  - The whole file: SHA-1 \`${hash('sha1', rom)}\`, MD5 \`${hash('md5', rom)}\`.
  - PRG+CHR: SHA-1 \`${hash('sha1', body)}\`, MD5 \`${hash('md5', body)}\`.
  - The machine: ${openBus ? '`openBus` on (this board has no PRG RAM at `$6000-$7FFF` in FCEUX)' : 'the kit\'s defaults (FCEUX gives this board PRG RAM)'}.
${noTas ? `- **No TAS** of this game exists (TASVideos: no publication, no submission; ${today}). Maps only: the\n  levels drawn from the cartridge and checked against the game, which is driven by our own pad script\n  \`fceux/${fm2Name}\` (empty to start) and pokes on the headless NES. No Run chapter.\n` : ''}- **The ${noTas ? 'pad script' : 'TAS'}**: \`fceux/${fm2Name}\`${tasId ? ` — TASVideos [${tasId}](https://tasvideos.org/${tasId})` : ''}${noTas ? '' : `, by ${author}`}.
  - ${frames} frames${resets ? `, ${resets} soft reset(s)` : ''}${pad2 ? `, pad 2 pressed on ${pad2} frames` : ''}${header.fourscore === '1' ? ', four score on' : ''}; rerecords ${header.rerecordCount ?? '?'}; emulator ${header.emuVersion ?? '?'}.
  - Its romChecksum ${sum ? `\`${header.romChecksum}\`` : '(none)'}: ${sumOk === null ? 'not given' : sumOk ? '**this cartridge\'s PRG+CHR**' : '**NOT this cartridge\'s PRG+CHR** — find the dump the TAS lists before the capture'}.
  - The ROM it names: ${header.romFilename ?? '(none)'}.
${reused}`,
);

if (dry) {
  for (const [rel, text] of files) console.log(`--- ${rel}\n${text}`);
  console.log(`(dry run: nothing written; port ${port})`);
  process.exit(sumOk === false ? 2 : 0);
}

for (const [rel, text] of files) {
  mkdirSync(dirname(resolve(dir, rel)), { recursive: true });
  writeFileSync(resolve(dir, rel), text);
}
mkdirSync(resolve(dir, 'fceux'), { recursive: true });
if (noTas) writeFileSync(resolve(dir, 'fceux', fm2Name), fm2Text);
else copyFileSync(resolve(fm2Arg.replace(/^~(?=\/)/, homedir())), resolve(dir, 'fceux', fm2Name));
if (fromRun) {
  // The capture as an APFS clone (no second 40 MB), and its run.json pointing at the movie copied in.
  copyFileSync(resolve(fromDir, fromRun.capture), resolve(dir, 'fceux/movie_capture.play.txt'), fsConst.COPYFILE_FICLONE);
  const run = { ...fromRun, movie: tilde(resolve(dir, 'fceux', fm2Name)), capture: 'movie_capture.play.txt', from: tilde(fromDir) };
  if (tasId) run.tas = { id: tasId, author, url: `https://tasvideos.org/${tasId}` };
  writeFileSync(resolve(dir, 'fceux/run.json'), JSON.stringify(run, null, 2) + '\n');
}
mkdirSync(resolve(dir, 'libs'), { recursive: true });
// Relative links when the game sits beside the kit (the repo), absolute ones elsewhere (a trial).
const kitFrom = (d) => (resolve(d, '..') === resolve(KIT, '..') ? '../game-kit' : KIT);
symlinkSync(kitFrom(dir) === KIT ? KIT : '../../game-kit', resolve(dir, 'libs/kit'));
symlinkSync(kitFrom(dir) === KIT ? resolve(KIT, 'libs/nes') : '../../game-kit/libs/nes', resolve(dir, 'libs/nes'));
symlinkSync(kitFrom(dir) === KIT ? resolve(KIT, 'libs/maps-run') : '../../game-kit/libs/maps-run', resolve(dir, 'libs/maps-run'));
symlinkSync('../libs/maps-run/src', resolve(dir, 'src/maps-run'));
mkdirSync(resolve(dir, 'src/experiments'), { recursive: true });
if (existsSync(resolve(KIT, 'node_modules'))) symlinkSync(kitFrom(dir) === KIT ? resolve(KIT, 'node_modules') : '../game-kit/node_modules', resolve(dir, 'node_modules'));

// The README's table: the game's row before "## Getting it".
const readme = resolve(REPO, 'README.md');
const rd = readFileSync(readme, 'utf8');
if (!rd.includes(`[\`${slug}/\`](${slug})`)) {
  const row = noTas
    ? `| [\`${slug}/\`](${slug}) | ${title}: no TAS exists, so maps only — the levels drawn from the cartridge and checked against the game (/game-v2). |\n`
    : `| [\`${slug}/\`](${slug}) | ${author}'s TAS of ${title}; the capture, the sync and the levels next (/game-v2). |\n`;
  const at = rd.indexOf('\n## Getting it');
  writeFileSync(readme, rd.slice(0, at).replace(/\n*$/, '\n') + row + rd.slice(at));
}

// launch.json: the maps page on its port.
if (existsSync(LAUNCH)) {
  const launch = JSON.parse(readFileSync(LAUNCH, 'utf8'));
  if (!launch.configurations.some((c) => c.name === `maps-${slug}`)) {
    launch.configurations.push({
      name: `maps-${slug}`,
      runtimeExecutable: 'bash',
      runtimeArgs: ['-c', `cd ${dir} && exec node --experimental-strip-types --no-warnings libs/kit/maps/serve.ts --port ${port}`],
      port,
    });
    writeFileSync(LAUNCH, JSON.stringify(launch, null, 2) + '\n');
  }
}

console.log(`${dir}: ${title}, mapper ${mapper}, PRG ${prgSize / 1024} KB, CHR ${chrSize ? chrSize / 1024 + ' KB' : 'RAM'}; ${frames} movie frames; maps port ${port}`);
console.log(`romChecksum: ${sumOk === null ? 'none in the movie' : sumOk ? 'matches PRG+CHR' : 'DOES NOT MATCH — stop: find the dump the TAS lists'}`);
console.log(`commit: git -C ${REPO} add ${slug}/game.json ${slug}/package.json ${slug}/tsconfig.json ${slug}/.gitignore ${slug}/STATUS.md ${slug}/src ${slug}/libs ${slug}/fceux/${fm2Name}${fromRun ? ` ${slug}/fceux/run.json` : ''} README.md`);
if (fromRun) console.log(`capture: reused from ${tilde(fromDir)} — §2 done, go to §3 (sync)${music ? `; ${music.starts?.length ?? 0} song starts in STATUS §1` : ''}`);
process.exit(sumOk === false ? 2 : 0);
