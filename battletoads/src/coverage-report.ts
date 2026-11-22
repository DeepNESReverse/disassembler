/**
 * out/coverage/REPORT.md from out/coverage/*.json (src/coverage.ts) and the names
 * (out/coverage/names.json, put into the listing by src/apply-names.py): the numbers, the names
 * table, the code that never ran by function. STATUS §5 is the reading of it.
 *   node --experimental-strip-types --no-warnings src/coverage-report.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';

const j = (f: string) => JSON.parse(readFileSync(`out/coverage/${f}`, 'utf8'));
const s = j('summary.json');
const names = j('names.json') as { old: string; at: string; new: string; ru: string; confidence: string; evidence: string }[];
const never = j('never-ran.json') as { functions: { name: string; instructions: number }[]; blocks: { at: string; to: string; instructions: number; in: string; labels: string[] }[] };
const asData = j('ran-as-data.json') as { at: string; to: string; instructions: number; listing: string; near: string }[];
const esc = (t: string) => t.replace(/\|/g, '\\|');
const out: string[] = [];
out.push('# Battletoads: the code the warpless TAS runs, against the listing', '');
out.push(`${s.frames} frames (the movie and 6 000 after it, the ending). The listing's instructions: ${s.listingInstructions}; ran: ${s.ran} (${s.percent} %). Functions: ${s.functions}, ${s.functionsRan} ran, ${s.functionsNeverRan} never. Run from RAM: ${s.ranFromRam} instructions. See STATUS §5.`, '');
out.push('| Bank | instructions | ran | % |', '| --- | --- | --- | --- |');
for (const b of s.banks) out.push(`| ${b.bank} | ${b.code} | ${b.ran} | ${b.percent} |`);
out.push('', '## Ran where the listing has data', '');
for (const d of asData) out.push(`- ${d.at}-${d.to.slice(6)}: ${d.instructions} instructions, ${d.listing} (${d.near}) — zero-page instructions with absolute addressing kept as \`.BYTE\`, spelled out in the listing's comments`);
out.push('', `## The ${names.length} functions named from the run`, '', '| at | was | now | confidence | comment (ru) | evidence |', '| --- | --- | --- | --- | --- | --- |');
for (const n of [...names].sort((a, b) => (a.at < b.at ? -1 : 1))) out.push(`| ${n.at} | \`${n.old}\` | \`${n.new}\` | ${n.confidence} | ${esc(n.ru)} | ${esc(n.evidence)} |`);
out.push('', `## Never ran: ${never.functions.length} whole functions`, '');
out.push(never.functions.map((f) => `\`${f.name}\` (${f.instructions})`).join(', '));
out.push('', `## Never ran: the ${never.blocks.length} blocks, largest first (instructions, the function they are in, their labels)`, '');
for (const b of [...never.blocks].sort((a, b) => b.instructions - a.instructions)) out.push(`- ${b.at}-${b.to.slice(6)} ${b.instructions} ${b.in ? `in \`${b.in}\`` : ''} ${b.labels.slice(0, 4).join(', ')}`);
writeFileSync('out/coverage/REPORT.md', out.join('\n') + '\n');
console.log(`out/coverage/REPORT.md: ${names.length} names, ${never.blocks.length} blocks`);
