"""홈의 모드 카드와 그 창에 쓰는 그림(assets/media/modes/*.svg)을 만든다. python3 tools/build-mode-scenes.py"""
import math, pathlib, random, re
MODES = pathlib.Path(__file__).resolve().parent.parent / 'assets/media/modes'
def mix(a, b, t):
    return '#' + ''.join(f'{round(int(a[i:i+2],16)*(1-t)+int(b[i:i+2],16)*t):02x}' for i in (1, 3, 5))
class Scene:
    def __init__(s, *sky): s.defs, s.layers = [], {}; s.on('sky'); s.rect(0, H, s.grad(*sky))
    def grad(s, *stops):
        k = f'g{len(s.defs)}'
        s.defs.append(f'<linearGradient id="{k}" x2="0" y2="1">' + ''.join(f'<stop offset="{i/(len(stops)-1):.2f}" stop-color="{c[:7]}"' + (f' stop-opacity="{int(c[7:],16)/255:.2f}"' if len(c) > 7 else '') + '/>' for i, c in enumerate(stops)) + '</linearGradient>')
        return f'url(#{k})'
    def rect(s, y, h, c): s.body.append(f'<path fill="{c}" d="M0 {y}h{W}v{h}H0z"/>')
    def poly(s, c, *p): s.body.append(f'<path fill="{c}" d="M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in p) + 'z"/>')
    def path(s, c, d): s.body.append(f'<path fill="{c}" d="{d}"/>')
    def disc(s, x, y, r, c, o=1): s.body.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"' + (f' opacity="{o}"' if o < 1 else '') + '/>')
    def haze(s, y, h, c): s.rect(y, h, s.grad(c + '00', c + 'dd'))
    def on(s, name, box=None):
        """이제부터 그리는 것을 이 층에 담는다. box = 층이 차지하는 (x, y, w, h). 작을수록 움직일 때 가볍다."""
        s.body = s.layers.setdefault(name, (box or (0, 0, W, H), []))[1]
    def svg(s, box, body):
        used = [d for d in s.defs if f'url(#{re.search(chr(34) + "(.+?)" + chr(34), d)[1]})' in ''.join(body)]
        return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box[0]} {box[1]} {box[2]} {box[3]}" preserveAspectRatio="xMidYMax slice"><defs>' + ''.join(used) + '</defs>' + ''.join(body) + '</svg>'
def peak(s, x, y, w, h, lit, mid, dark, cap=None, sun=1):
    """등뼈 하나로 밝은 면과 그늘 면을 가른 산. sun=1 이면 오른쪽이 밝다."""
    k = sun; T = y - h; at = lambda t: T + h * t
    spine = [(x, T), (x + k*w*.05, at(.3)), (x - k*w*.05, at(.62)), (x + k*w*.08, y)]
    s.poly(dark, (x, T), (x - k*w*.17, at(.38)), (x - k*w*.27, at(.52)), (x - k*w*.5, y), *spine[::-1])
    s.poly(mid, (x, T), (x + k*w*.2, at(.37)), (x + k*w*.3, at(.6)), (x + k*w*.5, y), *spine[::-1])
    s.poly(lit, (x, T), (x + k*w*.2, at(.37)), (x + k*w*.1, at(.47)), spine[1])
    s.poly(mix(lit, mid, .5), (x + k*w*.2, at(.37)), (x + k*w*.3, at(.6)), (x + k*w*.17, at(.84)), (x + k*w*.1, at(.47)))
    s.poly(mix(dark, mid, .45), (x - k*w*.17, at(.38)), (x - k*w*.05, at(.55)), (x - k*w*.16, at(.96)), (x - k*w*.32, at(.72)))
    if cap: s.poly(cap, (x, T), (x + k*w*.13, at(.25)), (x + k*w*.07, at(.23)), (x + k*w*.03, at(.33)), (x - k*w*.03, at(.22)), (x - k*w*.1, at(.26)))
def ground(*pts):
    """점들을 부드럽게 잇는 땅의 높이 함수. 땅에 서는 것은 모두 이 값에 발을 맞춘다."""
    def f(x):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            if x <= x1: t = max(0, (x - x0) / (x1 - x0)); t = t*t*(3 - 2*t); return y0 + (y1 - y0)*t
        return pts[-1][1]
    return f
def hill(s, f, fill, rim, sun, thick=1.5):
    """땅과 능선의 빛. 해를 향한 비탈일수록 두껍고 등지면 가늘어져 사라진다."""
    xs = range(0, W + 1, 4); s.poly(fill, *[(x, f(x)) for x in xs], (W, H), (0, H))
    t = lambda x: thick * min(1, max(0, .35 + (f(x + 3) - f(x - 3)) * max(-1, min(1, (sun - x) / 30)) * .9))
    s.poly(rim, *[(x, f(x)) for x in xs], *[(x, f(x) + t(x)) for x in reversed(xs)])
def side(x, sun): return 1 if sun > x else -1
def pine(s, x, f, h, dark, lit, sun):
    y = f(x) + .5; k = side(x, sun)
    s.poly(mix(dark, '#201238', .3), (x - .7, y), (x + .7, y), (x + .7, y - 4), (x - .7, y - 4))
    for i in range(3):
        b, w = y - 2 - h*.25*i, h*(.3 - .065*i); t = b - h*.42
        s.poly(dark, (x - w, b), (x, b + .7), (x + w, b), (x, t)); s.poly(lit, (x + k*w*.12, b + .6), (x + k*w, b), (x, t))

def cloud(s, x, y, w, lit, shade, sun, o=1, again=0):
    """밑이 평평한 뭉게구름. 해 쪽 어깨가 밝고 밑면은 그늘진다."""
    k = side(x, sun); lobes = [(-.36, .13), (-.17, .21), (.06, .27), (.27, .18), (.41, .1)]
    n = f'c{len(s.defs)}'; s.defs.append(f'<clipPath id="{n}"><path d="M{x-w} 0H{x+w}V{y}H{x-w}z"/></clipPath>')
    ring = lambda c, dx, dy, m: ''.join(f'<circle cx="{x+u*w+dx*r*w:.1f}" cy="{y-r*w*.42+dy*r*w:.1f}" r="{r*w*m:.1f}" fill="{c}"/>' for u, r in lobes)
    if x - w*.55 < 0 and not again: cloud(s, x + W, y, w, lit, shade, sun + W, o, 1)
    if x + w*.55 > W and not again: cloud(s, x - W, y, w, lit, shade, sun - W, o, 1)
    s.body.append(f'<g clip-path="url(#{n})" opacity="{o}">' + ring(shade, 0, 0, 1) + ring(mix(shade, lit, .55), k*.12, -.13, .86) + ring(lit, k*.26, -.28, .66) + '</g>')
def tuft(s, x, f, h, lit, dark, sun, n=2):
    k = side(x, sun)
    for i in sorted(range(-n, n + 1), key=lambda i: -abs(i)):
        b, tip = x + i*h*.09, x + i*h*.3; L = h*(1 - abs(i)*.2)
        s.path(lit if i*k > 0 or not i else dark, f'M{b-h*.06:.1f} {f(b)+1:.1f}Q{b:.1f} {f(b)-L*.6:.1f} {tip:.1f} {f(x)-L:.1f}Q{b+h*.09:.1f} {f(b)-L*.5:.1f} {b+h*.07:.1f} {f(b)+1:.1f}z')
# ── 뒤(back)는 멈춰 있고 앞(front)만 화면에서 살짝 움직인다 ──
W, H = 240, 140
class Stage(Scene):
    def glow(s, x, y, r, c, o=1, ry=None):
        k = f'g{len(s.defs)}'
        s.defs.append(f'<radialGradient id="{k}">' + ''.join(f'<stop offset="{a}" stop-color="{c}" stop-opacity="{o*b:.2f}"/>' for a, b in ((0, 1), (.3, .62), (.6, .24), (1, 0))) + '</radialGradient>')
        s.body.append(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{ry or r}" fill="url(#{k})"/>')
    def across(s, *stops):
        """왼쪽에서 오른쪽으로 가는 빛깔. 기둥처럼 둥근 것에 쓴다."""
        g = s.grad(*stops); s.defs[-1] = s.defs[-1].replace('x2="0" y2="1"', 'x2="1" y2="0"'); return g
    def ring(s, x, y, r, w, c, o=1, squash=1): s.body.append(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*squash:.1f}" fill="none" stroke="{c}" stroke-width="{w}"' + (f' opacity="{o}"' if o < 1 else '') + '/>')
    def save(s, name):
        MODES.mkdir(exist_ok=True)
        for k, (box, body) in s.layers.items():
            if k != 'sky': (MODES / f'{name}-{k}.svg').write_text(s.svg(box, (s.layers['sky'][1] if k == 'back' else []) + body) + '\n')
def puffs(s, r, y, size, lit, body, low, x0=-10, x1=250):
    """구름 바다 한 줄. 윗면이 빛을 받고 아래로 갈수록 잠긴다."""
    c, x = [], x0
    while x < x1: R = size * r.uniform(.7, 1.25); c.append((x, y + r.uniform(-.16, .16)*size, R)); x += R * 1.25
    d = lambda dx, dy, k: ''.join(f'M{x+dx-R*k:.1f} {yy+dy:.1f}a{R*k:.1f} {R*k:.1f} 0 1 1 {2*R*k:.1f} 0a{R*k:.1f} {R*k:.1f} 0 1 1 {-2*R*k:.1f} 0z' for x, yy, R in c)
    s.path(lit, d(0, 0, 1)); s.path(body, d(size*.1, size*.17, .97))
    s.rect(y + size*.55, H, s.grad(low + '00', low, low))
def isle(s, x, y, w, h, rock, grass, k):
    """떠 있는 섬: 거꾸로 선 바위산 몇 개 위에 풀밭을 얹는다. k = 빛이 오는 쪽."""
    lit, mid, dark = rock
    for dx, ww, hh in ((-.27, .52, .6), (.29, .5, .52), (0, .74, 1)): peak(s, x + dx*w, y, w*ww, -h*hh, lit, mid, dark, None, k)
    n = 14; edge = [(x - w/2 + w*i/n, y + (2.6 + 2.4*((i*7) % 3)/2) * math.sin(math.pi*min(1, max(0, i/n)))**.5) for i in range(n + 1)]
    top = [(x - w/2 + w*i/n, y - 2.6*math.sin(math.pi*i/n)) for i in range(n + 1)]
    s.poly(mix(grass[1], dark, .45), *[(a, b + 1.5) for a, b in edge], *reversed(top)); s.poly(s.grad(*grass), *edge, *reversed(top))
    s.poly(mix(grass[0], '#ffffff', .45), *top, *[(a, b + 1.1) for a, b in reversed(top)])
def tower(s, x, y, w, h, wall, roof, flag, k):
    a = [mix(wall[0], wall[1], t) for t in ((0, .5, 1) if k < 0 else (1, .5, 0))]
    s.rect_(x - w/2, y - h, w, h, s.across(*a)); s.rect_(x - w*.62, y - h, w*1.24, h*.1, s.across(*[mix(c, '#ffffff', .15) for c in a])); s.rect_(x - w*.62, y - h*.9, w*1.24, .9, mix(wall[1], '#101030', .35))
    for i in range(4): s.rect_(x - w*.62 + i*w*.36, y - h - w*.18, w*.17, w*.2, a[1 if i % 2 else (0 if k < 0 else 2)])
    s.poly(roof[1], (x - w*.52, y - h - w*.02), (x, y - h - w*1.35), (x + w*.52, y - h - w*.02)); s.poly(roof[0], (x + k*w*.05, y - h - w*.02), (x, y - h - w*1.35), (x + k*w*.52, y - h - w*.02))
    for yy in (.68, .38): s.path(mix(wall[1], '#101030', .6), f'M{x-w*.12:.1f} {y-h*yy:.1f}v{-h*.1:.1f}a{w*.12:.1f} {w*.14:.1f} 0 0 1 {w*.24:.1f} 0v{h*.1:.1f}z')
    p = y - h - w*1.35; s.rect_(x - .35, p - w*.62, .7, w*.7, '#2a2350'); s.path(flag, f'M{x:.1f} {p-w*.6:.1f}q{k*w*.35:.1f} {-w*.12:.1f} {k*w*.68:.1f} {w*.04:.1f}l{-k*w*.2:.1f} {w*.14:.1f}l{k*w*.22:.1f} {w*.15:.1f}q{-k*w*.35:.1f} {-w*.12:.1f} {-k*w*.7:.1f} 0z')
Stage.rect_ = lambda s, x, y, w, h, c: s.body.append(f'<path fill="{c}" d="M{x:.1f} {y:.1f}h{w:.1f}v{h:.1f}h{-w:.1f}z"/>')
def smooth(P, close=True):
    """점들을 지나는 부드러운 곡선(캣멀롬)."""
    n = len(P); at = (lambda i: P[i % n]) if close else (lambda i: P[min(n - 1, max(0, i))]); d = f'M{P[0][0]:.1f} {P[0][1]:.1f}'
    for i in range(n if close else n - 1):
        a, b, c, e = at(i - 1), at(i), at(i + 1), at(i + 2)
        d += f'C{b[0]+(c[0]-a[0])/6:.1f} {b[1]+(c[1]-a[1])/6:.1f} {c[0]-(e[0]-b[0])/6:.1f} {c[1]-(e[1]-b[1])/6:.1f} {c[0]:.1f} {c[1]:.1f}'
    return d + ('z' if close else '')
def rays(s, r, x, y, n, R, c, o):
    for i in range(n): a = 2*math.pi*i/n + r.uniform(-.08, .08); b = r.uniform(.04, .1); s.body.append(f'<path fill="{c}" opacity="{o*r.uniform(.5, 1):.2f}" d="M{x} {y}L{x+R*math.cos(a-b):.1f} {y+R*math.sin(a-b):.1f}L{x+R*math.cos(a+b):.1f} {y+R*math.sin(a+b):.1f}z"/>')
def mode_online():
    r = random.Random(8); s = Stage('#3450c8', '#5f86ec', '#9cc4fb', '#ffe6cd', '#ffc39c', '#ff9f92'); s.on('back')
    s.glow(120, 66, 92, '#fff3d0', .95); rays(s, r, 120, 66, 18, 170, '#fff8e0', .17); s.disc(120, 66, 17, '#fffdf0')
    for x, y, w in ((22, 24, 60), (212, 18, 66), (150, 12, 34), (74, 36, 30)): cloud(s, x, y, w, '#ffffff', '#c9d8fb', 120)
    for x, y, w, k in ((66, 58, 20, 1), (182, 50, 24, -1), (152, 38, 11, -1)):
        isle(s, x, y, w, w*.62, ('#c9c4f0', '#a9a9e4', '#8d92d8'), ('#c4ecd2', '#a2d4d0'), k)
        for i, h in ((-.2, 7), (.06, 9), (.26, 6)): pine(s, x + i*w, lambda _: y - 2, h*w/24, '#8fb0d0', '#b7dcd6', 120)
    for x, y, w in ((104, 98, 46), (150, 103, 40), (70, 104, 38)): cloud(s, x, y, w, '#fffaf4', '#ffd9d2', 120, .9)
    puffs(s, r, 112, 7, '#fffdf8', '#ffdcd4', '#f7b9c6'); puffs(s, r, 121, 9, '#ffffff', '#ffd3d3', '#eda6c4')
    # 돌다리: 홍예돌을 하나씩 물려 쌓는다
    base = lambda x: 107 - 6*math.sin(math.pi*(x - 52)/136)
    arch = [(62 + 116*i/24, 137 - 28*math.sin(math.pi*i/24)**.7) for i in range(25)]
    s.poly(s.grad('#e9c8c4', '#a886bd', '#7566b4'), *[(x, base(x)) for x in range(46, 195, 4)], (194, 137), *reversed(arch), (46, 137))
    s.poly('#5d4f9e', *arch, *[(x, y + 2.6*(1 if 0 < i < 24 else 0)) for i, (x, y) in reversed(list(enumerate(arch)))])
    for i in range(1, 24):
        (x, y), t = arch[i], math.pi*i/24; nx, ny = -math.cos(t)*5.4, -5.4*math.sin(t)**.4
        s.body.append(f'<path stroke="#7c68b0" stroke-width=".7" d="M{x:.1f} {y:.1f}L{x+nx:.1f} {y+ny:.1f}"/>')
    for x in range(50, 192, 5):
        y = base(x); s.rect_(x, y - 5.6, 3.6, 5.8, mix('#fff0e0', '#d2a9c8', abs(x - 120)/90)); s.rect_(x, y - 5.6, 3.6, 1, '#fffaf0'); s.rect_(x + (2.8 if x < 120 else 0), y - 4.6, .8, 4.6, '#9c80b8')
    s.poly('#fff3e6', *[(x, base(x) - .4) for x in range(46, 195, 4)], *[(x, base(x) + 1.3) for x in range(194, 45, -4)])
    rock = ('#e8b9b4', '#a986c0', '#6759a8')
    isle(s, 28, 108, 78, 44, rock, ('#8fe39a', '#35a58a'), 1); isle(s, 213, 106, 78, 46, rock, ('#8fe39a', '#35a58a'), -1)
    tower(s, 13, 106, 15, 42, ('#fff1e2', '#a48cc4'), ('#6f9cff', '#3757c8'), '#4f86ff', 1); tower(s, 37, 107, 19, 55, ('#fff6ea', '#a890c8'), ('#7fb0ff', '#3f63d4'), '#5b95ff', 1)
    tower(s, 228, 104, 15, 40, ('#ffe9dc', '#a07fbc'), ('#ff9a86', '#c8405e'), '#ff6a5c', -1); tower(s, 204, 105, 19, 50, ('#fff0e4', '#a585c2'), ('#ffa892', '#d44a62'), '#ff7763', -1)
    for x, h in ((3, 14), (25, 10), (52, 11), (57, 8)): pine(s, x, lambda _: 106.5, h, '#2f8f86', '#8fe0a0', 120)
    for x, h in ((184, 8), (189, 11), (217, 10), (238, 14)): pine(s, x, lambda _: 104.5, h, '#2f8f86', '#8fe0a0', 120)
    def sword(turn, flip, steel, hilt, gem):
        """날 끝이 (0,-74), 손잡이 끝이 (0,33). 날은 등줄기를 따라 두 면으로 갈린다."""
        s.body.append(f'<g transform="translate(120 60) rotate({turn}) scale({1.22*flip} 1.22) translate(0 33)">')
        s.poly('#241a4a', (-7.4, 0), (-6.6, -62.4), (0, -78.6), (6.6, -62.4), (7.4, 0)); s.poly(steel[2], (-6.4, 0), (-5.6, -62), (0, -76), (5.6, -62), (6.4, 0)); s.poly(steel[0], (-5.2, 0), (-4.5, -61), (0, -73), (0, 0)); s.poly(steel[1], (5.2, 0), (4.5, -61), (0, -73), (0, 0))
        s.poly('#ffffff', (-5.2, 0), (-4.5, -61), (0, -73), (-3.2, -60), (-3.8, 0)); s.poly(steel[2], (-1.3, 0), (-1, -48), (0, -52), (1, -48), (1.3, 0)); s.poly(mix(steel[0], '#ffffff', .5), (-1.3, 0), (-1, -48), (0, -52), (-.5, -47), (-.6, 0))
        g = s.across(*hilt); s.rect_(-2.9, 3, 5.8, 23, '#3a2450')
        for i in range(6): s.poly('#7d5a94', (-2.9, 5.6 + i*3.7), (2.9, 4 + i*3.7), (2.9, 5.6 + i*3.7), (-2.9, 7.2 + i*3.7))
        s.path(g, 'M-3.6 -3.4L-18 -8.6Q-23.6 -10 -23 -4.6Q-21.6 1.6 -15 2L-4 5.4H4L15 2Q21.6 1.6 23 -4.6Q23.6 -10 18 -8.6L3.6 -3.4z'); s.path('#fff6cf', 'M-3.6 -3.4L-18 -8.6Q-22.8 -9.8 -23 -5.6Q-21 -8 -17.4 -6.6L-3.2 -1.4H3.2L17.4 -6.6Q21 -8 23 -5.6Q22.8 -9.8 18 -8.6L3.6 -3.4z')
        s.poly(hilt[2], (0, -7), (6, 0), (0, 7), (-6, 0)); s.poly(gem[0], (0, -5.2), (4.4, 0), (0, 0), (-4.4, 0)); s.poly(gem[1], (-4.4, 0), (0, 0), (4.4, 0), (0, 5.2)); s.poly('#ffffff', (0, -5.2), (-4.4, 0), (-1.8, 0))
        s.disc(0, 29, 5, hilt[2]); s.disc(0, 28.6, 4.2, g); s.disc(0, 28.6, 2.3, gem[1]); s.disc(-.6, 28, 1, '#ffffff', .85); s.body.append('</g>')
    gold = ('#fff0ad', '#f2b04a', '#a8562f'); s.glow(120, 62, 46, '#fff4c4', 1)
    sword(-44, 1, ('#bfe0ff', '#4f8df2', '#1f3f9e'), gold, ('#8fd0ff', '#2f6df0')); sword(44, -1, ('#ffc9c0', '#ee5b62', '#8f1f4c'), gold, ('#ffa99a', '#e33c50'))
    star = lambda R, q, n, t=0: [(120 + (R if i % 2 == 0 else q)*math.sin(t + math.pi*i/n), 60 - (R if i % 2 == 0 else q)*math.cos(t + math.pi*i/n)) for i in range(2*n)]
    s.glow(120, 60, 26, '#ffffff', 1); s.poly('#ffc24a', *star(17, 5, 8, .2)); s.poly('#fff3b8', *star(14, 4.6, 8, .2)); s.poly('#ffffff', *star(21, 2.6, 4))
    for i in range(14): t, q = r.uniform(0, 6.28), r.uniform(20, 38); x, y, z = 120 + q*math.cos(t), 60 + q*.8*math.sin(t), r.uniform(.6, 1.5); s.poly('#fff6cf', (x, y - z*1.8), (x + z*.8, y), (x, y + z*1.8), (x - z*.8, y))
    s.on('front'); puffs(s, r, 134, 10, '#ffffff', '#ffd5dc', '#e08fc0')
    s.save('online')
def gear(s, x, y, R, teeth, c, lit, turn=0, hole=.42):
    p = []
    for i in range(teeth*4): a = turn + 2*math.pi*(i + .5)/(teeth*4); q = R if i % 4 in (0, 1) else R*.82; p.append((x + q*math.cos(a), y + q*math.sin(a)))
    ring = lambda P: 'M' + 'L'.join(f'{a:.1f} {b:.1f}' for a, b in P) + 'z'
    h = [(x + R*hole*math.cos(a/12*math.pi), y + R*hole*math.sin(a/12*math.pi)) for a in range(24)]
    s.body.append(f'<path fill="{lit}" fill-rule="evenodd" d="{ring([(a, b - R*.06) for a, b in p])}{ring(h)}"/><path fill="{c}" fill-rule="evenodd" d="{ring(p)}{ring(h)}"/>')
    s.ring(x, y, R*.62, R*.05, lit, .7)
    for i in range(5): a = turn + 2*math.pi*i/5; s.disc(f'{x+R*.62*math.cos(a):.1f}', f'{y+R*.62*math.sin(a):.1f}', f'{R*.07:.1f}', lit)
def spire(s, x, y, w, h, c, lit, glow, k):
    s.poly(c, (x - w/2, y), (x - w/2, y - h*.62), (x - w*.62, y - h*.64), (x - w*.62, y - h*.69), (x - w*.3, y - h*.72), (x, y - h), (x + w*.3, y - h*.72), (x + w*.62, y - h*.69), (x + w*.62, y - h*.64), (x + w/2, y - h*.62), (x + w/2, y))
    s.poly(lit, (x + k*w/2, y), (x + k*w/2, y - h*.62), (x + k*w*.62, y - h*.64), (x + k*w*.62, y - h*.69), (x + k*w*.3, y - h*.72), (x, y - h), (x + k*w*.14, y - h*.71), (x + k*w*.34, y - h*.62), (x + k*w*.34, y))
    for t in (.5, .3): s.path(glow, f'M{x-w*.1:.1f} {y-h*t:.1f}v{-h*.07:.1f}q{w*.1:.1f} {-h*.05:.1f} {w*.2:.1f} 0v{h*.07:.1f}z')
def mode_boss():
    r = random.Random(5); s = Stage('#1d0a2c', '#5b1140', '#b82a48', '#f9683f', '#ffb35c'); s.on('back'); X, Y = 120, 60
    s.glow(X, Y, 100, '#ffce7a', .9); rays(s, r, X, Y, 24, 180, '#ffdf9a', .16)
    # 하늘에 걸린 시계판
    s.ring(X, Y, 57, 7, '#7c1a3e', .55); s.ring(X, Y, 60.5, 1.2, '#ffe2a0', .95); s.ring(X, Y, 53, .9, '#ffe2a0', .8); s.ring(X, Y, 38, .8, '#ffe2a0', .5)
    for i in range(60):
        a = math.pi*i/30; big = i % 5 == 0; r0, r1, b = (43, 52, .042 if i % 15 else .07) if big else (50, 52.4, .012)
        s.poly('#ffedb8' if big else '#ffcf86', *[(X + q*math.sin(a + t), Y - q*math.cos(a + t)) for q, t in ((r0, -b*.7), (r1, -b), (r1, b), (r0, b*.7))])
    for i, (x, y, w) in enumerate(((26, 30, 74), (214, 22, 80), (66, 12, 40), (170, 44, 34))): cloud(s, x, y, w, '#ff8f63', '#a42a4c', 120, .92)
    s.haze(74, 34, '#ff9a5e')
    for x, w, h in ((74, 9, 40), (168, 10, 46), (90, 7, 26), (152, 7, 30)): spire(s, x, 108, w, h, '#a82e4c', '#e8604c', '#ffd98a', side(x, 120))
    for x, w, h in ((14, 17, 88), (36, 13, 62), (54, 10, 44), (226, 18, 94), (203, 13, 66), (186, 10, 46)): spire(s, x, 112, w, h, '#4a1238', '#c03a48', '#ffc566', side(x, 120))
    s.poly(s.grad('#7d1f3f', '#3a0f33', '#1d0a26'), (0, 104), (40, 101), (120, 99.5), (200, 101), (240, 104), (240, 140), (0, 140))
    s.poly('#ff8a52', (0, 104), (40, 101), (120, 99.5), (200, 101), (240, 104), (240, 105.2), (200, 102), (120, 100.4), (40, 102), (0, 105.2))
    # 바닥에도 같은 시계판이 누워 있고, 금마다 불빛이 샌다
    s.glow(120, 119, 74, '#ff7a3c', .85, 19)
    for q, w, o in ((66, 1.6, 1), (58, .7, .8), (34, .8, .7)): s.ring(120, 119, q, w, '#ffc06a', o, .24)
    for i in range(12): a = math.pi*i/6; s.poly('#ffd98c', *[(120 + q*math.sin(a + t), 119 - .24*q*math.cos(a + t)) for q, t in ((46, -.05), (56, -.06), (56, .06), (46, .05))])
    for x0, y0, pts in ((56, 117, ((-14, 3), (-9, 5), (-18, 2))), (182, 116, ((13, 4), (8, 4), (20, 3))), (88, 131, ((-9, 4), (-14, 5))), (156, 131, ((8, 4), (16, 5)))):
        top, x, y = [(x0, y0)], x0, y0
        for dx, dy in pts: x += dx; y += dy; top.append((x, y))
        s.poly('#ff9c4e', *top, *[(a - .6, b + 1.6 - i*.35) for i, (a, b) in reversed(list(enumerate(top)))])
    gear(s, 33, 111, 21, 10, '#8a2844', '#ffb070', .2); gear(s, 207, 112, 18, 9, '#8a2844', '#ffb070', .1); gear(s, 52, 124, 11, 8, '#6d1d3e', '#ff9a62', .3); s.poly(s.grad('#4a1434', '#1d0a26'), (0, 120), (20, 118), (54, 126), (66, 140), (0, 140)); s.poly(s.grad('#4a1434', '#1d0a26'), (240, 120), (222, 119), (190, 125), (176, 140), (240, 140))
    # 시계판 앞에 선 모래시계. 눈높이는 목(75)이라 아래 원판은 윗면이, 위 원판은 밑면이 보이고 멀어질수록 타원이 두꺼워진다.
    # 받침의 가운데가 바닥 시계판의 가운데(119)와 같고 납작한 정도도 같다
    s.glow(120, 70, 62, '#ff5a3c', .75); s.body.append(f'<ellipse cx="120" cy="120.5" rx="56" ry="{56*.24:.1f}" fill="#17071f" opacity=".55"/>')
    sq = lambda y: .005*(y - EYE); EYE, C = 71, 120
    iron = lambda: s.across('#4a1230', '#b8433e', '#ffd693', '#e0743f', '#6b1a37', '#3b0d2b')
    arc = lambda R, y, back=False: f'A{R} {abs(R*sq(y)):.2f} 0 0 {int((y > EYE) == back)} {C + (R if not back else -R):.1f} {y}'   # 가까운 쪽(back=먼 쪽) 가장자리
    def face(R, y, c): s.body.append(f'<ellipse cx="{C}" cy="{y}" rx="{R}" ry="{abs(R*sq(y)):.2f}" fill="{c}"/>')
    def edge(R, y, c, w, o=1): s.body.append(f'<path fill="none" stroke="{c}" stroke-width="{w}" opacity="{o}" d="M{C-R} {y}{arc(R, y)}"/>')
    def drum(R, y0, y1):   # 두께가 있는 원판: 옆면 + 눈 쪽으로 보이는 면
        yb = abs(R*sq(y1)); s.path(iron(), f'M{C-R} {y0}{arc(R, y0)}V{y1}A{R} {yb:.2f} 0 0 {int(y1 > EYE)} {C-R} {y1}z')
        if y0 > EYE: face(R, y0, s.across('#6b1a37', '#d9673f', '#ffc27d', '#c4523c', '#5a1734')); edge(R, y0, '#ffe9b0', .9); edge(R, y1 - .3, '#35092a', .8, .8)
        else: face(R, y1, s.across('#2c0a26', '#7a2438', '#a8403c', '#6b1a37', '#240820')); edge(R, y1, '#ffcf8c', .8); edge(R, y0 + .3, '#ffe9b0', .6, .7)
    def post(a, R, near):   # 원판 위 한 점에서 위 원판의 같은 점까지
        x, z = C + R*math.sin(a), R*math.cos(a); y0, y1 = 32 + sq(32)*z, 107 + sq(107)*z; m = (y0 + y1)/2; w = 3.1 if near else 1.9
        c = ('#4a1230', '#ffd08a', '#c94f3c', '#4a1230') if near else ('#3b0d2b', '#93333c', '#5a1734', '#3b0d2b')
        q = lambda t: y0 + (y1 - y0)*t
        s.path(s.across(*c), f'M{x-w:.1f} {y0:.1f}C{x-w*.5:.1f} {q(.1):.1f} {x-w*1.35:.1f} {q(.24):.1f} {x-w*.65:.1f} {q(.37):.1f}Q{x-w*1.6:.1f} {m:.1f} {x-w*.65:.1f} {q(.63):.1f}C{x-w*1.35:.1f} {q(.76):.1f} {x-w*.5:.1f} {q(.9):.1f} {x-w:.1f} {y1:.1f}Q{x:.1f} {y1+w*.45:.1f} {x+w:.1f} {y1:.1f}C{x+w*.5:.1f} {q(.9):.1f} {x+w*1.35:.1f} {q(.76):.1f} {x+w*.65:.1f} {q(.63):.1f}Q{x+w*1.6:.1f} {m:.1f} {x+w*.65:.1f} {q(.37):.1f}C{x+w*1.35:.1f} {q(.24):.1f} {x+w*.5:.1f} {q(.1):.1f} {x+w:.1f} {y0:.1f}Q{x:.1f} {y0-w*.45:.1f} {x-w:.1f} {y0:.1f}z')
        if near:
            for t in (.37, .63): y = q(t); b = 3.7*sq(y)*2.2; s.path(s.across('#6b1a37', '#ffe0a0', '#6b1a37'), f'M{x-3.7:.1f} {y-1.2:.1f}q3.7 {b:.2f} 7.4 0v2.4q-3.7 {b:.2f} -7.4 0z')
    drum(43, 113, 119); drum(36, 107, 113); drum(29, 20.5, 26); drum(36, 26, 32)
    for k in (-1, 1):   # 위 원판에서 솟은 뿔
        s.path('#3f0f2c', f'M{C+k*36} 28C{C+k*46} 25 {C+k*47} 15 {C+k*41} 5C{C+k*41} 14 {C+k*37} 19 {C+k*28.4} 21.6V25z'); s.path('#ffb566', f'M{C+k*33} 21.6C{C+k*40} 19 {C+k*42.4} 13 {C+k*41} 5C{C+k*39.6} 13 {C+k*36} 17.6 {C+k*28.6} 20.2z')
    for a in (2.35, -2.35): post(a, 31, False)
    g, n = 21.5, 3.3   # 유리: 위아래 테두리는 원판에 닿은 타원, 가운데는 잘록한 목
    body = f'M{C-g} 32A{g} {abs(g*sq(32)):.2f} 0 0 1 {C+g} 32C{C+g+1} 52 {C+18} 59 {C+n} 70C{C+18} 81 {C+g+1} 88 {C+g} 107A{g} {g*sq(107):.2f} 0 0 1 {C-g} 107C{C-g-1} 88 {C-18} 81 {C-n} 70C{C-18} 59 {C-g-1} 52 {C-g} 32z'
    s.path(s.grad('#6d1738', '#a3263f', '#5b1336', '#a3263f', '#d2473f'), body); s.path(s.across('#ffd0a04d', '#ff9a7a0d', '#ff9a7a00', '#ffb08a1a', '#ffd9b066'), body)
    ry = abs(19.6*sq(48)); s.path(s.grad('#ffd071', '#ff7a35', '#e5342f'), f'M{C-19.6} 48A19.6 {ry:.2f} 0 0 1 {C+19.6} 48C{C+16} 58 {C+5} 63.5 {C+1.6} 70H{C-1.6}C{C-5} 63.5 {C-16} 58 {C-19.6} 48z')
    s.path('#fff0b4', f'M{C-19.6} 48A19.6 {ry:.2f} 0 0 1 {C+19.6} 48A19.6 {ry*.5:.2f} 0 0 0 {C-19.6} 48z')
    s.rect_(C - .9, 68, 1.8, 24, '#ffe79a'); s.glow(C, 98, 23, '#ffd36a', .8, 13)
    ry = 20*sq(106.4); s.path(s.grad('#ffd97c', '#ff7a35', '#d92a2e'), f'M{C-20} 106.4C{C-16} 99 {C-6} 94 {C} 87C{C+6} 94 {C+16} 99 {C+20} 106.4A20 {ry:.2f} 0 0 1 {C-20} 106.4z')
    s.path('#fff3bf', f'M{C-11} 97C{C-5} 94 {C-2} 91 {C} 87C{C+3} 92 {C+8} 95 {C+12} 98Q{C+5} 97 {C} 93.4Q{C-5} 97.4 {C-11} 97z')
    s.path('#ffffff', f'M{C-18} 34Q{C-18.6} 50 {C-12} 57.4Q{C-15.4} 48 {C-14.8} 33z'); s.path('#ffffff', f'M{C-17.8} 104Q{C-18.2} 90 {C-12} 82.4Q{C-15.4} 92 {C-14.6} 105z'); s.body.append(f'<path fill="none" stroke="#ffe3c0" stroke-width=".9" opacity=".75" d="{body}"/>')
    s.path(iron(), f'M{C-5.2} 67.4h10.4q2 2.6 0 5.2h-10.4q-2 -2.6 0 -5.2z'); s.rect_(C - 5.4, 67.4, 10.8, .8, '#ffe9b0')
    for a in (.86, -.86): post(a, 33, True)
    y = 29 + 36*sq(29); s.poly('#35092a', (C, y - 7.4), (C + 7.6, y + .4), (C, y + 8.2), (C - 7.6, y + .4)); s.poly('#ff8f7a', (C, y - 5.4), (C + 5.6, y + .4), (C, y + .4), (C - 5.6, y + .4)); s.poly('#d31f3a', (C - 5.6, y + .4), (C, y + .4), (C + 5.6, y + .4), (C, y + 6.2)); s.poly('#fff0e8', (C, y - 5.4), (C - 5.6, y + .4), (C - 2.4, y + .4))
    for i in range(9): a = (i - 4)*.3; x, y, w = C + 43*math.sin(a), 116 + 43*sq(116)*math.cos(a), 1.7*math.cos(a); s.poly('#ffd98f', (x - w, y), (x, y - 1.9), (x + w, y), (x, y + 1.9))
    s.on('front')
    s.glow(120, 142, 110, '#ff6a3a', .35, 20)
    for i in range(26): x, y = r.uniform(8, 232), r.uniform(20, 128); q = r.uniform(.5, 1.3); s.poly('#ffe08a' if i % 3 else '#fff6d0', (x, y - q*1.7), (x + q, y), (x, y + q*1.7), (x - q, y))
    s.save('boss')
def mode_cave():
    r = random.Random(12); s = Stage('#071d2b', '#0f3f47', '#23775f', '#7fd07f', '#d6f59a'); s.on('back'); X = 120
    s.glow(120, 52, 96, '#c9ffb0', .55); s.disc(120, 50, 50, '#dfffc0', .13); s.disc(120, 50, 41, '#eaffcf', .2)
    for i in range(26): s.disc(f'{r.uniform(0, 240):.1f}', f'{r.uniform(2, 56):.1f}', f'{r.uniform(.3, .8):.1f}', '#e8ffe0', .7)
    for x, y, w in ((30, 40, 70), (208, 34, 76), (150, 18, 40)): cloud(s, x, y, w, '#4d9f86', '#1f5a5c', 120, .75)
    for x, w, h, k in ((16, 90, 52, 1), (62, 70, 36, 1), (226, 96, 58, -1), (176, 74, 38, -1)): peak(s, x, 112, w, h, '#4fae84', '#246b62', '#144a4e', None, k)
    s.haze(84, 30, '#9be38c')
    def tree(x, y, h, k, c, lit):
        """잎 없는 나무. 줄기가 갈라질 때마다 가늘어진다."""
        def limb(x, y, a, L, w, d):
            x1, y1 = x + L*math.cos(a), y - L*math.sin(a); nx, ny = math.sin(a)*w/2, math.cos(a)*w/2
            s.poly(c, (x - nx, y - ny), (x + nx, y + ny), (x1 + nx*.62, y1 + ny*.62), (x1 - nx*.62, y1 - ny*.62))
            if w > 1.2: s.poly(lit, (x + k*nx, y + k*ny), (x + k*nx*.4, y + k*ny*.4), (x1 + k*nx*.25, y1 + k*ny*.25), (x1 + k*nx*.62, y1 + k*ny*.62))
            if d:
                for t in ((.5, -.42) if d > 1 else (.6, -.5, .05)): limb(x1, y1, a + t + r.uniform(-.18, .18), L*r.uniform(.58, .76), w*.62, d - 1)
        limb(x, y, math.pi/2 + k*.12, h*.42, h*.11, 4)
    tree(33, 112, 74, 1, '#0b2c34', '#3f9a78'); tree(210, 112, 82, -1, '#0b2c34', '#3f9a78')
    s.poly(s.grad('#2f8766', '#12494a', '#082a33'), *[(x, 109 + 2*math.sin(x*.05) + abs(x - 120)*-.03) for x in range(0, 241, 8)], (240, 140), (0, 140))
    s.poly('#9beb8f', *[(x, 109 + 2*math.sin(x*.05) + abs(x - 120)*-.03) for x in range(0, 241, 8)], *[(x, 110 + 2*math.sin(x*.05) + abs(x - 120)*-.03) for x in range(240, -1, -8)])
    # 해골 바위. 반쪽 윤곽을 거울에 비춰 만들고, 달을 등져 테두리가 빛난다
    half = [(0, 9), (20, 11), (39, 20), (52, 37), (55, 55), (50, 69), (53, 78), (47, 88), (39, 93), (40, 106), (44, 124)]
    whole = [(X + x, y) for x, y in half] + [(X - x, y) for x, y in reversed(half[1:])]
    s.path('#f1ffc4', smooth([(X + (x - X)*1.025, y - 1.6) for x, y in whole])); s.path(s.across('#6fb79a', '#a9dcae', '#8fcaa6', '#4d8f86', '#255a62'), smooth(whole)); s.path(s.grad('#ffffff00', '#ffffff00', '#0a2f3a99', '#0a2f3ae6'), smooth(whole))
    for c, o, P in (('#e6ffd0', .75, ((88, 22), (106, 13), (122, 12), (112, 22), (94, 32), (80, 44))), ('#e6ffd0', .3, ((80, 46), (94, 34), (110, 26), (104, 40), (84, 52))), ('#164a52', .5, ((152, 22), (168, 38), (173, 56), (168, 68), (160, 58), (161, 40))), ('#164a52', .32, ((134, 14), (152, 22), (160, 40), (146, 36))),
                    ('#d8ffc8', .5, ((68, 74), (86, 82), (100, 84), (92, 90), (76, 90), (68, 80))), ('#123f49', .5, ((172, 76), (156, 83), (140, 85), (150, 92), (166, 88)))): s.body.append(f'<path fill="{c}" opacity="{o}" d="M' + 'L'.join(f'{x} {y}' for x, y in P) + 'z"/>')
    for P, w in (([(134, 10), (131, 19), (137, 25), (133, 34)], 1.5), ([(137, 25), (144, 28)], 1), ([(86, 26), (91, 33), (88, 38)], 1.2), ([(166, 60), (160, 66), (163, 73)], 1.2)): s.body.append(f'<path fill="none" stroke="#123f49" stroke-width="{w}" stroke-linejoin="round" d="M' + 'L'.join(f'{x} {y}' for x, y in P) + '"/>')
    for k in (-1, 1):   # 눈구멍: 안쪽으로 기운 눈매, 안에서 불빛이 탄다
        e = [(X + k*x, y) for x, y in ((9, 58), (15, 50), (29, 44), (41, 46), (43, 58), (36, 69), (22, 71), (11, 67))]
        s.path('#eaffcb' if k < 0 else '#8ac9a4', smooth([(x, y + 1.7) for x, y in e])); s.path('#05161f', smooth(e)); s.glow(X + k*26, 59, 19, '#9dff5a', 1); s.path('#c8ff6a', smooth([(X + k*x, y) for x, y in ((17, 60), (25, 54), (34, 54), (33, 62), (24, 65))])); s.path('#fbffe0', smooth([(X + k*x, y) for x, y in ((23, 60), (27, 57), (31, 58), (29, 61.6))]))
        s.path('#dcffbf' if k < 0 else '#7fbf9e', smooth([(X + k*x, y) for x, y in ((7, 55), (15, 47), (29, 41), (43, 43), (29, 44.4), (15, 51))]))
    s.path('#05161f', 'M120 69C117 73 112 78 113 82C115 84.6 118.6 83 120 80C121.4 83 125 84.6 127 82C128 78 123 73 120 69z')
    # 입은 갱도: 안쪽 빛과 버팀목, 밖으로 나오는 선로
    s.path('#041219', 'M88 140V104C88 95 97 91 120 91C143 91 152 95 152 104V140z'); s.glow(120, 113, 34, '#b8ff72', 1, 22); s.path(s.grad('#f4ffc0', '#a8f070', '#2f8a5c'), 'M107 116V108C107 102 111 100 120 100C129 100 133 102 133 108V116z')
    for x, k in ((97, 1), (143, -1)): s.poly('#4a3142', (x - 2.6, 99), (x + 2.6, 99), (x + 2.6 - k*3, 126), (x - 2.6 - k*3, 126)); s.poly('#d9a368', (x + k*.6, 99), (x + k*2.6, 99), (x + k*2.6 - k*3, 126), (x + k*.6 - k*3, 126))
    s.poly('#4a3142', (92, 97), (148, 97), (148, 102), (92, 102)); s.poly('#e3b073', (92, 97), (148, 97), (148, 98.4), (92, 98.4))
    for i, h in enumerate((9, 12, 10, 13, 13, 10, 12, 9)):
        x = 91 + i*7.25; w = 7.4; y = 91.6 + abs(i - 3.5)**2*.32
        s.path('#0e3a43', f'M{x-.4:.1f} {y-2:.1f}h{w+.8:.1f}l-.8 {h:.1f}q{-w/2+.4:.1f} 3 {-w+.8:.1f} 0z'); s.path(s.grad('#f4ffdc', '#a5d8a4', '#5fa58c') if i < 4 else s.grad('#d3f2c0', '#7dba98', '#3f8280'), f'M{x+.3:.1f} {y-2.4:.1f}h{w-.6:.1f}l-.7 {h-.4:.1f}q{-w/2+.9:.1f} 2.6 {-w+2:.1f} 0z')
    s.poly(s.grad('#8fd57e', '#2a7560', '#0c3339'), (109, 116), (131, 116), (182, 140), (58, 140))
    for i in range(6): t = (i/5)**1.5; y = 117 + 21*t; w = 9.5 + 26*t; h = .9 + 2.6*t; s.poly('#3f2a3c', (120 - w, y), (120 + w, y), (120 + w*1.05, y + h), (120 - w*1.05, y + h)); s.poly('#c1915f', (120 - w, y), (120 + w, y), (120 + w, y + h*.36), (120 - w, y + h*.36))
    for k in (-1, 1): s.poly('#203142', (120 + k*5.6, 115), (120 + k*7, 115), (120 + k*27, 140), (120 + k*22.5, 140)); s.poly('#eafff0', (120 + k*5.6, 115), (120 + k*6.2, 115), (120 + k*24, 140), (120 + k*22.5, 140))
    def grave(x, y, w, h, tilt, kind):
        s.body.append(f'<g transform="rotate({tilt} {x} {y})">'); g = s.across('#a8dcb4', '#5d9d8c', '#1d525a')
        if kind: s.path('#0b2c34', f'M{x-w*.2} {y+1}V{y-h*.5}H{x-w*.6}V{y-h*.78}H{x-w*.2}V{y-h}H{x+w*.24}V{y-h*.78}H{x+w*.64}V{y-h*.5}H{x+w*.24}V{y+1}z'); s.path(g, f'M{x-w*.24} {y}V{y-h*.52}H{x-w*.64}V{y-h*.76}H{x-w*.24}V{y-h}H{x+w*.14}V{y-h*.76}H{x+w*.54}V{y-h*.52}H{x+w*.14}V{y}z')
        else:
            s.path('#0b2c34', f'M{x-w/2+1} {y+1}V{y-h*.62}q0 {-h*.38} {w/2} {-h*.38}t{w/2} {h*.38}V{y+1}z'); s.path(g, f'M{x-w/2} {y}V{y-h*.62}q0 {-h*.38} {w/2-.6} {-h*.38}t{w/2-.6} {h*.38}V{y}z')
            for q in (.6, .44): s.rect_(x - w*.26, y - h*q, w*.46, 1, '#1d525a')
        s.body.append('</g>')
    grave(60, 126, 13, 18, -8, 0); grave(41, 119, 10, 14, 5, 1); grave(182, 126, 13, 19, 7, 0); grave(200, 119, 10, 14, -6, 1)
    s.rect_(163.4, 100, 1.6, 26, '#2f2036'); s.rect_(163.4, 100, 8, 1.4, '#2f2036'); s.glow(170.6, 107, 17, '#ffb648', .95); s.poly('#2f2036', (167.4, 103), (173.8, 103), (172.8, 101.4), (168.4, 101.4)); s.rect_(168, 103, 5.2, 7, '#ffd98a'); s.rect_(169.4, 104, 2.4, 5, '#fffbe0'); s.poly('#2f2036', (167.4, 110), (173.8, 110), (173.2, 111.6), (168, 111.6))
    for x in (52, 70, 78, 160, 174, 192, 28, 214): tuft(s, x, lambda _: 127 + abs(x - 120)*-.04, r.uniform(5, 8), '#8fe08c', '#23705c', 120)
    s.on('front')
    for x, y, w, o in ((40, 134, 120, .5), (196, 131, 130, .5), (120, 141, 200, .45)): s.glow(x, y, w*.6, '#c8ffb4', o, 9)
    for i in range(14): s.glow(f'{r.uniform(24, 216):.1f}', f'{r.uniform(40, 128):.1f}', 2.6, '#e6ff9a', 1)
    s.save('cave')
for draw in (mode_online, mode_boss, mode_cave): draw()
