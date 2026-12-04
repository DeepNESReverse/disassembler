/**
 * The command line of the kit's experiments (not an experiment itself): positional arguments,
 * `--name value` options and `--flag`s, hex cell lists, the game.json facts the experiments default
 * to (the level cell), and the FCEUX capture's path with a clear message when it is missing.
 */
import { existsSync } from 'node:fs';
import { game, inGame } from '../game.ts';

const argv = process.argv.slice(2);
/** Options that take no value. */
const FLAGS = new Set(['--all', '--find', '--nmi', '--illegal']);

/** The arguments that are neither an option nor an option's value. */
export function positional(): string[] {
  const out: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      if (!FLAGS.has(argv[i]) && !argv[i].includes('=')) i++;
      continue;
    }
    out.push(argv[i]);
  }
  return out;
}

/** `--name value` or `--name=value`. */
export function opt(name: string): string | undefined {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === `--${name}`) return argv[i + 1];
    if (argv[i].startsWith(`--${name}=`)) return argv[i].slice(name.length + 3);
  }
  return undefined;
}

export function flag(name: string): boolean {
  return argv.includes(`--${name}`);
}

/** "43,44" or "$0043 $0044" → numbers (hex). */
export function hexList(s: string | undefined): number[] {
  return (s ?? '').split(/[\s,]+/).filter(Boolean).map((h) => parseInt(h.replace(/^\$/, ''), 16));
}

export function hex(v: number, n = 2): string {
  return v.toString(16).padStart(n, '0');
}

/** game.json `maps.levelCell` ("0d") as a number, or undefined. */
export function levelCell(): number | undefined {
  const c = game().maps?.levelCell;
  return typeof c === 'string' && c ? parseInt(c.replace(/^\$/, ''), 16) : undefined;
}

/** The capture file: `--capture`, else `CAPTURE`, else the default given; exits with a message if missing. */
export function capturePath(fallback = 'fceux/movie_capture.play.txt', what = 'the FCEUX capture'): string {
  const p = inGame(opt('capture') ?? process.env.CAPTURE ?? fallback);
  if (!existsSync(p)) {
    console.error(`no ${what} at ${p}: make it with the game skill's fceux/capture.sh (CAPTURE_TIMING=1 for fceux/timing/, CAPTURE_TRACE=<from>:<to> for fceux/trace/), or pass --capture <file>`);
    process.exit(2);
  }
  return p;
}

/** Exits with the usage line when a required argument is missing. */
export function need(ok: unknown, usage: string): void {
  if (ok) return;
  console.error(`usage: node --experimental-strip-types --no-warnings libs/kit/src/experiments/${usage}`);
  process.exit(1);
}
