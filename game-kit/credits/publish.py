"""publish.py <game> <preview page n> <blurb.json> [--ticker] [--pages 3,4]: a game's credits as a Credits chapter on the LOCAL xrom.

<blurb.json> is {"en": "...", "ru": "...", "es": "..."}, the chapter's card text.
--ticker: the credits are a one-line ticker under one picture (Alien 3): the site gets one page, the preview page's
frame, with every distinct line of the ticker in order, and a note saying so — not 29 near-identical frames.

Copies ~/disassembler/<game>/credits/{credits.json,page-*.png} to ~/xrom/public/credits/<game>/, adds the chapter
after the game's last chapter in src/content/games.ts and its blurbs to src/content/i18n/{ru,es}.json — in the
working tree AND, separately, in the index on top of HEAD, so other sessions' uncommitted edits to those files stay
out of the commit. Then commits only these files. Never pushes.

The game must be in xrom's HEAD (a published game); else nothing is done.
"""
import collections, json, os, re, shutil, subprocess, sys

XROM = os.path.expanduser('~/xrom')
game, preview, blurbs = sys.argv[1], int(sys.argv[2]), json.load(open(sys.argv[3]))
src = os.path.expanduser(f'~/disassembler/{game}/credits')
data = json.load(open(f'{src}/credits.json'))
# A game with no credits on the screen goes only with text hidden in the cartridge (preview 0: no card picture).
assert data['pages'] or data.get('hidden'), 'no pages and nothing hidden: nothing to publish'


def git(*a, input=None):
    return subprocess.run(['git', '-C', XROM, *a], input=input, capture_output=True, text=True, check=True).stdout


def stage(path, text):
    h = git('hash-object', '-w', '--stdin', input=text).strip()
    git('update-index', '--add', '--cacheinfo', f'100644,{h},{path}')


def with_chapter(ts: str) -> str:
    m = re.search(r"\n  \{\n    slug: '" + re.escape(game) + r"',.*?\n    chapters: \[\n(.*?)\n    \],\n", ts, re.S)
    if not m:
        raise SystemExit(f'{game}: not in games.ts')
    if f"credits: 'credits/{game}/credits.json'" in m.group(1):
        return ts
    entry = (
        "      {\n        slug: 'credits',\n        title: 'Credits',\n        blurb:\n          "
        + "'" + blurbs['en'].replace('\\', '\\\\').replace("'", '’') + "',\n"
        + "        status: 'live',\n"
        + f"        credits: 'credits/{game}/credits.json',\n"
        + (f"        preview: 'credits/{game}/{data['pages'][preview - 1]['png']}',\n" if preview else '')
        + "      },"
    )
    end = m.end(1)
    return ts[:end] + '\n' + entry + ts[end:]


def with_words(raw: str, locale: str) -> str:
    d = json.loads(raw, object_pairs_hook=collections.OrderedDict)
    if json.dumps(d, ensure_ascii=False, indent=2) + '\n' != raw:
        raise SystemExit(f'{locale}.json is not in the json.dumps layout; edit by hand')
    g = d.setdefault(game, collections.OrderedDict())
    g.setdefault('chapters', collections.OrderedDict())['credits'] = blurbs[locale]
    return json.dumps(d, ensure_ascii=False, indent=2) + '\n'


head = git('show', 'HEAD:src/content/games.ts')
if f"slug: '{game}'," not in head:
    raise SystemExit(f'{game}: not in xrom HEAD — not published, skipped')

dst = f'{XROM}/public/credits/{game}'
os.makedirs(dst, exist_ok=True)
# --pages 3,4: only these pages go to the site (The Terminator's licence and legal screens are not credits).
if '--pages' in sys.argv:
    keep = [int(n) for n in sys.argv[sys.argv.index('--pages') + 1].split(',')]
    preview_png = data['pages'][preview - 1]['png']
    data = dict(data, pages=[data['pages'][n - 1] for n in keep])
    preview = [p['png'] for p in data['pages']].index(preview_png) + 1
if '--ticker' in sys.argv:
    lines = []
    for p in data['pages']:
        for l in p['lines']:
            if l not in lines:
                lines.append(l)
    page = dict(data['pages'][preview - 1], lines=lines)
    data = dict(data, pages=[page], note='The credits run as a one-line ticker under this picture; here is its text whole.')
    preview = 1
for p in data['pages']:
    shutil.copy(f'{src}/{p["png"]}', dst)
for p in data['pages']:
    p['png'] = os.path.basename(p['png'])
json.dump(data, open(f'{dst}/credits.json', 'w'), ensure_ascii=False, indent=2)
open(f'{dst}/credits.json', 'a').write('\n')

ts = 'src/content/games.ts'
# Read whole first, then write: `open(p, 'w').write(f(open(p).read()))` empties the file before reading it
# (that wiped xrom's games.ts once, 2026-12-09; it came back from .next's source maps).
updated = with_chapter(open(f'{XROM}/{ts}').read())
open(f'{XROM}/{ts}', 'w').write(updated)
stage(ts, with_chapter(head))
for loc in ('ru', 'es'):
    p = f'src/content/i18n/{loc}.json'
    updated = with_words(open(f'{XROM}/{p}').read(), loc)
    open(f'{XROM}/{p}', 'w').write(updated)
    stage(p, with_words(git('show', f'HEAD:{p}'), loc))
git('add', f'public/credits/{game}')
print(git('diff', '--cached', '--stat'))
