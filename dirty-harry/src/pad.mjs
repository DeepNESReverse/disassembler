#!/usr/bin/env node
/**
 * Our own pad script (no TAS of Dirty Harry exists): the steps given → fceux/own-dirty-harry.fm2.
 *
 *   node src/pad.mjs "wait 1300, start 10, wait 200, start 10, right 600, right+a 20"
 *
 * Steps: `wait N` (nothing pressed for N frames), `<buttons> N` (a, b, start, select, up, down, left,
 * right joined by `+`). The header is kept; the input lines are written anew.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = resolve(dirname(fileURLToPath(import.meta.url)), '../fceux/own-dirty-harry.fm2');
const ORDER = ['right', 'left', 'down', 'up', 'start', 'select', 'b', 'a']; // FCEUX's RLDUTSBA
const LETTERS = 'RLDUTSBA';
const script = process.argv[2] ?? '';
const header = readFileSync(file, 'utf8').split('\n').filter((l) => l && !l.startsWith('|'));
const lines = [];
for (const step of script.split(',').map((s) => s.trim()).filter(Boolean)) {
  const [verb, count] = step.split(/\s+/);
  const keys = verb === 'wait' ? [] : verb.split('+');
  for (const k of keys) if (!ORDER.includes(k)) throw new Error(`unknown button ${k}`);
  const pad = ORDER.map((k, i) => (keys.includes(k) ? LETTERS[i] : '.')).join('');
  for (let i = 0; i < Number(count); i++) lines.push(`|0|${pad}|||`);
}
writeFileSync(file, [...header, ...lines, ''].join('\n'));
console.log(`${file}: ${lines.length} frames`);
