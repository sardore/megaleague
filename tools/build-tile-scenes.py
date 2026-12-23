"""카드 타일과 설명창의 등급별 풍경(src/styles/scenes/*.svg)을 만든다. python3 tools/build-tile-scenes.py
화면 240x100. 타일은 가운데 100칸쯤만 보이고 설명창은 전체가 보인다. 가운데 아래는 캐릭터 자리라 비워 둔다."""
import pathlib, random
OUT = pathlib.Path(__file__).resolve().parent.parent / 'src/styles/scenes'
def mix(a, b, t):
    return '#' + ''.join(f'{round(int(a[i:i+2],16)*(1-t)+int(b[i:i+2],16)*t):02x}' for i in (1, 3, 5))
class Scene:
    def __init__(s, *sky): s.defs, s.body = [], []; s.rect(0, 100, s.grad(*sky))
    def grad(s, *stops):
        k = f'g{len(s.defs)}'
        s.defs.append(f'<linearGradient id="{k}" x2="0" y2="1">' + ''.join(f'<stop offset="{i/(len(stops)-1):.2f}" stop-color="{c[:7]}"' + (f' stop-opacity="{int(c[7:],16)/255:.2f}"' if len(c) > 7 else '') + '/>' for i, c in enumerate(stops)) + '</linearGradient>')
        return f'url(#{k})'
    def rect(s, y, h, c): s.body.append(f'<path fill="{c}" d="M0 {y}h240v{h}H0z"/>')
    def poly(s, c, *p): s.body.append(f'<path fill="{c}" d="M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in p) + 'z"/>')
    def path(s, c, d): s.body.append(f'<path fill="{c}" d="{d}"/>')
    def disc(s, x, y, r, c, o=1): s.body.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"' + (f' opacity="{o}"' if o < 1 else '') + '/>')
    def haze(s, y, h, c): s.rect(y, h, s.grad(c + '00', c + 'dd'))
    def save(s, name): (OUT / f'{name}.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 100" preserveAspectRatio="xMidYMax slice"><defs>' + ''.join(s.defs) + '</defs>' + ''.join(s.body) + '</svg>\n')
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
    xs = range(0, 241, 4); s.poly(fill, *[(x, f(x)) for x in xs], (240, 100), (0, 100))
    t = lambda x: thick * min(1, max(0, .35 + (f(x + 3) - f(x - 3)) * max(-1, min(1, (sun - x) / 30)) * .9))
    s.poly(rim, *[(x, f(x)) for x in xs], *[(x, f(x) + t(x)) for x in reversed(xs)])
def side(x, sun): return 1 if sun > x else -1
def pine(s, x, f, h, dark, lit, sun):
    y = f(x) + .5; k = side(x, sun)
    s.poly(mix(dark, '#201238', .3), (x - .7, y), (x + .7, y), (x + .7, y - 4), (x - .7, y - 4))
    for i in range(3):
        b, w = y - 2 - h*.25*i, h*(.3 - .065*i); t = b - h*.42
        s.poly(dark, (x - w, b), (x, b + .7), (x + w, b), (x, t)); s.poly(lit, (x + k*w*.12, b + .6), (x + k*w, b), (x, t))

def meadow():
    r = random.Random(4); s = Scene('#7f8fd6', '#aebbe8', '#e5dff2'); S = 152; s.disc(S, 34, 17, '#ffffff', .18); s.disc(S, 34, 10, '#fff6df', .95)
    for x, w, h in ((14,70,34),(62,64,26),(196,76,38),(236,60,30),(128,80,20)): peak(s, x, 66, w, h, '#dcd6f0', '#b3b4de', '#959bd0', '#f7f5ff', side(x, S))
    s.haze(44, 22, '#d9d8f2')
    for x, w, h in ((34,70,20),(92,50,11),(214,80,22),(166,54,12)): peak(s, x, 72, w, h, '#a9b4e0', '#7f8cc6', '#6571b0', None, side(x, S))
    s.haze(56, 16, '#b9c1ea')
    far = ground((0,66),(56,62.5),(118,68),(200,63.5),(240,65)); hill(s, far, s.grad('#8ea5d8','#6b80be'), '#c3d2f0', S, 1.2)
    for x, h in ((60,12),(67,10),(74,14),(54,8),(166,11),(173,15),(181,10),(12,14),(22,10),(212,14),(226,11)): pine(s, x, far, h, '#4c5c9e', '#7f94d0', S)
    hill(s, ground((0,81),(60,75),(132,80.5),(210,75),(240,77)), s.grad('#7288c6','#4b5c9f'), '#a5b9e8', S)
    near = ground((0,91),(48,88.5),(132,93),(204,89),(240,90)); hill(s, near, s.grad('#52639f','#38457f'), '#7c8fce', S, .8)
    for c in (6, 27, 44, 71, 96, 158, 186, 203, 226):   # 풀은 다발로, 뿌리는 능선에
        for k in (-1, 0, 1): x = c + k*1.3; L = r.uniform(2, 4) * (1 if k else 1.3); s.poly('#6c80bf' if k*side(c, S) > 0 else '#52639f', (x - .7, near(x) + .5), (x + .7, near(x) + .5), (x + k*1.3, near(x) - L))
    s.save('meadow')
def dunes():
    S = 146; s = Scene('#f6b94e', '#ffd77f', '#fff0c0'); s.disc(S, 36, 30, '#ffffff', .16); s.disc(S, 36, 22, '#ffffff', .2); s.disc(S, 36, 14, '#fffbe4')
    for x, w, t in ((8,56,40),(240,44,46),(203,46,36)):   # 메사: 가장자리는 모두 같은 옆선을 따른다
        k = side(x, S); e = lambda y, u=1: x + k*u*w*(.36 + .14*(y - t)/(68 - t))
        s.poly('#e8b25c', (e(t,-1),t), (e(t),t), (e(68),68), (e(68,-1),68)); s.poly('#d1924a', (e(t,-1),t), (x - k*w*.1,t), (x - k*w*.14,54), (x - k*w*.05,68), (e(68,-1),68)); s.poly('#f7cd7c', (x + k*w*.2,t), (e(t),t), (e(68),68), (x + k*w*.3,68), (x + k*w*.17,54))
        s.poly('#fff0bd', (e(t,-1),t), (e(t),t), (e(t+1.5),t+1.5), (e(t+1.5,-1),t+1.5)); s.poly('#d1924a', (x + k*w*.19,t+7), (e(t+7),t+7), (e(t+8.4),t+8.4), (x + k*w*.18,t+8.4))
    s.haze(48, 20, '#ffe7ab')
    def dune(d_lit, d_dark, lit, dark, rim, rimd): s.path(lit, d_lit); s.path(dark, d_dark); s.path(rim, rimd)
    dune('M0 66C40 56 70 54 92 58C130 66 180 66 240 60V100H0z','M92 58C84 64 98 70 74 78C50 86 20 84 0 86V66C40 56 70 54 92 58z',s.grad('#ffd98a','#f2b252'),s.grad('#dc9a45','#e8ac50'),'#fff6d2','M0 66C40 56 70 54 92 58C70 55.2 40 57.4 0 67z')
    dune('M20 92C70 83 140 66 184 68C206 72 224 74 240 74V100H20z','M184 68C172 76 190 80 164 88C140 95 100 92 40 100H20V92C70 83 140 66 184 68z',s.grad('#ffcf74','#eda543'),s.grad('#cd8538','#dd9a42'),'#fff1c4','M20 92C70 83 140 66 184 68C140 67.4 70 84.6 20 93.4z')
    hill(s, ground((0,91),(44,86),(116,96),(180,97),(240,89)), s.grad('#b8702f','#9a5727'), '#f4bd62', S, 1.3)
    for x, y, h in ((60,69,10),(222,70,13),(17,71,8)):   # 선인장: 해 반대쪽으로 그림자
        k = side(x, S); s.poly('#c07c34' if x < 100 else '#e09a40', (x-1.3,y), (x+1.3,y), (x-k*h*.9+.8,y+2.2), (x-k*h*.9-.8,y+1.8))
        s.path('#8a7a3a', f'M{x-1.3} {y}v-{h}a1.3 1.3 0 0 1 2.6 0v{h}zM{x-4} {y-h*.75:.1f}h1.5v2.6h2v1.6h-3.5zM{x+4} {y-h*.9:.1f}h-1.5v3h-2v1.6h3.5z'); s.poly('#c9b25c', (x+k*.4,y), (x+k*1.3,y), (x+k*1.3,y-h), (x+k*.4,y-h-1))
    s.save('dunes')
def glacier():
    S = 128; s = Scene('#2f86cf', '#6cc3ee', '#d3f5fb')
    s.path(s.grad('#a5ffe0bb','#a5ffe000'), 'M0 14C40 2 74 26 116 14S196 4 240 18V44C196 32 160 42 116 40S40 32 0 44z'); s.path(s.grad('#d6c6ff88','#d6c6ff00'), 'M0 6C50 -6 96 18 140 6S210 4 240 6V28C200 20 170 30 140 26S50 14 0 28z')
    s.disc(S, 38, 15, '#ffffff', .22); s.disc(S, 38, 8.5, '#f4feff')
    for x, w, h in ((40,80,40),(112,74,22),(206,90,42)): peak(s, x, 68, w, h, '#e8fbff', '#a9dcf3', '#7fbfe6', '#ffffff', side(x, S))
    s.haze(48, 20, '#cdf1fb')
    s.rect(68, 32, s.grad('#a5e6f8', '#3d9ad8', '#2470b8'))
    for x, w, h in ((10,60,44),(76,40,20),(164,42,22),(228,64,48)):
        k = side(x, S); y = 71.5; q = h*.42   # 물에 비친 모습: 밝은 면이 같은 쪽에 온다
        s.poly('#4b9fd8', (x-w*.5,y), (x+w*.5,y), (x+k*w*.04,y+q)); s.poly('#a4def5', (x+k*w*.08,y), (x+k*w*.5,y), (x+k*w*.04,y+q))
        for n in (.3, .55, .78): s.poly('#5fb6e6', (x-w*.5*(1-n)-3,y+q*n), (x+w*.5*(1-n)+3,y+q*n), (x+w*.5*(1-n),y+q*n+.7), (x-w*.5*(1-n),y+q*n+.7))
        peak(s, x, y, w, h, '#ffffff', '#7ccbf0', '#3f92d2', '#ffffff', k); s.poly('#e4faff', (x-w*.5-1,y), (x+w*.5+1,y), (x+w*.5,y+.8), (x-w*.5,y+.8))
    for x, y, w in ((60,84,24),(150,81,18),(182,90,32),(104,94,34),(20,93,24)):   # 유빙: 윗면과 두께
        e = [(x-w/2,y), (x-w*.2,y+1.3), (x+w*.18,y+1), (x+w/2,y)]; t = w*.1
        s.poly('#1f66ac', *[(a, b + t*1.7) for a, b in e], (x+w*.42,y+t*2.3), (x-w*.4,y+t*2.3))
        s.poly('#6dbbe6', e[0], e[1], (e[1][0],e[1][1]+t), (x-w*.45,y+t)); s.poly('#4a9bd4' if x > S else '#9ad8f3', e[1], e[2], (e[2][0],e[2][1]+t), (e[1][0],e[1][1]+t)); s.poly('#9ad8f3' if x < S else '#5daee0', e[2], e[3], (x+w*.45,y+t), (e[2][0],e[2][1]+t))
        s.poly('#f2fdff', *e, (x+w*.3,y-2.2), (x-w*.25,y-2.6))
    s.save('glacier')
def canyon():
    s = Scene('#e2607a', '#ff9d70', '#ffe0a0'); s.disc(120, 42, 34, '#fff2c0', .16); s.disc(120, 42, 25, '#fff2c0', .22); s.disc(120, 42, 16, '#fff6d6')
    for x, w, t in ((60,30,44),(92,16,52),(152,18,50),(186,34,42)): s.poly('#f58d6c', (x-w/2,72), (x-w*.4,t), (x+w*.4,t), (x+w/2,72)); k = side(x, 120); s.poly('#ffbd85', (x+k*w*.1,t), (x+k*w*.4,t), (x+k*w/2,72), (x+k*w*.14,72)); s.poly('#ffdca6', (x-w*.4,t), (x+w*.4,t), (x+w*.405,t+1), (x-w*.405,t+1))
    s.haze(46, 26, '#ffc78c')
    def cliff(k, ledges):   # 층마다 윗면(턱), 앞면, 해를 받는 옆면. 위층일수록 뒤로 물러난다
        x0 = 0 if k > 0 else 240; body, dark, lit, top_c = '#c9484f', '#8c2b48', '#ff9a64', '#ffd08c'
        X = lambda u: x0 + k*u
        for i, (reach, t, b) in enumerate(ledges):
            back = ledges[i-1][0] if i else 0; f, l = mix(body, dark, i*.12), mix(lit, body, i*.13)
            s.poly(f, (X(0),t), (X(reach-7),t), (X(reach-5),b), (X(0),b)); s.poly(l, (X(reach-7),t), (X(reach),t-1.6), (X(reach+3),b-1.8), (X(reach-5),b))
            s.poly(top_c, (X(0),t), (X(reach-7),t), (X(reach),t-1.6), (X(reach-5),t-2.4), (X(0),t-2.4)) if not i else s.poly(top_c, (X(0),t), (X(reach-7),t), (X(reach),t-1.6), (X(back+2.5),t-2), (X(back-5),t-.6), (X(0),t-.6))
            s.poly(mix(dark, f, .35), (X(0),t), (X(reach-7),t), (X(reach-6.8),t+1.6), (X(0),t+1.6))
            for j, u in enumerate((reach-18-i*3, reach-37-i)): d = (b-t)*(.95 if (i+j) % 2 else .6); s.poly(mix(dark, f, .2), (X(u-2.2),t+1.4), (X(u+2.2),t+1.4), (X(u+.8),t+d), (X(u-.6),t+d)); s.poly(mix(lit, f, .55), (X(u-2.2),t+1.4), (X(u-3.2),t+1.4), (X(u-.6),t+d))
    cliff(1, ((50,28,42),(60,42,58),(72,58,77))); cliff(-1, ((46,22,38),(58,38,56),(74,56,77)))
    base = ground((0,77),(80,73.5),(120,70.8),(160,73.5),(240,77)); s.poly('#8c2b48', *[(x, base(x) - 1.3) for x in range(0, 77, 4)], (76, 80), (0, 80)); s.poly('#8c2b48', *[(x, base(x) - 1.3) for x in range(164, 241, 4)], (240, 80), (164, 80)); hill(s, base, s.grad('#f28a5e','#b9434f'), '#ffc388', 120, 1)
    s.path(s.grad('#fff0b8','#ff9f78'), 'M119.6 71C112 74 132 76 124 80S88 88 104 100H152C140 92 150 86 141 81S126 74 120.4 71z'); s.path('#ffffffaa', 'M120.4 72C118 75 134 77 128 81S104 90 114 100H118C110 90 136 86 132 81S122 75 120.4 72z')
    s.path(s.grad('#8c2b48','#5f1c3e'), 'M0 88L20 85L34 90L62 93L84 100H0z'); s.poly('#e8685a', (0,88), (20,85), (34,90), (20,87), (0,90)); s.path(s.grad('#8c2b48','#5f1c3e'), 'M240 86L216 84L200 91L176 94L160 100H240z'); s.poly('#e8685a', (240,86), (216,84), (200,91), (216,86), (240,88))
    s.save('canyon')
def crystal():
    r = random.Random(9); s = Scene('#2a1a78', '#6c3ec4', '#d58cf0'); S = 94
    for _ in range(46):
        x, y = r.uniform(0,240), r.uniform(0,46)
        if abs(x - S) + abs(y - 26) > 26: s.disc(round(x,1), round(y,1), round(r.uniform(.25,.8),2), '#ffffff', round(r.uniform(.4,1),2))
    s.disc(S, 26, 17, '#ffffff', .1); s.disc(S, 26, 12, '#ffe9ff')
    for x, y, c in ((90,22,2.6),(98,29,3.4),(97,19.5,1.4),(88.5,30.5,1.7)): s.disc(x, y, c, '#dcb8f0'); s.disc(x+.35, y+.35, c*.8, '#e8caf6')
    def shard(x, f, w, h, lean, pal, shade=None):   # 육각 수정: 세 옆면과 위 세 면. 밑변은 땅을 따른다
        a, b, c = pal; k = side(x, S); q = 1 - .2; y = f(x)
        def p(u, t): px = x + k*u*w; return (px + lean*t, f(px) + .5 - h*t if not t else y - h*t)
        if shade: s.poly(shade, p(-.5,0), p(.5,0), (x - k*w*.6, f(x - k*w*.6) + w*.45), (x - k*w*2.1, f(x - k*w*2.1) + w*.3))
        s.poly(c, p(-.5,0), p(-.18,0), p(-.18,q-.04), p(-.5,q)); s.poly(b, p(-.18,0), p(.24,0), p(.24,q-.05), p(-.18,q-.04)); s.poly(a, p(.24,0), p(.5,0), p(.5,q), p(.24,q-.05))
        tip = p(.05,1); s.poly(mix(c,b,.5), p(-.5,q), p(-.18,q-.04), tip); s.poly(mix(b,'#ffffff',.35), p(-.18,q-.04), p(.24,q-.05), tip); s.poly(mix(a,'#ffffff',.6), p(.24,q-.05), p(.5,q), tip); s.poly('#ffffff', p(-.1,.1), p(-.05,.1), p(-.05,q-.12), p(-.1,q-.2))
    far, midp = ('#e8b4ff','#b880ea','#9462d2'), ('#a9f0ff','#9a6cf0','#5e3cbc')
    back = ground((0,68),(38,64.5),(84,69),(124,66.5),(170,69),(212,64.5),(240,67)); low = lambda x: back(x) + 2
    for x, w, h, l in ((30,11,34,-4),(46,9,24,4),(70,8,18,-3),(172,9,22,3),(196,12,36,4),(214,9,26,-3),(120,7,12,2)): shard(x, low, w, h, l, far)
    s.haze(46, 24, '#c98af0'); hill(s, back, s.grad('#a562e0','#6a38b8'), '#e6b2ff', S, 1.4)
    mid = ground((0,82),(30,85),(76,81),(120,84),(174,81),(216,85),(240,83))
    for x, w, h, l in ((24,12,30,6),(8,17,50,-6),(72,7,14,3),(64,9,22,-4),(170,8,17,-3),(178,10,26,4),(218,13,34,-5),(234,17,54,5)): shard(x, mid, w, h, l, midp, '#5a2ea8')
    hill(s, ground((0,89),(50,85.5),(100,91),(150,90.5),(198,86),(240,88)), s.grad('#5a30ac','#2c1770'), '#b684f4', S, 1.4)
    s.save('crystal')
OUT.mkdir(exist_ok=True)
for draw in (meadow, dunes, glacier, canyon, crystal): draw()
