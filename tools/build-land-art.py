"""판(정보 카드·탭 막대·창·행동 칸)을 그 장면의 땅으로 만드는 그림(assets/media/lands/*.svg). python3 tools/build-land-art.py
ridge-*  판 윗선의 능선. 마스크로 써서 색은 판이 정한다. 390x30, 옆으로 이어진다.
grain-*  판 속의 단면 무늬. 흰색과 검은색을 옅게 얹을 뿐이라 어느 땅색 위에서나 쓴다. 390 너비, 사방으로 이어진다.
hills-*  모음 화면의 계단식 언덕 두 줄. 캐릭터 발은 줄마다 위에서 HILL 자리에 온다.
under    위 땅의 밑면. 모음 화면에서 아래 땅의 하늘에 걸린다. 마스크.  wall  가로 화면 왼쪽 기둥의 벼랑 모서리. 마스크, 위아래로 이어진다.
stadium(-wide)  편성 화면 위의 경기장.  pitch  그 앞에 펼쳐진 잔디. 관중석에서 내려다본 원근이다."""
import math, pathlib, random
W = 390
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets/media/lands'
TAU = math.tau
n = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')
line = lambda pts: 'M' + 'L'.join(f'{n(x)} {n(y)}' for x, y in pts)

class Art:
    def __init__(s, w, h, fit='none'): s.w, s.h, s.fit, s.body, s.defs = w, h, fit, [], []
    def path(s, c, d, o=1): s.body.append(f'<path fill="{c}"' + (f' fill-opacity="{n2(o)}"' if o < 1 else '') + f' d="{d}"/>')
    def poly(s, c, pts, o=1): s.path(c, line(pts) + 'z', o)
    def stroke(s, c, d, w, o=1, cap='round'): s.body.append(f'<path fill="none" stroke="{c}" stroke-opacity="{n2(o)}" stroke-width="{n(w)}" stroke-linecap="{cap}" stroke-linejoin="round" d="{d}"/>')
    def disc(s, c, x, y, r, o=1, ry=None): s.body.append(f'<ellipse fill="{c}" fill-opacity="{n2(o)}" cx="{n(x)}" cy="{n(y)}" rx="{n(r)}" ry="{n(ry or r)}"/>')
    def fade(s, *stops):   # (자리, 색, 진하기)
        k = f'g{len(s.defs)}'; s.defs.append(f'<linearGradient id="{k}" x2="0" y2="1">' + ''.join(f'<stop offset="{n2(p)}" stop-color="{c}" stop-opacity="{n2(o)}"/>' for p, c, o in stops) + '</linearGradient>'); return f'url(#{k})'
    def save(s, name):
        (OUT / f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{s.w}" height="{s.h}" viewBox="0 0 {s.w} {s.h}" preserveAspectRatio="{s.fit}">' + (f'<defs>{"".join(s.defs)}</defs>' if s.defs else '') + ''.join(s.body) + '</svg>\n')
n2 = lambda v: f'{v:.3f}'.rstrip('0').rstrip('.')
def wave(rng, *amps):   # 390 마다 되풀이되는 완만한 선
    parts = [(a, k + 1, rng.random() * TAU) for k, a in enumerate(amps)]
    return lambda x: sum(a * math.sin(TAU * k * x / W + p) for a, k, p in parts)
def curve(f, x0=0, x1=W, step=13): return [(x, f(x)) for x in [x0 + i * step for i in range(int((x1 - x0) / step) + 1)]]
def around(x, r): return [x + d for d in (-W, 0, W) if -r < x + d < W + r]   # 옆 이음매에 걸친 것은 양쪽에 그린다

# ── 땅속에 박힌 것 ──
def stone(a, r, x, y, size, k=1):
    c = [(math.cos(i / 7 * TAU + .3) * size * (.8 + r.random() * .35) * 1.2, math.sin(i / 7 * TAU + .3) * size * (.8 + r.random() * .3) * .82) for i in range(7)]
    for X in around(x, size * 2):
        p = [(X + dx, y + dy) for dx, dy in c]; m = (X - size * .2, y - size * .15)
        a.poly('#fff', p, .075 * k); a.poly('#fff', [p[4], p[5], p[6], m], .11 * k); a.poly('#000', [p[0], p[1], p[2], m], .15 * k); a.poly('#000', [p[2], p[3], m], .07 * k)
def gem(a, r, x, y, size, k=1):
    t = r.uniform(-.7, .7); rot = lambda u, v: (u * math.cos(t) - v * math.sin(t), u * math.sin(t) + v * math.cos(t))
    top, up, low, end = rot(0, -size * 1.5), size * .55, size * .9, rot(0, size * 1.35)
    L0, L1, R0, R1, M0, M1 = rot(-up, -size * .8), rot(-up, low), rot(up, -size * .8), rot(up, low), rot(-up * .2, -size * .7), rot(-up * .2, size)
    for X in around(x, size * 2):
        at = lambda *q: [(X + u, y + v) for u, v in q]
        a.poly('#fff', at(top, L0, L1, end, M1, M0), .2 * k); a.poly('#fff', at(top, M0, M1, end, R1, R0), .09 * k); a.poly('#fff', at(top, L0, M0), .16 * k)
def shell(a, r, x, y, size, k=1):
    turn = r.random() * TAU; pts = [(x + math.cos(turn + q * .32) * size * math.exp(-q * .055), y + math.sin(turn + q * .32) * size * math.exp(-q * .055)) for q in range(52)]
    a.disc('#000', x, y, size * 1.04, .1 * k); a.stroke('#fff', line(pts), size * .13, .17 * k)
    for q in range(0, 21, 2): u = turn + q * .32; R = size * math.exp(-q * .055); a.stroke('#fff', line([(x + math.cos(u) * R * .74, y + math.sin(u) * R * .74), (x + math.cos(u + .1) * R, y + math.sin(u + .1) * R)]), size * .07, .13 * k)
def bone(a, r, x, y, size, k=1):
    t = r.uniform(-.6, .6); dx, dy = math.cos(t) * size, math.sin(t) * size
    a.stroke('#fff', line([(x - dx, y - dy), (x + dx, y + dy)]), size * .3, .13 * k)
    for q in (-1, 1):
        for w in (-1, 1): a.disc('#fff', x + dx * q * 1.08 - dy * w * .22, y + dy * q * 1.08 + dx * w * .22, size * .23, .13 * k)
def root(a, r, x, y, long, k=1):
    p, u = [(x, y)], math.pi / 2 + r.uniform(-.5, .5)
    for i in range(6): u += r.uniform(-.5, .5); p.append((p[-1][0] + math.cos(u) * long / 6, p[-1][1] + abs(math.sin(u)) * long / 6))
    for i in range(6): a.stroke('#000', line(p[i:i + 2]), 5 - i * .75, .13 * k)
    for i in (2, 3, 4): s = r.choice((-1, 1)); a.stroke('#000', f'M{n(p[i][0])} {n(p[i][1])}q{n(s * 9)} 3 {n(s * 15)} {n(12)}', 1.8, .13 * k)
def crack(a, r, x, y, long, k=1):
    p, u = [(x, y)], r.uniform(.3, 2.8)
    for i in range(5): u += r.uniform(-.7, .7); p.append((p[-1][0] + math.cos(u) * long / 5, p[-1][1] + math.sin(u) * long / 5))
    a.stroke('#fff', line(p), 1.6, .13 * k); a.stroke('#000', line([(q[0] + 1.6, q[1] + 1.6) for q in p]), 1.2, .1 * k)
    a.stroke('#fff', line([p[2], (p[2][0] + long * .16, p[2][1] - long * .14)]), 1.2, .11 * k)

# ── 단면 ──
def strata(name, seed, things):   # 땅 다섯 곳은 지층 모양은 닮고 묻힌 것이 다르다
    r, a, H = random.Random(seed), Art(W, 840), 840
    rows = [(y + r.uniform(-14, 14), wave(r, 9, 5, 2.4)) for y in range(20, H, 118)]
    tones = [('#000', .1), ('#fff', .035), ('#000', .03), ('#fff', .06), ('#000', .14), ('#fff', .02), ('#000', .06)]
    for i, (y, f) in enumerate(rows):
        y2, f2 = rows[(i + 1) % len(rows)]; y2 += H if i == len(rows) - 1 else 0; c, o = tones[i % len(tones)]
        for up in (0, -H):
            if y2 + up < -20 or y + up > H + 20: continue
            top, low = [(x, y + up + v) for x, v in curve(f)], [(x, y2 + up + v) for x, v in curve(f2)]
            a.poly(c, top + low[::-1], o); a.stroke('#fff', line(top), 1.6, .13, 'butt'); a.stroke('#000', line([(x, q + 4.5) for x, q in top]), 7, .07, 'butt')
        # 글이 놓이는 가운데는 비우고 가장자리에 묻는다
        for j in range(7):
            edge = j < 5; x = (r.choice((-1, 1)) * r.uniform(150, 196) + W / 2) if edge else r.uniform(70, 320); q = r.uniform(26, 96); size = r.uniform(5, 13) if edge else r.uniform(3, 5)
            yy = (y + f(x) + q) % H
            if 20 < yy < H - 20: r.choice(things)(a, r, x, yy, size, 1 if edge else .55)
    a.save(f'grain-{name}')
def grain_water():
    r, a, H = random.Random(4), Art(W, 840), 840
    for x, w, lean, o in [(40, 34, 90, .07), (118, 18, 120, .05), (190, 52, 150, .06), (292, 26, 170, .07), (350, 14, 180, .045)]:
        for X in around(x, 260): a.poly(a.fade((0, '#fff', o * 1.7), (.45, '#fff', 0)), [(X, 0), (X + w, 0), (X + w * 2.4 + lean, H), (X + lean, H)])
    for i in range(3):   # 물결 그물
        f = wave(r, 3, 3, 2, 2); a.stroke('#fff', line([(x, 16 + i * 13 + v) for x, v in curve(f, step=6)]), 2.2 - i * .5, .16 - i * .04)
    for i in range(46): x, y, s = r.uniform(6, 384), r.uniform(60, 830), r.uniform(1.4, 5); a.disc('#fff', x, y, s, .07); a.disc('#fff', x - s * .3, y - s * .34, s * .34, .22)
    for x, y, s, d in [(52, 190, 13, 1), (84, 208, 9, 1), (336, 330, 16, -1), (302, 352, 10, -1), (346, 372, 8, -1), (40, 560, 18, 1), (350, 700, 12, -1), (318, 716, 8, -1)]:
        a.path('#000', f'M{n(x - 1.2 * s * d)} {y}Q{n(x)} {n(y - .75 * s)} {n(x + 1.3 * s * d)} {y}Q{n(x)} {n(y + .7 * s)} {n(x - 1.2 * s * d)} {y}zM{n(x - .95 * s * d)} {y}l{n(-.95 * s * d)} {n(-.55 * s)}q{n(.3 * s * d)} {n(.55 * s)} 0 {n(1.1 * s)}z', .16)
    a.save('grain-water')
def grain_turf():   # 위에서 내려다본 경기장. 한 판이 780
    r, a, H = random.Random(8), Art(W, 780), 780
    for i in range(0, 12, 2): a.path('#fff', f'M0 {i * 65}h{W}v65H0z', .05)
    for c in ('#fff', '#000'): a.stroke(c, ''.join(f'M{r.randint(2, 388)} {r.randint(4, 776)}l{n(r.uniform(-2, 2))} {n(-r.uniform(3, 6))}' for i in range(210)), 1.1, .06)
    L = lambda d, w=2.6: a.stroke('#fff', d, w, .26, 'butt')
    L('M9 0V780M381 0V780M0 0H390M0 780H390', 2.8); L('M9 390H381'); L(f'M{W / 2 - 62} 390a62 62 0 1 1 124 0a62 62 0 1 1 -124 0'); a.disc('#fff', W / 2, 390, 4, .3)
    for y, s in ((0, 1), (780, -1)): L(f'M88 {y}v{104 * s}H302v{-104 * s}'); L(f'M142 {y}v{40 * s}H248v{-40 * s}'); L(f'M152 {y + 104 * s}a52 52 0 0 {0 if s > 0 else 1} 86 0')
    a.save('grain-turf')
def grain_block():   # 경기장의 돌벽
    r, a, H = random.Random(5), Art(W, 312), 312
    for row in range(6):
        y, xs = row * 52, [0]
        while xs[-1] < W: xs.append(xs[-1] + r.uniform(66, 112))
        xs = [x * W / xs[-1] for x in xs]; off = r.uniform(0, 60)
        for x0, x1 in zip(xs, xs[1:]):
            c, o, w = r.choice((('#000', .1), ('#000', .04), ('#fff', .03), ('#fff', .055), ('#fff', .015))) + (x1 - x0,)
            chip = r.random()
            for X in around(x0 + off if x0 + off < W else x0 + off - W, w):
                a.path(c, f'M{n(X)} {y}h{n(w)}v52h{n(-w)}z', o); a.stroke('#000', f'M{n(X)} {y}v52', 2.2, .24, 'butt'); a.stroke('#fff', f'M{n(X + 1.8)} {y + 3}v46M{n(X + 2)} {y + 2}h{n(w - 4)}', 1.4, .1, 'butt')
                if chip > .6: a.poly('#000', [(X + w - 1, y + 2), (X + w - 13, y + 2), (X + w - 8, y + 7), (X + w - 1, y + 14)], .16)
                if chip < .22: a.stroke('#000', line([(X + w * .4, y + 6), (X + w * .47, y + 17), (X + w * .42, y + 26), (X + w * .5, y + 36)]), 1.7, .2)
        a.stroke('#000', f'M0 {y}H{W}', 2.4, .26, 'butt')
    a.save('grain-block')
def grain_facet():   # 호숫가 바위. 산과 같은 각진 면
    r, a, N, M, H = random.Random(12), Art(W, 420), 6, 7, 420
    at = {(i, j): (i * W / N + (r.uniform(-20, 20) if i else 0), j * H / M + r.uniform(-17, 17)) for i in range(N) for j in range(M)}
    def P(i, j): x, y = at[i % N, j % M]; return x + (W if i >= N else 0), y + (H if j >= M else 0)
    for j in range(-1, M):
        for i in range(N):
            q = lambda i, j: (lambda p: (p[0], p[1] - (H if j < 0 else 0)))(P(i, j % M if j < 0 else j)); A, B, C, D = q(i, j), q(i + 1, j), P(i + 1, j + 1), P(i, j + 1)
            for t, e in ((A, B, C), 0), ((A, C, D), 1):
                g = random.Random((i % N) * 91 + (j % M) * 17 + e); v = g.uniform(-.12, .11); a.poly('#fff' if v > 0 else '#000', t, abs(v) * (.8 if v > 0 else 1.25))
    a.save('grain-facet')
def grain_cloud():
    r, a, H = random.Random(3), Art(W, 840), 840
    for y in range(40, H, 118):
        x, w = r.uniform(20, 370), r.uniform(120, 210)
        for X in around(x, w):
            for dx, dy, q in [(-.36, 0, .2), (-.16, -.09, .29), (.12, -.13, .33), (.36, -.01, .21)]: a.disc('#fff', X + dx * w, y + dy * w, q * w * .62, .05)
            a.path('#fff', f'M{n(X - w * .5)} {n(y)}h{n(w)}v{n(w * .1)}h{n(-w)}z', .035)
    for i in range(26): x, y, s = r.uniform(8, 382), r.uniform(8, 832), r.uniform(1.5, 3.6); a.poly('#fff', [(x, y - s * 1.8), (x + s * .5, y - s * .5), (x + s * 1.8, y), (x + s * .5, y + s * .5), (x, y + s * 1.8), (x - s * .5, y + s * .5), (x - s * 1.8, y), (x - s * .5, y - s * .5)], .16)
    a.save('grain-cloud')
def grain_gear():
    r, a, H = random.Random(6), Art(W, 780), 780
    def gear(x, y, R, teeth, o):
        p = []
        for i in range(teeth):
            u = i / teeth * TAU
            for d, q in ((-.3, .84), (-.2, 1), (.2, 1), (.3, .84)): p.append((x + math.cos(u + d * TAU / teeth) * R * q, y + math.sin(u + d * TAU / teeth) * R * q))
        a.stroke('#fff', line(p) + 'z', R * .045, o); a.stroke('#fff', f'M{n(x - R * .52)} {n(y)}a{n(R * .52)} {n(R * .52)} 0 1 1 {n(R * 1.04)} 0a{n(R * .52)} {n(R * .52)} 0 1 1 {n(-R * 1.04)} 0', R * .035, o * .8)
        for i in range(6): u = i / 6 * TAU; a.stroke('#fff', line([(x + math.cos(u) * R * .2, y + math.sin(u) * R * .2), (x + math.cos(u) * R * .5, y + math.sin(u) * R * .5)]), R * .05, o * .7)
        a.disc('#000', x, y, R * .84, .05)
    for x, y, R, t in [(24, 120, 92, 16), (352, 250, 120, 20), (60, 420, 70, 12), (330, 560, 84, 14), (120, 650, 112, 18)]: gear(x, y, R, t, .085)
    for i in range(40): x, y, s = r.uniform(5, 385), r.uniform(5, 775), r.uniform(1, 2.4); a.poly('#fff', [(x, y - s * 1.7), (x + s, y), (x, y + s * 1.7), (x - s, y)], .2)
    a.save('grain-gear')

# ── 능선 ──
def ridge(name, base, draw):
    a, H = Art(W, 30), 30
    f = lambda x: H - base[0] - base[1] * math.sin(TAU * x / W + base[2]) - base[3] * math.sin(TAU * 2 * x / W + base[4])
    a.poly('#000', [(0, H), *curve(f, step=6.5), (W, H)]); draw(a, f); a.save(f'ridge-{name}')
def pines(a, f):
    for x, h in [(16, 17), (28, 22), (39, 14), (104, 12), (114, 18), (262, 15), (273, 20), (284, 12), (356, 21), (368, 15), (378, 19)]:
        y = f(x) + 2; w = h * .3
        for i in range(3): t = y - h * (.12 + i * .27); a.poly('#000', [(x - w * (1 - i * .24), t), (x, t - h * .44), (x + w * (1 - i * .24), t)])
        a.path('#000', f'M{n(x - 1.1)} {n(y - h * .2)}h2.2V{n(y + 2)}h-2.2z')
def mesas(a, f):
    for x, w, h in [(8, 58, 17), (74, 24, 9), (262, 30, 10), (300, 76, 20), (384, 40, 12)]:
        for X in around(x, w): y = f(max(0, min(W, X))) + 4; a.poly('#000', [(X - w * .5, y), (X - w * .42, y - h * .55), (X - w * .36, y - h * .55), (X - w * .31, y - h), (X + w * .28, y - h), (X + w * .32, y - h * .62), (X + w * .43, y - h * .62), (X + w * .5, y)])
def cacti(a, f):
    for x, h in [(34, 20), (92, 11), (286, 14), (350, 22)]:
        y = f(x) + 3; a.stroke('#000', f'M{x} {n(y)}V{n(y - h)}', h * .22); a.stroke('#000', f'M{x} {n(y - h * .4)}h{n(-h * .32)}v{n(-h * .3)}M{x} {n(y - h * .28)}h{n(h * .3)}v{n(-h * .34)}', h * .15)
def bergs(a, f):
    for x, w, h in [(26, 46, 21), (58, 30, 12), (110, 22, 8), (276, 26, 10), (322, 34, 15), (360, 52, 23)]:
        y = f(x) + 4; a.poly('#000', [(x - w * .5, y), (x - w * .28, y - h * .62), (x - w * .06, y - h), (x + w * .1, y - h * .74), (x + w * .26, y - h * .82), (x + w * .5, y)])
def shards(a, f):
    for x, t, h in [(14, -.3, 18), (24, 0, 27), (36, .35, 17), (98, -.2, 11), (106, .2, 15), (276, -.25, 14), (285, .1, 19), (344, -.35, 17), (356, 0, 27), (368, .3, 20), (380, .55, 12)]:
        y = f(x) + 4; w = h * .17; u, v = math.sin(t), -math.cos(t); at = lambda s, q: (x + u * h * s - v * w * q, y + v * h * s + u * w * q); a.poly('#000', [at(0, -1), at(.74, -1), at(1, -.1), at(.8, 1), at(0, 1)])
def grass(a, f):
    r = random.Random(2)
    for i in range(150): x = i * 2.6; h = r.uniform(4, 10) + 6 * max(0, math.sin(x / 390 * TAU * 3 + 1)) ** 3; d = r.uniform(-4, 4); a.path('#000', f'M{n(x - 1.4)} {n(f(x) + 3)}Q{n(x - .4 + d * .3)} {n(f(x) - h * .6)} {n(x + d)} {n(f(x) - h)}Q{n(x + 1.3 + d * .4)} {n(f(x) - h * .5)} {n(x + 1.4)} {n(f(x) + 3)}z')
def waves(a, f):
    for i in range(10): x = i * 39; a.path('#000', f'M{x} 30V21C{x + 11} 21 {x + 13} 12 {n(x + 22)} 11.5C{n(x + 17.5)} 17 {x + 26} 21.500 {x + 39} 21V30z')
def crenels(a, f):
    for i in range(10): x = i * 39 + 6; a.path('#000', f'M{x} 22V9.500q0-2 2-2h23q2 0 2 2V22z'); a.path('#000', f'M{x - 3} 13.500h33v3.500H{x - 3}z')
def tombs(a, f):
    grass(a, lambda x: f(x) + 3)
    for x, w, h, t in [(30, 15, 20, -4), (54, 12, 14, 5), (116, 11, 12, -3), (280, 12, 15, 4), (338, 16, 21, 3), (364, 12, 13, -6)]: y = f(x) + 4; a.body.append(f'<path fill="#000" transform="rotate({t} {x} {n(y)})" d="M{n(x - w / 2)} {n(y)}V{n(y - h + w / 2)}a{n(w / 2)} {n(w / 2)} 0 0 1 {w} 0V{n(y)}z"/>')
def spires(a, f):
    for x, w, h in [(20, 15, 22), (38, 11, 15), (60, 20, 10), (108, 12, 13), (276, 13, 14), (322, 20, 11), (346, 12, 17), (366, 16, 25)]: y = f(x) + 3; a.path('#000', f'M{n(x - w / 2)} {n(y)}V{n(y - h * .55)}h{n(-w * .12)}L{x} {n(y - h)}l{n(w * .62)} {n(h * .45)}h{n(-w * .12)}V{n(y)}z')
def clouds(a, f):
    for x, s in [(0, 13), (20, 17), (44, 14), (66, 11), (92, 15), (118, 12), (142, 10), (166, 12), (192, 10), (216, 13), (242, 11), (266, 15), (292, 12), (316, 18), (344, 15), (368, 11)]:
        for X in around(x, s): a.disc('#000', X, 27, s)
def pitch():   # 가로 u(-1~1) · 깊이 z(가까울수록 작다) 를 화면에 옮긴다. 옆줄은 모두 소실점(W/2, -HOR)으로 모인다
    H, HOR, FAR, NEAR = 700, 150, 5.7, 1
    a = Art(W, H); r = random.Random(3); at = lambda u, z: (W / 2 + u * W * .86 * FAR / z * .335, (H + HOR) * NEAR / z - HOR)
    row = lambda z, o=1.4: [at(-o, z), at(o, z)]
    a.path(a.fade((0, '#6fd08a', 1), (.3, '#35a066', 1), (1, '#17694c', 1)), f'M0 0h{W}v{H}H0z')
    zs = [FAR * (NEAR / FAR) ** (i / 1) for i in (0, 1)]; cuts = [FAR - (FAR - NEAR) * i / 13 for i in range(14)]
    for z0, z1 in list(zip(cuts, cuts[1:]))[::2]: a.poly('#fff', row(z0) + row(z1)[::-1], .1)
    for c, o in (('#0a4a35', .16), ('#d6ffb0', .13)):   # 풀잎: 가까울수록 길고 굵다
        for near in range(4): d = ''.join((lambda p, k: f'M{n(p[0])} {n(p[1])}l{n(r.uniform(-1, 1) * k)} {n(-k * r.uniform(1.4, 2.4))}')(at(r.uniform(-1.2, 1.2), z), 3.4 / z) for z in [NEAR + (FAR - NEAR) * (near + r.random()) / 4 for _ in range(95 - near * 12)]); a.stroke(c, d, 1.7 - near * .35, o)
    def flat(pts, w=.017):   # 바닥에 그은 줄은 굵기도 원근을 따른다
        for (u0, z0), (u1, z1) in zip(pts, pts[1:]):
            L = math.hypot(u1 - u0, (z1 - z0) * .5); nu, nz = -(z1 - z0) * .5 / L * w, (u1 - u0) / L * w * 2; a.poly('#fff', [at(u0 + nu, z0 + nz), at(u1 + nu, z1 + nz), at(u1 - nu, z1 - nz), at(u0 - nu, z0 - nz)], .5)
    Z0 = FAR - .16; mid = 2.62
    flat([(-.93, NEAR * .9), (-.93, Z0), (.93, Z0), (.93, NEAR * .9)]); flat([(-.93, mid), (.93, mid)]); flat([(-.5, Z0), (-.5, Z0 - .75), (.5, Z0 - .75), (.5, Z0)]); flat([(-.24, Z0), (-.24, Z0 - .3), (.24, Z0 - .3), (.24, Z0)])
    ring = lambda u, z, R, t0, t1: [(u + math.cos(t) * R, z + math.sin(t) * R * 2) for t in [t0 + (t1 - t0) * i / 36 for i in range(37)]]
    flat(ring(0, mid, .3, 0, TAU)); flat(ring(0, Z0 - .52, .24, math.pi + .5, TAU - .5))
    a.path(a.fade((0, '#0b3b3a', .5), (.05, '#0b3b3a', 0), (.55, '#0b3b3a', 0), (1, '#0b2f33', .42)), f'M0 0h{W}v{H}H0z')   # 관중석 그늘과 앞쪽 어둠
    a.save('pitch')
def under():
    a, r = Art(W, 44), random.Random(11); p, q, x = [(0, 0)], [(0, 0)], 0
    while x < W - 20: w = r.uniform(16, 42); h = r.uniform(9, 40) * (.6 + .4 * math.sin(x / W * TAU * 2 + 1)); p += [(x + w * .22, 5 + h * .35), (x + w * .45, h), (x + w * .6, h * .8), (x + w * .8, 4 + h * .3)]; x += w
    a.poly('#000', [*p, (W, 0)]); a.save('under')
def wall():
    a, r = Art(16, W), random.Random(12); ys = sorted(r.uniform(6, W - 6) for _ in range(17)); a.poly('#000', [(0, 0), (8, 0), *[(r.uniform(3, 15), y) for y in ys], (8, W), (0, W)]); a.save('wall')
def boulders(a, f):
    r = random.Random(9)
    for x, w, h in [(10, 60, 13), (62, 40, 8), (130, 52, 6), (240, 60, 7), (300, 50, 11), (352, 66, 17)]:
        y = f(x) + 4; a.poly('#000', [(x - w * .5, y), (x - w * .36, y - h * .7), (x - w * .1, y - h), (x + w * .22, y - h * .86), (x + w * .4, y - h * .4), (x + w * .5, y)])

# ── 모음의 언덕: 한 줄 HILL_ROW, 발 자리 HILL ──
HILL_ROW, HILL = 116, 78
def hills(name, seed, sprout):
    r, a, H = random.Random(seed), Art(W, HILL_ROW * 2), HILL_ROW * 2
    for row in (0, 1):
        y, f = row * HILL_ROW + HILL - 7, wave(r, 4.5, 2.4); g = lambda x: y + f(x)
        a.poly(a.fade((0, '#000', 0), (1, '#000', .3)), [(0, y - 52), (W, y - 52), *curve(g)[::-1]])          # 뒤 언덕의 그늘
        for x in sorted(r.uniform(8, 382) for _ in range(6)): sprout(a, r, x, g(x) + 1.5)
        face = [*curve(g), (W, y + 60), (0, y + 60)]
        a.poly(a.fade((0, '#fff', .26), (.3, '#fff', .1), (1, '#fff', 0)), face); a.stroke('#fff', line(curve(g)), 2.4, .34, 'butt')
        q = wave(r, 3, 2); a.poly('#000', [*[(x, y + 27 + v) for x, v in curve(q)], *[(x, y + 33 + v * .4) for x, v in curve(q)[::-1]]], .05)
    a.save(f'hills-{name}')
def s_pine(a, r, x, y):
    for d in (0, r.uniform(7, 11)): h = r.uniform(16, 30); [a.poly('#000', [(x + d - h * .26 * (1 - i * .24), y - h * (.1 + i * .27)), (x + d, y - h * (.54 + i * .27) + h * .02), (x + d + h * .26 * (1 - i * .24), y - h * (.1 + i * .27))], .2) for i in range(3)]
def s_cactus(a, r, x, y): h = r.uniform(14, 26); a.stroke('#000', f'M{n(x)} {n(y)}V{n(y - h)}M{n(x)} {n(y - h * .36)}h{n(-h * .3)}v{n(-h * .26)}M{n(x)} {n(y - h * .26)}h{n(h * .28)}v{n(-h * .3)}', h * .17, .24)
def s_ice(a, r, x, y): h, w = r.uniform(10, 24), r.uniform(20, 38); a.poly('#fff', [(x - w * .5, y), (x - w * .2, y - h * .7), (x, y - h), (x + w * .16, y)], .22); a.poly('#fff', [(x, y - h), (x + w * .3, y - h * .5), (x + w * .5, y), (x + w * .16, y)], .1)
def s_mesa(a, r, x, y):
    h, w = r.uniform(12, 25), r.uniform(26, 48); a.poly('#000', [(x - w * .5, y), (x - w * .4, y - h * .5), (x - w * .3, y - h * .5), (x - w * .26, y - h), (x + w * .24, y - h), (x + w * .3, y - h * .6), (x + w * .42, y - h * .6), (x + w * .5, y)], .2)
def s_shard(a, r, x, y):
    for d, t, k in ((-6, -.35, .7), (0, 0, 1), (6, .4, .6)): h = r.uniform(18, 28) * k; w = h * .16; u, v = math.sin(t), -math.cos(t); at = lambda s, q: (x + d + u * h * s - v * w * q, y + v * h * s + u * w * q); a.poly('#fff', [at(0, -1), at(.74, -1), at(1, 0), at(0, 0)], .26); a.poly('#fff', [at(0, 0), at(1, 0), at(.8, 1), at(0, 1)], .12)

def stadium(name, W, towers):
    a = Art(W, 190, 'xMidYMax slice'); r = random.Random(7); wide = W / 390
    sky = ['#1d2a63', '#3f4a9a', '#8a6fb8', '#f29a86', '#ffd59a']; a.path(a.fade(*[(.2 + i / 4 * .5, c, 1) for i, c in enumerate(sky)]), f'M0 0h{W}v190H0z')
    for i in range(round(26 * wide)): x, y = r.uniform(0, W), r.uniform(2, 76); a.disc('#fff', x, y, r.uniform(.5, 1.1), .6)
    for i in range(round(27 * wide)): x, h, w = i * 15 - 4, r.uniform(8, 34), r.uniform(11, 17); a.path('#6a4f93', f'M{n(x)} 130V{n(128 - h)}h{n(w)}V130z', .8)
    bowl = lambda y, d: f'M0 {y}Q{W / 2} {y + d} {W} {y}'
    for y, d, c in [(104, 46, '#27336f'), (126, 42, '#1f2a5f'), (148, 36, '#18214f')]: a.path(c, bowl(y, d) + 'V190H0z')
    crowd = {}
    for y, d, s in [(109, 46, 1.25), (115, 45, 1.35), (121, 44, 1.45), (131, 42, 1.6), (138, 41, 1.75), (145, 40, 1.9), (154, 36, 2.1), (161, 35, 2.3)]:
        x = r.uniform(0, 4)
        while x < W: t = x / W; crowd.setdefault((r.choice(('#ffd9a0', '#ff8f8f', '#8fc7ff', '#fff', '#5a6bb8', '#5a6bb8', '#46549c')), s), []).append(f'M{n(x)} {n(y + 2 * d * t * (1 - t) + r.uniform(-.8, .8))}h0'); x += s * r.uniform(2.3, 3.6)
    for (c, s), dots in crowd.items(): a.stroke(c, ''.join(dots), s * 2, .8)
    for y, d, w, c in [(104, 46, 2.6, '#8fe9ff'), (126, 42, 3.4, '#4db8ff'), (148, 36, 4, '#ffcf5c')]: a.stroke(c, bowl(y, d), w, 1, 'butt'); a.stroke('#fff', bowl(y - w * .3, d), w * .25, .6, 'butt')
    for x, k in towers:   # 조명탑: 판은 안쪽을 비스듬히 본다. 기둥은 관중석 윗선에서 솟는다
        t = x / W; foot = 104 + 92 * t * (1 - t) + 1; top = 44; mid = top + 12
        a.poly('#141b45', [(x - 3, foot), (x - 1.4, mid), (x + 1.4, mid), (x + 3, foot)]); [a.stroke('#141b45', f'M{n(x - 2.4)} {y}L{n(x + 2.4)} {y + 8}', .9) for y in range(top + 28, int(foot) - 9, 10)]
        a.poly(a.fade((0, '#fff6c8', .34), (1, '#fff6c8', 0)), [(x - 18 * k, top + 8), (x + 20 * k, top + 12), (x + 210 * k, 190), (x + 30 * k, 190)])
        a.poly('#10163a', [(x - 20, top + 3 * (k < 0)), (x + 20, top + 3 * (k > 0)), (x + 20, top + 24 - 2 * (k > 0)), (x - 20, top + 24 - 2 * (k < 0))])
        for i in range(4):
            for j in range(2): u = (i + .5) / 4; e = top + 3 * (u if k > 0 else 1 - u); b = top + 24 - 2 * (u if k > 0 else 1 - u); y = e + (b - e) * (j + .5) / 2; a.disc('#fff', x - 20 + 40 * u, y, 5.4, .28); a.disc('#fffbe6', x - 20 + 40 * u, y, 3.7)
    a.save(name)

OUT.mkdir(exist_ok=True)
strata('canyon', 1, [stone, stone, shell, bone]); strata('dunes', 2, [stone, bone, shell]); strata('glacier', 3, [crack, gem, stone]); strata('crystal', 5, [gem, gem, stone]); strata('meadow', 7, [stone, stone, lambda a, r, x, y, s, k: root(a, r, x, y, s * 5, k)])
for f in (grain_water, grain_turf, grain_block, grain_facet, grain_cloud, grain_gear): f()
ridge('meadow', (6, 1.6, 0, 1.2, 1), pines); ridge('canyon', (6, 1, 1, .8, 0), mesas); ridge('dunes', (7, 2.4, 1, 1.6, 2), cacti); ridge('glacier', (6, .8, 0, .5, 0), bergs); ridge('crystal', (6, 1.2, 2, 1, 0), shards)
ridge('turf', (8, .6, 0, .4, 0), grass); ridge('water', (7, 0, 0, 0, 0), waves); ridge('block', (8, 0, 0, 0, 0), crenels); ridge('cave', (6, 1.4, 0, 1, 1), tombs); ridge('gear', (6, 1, 0, .8, 1), spires); ridge('cloud', (6, 0, 0, 0, 0), clouds); ridge('facet', (7, 1.2, 0, .8, 2), boulders)
hills('meadow', 1, s_pine); hills('dunes', 2, s_cactus); hills('glacier', 3, s_ice); hills('canyon', 4, s_mesa); hills('crystal', 5, s_shard)
stadium('stadium', W, [(92, 1), (298, -1)]); stadium('stadium-wide', 1170, [(110, 1), (390, 1), (780, -1), (1060, -1)])
under(); wall(); pitch()
