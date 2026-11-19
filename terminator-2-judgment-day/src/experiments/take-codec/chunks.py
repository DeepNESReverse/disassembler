import sys, gzip, importlib.util
sys.path.insert(0, '.')
from parse import parse
spec = importlib.util.spec_from_file_location('p4', 'codec.py')
src = open('codec.py').read().replace('\nmain(sys.argv[1])\n', '\n')
p4 = {}
exec(compile(src, 'codec', 'exec'), p4)
head, mem, frames = parse('terminator-2-judgment-day.bin')
# cut where the take's level (state byte 0, the area) changes; tiny pieces join the next
state = bytearray(mem)
cuts = [0]
last = None
for f, (w, a) in enumerate(frames):
    for addr, v in w:
        state[addr] = v
    if last is not None and state[0] != last and f - cuts[-1] > 300:
        cuts.append(f)
    last = state[0]
cuts.append(len(frames))
state = bytearray(mem)
sizes = []
starts = [bytes(mem)]
for f, (w, a) in enumerate(frames):
    if f in cuts[1:-1]:
        starts.append(bytes(state))
    for addr, v in w:
        state[addr] = v
for k in range(len(cuts) - 1):
    part = frames[cuts[k]:cuts[k + 1]]
    o = p4['encode'](None, starts[k], part)
    size = sum(len(gzip.compress(bytes(v), 9)) for v in o.s.values()) + len(gzip.compress(starts[k], 9))
    sizes.append((cuts[k + 1] - cuts[k], size))
total = sum(s for _, s in sizes)
print(f'{len(sizes)} pieces, together {total // 1024} KB gzip (whole take in one: 424 KB)')
print('pieces (frames, KB):', [(n, s // 1024) for n, s in sizes])
