"""sweep.py [roms.tsv]: step 1 of the ladder on every game at once — romtext.py's relative search for the
credit words, a line per game: which words hit, at which 'A' code, and one decoded line per distinct (word, A)."""
import sys, subprocess, collections, os
here = os.path.dirname(os.path.abspath(__file__))
WORDS = 'STAFF MUSIC SOUND PROGRAM DESIGN DIRECTOR PRODUCER GRAPHIC PRESENTED THANK SPECIAL COMPOSER'.split()
for line in open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, 'roms.tsv')):
    game, rom = line.rstrip('\n').split('\t')
    out = subprocess.run([sys.executable, os.path.join(here, 'romtext.py'), rom, *WORDS], capture_output=True, text=True).stdout
    seen = collections.OrderedDict()
    for l in out.splitlines():
        word, rest = l.split(': ', 1)
        off, a, text = rest.split(None, 2)
        seen.setdefault((word, a), (off, text, []))[2].append(off)
    print(f'## {game}  ({len(out.splitlines())} hits)')
    for (word, a), (off, text, offs) in seen.items():
        print(f'  {word:9} {a}  x{len(offs):<3} {off}  {text}')
