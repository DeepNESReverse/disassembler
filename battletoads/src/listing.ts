/**
 * The workshop's IDA listing of the cartridge (`DisAssemble/Battletoads/Battletoads_with_ROM_addresses.lst`,
 * the user's own, read in place: `BATTLETOADS_LST=` to change it), read into what the profile needs:
 * per PRG byte whether the listing has it as code (an instruction starts there or is inside one) or
 * data (.BYTE/.WORD/.DH/.DL/.PAD), the labels by PRG offset, the functions (IDA's SUBROUTINE banner
 * to its `End of function`), and each instruction's comment.
 *
 * Every line ends in `; 0x<file offset>` (the iNES header's 16 bytes included); a data line that
 * continues the one above repeats its address and offset, so a data item's extent is up to the next
 * line with another address. Bank n of the listing is the 32 KB PRG bank n (AxROM), so the PRG
 * offset of `BANKn:$XXXX` is n * $8000 + (XXXX - $8000).
 */
import { readFileSync } from 'node:fs';
import { OPCODES } from '@xromdev/cpu6502';

export const LST_PATH =
  process.env.BATTLETOADS_LST ??
  `${process.env.HOME}/battletoads_mega_hack copy/DisAssemble/Battletoads/Battletoads_with_ROM_addresses.lst`;

export const CODE = 1;
export const OPERAND = 2;
export const DATA = 3;

export interface Fn {
  name: string;
  start: number;
  /** The PRG offset past its last byte. */
  end: number;
}

export interface Instr {
  off: number;
  text: string;
  comment: string;
  /** The line number in the listing (0-based). */
  line: number;
}

export interface Listing {
  lines: string[];
  /** Per PRG byte: 0 not in the listing, CODE, OPERAND, DATA. */
  role: Uint8Array;
  labels: Map<number, string>;
  fns: Fn[];
  instrs: Map<number, Instr>;
  /** The line of each data item's start, by PRG offset. */
  dataLines: Map<number, number>;
}

const LINE = /^BANK([0-7]):([0-9A-F]{4})(.*)$/;
const TAIL = /;\s*0x([0-9A-F]{5})\s*$/;
const MNEMONIC = /^[A-Z]{3}$/;

export const prgOf = (bank: number, address: number) => bank * 0x8000 + (address - 0x8000);
export const nameOf = (off: number) =>
  `BANK${off >> 15}:${((off & 0x7fff) | 0x8000).toString(16).toUpperCase().padStart(4, '0')}`;

/** The text before the first `;` and the comment between it and the offset tail. */
export function split(rest: string): { code: string; comment: string } {
  const body = rest.replace(TAIL, '');
  const semi = body.indexOf(';');
  if (semi < 0) return { code: body.trim(), comment: '' };
  return { code: body.slice(0, semi).trim(), comment: body.slice(semi + 1).trim() };
}

export function readListing(prg: Uint8Array, path = LST_PATH): Listing {
  const lines = readFileSync(path, 'utf8').split('\n');
  const role = new Uint8Array(prg.length);
  const labels = new Map<number, string>();
  const fns: Fn[] = [];
  const instrs = new Map<number, Instr>();
  const dataLines = new Map<number, number>();
  let open: { name: string; start: number } | null = null;
  let banner = false;
  // Data items as [offset, line], to give each its extent once the next address is known.
  const data: number[] = [];
  const starts: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = LINE.exec(lines[i]);
    if (!m) continue;
    const off = prgOf(+m[1], parseInt(m[2], 16));
    const rest = m[3];
    if (rest.includes('S U B R O U T I N E')) {
      banner = true;
      continue;
    }
    const end = /; End of function (\S+)/.exec(rest);
    if (end) {
      if (open) {
        const len = OPCODES[prg[off]]?.length ?? 1;
        fns.push({ name: open.name, start: open.start, end: off + len });
      }
      open = null;
      continue;
    }
    let { code, comment } = split(rest);
    const label = /^([A-Za-z_.$?@][\w.$?@]*):\s*(.*)$/.exec(code);
    if (label) {
      labels.set(off, label[1]);
      if (banner) {
        open = { name: label[1], start: off };
        banner = false;
      }
      code = label[2];
      if (comment === '...') comment = '';
    }
    if (!code) continue;
    const word = code.split(/\s+/)[0];
    if (word.startsWith('.')) {
      if (!dataLines.has(off)) {
        dataLines.set(off, i);
        data.push(off);
      }
      starts.push(off);
    } else if (MNEMONIC.test(word)) {
      instrs.set(off, { off, text: code.replace(/\s+/g, ' '), comment: comment === '...' ? '' : comment, line: i });
      const len = OPCODES[prg[off]]?.length ?? 1;
      role[off] = CODE;
      for (let k = 1; k < len; k++) role[off + k] = OPERAND;
      starts.push(off);
    }
  }
  // A data item runs to the next start in its bank (code or data), or to the bank's end.
  const sorted = [...new Set(starts)].sort((a, b) => a - b);
  for (const d of data) {
    let j = sorted.indexOf(d) + 1;
    const next = j < sorted.length && sorted[j] >> 15 === d >> 15 ? sorted[j] : ((d >> 15) + 1) * 0x8000;
    for (let a = d; a < next; a++) if (!role[a]) role[a] = DATA;
  }
  return { lines, role, labels, fns, instrs, dataLines };
}

/** A name IDA made up from the address: sub_/loc_/locret_/byte_/word_/off_/unk_… */
export const placeholder = (name: string) => /^(sub|loc|locret|byte|word|off|unk|nullsub|j_|dword|stru)_?/.test(name) && /[0-9A-F]{4}$/.test(name);
