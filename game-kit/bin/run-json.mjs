#!/usr/bin/env node
/**
 * run.json beside a FCEUX capture — the run and the music shared by /ya and /game-v2 (../RUN.md).
 *
 *   run-json.mjs capture <dir> --rom <rom> --movie <fm2> [--args A] [--genie G] [--ram R]
 *                         after capture.sh's pass: the run's half, written anew (music kept when the
 *                         ROM and the movie are the same; else dropped, the old file kept as run.json.old)
 *   run-json.mjs set <dir> [--tas 2717M] [--author name]       the TAS it came from
 *   run-json.mjs find <slug>                                   every run.json of the game, newest first
 *   run-json.mjs check <dir|file>                              the format, and music's frames in the capture
 *   run-json.mjs show <dir|file>                               one line per field and per song start
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOME = homedir();
export const tilde = (p) => (p.startsWith(HOME + '/') ? '~' + p.slice(HOME.length) : p);
export const untilde = (p) => resolve(p.replace(/^~(?=\/)/, HOME));
const sha1 = (b) => createHash('sha1').update(b).digest('hex');
const md5 = (b) => createHash('md5').update(b).digest('hex');

/** The iNES bytes of a .nes, or of the one .nes inside a .zip. */
export function inesBytes(path) {
  const p = untilde(path);
  const b = /\.zip$/i.test(p)
    ? execFileSync('unzip', ['-C', '-p', p, '*.nes'], { maxBuffer: 64 << 20 })
    : readFileSync(p);
  if (b[0] !== 0x4e || b[1] !== 0x45 || b[2] !== 0x53 || b[3] !== 0x1a) throw new Error(`${p}: not an iNES file`);
  return new Uint8Array(b);
}
/** MD5 of PRG+CHR (= an .fm2's romChecksum). */
export function prgChrMd5(rom) {
  const nes2 = (rom[7] & 0x0c) === 0x08;
  const trainer = rom[6] & 4 ? 512 : 0;
  const prg = (rom[4] | (nes2 ? (rom[9] & 0x0f) << 8 : 0)) * 0x4000;
  const chr = (rom[5] | (nes2 ? (rom[9] & 0xf0) << 4 : 0)) * 0x2000;
  return md5(rom.subarray(16 + trainer, 16 + trainer + prg + chr));
}

export const fileOf = (p) => {
  const q = untilde(p);
  return existsSync(q) && statSync(q).isDirectory() ? resolve(q, 'run.json') : q;
};
export const readRun = (p) => JSON.parse(readFileSync(fileOf(p), 'utf8'));
const write = (file, run) => writeFileSync(file, JSON.stringify(run, null, 2) + '\n');

function lastFrame(capture) {
  // The last `f` line, read from the end (a capture is ~40 MB).
  const b = readFileSync(capture);
  let end = b.length;
  while (end > 0) {
    const start = b.lastIndexOf(10, end - 2) + 1;
    if (b[start] === 0x66 && b[start + 1] === 0x20) return Number(b.subarray(start, end).toString().split(' ')[1]);
    end = start;
  }
  return 0;
}

/** Every run.json of a game: its /game folder and /ya's art-prep folder, newest capture first. */
export function findRuns(slug) {
  const roots = [resolve(HOME, 'disassembler', slug, 'fceux'), resolve(HOME, 'xrom-art-prep/tas', slug)];
  const out = [];
  const walk = (d, depth) => {
    if (!existsSync(d)) return;
    if (existsSync(resolve(d, 'run.json'))) out.push(resolve(d, 'run.json'));
    if (depth) for (const e of readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) walk(resolve(d, e.name), depth - 1);
  };
  for (const r of roots) walk(r, 2);
  return out
    .map((f) => ({ f, run: JSON.parse(readFileSync(f, 'utf8')) }))
    .sort((a, b) => String(b.run.captured).localeCompare(String(a.run.captured)));
}

export function check(p) {
  const file = fileOf(p);
  const run = readRun(file);
  const errs = [];
  for (const k of ['rom', 'prgChrMd5', 'movie', 'movieSha1', 'capture', 'captureFrames']) if (run[k] === undefined) errs.push(`no ${k}`);
  const cap = resolve(dirname(file), run.capture ?? 'movie_capture.play.txt');
  if (!existsSync(cap)) errs.push(`the capture ${cap} is missing`);
  if (!existsSync(untilde(run.movie ?? ''))) errs.push(`the movie ${run.movie} is missing`);
  const m = run.music;
  if (m) {
    if (!m.driver?.how) errs.push('music.driver.how: say how a start is caught');
    for (const [i, s] of (m.starts ?? []).entries()) {
      const at = `music.starts[${i}]`;
      if (!Number.isInteger(s.song)) errs.push(`${at}: song is not an integer`);
      if (!['run', 'after-run', 'own-play', 'poke'].includes(s.from)) errs.push(`${at}: from is run | after-run | own-play | poke`);
      if (s.from === 'run' && !(Number.isInteger(s.frame) && s.frame >= 1 && s.frame <= run.captureFrames))
        errs.push(`${at}: frame ${s.frame} not in the capture (1..${run.captureFrames})`);
      if (s.from !== 'run' && !s.how) errs.push(`${at}: not from the run, so say how (pokes, pads, frame)`);
    }
  }
  return { file, run, errs };
}

function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d = '') => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
  const [cmd, arg] = argv;
  if (cmd === 'capture') {
    const dir = untilde(arg);
    const file = resolve(dir, 'run.json');
    const rom = inesBytes(opt('--rom'));
    const movieText = readFileSync(untilde(opt('--movie')));
    const capture = resolve(dir, 'movie_capture.play.txt');
    const run = {
      rom: tilde(untilde(opt('--rom'))),
      romSha1: sha1(rom),
      prgChrMd5: prgChrMd5(rom),
      movie: tilde(untilde(opt('--movie'))),
      movieSha1: sha1(movieText),
      movieFrames: movieText.toString().split('\n').filter((l) => l[0] === '|').length,
      capture: basename(capture),
      captureFrames: lastFrame(capture),
      captured: statSync(capture).mtime.toLocaleDateString('sv-SE'), // the capture's own day
      fceux: { args: opt('--args'), genie: opt('--genie'), ram: opt('--ram') },
    };
    // A /game or /game-v2 folder names its TAS in game.json.
    const gameJson = resolve(dir, '..', 'game.json');
    if (existsSync(gameJson)) {
      const t = JSON.parse(readFileSync(gameJson, 'utf8')).tas;
      if (t?.id || t?.author) run.tas = { id: t.id ?? '', author: t.author ?? '', url: t.url ?? '' };
    }
    if (existsSync(file)) {
      const old = JSON.parse(readFileSync(file, 'utf8'));
      if (old.tas && !run.tas) run.tas = old.tas;
      const same = old.romSha1 === run.romSha1 && old.movieSha1 === run.movieSha1 && JSON.stringify(old.fceux) === JSON.stringify(run.fceux);
      if (old.music && same) run.music = old.music;
      else if (old.music) {
        renameSync(file, file + '.old');
        console.log(`run.json: another ROM, movie or FCEUX options — its music dropped (kept in run.json.old)`);
      }
    }
    write(file, run);
    console.log(`run.json: ${tilde(file)} (${run.captureFrames} frames${run.music ? `, ${run.music.starts?.length ?? 0} song starts kept` : ''})`);
  } else if (cmd === 'set') {
    const file = fileOf(arg);
    const run = readRun(file);
    const id = opt('--tas', run.tas?.id ?? '');
    run.tas = { id, author: opt('--author', run.tas?.author ?? ''), url: id ? `https://tasvideos.org/${id.replace(/^#/, '')}` : '' };
    write(file, run);
    console.log(`${tilde(file)}: tas ${JSON.stringify(run.tas)}`);
  } else if (cmd === 'find') {
    const runs = findRuns(arg);
    if (!runs.length) console.log(`no run.json for ${arg}`);
    for (const { f, run } of runs)
      console.log(`${tilde(dirname(f))}  captured ${run.captured}, ${run.captureFrames} frames, ${basename(run.movie)}${run.tas?.id ? ` (${run.tas.id})` : ''}, music: ${run.music ? `${run.music.starts?.length ?? 0} starts` : 'none'}`);
  } else if (cmd === 'check') {
    const { file, errs } = check(arg);
    if (errs.length) {
      console.log(`${tilde(file)}:\n  ${errs.join('\n  ')}`);
      process.exit(1);
    }
    console.log(`${tilde(file)}: ok`);
  } else if (cmd === 'show') {
    const run = readRun(arg);
    const { music, ...rest } = run;
    for (const [k, v] of Object.entries(rest)) console.log(`${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`);
    if (music) {
      console.log(`music by ${music.by ?? '?'}: driver ${JSON.stringify(music.driver)}`);
      for (const s of music.starts ?? [])
        console.log(`  ${s.from === 'run' ? `f ${s.frame}` : s.from}  song ${s.song}  track ${s.track ?? '?'} ${s.name ?? ''} — ${s.screen ?? ''}${s.how ? ` (${s.how})` : ''}`);
    }
  } else {
    console.error(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
