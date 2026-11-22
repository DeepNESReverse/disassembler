"""
Puts the names found for the functions the warpless TAS ran (STATUS §5) into the workshop's
listing — the user's files, read and written in place:

  DisAssemble/Battletoads/Battletoads_with_ROM_addresses.lst   the name, and on the label's line a
                                                                Russian comment before the `; 0x…` tail
  DisAssemble/Battletoads/Battletoads (U) [!].lst, .asm          the name
  DisAssemble/Battletoads/Battletoads (U) [!].nes.*.nl           the name (FCEUX's symbols)

A name is replaced as a whole word (also `name+3`, `name-1`); no line is added or removed. The
names come from out/coverage/names.json ({old, at, new, ru, confidence, evidence}).

  python3 src/apply-names.py [names.json] [--dry]
"""
import glob
import json
import os
import re
import sys

dry = '--dry' in sys.argv
here = os.path.dirname(os.path.abspath(__file__))
names = json.load(open(next((a for a in sys.argv[1:] if a.endswith('.json')), os.path.join(here, '..', 'out', 'coverage', 'names.json'))))
lst_dir = os.path.expanduser('~/battletoads_mega_hack copy/DisAssemble/Battletoads')
main = os.path.join(lst_dir, 'Battletoads_with_ROM_addresses.lst')
others = [os.path.join(lst_dir, 'Battletoads (U) [!].lst'), os.path.join(lst_dir, 'Battletoads (U) [!].asm')]
others += sorted(glob.glob(os.path.join(lst_dir, 'Battletoads (U) [!].nes.*.nl')))

table = {n['old']: n['new'] for n in names}
word = re.compile(r'(?<![A-Za-z0-9_])(' + '|'.join(re.escape(k) for k in sorted(table, key=len, reverse=True)) + r')(?![A-Za-z0-9_])')


def rename(text):
    return word.sub(lambda m: table[m.group(1)], text)


TAIL = re.compile(r'(\s*;\s*0x[0-9A-F]{5}\s*)$')
done = {}
for path in [main] + others:
    raw = open(path, 'rb').read()
    # The listings carry broken CP866 as U+FFFD in places: read and write them as UTF-8 untouched.
    text = raw.decode('utf-8', errors='surrogateescape')
    lines = text.split('\n')
    out = []
    count = 0
    for line in lines:
        new = rename(line)
        if path == main:
            m = re.match(r'^(BANK[0-7]:[0-9A-F]{4}) ([A-Za-z_][\w]*):', line)
            if m and m.group(2) in table:
                rec = next(n for n in names if n['old'] == m.group(2))
                tail = TAIL.search(new)
                if tail and rec.get('ru'):
                    body = new[: tail.start()]
                    # The label line's `; ...` (IDA's cross-reference mark) keeps its place; the
                    # comment goes after it.
                    new = f"{body} ; {rec['ru']}{tail.group(1)}"
                done[m.group(2)] = m.group(1)
        if new != line:
            count += 1
        out.append(new)
    print(f'{os.path.basename(path)}: {count} lines changed')
    if not dry:
        open(path, 'wb').write('\n'.join(out).encode('utf-8', errors='surrogateescape'))
missing = [n['old'] for n in names if n['old'] not in done]
print(f'{len(done)} labels found on their own line in the main listing; not found: {missing}')
