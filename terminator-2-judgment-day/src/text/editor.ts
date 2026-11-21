/**
 * The text page (STATUS §52): every line of the game's text (src/text/texts.json) on the left, an editable copy on
 * the right; "Save" keeps the edits (src/text/edits.json) and writes them into fceux/boss-skin.lua (src/text/apply.ts)
 * — the script puts them into the game when it starts (restart it in FCEUX to see them).
 *   node --experimental-strip-types --no-warnings src/text/editor.ts [port]   → http://localhost:4341
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { romFile } from '../rom.ts';
import { EDITS, lines, loadEdits, writeLuaTexts } from './apply.ts';

const root = resolve(fileURLToPath(import.meta.url), '../../..');
process.chdir(root);
const port = Number(process.argv[2] ?? 4341);
const rom = romFile();
// (room: a line's characters — its bytes under $80, not a wait's count after an $8D)
const all = lines().map((l) => {
  const b = Array.from(rom.subarray(l.offset, l.offset + l.length));
  return { ...l, room: b.filter((v, i) => v < 0x80 && !(i > 0 && b[i - 1] === 0x8d)).length };
});

const json = (res: import('node:http').ServerResponse, v: unknown, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(v)); };
const body = (req: import('node:http').IncomingMessage) => new Promise<string>((ok) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => ok(s)); });

createServer(async (req, res) => {
  try {
    const p = new URL(req.url ?? '/', 'http://x').pathname;
    if (p === '/' || p === '/index.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(readFileSync(resolve(root, 'src/text/editor.html')));
    }
    // (scenes: src/text/scenes.ts's order — when each line first shows in the game — once it has been made)
    // (lines inside a block of src/text/blocks.json — two lines and the command between them rewritten as one — are
    // the block's: shown with its text, not editable here)
    const blocks = existsSync('src/text/blocks.json') ? (JSON.parse(readFileSync('src/text/blocks.json', 'utf8')) as Record<string, { span: number; parts: (string | number[])[] }>) : {};
    const blockOf = (o: number) => { for (const [k, b] of Object.entries(blocks)) if (o >= Number(k) && o < Number(k) + b.span) return b.parts.filter((x) => typeof x === 'string').join(' / '); return undefined; };
    if (p === '/api/texts' && req.method === 'GET') return json(res, { lines: all.map((l) => ({ ...l, block: blockOf(l.offset) })), edits: loadEdits(), scenes: existsSync('src/text/scenes.json') ? JSON.parse(readFileSync('src/text/scenes.json', 'utf8')) : null });
    if (p === '/api/texts' && req.method === 'POST') {
      const { edits } = JSON.parse(await body(req)) as { edits: Record<string, string> };
      // (kept: what differs from the game's line; the script gets those the font and the room allow)
      const keep: Record<string, string> = {};
      for (const l of all) { const t = edits[String(l.offset)]; if (t !== undefined && t !== l.text && !blockOf(l.offset)) keep[String(l.offset)] = t; }
      const { runs, faults } = writeLuaTexts(keep);
      for (const k of Object.keys(faults)) delete keep[k];
      writeFileSync(EDITS, JSON.stringify(keep, null, 1));
      return json(res, { ok: true, runs, faults, saved: Object.keys(keep).length });
    }
    res.writeHead(404); res.end();
  } catch (e) {
    json(res, { error: String(e) }, 500);
  }
}).listen(port, '127.0.0.1', () => console.log(`text page: http://localhost:${port}`));
