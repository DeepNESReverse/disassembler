"""
Prototype: a take packed the way a cartridge keeps its data, and unpacked back, checked frame by
frame against the original state.

    python3 proto.py terminator-2-judgment-day.bin

The state a frame is drawn from (T2's take-pack.ts): 0-95 header, scroll, CHR bank runs, map place;
96-351 sprite memory; 352-383 palette; 384-4479 four nametables. Lossless up to sprites hidden below
the field (y + 1 >= FIELD), which the page never draws: they are written as y=255, 0, 0, 0 and the
visible ones, in their order, packed to the front — the page draws the same pixels (order decides
which 8 sprites a line keeps, and that order is kept).

Streams, each compressed apart (gzip: what the browser unpacks itself; brotli for comparison):
  misc     bytes 0-95 and the palette: per frame the changed ones, (gap, xor) pairs
  nt       nametables 0-1 only (2-3 copy them: vertical mirroring, checked): changed bytes as
           (gap, xor) pairs, gaps as runs since the game writes rows and columns
  sprites  the visible list against the last frame's:
             op 0 KEEP n     the next n sprites are the last frame's, continuing from where we are
             op 1 FROM j     jump: the next sprite is the last frame's sprite j
             op 2 MOVE j d   the last frame's sprite j moved by d (a small dx, dy pair, from a
                             per-frame table: an object's sprites move together)
             op 3 NEW        4 bytes, xor against the last frame's sprite at the same place
  audio    as before: count, (register, value) pairs
"""

import gzip
import subprocess
import sys

sys.path.insert(0, '.')
from parse import parse

FIELD = 220
OAM, PAL, NT = 96, 352, 384


def canonical_oam(state):
    sprites = [bytes(state[OAM + 4 * i:OAM + 4 * i + 4]) for i in range(64)]
    visible = [s for s in sprites if s[0] + 1 < FIELD]
    return visible


def canonical(state):
    out = bytearray(state)
    visible = canonical_oam(state)
    oam = b''.join(visible) + bytes([255, 0, 0, 0]) * (64 - len(visible))
    out[OAM:OAM + 256] = oam
    return bytes(out)


def i16(lo, hi):
    v = lo | hi << 8
    return v - 65536 if v >= 32768 else v


def cell_key(state, addr):
    """A nametable tile's place in the area's world (8-px cells), from the frame's map place and scroll."""
    n = (addr - NT) >> 10
    o = (addr - NT) & 1023
    row, col = o >> 5, o & 31
    mx, my = i16(state[2], state[3]), i16(state[4], state[5])
    sx, sy = state[8] | state[9] << 8, state[10] | state[11] << 8
    dx = (n * 256 + col * 8 - sx) % 512
    if dx >= 384:
        dx -= 512
    dy = (row * 8 - sy % 240) % 240
    if dy >= 232:
        dy -= 240
    return (state[0], (mx + dx) >> 3, (my + dy) >> 3)


def block_of(key):
    a, tx, ty = key
    return (a, tx >> 1, ty >> 1), (tx & 1) | (ty & 1) << 1


def first_seen(mem, frames):
    """Every world cell's first tile, and so every 2x2 block's — what the packer predicts from."""
    state = bytearray(mem)
    world = {}
    for w, _a in frames:
        for addr, v in w:
            state[addr] = v
        for addr, v in w:
            if NT <= addr < NT + 2048 and (addr - NT) & 1023 < 960:
                world.setdefault(cell_key(state, addr), v)
    blocks = {}
    for key, v in world.items():
        b, i = block_of(key)
        blocks.setdefault(b, [-1, -1, -1, -1])[i] = v
    return {b: tuple(t) for b, t in blocks.items()}


def order_code(order):
    """Owners in order, two bits each, runs of one owner as (owner, count)."""
    out = bytearray()
    i = 0
    while i < len(order):
        n = 1
        while i + n < len(order) and order[i + n] == order[i] and n < 63:
            n += 1
        out.append(order[i] | n)
        i += n
    return out


def zig(n):
    return n * 2 if n >= 0 else -n * 2 - 1


def unzig(n):
    return n >> 1 if not n & 1 else -(n >> 1) - 1


class Out:
    def __init__(self):
        self.s = {k: bytearray() for k in ['misc', 'ntgap', 'ntop', 'ntblock', 'ntlit', 'ntattr', 'sop', 'sarg', 'sdelta', 'stile', 'snew', 'aop', 'aorder', 'audio']}

    def varint(self, name, n):
        while n >= 128:
            self.s[name].append(n & 127 | 128)
            n >>= 7
        self.s[name].append(n)


def encode(head, mem, frames):
    o = Out()
    blocks = first_seen(mem, frames)
    world, introduced, dict_ids = {}, set(), {}
    audio_seen = {}
    audio_hist = []
    prev = bytearray(mem)
    prev_vis = []
    for w, a in frames:
        cur = bytearray(prev)
        for addr, v in w:
            cur[addr] = v
        assert cur[NT + 2048:NT + 4096] == cur[NT:NT + 2048], 'mirroring'
        # misc: 0-95 and palette
        changed = [i for i in list(range(0, OAM)) + list(range(PAL, NT)) if cur[i] != prev[i]]
        o.varint('misc', len(changed))
        last = -1
        for i in changed:
            o.varint('misc', i - last - 1)
            o.s['misc'].append(cur[i] ^ prev[i])
            last = i
        # nametables 0-1: which bytes changed, then each tile through the world's prediction
        changed = [i for i in range(NT, NT + 2048) if cur[i] != prev[i]]
        o.varint('ntgap', len(changed))
        last = NT - 1
        for i in changed:
            o.varint('ntgap', i - last - 1)
            last = i
            if (i - NT) & 1023 >= 960:
                o.s['ntattr'].append(cur[i] ^ prev[i])
                continue
            key = cell_key(cur, i)
            if world.get(key) == cur[i]:
                o.s['ntop'].append(0)
                continue
            b, k = block_of(key)
            content = blocks.get(b)
            if b not in introduced and content and content[k] == cur[i]:
                introduced.add(b)
                if content not in dict_ids:
                    dict_ids[content] = len(dict_ids)
                    o.s['ntop'].append(1)
                    for t in content:
                        o.s['ntblock'].append(t & 255)
                    o.s['ntblock'] += bytes(1 << j for j in range(4) if content[j] < 0)[:0]
                    o.s['ntblock'].append(sum(1 << j for j in range(4) if content[j] < 0))
                else:
                    o.s['ntop'].append(2)
                    o.varint('ntblock', dict_ids[content])
                for j in range(4):
                    if content[j] >= 0:
                        world[(b[0], b[1] * 2 + (j & 1), b[2] * 2 + (j >> 1))] = content[j]
                continue
            o.s['ntop'].append(3)
            o.s['ntlit'].append(cur[i])
            world[key] = cur[i]
        # sprites
        vis = canonical_oam(cur)
        encode_sprites(o, prev_vis, vis)
        prev_vis = vis
        # audio, by owner (music $40, effects $80, else 0): each owner's frame as an earlier one's
        # of the same owner, or literally; the order between owners kept as a mask of whose came
        f = len(audio_hist)
        audio_hist.append(None)
        parts = {}
        order = []
        for r, v in a:
            owner = r & 0xC0
            parts.setdefault(owner, bytearray()).extend((r, v))
            order.append(owner)
        o.varint('aorder', len(order))
        o.s['aorder'] += bytes(order_code(order))
        for owner in (0x00, 0x40, 0x80):
            k = bytes(parts.get(owner, b''))
            if not k:
                continue
            seen = audio_seen.setdefault(owner, {})
            src = seen.get(k)
            if src is not None:
                o.s['aop'].append(1)
                o.varint('aop', f - src)
            else:
                o.s['aop'].append(0)
                o.varint('audio', len(k) // 2)
                o.s['audio'] += k
            seen[k] = f
        prev = cur
    return o


def encode_sprites(o, prev, cur):
    o.varint('sop', len(cur))
    where = {}
    for j, s in enumerate(prev):
        where.setdefault(s, []).append(j)
    # moves: last frame's sprite with the same tile and attributes, by (dx, dy)
    by_look = {}
    for j, s in enumerate(prev):
        by_look.setdefault((s[1], s[2]), []).append(j)
    used = set()
    at = 0  # where KEEP continues from in the last frame's list
    i = 0
    while i < len(cur):
        s = cur[i]
        # KEEP: a run of the last frame's sprites from `at`
        run = 0
        while i + run < len(cur) and at + run < len(prev) and cur[i + run] == prev[at + run]:
            run += 1
        if run:
            o.s['sop'].append(0)
            o.varint('sarg', run)
            used.update(range(at, at + run))
            at += run
            i += run
            continue
        # MOVERUN: from `at` or from the sprite this one moved from, a run sharing one delta
        starts = [at] if at < len(prev) else []
        for j in by_look.get((s[1], s[2]), []):
            if j not in used and j not in starts:
                starts.append(j)
        bestrun = None
        for j0 in starts:
            p = prev[j0]
            if (p[1], p[2]) != (s[1], s[2]):
                continue
            dy = (s[0] - p[0]) & 255
            dx = (s[3] - p[3]) & 255
            if (dx, dy) == (0, 0):
                continue
            n = 0
            while (i + n < len(cur) and j0 + n < len(prev) and (j0 + n) not in used
                   and cur[i + n][1:3] == prev[j0 + n][1:3]
                   and (cur[i + n][0] - prev[j0 + n][0]) & 255 == dy
                   and (cur[i + n][3] - prev[j0 + n][3]) & 255 == dx):
                n += 1
            if n >= 2 and (bestrun is None or n > bestrun[0]):
                bestrun = (n, j0, dx, dy)
        if bestrun:
            n, j0, dx, dy = bestrun
            o.s['sop'].append(6)
            o.varint('sarg', n)
            o.varint('sarg', zig(j0 - at))
            o.s['sdelta'] += bytes([dx, dy])
            used.update(range(j0, j0 + n))
            at = j0 + n
            i += n
            continue
        js = [j for j in where.get(s, []) if j not in used]
        if js:
            j = js[0]
            o.s['sop'].append(1)
            o.varint('sarg', zig(j - at))
            used.add(j)
            at = j + 1
            i += 1
            continue
        cand = [j for j in by_look.get((s[1], s[2]), []) if j not in used]
        best = None
        for j in cand:
            dy = (s[0] - prev[j][0] + 128) & 255
            dx = (s[3] - prev[j][3] + 128) & 255
            if abs(dx - 128) <= 16 and abs(dy - 128) <= 16:
                cost = abs(dx - 128) + abs(dy - 128) + (0 if j == at else 1)
                if best is None or cost < best[0]:
                    best = (cost, j, dx, dy)
        if best:
            _, j, dx, dy = best
            o.s['sop'].append(2)
            o.varint('sarg', zig(j - at))
            o.s['sdelta'] += bytes([dx, dy])
            used.add(j)
            at = j + 1
            i += 1
            continue
        near = None
        for j, p in enumerate(prev):
            if j in used:
                continue
            dy = (s[0] - p[0] + 128) & 255
            dx = (s[3] - p[3] + 128) & 255
            if abs(dx - 128) <= 8 and abs(dy - 128) <= 8:
                cost = abs(dx - 128) + abs(dy - 128) + (0 if j == at else 1) + (0 if p[2] == s[2] else 4)
                if near is None or cost < near[0]:
                    near = (cost, j, dx, dy)
        if near:
            _, j, dx, dy = near
            same_attr = prev[j][2] == s[2]
            o.s['sop'].append(4 if same_attr else 5)
            o.varint('sarg', zig(j - at))
            o.s['sdelta'] += bytes([dx, dy])
            o.s['stile'].append(s[1] ^ prev[j][1])
            if not same_attr:
                o.s['stile'].append(s[2] ^ prev[j][2])
            used.add(j)
            at = j + 1
            i += 1
            continue
        o.s['sop'].append(3)
        ref = cur[i - 1] if i else bytes(4)
        o.s['snew'] += bytes([(s[0] - ref[0]) & 255, (s[1] - ref[1]) & 255, s[2] ^ ref[2], (s[3] - ref[3]) & 255])
        i += 1


class In:
    def __init__(self, streams):
        self.s = streams
        self.p = {k: 0 for k in streams}

    def byte(self, name):
        v = self.s[name][self.p[name]]
        self.p[name] += 1
        return v

    def varint(self, name):
        n = shift = 0
        while True:
            b = self.byte(name)
            n |= (b & 127) << shift
            shift += 7
            if b < 128:
                return n


def decode(mem, count, streams):
    i_ = In(streams)
    state = bytearray(mem)
    state = bytearray(canonical(state))
    prev_vis = []
    out = []
    world, dictionary, audio_hist, audio_parts = {}, [], [], {}
    for _ in range(count):
        n = i_.varint('misc')
        at = -1
        regions = list(range(0, OAM)) + list(range(PAL, NT))
        for _k in range(n):
            at += i_.varint('misc') + 1
            state[regions[at] if False else at] ^= i_.byte('misc')
        n = i_.varint('ntgap')
        at = NT - 1
        gaps = []
        for _k in range(n):
            at += i_.varint('ntgap') + 1
            gaps.append(at)
        for at in gaps:
            if (at - NT) & 1023 >= 960:
                state[at] ^= i_.byte('ntattr')
                continue
            key = cell_key(state, at)
            op = i_.byte('ntop')
            if op == 0:
                state[at] = world[key]
            elif op in (1, 2):
                b, k = block_of(key)
                if op == 1:
                    tiles = [i_.byte('ntblock') for _j in range(4)]
                    holes = i_.byte('ntblock')
                    content = tuple(-1 if holes >> j & 1 else tiles[j] for j in range(4))
                    dictionary.append(content)
                else:
                    content = dictionary[i_.varint('ntblock')]
                for j in range(4):
                    if content[j] >= 0:
                        world[(b[0], b[1] * 2 + (j & 1), b[2] * 2 + (j >> 1))] = content[j]
                state[at] = world[key]
            else:
                state[at] = i_.byte('ntlit')
                world[key] = state[at]
        state[NT + 2048:NT + 4096] = state[NT:NT + 2048]
        vis = decode_sprites(i_, prev_vis)
        state[OAM:OAM + 256] = b''.join(vis) + bytes([255, 0, 0, 0]) * (64 - len(vis))
        prev_vis = vis
        f = len(audio_hist)
        n = i_.varint('aorder')
        order = []
        while len(order) < n:
            c = i_.byte('aorder')
            order += [c & 0xC0] * (c & 63)
        parts = {}
        for owner in (0x00, 0x40, 0x80):
            if owner not in order:
                continue
            if i_.byte('aop'):
                k = audio_parts[owner][f - i_.varint('aop')]
            else:
                m_ = i_.varint('audio')
                k = bytes(i_.byte('audio') for _k in range(2 * m_))
            parts[owner] = k
        for owner in (0x00, 0x40, 0x80):
            audio_parts.setdefault(owner, {})[f] = parts.get(owner, b'')
        at_ = {o_: 0 for o_ in parts}
        audio = []
        for owner in order:
            k = parts[owner]
            audio.append((k[at_[owner]], k[at_[owner] + 1]))
            at_[owner] += 2
        audio_hist.append(audio)
        out.append((bytes(state), audio))
    return out


def decode_sprites(i_, prev):
    n = i_.varint('sop')
    cur = []
    at = 0
    while len(cur) < n:
        op = i_.byte('sop')
        if op == 0:
            run = i_.varint('sarg')
            cur += prev[at:at + run]
            at += run
        elif op == 1:
            j = at + unzig(i_.varint('sarg'))
            cur.append(prev[j])
            at = j + 1
        elif op == 2:
            j = at + unzig(i_.varint('sarg'))
            dx, dy = i_.byte('sdelta'), i_.byte('sdelta')
            p = prev[j]
            cur.append(bytes([(p[0] + dy - 128) & 255, p[1], p[2], (p[3] + dx - 128) & 255]))
            at = j + 1
        elif op == 6:
            run = i_.varint('sarg')
            j0 = at + unzig(i_.varint('sarg'))
            dx, dy = i_.byte('sdelta'), i_.byte('sdelta')
            for p in prev[j0:j0 + run]:
                cur.append(bytes([(p[0] + dy) & 255, p[1], p[2], (p[3] + dx) & 255]))
            at = j0 + run
        elif op in (4, 5):
            j = at + unzig(i_.varint('sarg'))
            dx, dy = i_.byte('sdelta'), i_.byte('sdelta')
            p = prev[j]
            tile = p[1] ^ i_.byte('stile')
            attr = p[2] if op == 4 else p[2] ^ i_.byte('stile')
            cur.append(bytes([(p[0] + dy - 128) & 255, tile, attr, (p[3] + dx - 128) & 255]))
            at = j + 1
        else:
            ref = cur[-1] if cur else bytes(4)
            d = [i_.byte('snew') for _k in range(4)]
            cur.append(bytes([(ref[0] + d[0]) & 255, (ref[1] + d[1]) & 255, ref[2] ^ d[2], (ref[3] + d[3]) & 255]))
    return cur


def br(d):
    return len(subprocess.run(['brotli', '-c', '-q', '11', '-w', '24', '-'], input=bytes(d), capture_output=True).stdout)


def main(path):
    head, mem, frames = parse(path)
    o = encode(head, mem, frames)
    # the check: every frame, the unpacked state against the original's canonical form
    got = decode(mem, len(frames), {k: bytes(v) for k, v in o.s.items()})
    state = bytearray(mem)
    bad = 0
    for f, ((w, a), (g, ga)) in enumerate(zip(frames, got)):
        for addr, v in w:
            state[addr] = v
        if g != canonical(state) or ga != a:
            bad += 1
            if bad <= 3:
                diff = [i for i in range(len(g)) if g[i] != canonical(state)[i]][:8]
                print('frame', f, 'differs at', diff, 'audio ok' if ga == a else 'audio differs')
    print(f'{len(frames)} frames, {bad} differ')
    raw = open(path, 'rb').read()
    print(f'original: gzip {len(gzip.compress(raw, 9)) // 1024} KB')
    tg = tb = 0
    for k, v in o.s.items():
        g, b = len(gzip.compress(bytes(v), 9)), br(v)
        tg += g
        tb += b
        print(f'  {k:7s} raw {len(v) // 1024:6d} KB  gzip {g // 1024:5d} KB  brotli {b // 1024:5d} KB')
    print(f'packed: gzip {tg // 1024} KB, brotli {tb // 1024} KB')


main(sys.argv[1])
