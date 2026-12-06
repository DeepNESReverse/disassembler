"""
What this run cost, from Claude Code's transcripts (the way Alfred Chicken's STATUS §6 measured it):
turns = model calls (assistant messages with distinct ids), context = tokens read per call (input +
cache read + cache creation), output tokens; the main session and each subagent apart.
    python3 src/experiments/cost.py <session.jsonl> [<subagents dir>]
"""
import json, sys, os, glob
from datetime import datetime


def measure(path):
    calls = {}
    times = []
    for line in open(path):
        try:
            e = json.loads(line)
        except Exception:
            continue
        if e.get('timestamp'):
            times.append(e['timestamp'])
        m = e.get('message') or {}
        if e.get('type') != 'assistant' or not m.get('usage'):
            continue
        u = m['usage']
        read = u.get('input_tokens', 0) + u.get('cache_read_input_tokens', 0) + u.get('cache_creation_input_tokens', 0)
        calls[m.get('id') or len(calls)] = (read, u.get('output_tokens', 0))
    reads = [r for r, _ in calls.values()]
    out = sum(o for _, o in calls.values())
    span = 0
    if times:
        t = sorted(datetime.fromisoformat(x.replace('Z', '+00:00')) for x in times)
        span = (t[-1] - t[0]).total_seconds() / 3600
    return len(reads), (sum(reads) / len(reads) if reads else 0), max(reads or [0]), sum(reads), out, span


main = sys.argv[1]
rows = [('main', main)]
sub = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.splitext(main)[0], 'subagents')
rows += [(os.path.basename(p), p) for p in sorted(glob.glob(os.path.join(sub, '*.jsonl')))]
tot = [0, 0, 0]
for name, p in rows:
    n, mean, peak, read, out, span = measure(p)
    tot[0] += n; tot[1] += read; tot[2] += out
    print(f'{name}: {n} turns, mean {mean/1e3:.0f}k / peak {peak/1e3:.0f}k, read {read/1e6:.1f} M, output {out/1e3:.0f}k, {span:.1f} h')
print(f'all: {tot[0]} turns, read {tot[1]/1e6:.1f} M, output {tot[2]/1e3:.0f}k')
