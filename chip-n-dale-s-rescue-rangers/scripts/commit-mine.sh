#!/bin/bash
# Commit only this game's folder (and its two .gitmodules entries and README row) on top of HEAD,
# through a private index: other sessions' staged and unstaged files in ~/disassembler stay as they are.
#   scripts/commit-mine.sh "message"
set -euo pipefail
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
G=chip-n-dale-s-rescue-rangers
msg=$1
idx=$(mktemp -t cnd-index)
export GIT_INDEX_FILE=$idx
git read-tree HEAD
# .gitmodules: HEAD's, plus this game's two entries if HEAD lacks them.
gm=$(mktemp -t cnd-gm)
git show HEAD:.gitmodules > "$gm"
if ! grep -q "\"$G/libs/nes\"" "$gm"; then
  for s in nes maps-run; do
    url=https://github.com/DeepNESReverse/xrom-$s
    printf '[submodule "%s/libs/%s"]\n\tpath = %s/libs/%s\n\turl = %s\n' $G $s $G $s $url >> "$gm"
  done
fi
git update-index --add --cacheinfo 100644,$(git hash-object -w "$gm"),.gitmodules
# README: HEAD's, plus this game's row if HEAD lacks it.
rd=$(mktemp -t cnd-rd)
git show HEAD:README.md > "$rd"
row=$(grep "\`$G/\`" README.md)
if grep -q "\`$G/\`" "$rd"; then
  python3 - "$rd" "$row" "$G" <<'Q'
import sys
p, row, g = sys.argv[1:4]
lines = open(p).read().split('\n')
lines = [row if f'`{g}/`' in l else l for l in lines]
open(p, 'w').write('\n'.join(lines))
Q
else
  python3 - "$rd" "$row" <<'P'
import sys
p, row = sys.argv[1], sys.argv[2]
lines = open(p).read().split('\n')
last = max(i for i, l in enumerate(lines) if l.startswith('| [`'))
lines.insert(last + 1, row)
open(p, 'w').write('\n'.join(lines))
P
fi
git update-index --add --cacheinfo 100644,$(git hash-object -w "$rd"),README.md
for s in nes maps-run; do
  git update-index --add --cacheinfo 160000,$(git -C $G/libs/$s rev-parse HEAD),$G/libs/$s
done
# ONLY="a b …": just these paths of the folder (another session's changes in it left out).
if [ -n "${ONLY:-}" ]; then
  for f in $ONLY; do git add --all -- "$G/$f"; done
else
  git add --all -- $G ':!'$G/libs
fi
tree=$(git write-tree)
old=$(git rev-parse HEAD)
commit=$(git commit-tree "$tree" -p HEAD -m "$msg")
git update-ref -m "commit (cnd): $msg" HEAD "$commit" "$(git rev-parse HEAD)"
rm -f "$idx" "$gm" "$rd"
unset GIT_INDEX_FILE
# The shared index: this folder's entries back to the new HEAD (other paths untouched).
git reset -q -- $G
# README.md / .gitmodules: where the shared index still held the old HEAD's blob, move it to the new one.
for f in README.md .gitmodules; do
  if [ "$(git ls-files -s -- $f | cut -d' ' -f2)" = "$(git rev-parse $old:$f)" ]; then git reset -q -- $f; fi
done
git log --oneline -1
