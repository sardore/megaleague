"""카드 타일과 설명창의 등급별 풍경(src/styles/scenes/*.svg)을 만든다. python3 tools/build-tile-scenes.py
타일용은 240x100(가운데 100칸쯤만 보인다), 정보 화면용 src/scenery/*.js 는 360x240 이다.
정보 화면은 따로 움직이는 것(구름·물비늘·풀·오로라…)마다 층을 나눠 담는다. 층은 s.on(이름, 자리) 로 바꾼다.
wide 는 폰에서 가운데 185칸 · 위 168칸만 보이고 가로 화면에서는 전체가 보인다. 해·달은 캐릭터 머리 뒤(가운데)에 둔다."""
import json, math, pathlib, random, re
W, H = 240, 100
OUT = pathlib.Path(__file__).resolve().parent.parent / 'src/styles/scenes'
WIDE = OUT.parents[1] / 'scenery'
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
    def save(s, name):
        if W == 240: (OUT / f'{name}.svg').write_text(s.svg(*s.layers['sky']) + '\n'); return
        rows = ',\n'.join(f'  {json.dumps(k)}: [{", ".join(map(str, box))}, {json.dumps(s.svg(box, body))}]' for k, (box, body) in s.layers.items())
        (WIDE / f'{name[5:]}.js').write_text(f'// tools/build-tile-scenes.py 가 만든 파일. 층 이름: [x, y, 너비, 높이, 그림] (전체 360x240, 뒤에서 앞 순서)\nexport default {{\n{rows}\n}};\n')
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
OUT.mkdir(exist_ok=True); WIDE.mkdir(exist_ok=True)
for draw in (meadow, dunes, glacier, canyon, crystal): draw()

# ===== 정보 화면용 큰 풍경 =====
W, H = 360, 240
def cloud(s, x, y, w, lit, shade, sun, o=1, again=0):
    """밑이 평평한 뭉게구름. 해 쪽 어깨가 밝고 밑면은 그늘진다."""
    k = side(x, sun); lobes = [(-.36, .13), (-.17, .21), (.06, .27), (.27, .18), (.41, .1)]
    n = f'c{len(s.defs)}'; s.defs.append(f'<clipPath id="{n}"><path d="M{x-w} 0H{x+w}V{y}H{x-w}z"/></clipPath>')
    ring = lambda c, dx, dy, m: ''.join(f'<circle cx="{x+u*w+dx*r*w:.1f}" cy="{y-r*w*.42+dy*r*w:.1f}" r="{r*w*m:.1f}" fill="{c}"/>' for u, r in lobes)
    if x - w*.55 < 0 and not again: cloud(s, x + W, y, w, lit, shade, sun + W, o, 1)
    if x + w*.55 > W and not again: cloud(s, x - W, y, w, lit, shade, sun - W, o, 1)
    s.body.append(f'<g clip-path="url(#{n})" opacity="{o}">' + ring(shade, 0, 0, 1) + ring(mix(shade, lit, .55), k*.12, -.13, .86) + ring(lit, k*.26, -.28, .66) + '</g>')
def sun(s, x, y, r, core, glow):
    halo(s, x, y, *((round(r*m, 1), glow, o) for m, o in ((3.6, .1), (2.6, .14), (1.8, .22)))); s.disc(x, y, r, core)
def halo(s, x, y, *rings):   # 해무리는 숨 쉬듯 커졌다 작아진다. 본체는 다음 층에
    q = math.ceil(rings[0][0]); s.on('halo', (x-q, y-q, q*2, q*2))
    for r, c, o in rings: s.disc(x, y, r, c, o)
    s.on('disc', (x-60, y-40, 120, 80))
def tuft(s, x, f, h, lit, dark, sun, n=2):
    k = side(x, sun)
    for i in sorted(range(-n, n + 1), key=lambda i: -abs(i)):
        b, tip = x + i*h*.09, x + i*h*.3; L = h*(1 - abs(i)*.2)
        s.path(lit if i*k > 0 or not i else dark, f'M{b-h*.06:.1f} {f(b)+1:.1f}Q{b:.1f} {f(b)-L*.6:.1f} {tip:.1f} {f(x)-L:.1f}Q{b+h*.09:.1f} {f(b)-L*.5:.1f} {b+h*.07:.1f} {f(b)+1:.1f}z')
def water(s, y, h, *c): s.rect(y, h, s.grad(*c))
S0 = 180
def glints(s, r, x, y0, y1, w, c):   # 해 아래 물비늘: 가까울수록 넓고 성기다
    y, n = y0, 0
    while y < y1:
        s.on(f'glint{n % 2}', (S0 - 34, int(y0) - 2, 68, int(y1 - y0) + 8)); n += 1
        t = (y - y0)/(y1 - y0); L = w*(.35 + t)*r.uniform(.5, 1); cx = x + r.uniform(-1, 1)*w*.3*(.3 + t)
        s.poly(c, (cx-L, y), (cx, y-.35-t*.5), (cx+L, y), (cx, y+.35+t*.5)); y += 1.8 + t*3.4

def wide_meadow():
    r = random.Random(12); S = 180; s = Scene('#5f78cf', '#93a9ea', '#cfd3f6', '#f6e9ee', '#f6e9ee'); sun(s, S, 66, 15, '#fffaf0', '#ffffff')
    s.on('clouds', (0, 0, 360, 80))
    for x, y, w, o in ((112,42,54,.95),(262,58,62,.95),(20,60,70,.9),(338,34,64,.9),(166,24,30,.7)): cloud(s, x, y, w, '#ffffff', '#b4bfea', S, o)
    s.on('land')
    for x, w, h in ((50,130,62),(116,96,50),(250,120,66),(320,130,58),(180,90,32)): peak(s, x, 134, w, h, '#e9e4f8', '#bdc0e8', '#989fd6', '#ffffff', side(x, S))
    s.haze(98, 36, '#dfe0f6')
    for x, w, h in ((14,110,46),(90,90,30),(222,80,26),(284,110,42),(352,90,50)): peak(s, x, 138, w, h, '#aab8ea', '#8394d2', '#6878bd', None, side(x, S))
    s.haze(114, 24, '#c3ccf2')
    far = ground((0,124),(60,131),(140,136),(210,136),(290,129),(360,122)); hill(s, far, s.grad('#93acdf','#7089c8'), '#cbdaf6', S, 1.4)
    for x, h in ((92,13),(99,17),(106,12),(113,15),(121,10),(236,11),(243,16),(251,13),(259,19),(267,14),(276,17),(20,20),(32,16),(46,22),(60,17),(74,14),(292,18),(310,22),(330,17),(348,21)): pine(s, x, far, h, '#4e62a8', '#86a0dc', S)
    water(s, 137, 34, '#dfe6fb', '#a9bdee', '#7f98dc')   # 호수: 산과 하늘이 거꾸로 비친다
    for x, w, h in ((110,70,14),(250,86,18),(320,90,20),(40,90,20)): s.poly('#8fa3de', (x-w/2,137), (x+w/2,137), (x+w*.12,137+h*.6), (x,137+h), (x-w*.14,137+h*.55))
    s.poly('#b9c9f3', (0,137), (W,137), (W,138), (0,138)); glints(s, r, S, 139, 168, 13, '#ffffff'); s.on('front')
    left = ground((0,142),(60,147),(116,158),(158,172),(200,180),(360,190)); right = ground((0,192),(170,182),(214,170),(256,155),(306,146),(360,140))
    hill(s, right, s.grad('#7d93d3','#4a5da6','#3c4c92'), '#b9cbf2', S, 2); hill(s, left, s.grad('#7389cd','#46589f','#384888'), '#b0c3f0', S, 2)
    for x, h in ((262,24),(276,32),(291,26),(306,40),(324,31),(344,46)): pine(s, x, right, h, '#33437f', '#6a83c8', S)
    for x, h in ((100,20),(87,30),(72,24),(56,38),(38,30),(16,48)): pine(s, x, left, h, '#303f7a', '#647cc2', S)
    near = ground((0,176),(70,184),(150,196),(230,195),(300,184),(360,175)); hill(s, near, s.grad('#4d60a8','#2f3d7c','#28346c'), '#8ea4e2', S, 1.6)
    s.on('grass', (0, 160, 360, 50))
    for x in range(4, 360, 13): q = x + r.uniform(-4, 4); tuft(s, q, near, r.uniform(6, 13), '#7e95d8', '#4a5da4', S)
    for x in range(10, 360, 17):   # 꽃: 꽃잎 다섯, 해 쪽 잎이 밝다
        x += r.uniform(-5, 5); y = near(x) - r.uniform(3, 10); q = r.uniform(1.1, 1.8); s.poly('#4a5da4', (x-.3,y), (x+.3,y), (x+.3,near(x)+1), (x-.3,near(x)+1)); c = r.choice(('#ffd1e6','#fff3c9','#e4d7ff'))
        for a in range(5): s.disc(round(x + math.cos(a*1.257-1.57)*q,1), round(y + math.sin(a*1.257-1.57)*q,1), round(q*.72,2), c if math.cos(a*1.257-1.57)*side(x,S) > -.4 else mix(c,'#8a7fc4',.35))
        s.disc(round(x,1), round(y,1), round(q*.5,2), '#ffb84d')
    s.save('wide-meadow')

def wide_dunes():
    r = random.Random(3); S = 180; s = Scene('#f2a040', '#ffc65f', '#ffe39a', '#fff3cf', '#fff3cf'); sun(s, S, 68, 20, '#fffdf0', '#ffffff')
    s.on('clouds', (0, 0, 360, 80))
    for x, y, w in ((96,50,44),(280,44,56),(20,34,60),(344,66,50)): cloud(s, x, y, w, '#fff8e0', '#ffd183', S, .85)
    def mesa(x, w, t, y, c):   # 층리가 있는 바위산. 층 띠는 옆선을 따라 넓어진다
        k = side(x, S); hw = lambda v: w*(.34 + .16*((v - t)/(y - t))**1.6); lit, mid, dark, top = c
        ys = [t + (y - t)*i/6 for i in range(7)]; edge = lambda q: [(x + q*hw(v), v) for v in ys]
        s.poly(mid, *edge(-1), *edge(1)[::-1]); s.poly(dark, *edge(-k), *[(x - k*hw(v)*(.3 + .12*(i % 2)), v) for i, v in enumerate(ys)][::-1]); s.poly(lit, *edge(k), *[(x + k*hw(v)*(.42 + .14*(i % 2)), v) for i, v in enumerate(ys)][::-1])
        for f in (.2, .34, .62): v = t + (y - t)*f; s.poly(mix(dark, mid, .45), (x - hw(v), v), (x + hw(v), v), (x + hw(v + 1.6), v + 1.6), (x - hw(v + 1.6), v + 1.6))
        s.poly(top, (x - hw(t), t), (x + hw(t), t), (x + hw(t)*.86, t - 2.2), (x - hw(t)*.8, t - 2.2))
    s.on('land')
    for x, w, t in ((120,50,98),(252,44,92),(230,20,106)): mesa(x, w, t, 136, ('#ffdf9d','#f4bf74','#e3a45e','#fff1c6'))
    s.haze(104, 32, '#ffecb8')
    for x, w, t in ((34,96,78),(310,104,70),(90,34,104)): mesa(x, w, t, 142, ('#ffcf82','#e2a257','#c47e42','#fff0c0'))
    s.haze(118, 24, '#ffe2a2')
    def dune(peak_x, top, l, rr, y, lit, dark, sway):   # 능선 하나가 밝은 비탈과 그늘 비탈을 가른다
        s.path(s.grad(*lit), f'M{l} {y}C{l+(peak_x-l)*.45:.0f} {y-2} {peak_x-(peak_x-l)*.28:.0f} {top+3} {peak_x} {top}C{peak_x+(rr-peak_x)*.3:.0f} {top+5} {rr-(rr-peak_x)*.4:.0f} {y-5} {rr} {y}V{H}H{l}z')
        a, b, c = peak_x + sway, peak_x - sway*.7, peak_x + sway*.5; m = y - top
        far_x, q = (l, -1) if sway < 0 else (rr, 1)
        s.path(s.grad(*dark), f'M{peak_x} {top}C{a} {top+m*.3:.1f} {b} {top+m*.5:.1f} {c} {top+m*.9:.1f}S{peak_x-sway} {y+18} {peak_x-sway*1.6:.0f} {y+30}H{far_x}V{y}C{far_x-q*abs(far_x-peak_x)*(.45 if q < 0 else .4):.0f} {y-(2 if q < 0 else 5)} {peak_x+q*abs(far_x-peak_x)*(.28 if q < 0 else .3):.0f} {top+(3 if q < 0 else 5)} {peak_x} {top}z')
    dune(118, 124, -60, 250, 146, ('#ffe3a0','#f8c56c'), ('#eeb45c','#f3bf6a'), -22); dune(268, 119, 120, 430, 150, ('#ffdd94','#f4b959'), ('#e3a04a','#ecb058'), 24)
    lake = ground((0,150),(360,150)); s.path(s.grad('#8fd8d6','#3d9fb4'), 'M120 158C146 150 214 149 244 156C262 161 236 168 196 169S104 166 120 158z'); s.path('#fff4cf', 'M120 158C146 150 214 149 244 156C214 151.500 148 152.400 120 158z'); glints(s, r, S, 154, 167, 9, '#f4fff2')
    def palm(x, y, h, lean):
        k = side(x, S); tx, ty = x + lean, y - h; w = h*.035
        s.path('#8a5a34', f'M{x-w*1.4:.1f} {y}Q{x+lean*.1-w:.1f} {y-h*.6:.1f} {tx-w*.6:.1f} {ty}h{w*1.2:.1f}Q{x+lean*.1+w:.1f} {y-h*.6:.1f} {x+w*1.4:.1f} {y}z')
        for a, L in ((-1,.52),(-.55,.5),(.55,.5),(1,.52),(-.8,.36),(.8,.36),(0,.34)):
            ex, ey = tx + a*h*L, ty + (abs(a)-.75)*h*.42*(1 if L > .4 else -.6); mx, my = tx + a*h*L*.5, ty - h*.17
            s.path('#6f9a52' if a*k > 0 else '#3f7146', f'M{tx:.1f} {ty:.1f}Q{mx:.1f} {my:.1f} {ex:.1f} {ey:.1f}Q{mx:.1f} {my+h*.1:.1f} {tx:.1f} {ty:.1f}z')
        s.disc(round(tx-.8,1), round(ty+1,1), round(h*.035,1), '#a8683a'); s.disc(round(tx+1,1), round(ty+1.3,1), round(h*.035,1), '#c98547')
    s.on('palms', (70, 112, 220, 54))
    for x, y, h, l in ((108,161,34,7),(119,160,25,-4),(97,163,24,-6),(253,160,30,-6),(263,162,22,5)): palm(x, y, h, l)
    s.on('front'); dune(44, 150, -60, 230, 184, ('#ffcf78','#e9a245'), ('#cf853b','#dc9742'), -20); dune(322, 146, 160, 440, 186, ('#ffc96e','#e49a3f'), ('#c67a35','#d68d3d'), 22)
    near = ground((0,186),(70,188),(130,187),(200,185),(300,188),(360,184)); hill(s, near, s.grad('#c67c36','#8f4f27','#7b4123'), '#ffd07a', S, 1.8)
    for i in range(3): w = ground((0,199+i*13),(110,203+i*13),(200,208+i*12),(360,197+i*14)); xs = range(20+i*30, 330-i*20, 6); s.poly('#b56d31', *[(x, w(x)) for x in xs], *[(x, w(x) + 1.3*math.sin((x-20)/310*3.14)) for x in reversed(xs)])
    for x, h in ((78,21),(286,25),(24,30),(338,20)):
        y = near(x) + 1; k = side(x, S); q = h*.09; body = f'M{x-q:.1f} {y:.1f}v-{h}a{q:.1f} {q:.1f} 0 0 1 {2*q:.1f} 0v{h}zM{x-h*.38:.1f} {y-h*.76:.1f}a{q*.8:.1f} {q*.8:.1f} 0 0 1 {q*1.6:.1f} 0v{h*.2:.1f}h{h*.2:.1f}v{q*1.7:.1f}h-{h*.2+q*1.6:.1f}zM{x+h*.38:.1f} {y-h*.9:.1f}a{q*.8:.1f} {q*.8:.1f} 0 0 0 -{q*1.6:.1f} 0v{h*.24:.1f}h-{h*.2:.1f}v{q*1.7:.1f}h{h*.2+q*1.6:.1f}z'
        s.poly('#8f4f27', (x-q,y), (x+q,y), (x-k*h*.8,y+h*.2), (x-k*h*.95,y+h*.17)); s.path('#6d7436', body); s.poly('#b4a94e', (x+k*q*.35,y), (x+k*q,y), (x+k*q,y-h), (x+k*q*.35,y-h-q*.8)); s.disc(x, round(y-h-q*1.3,1), round(q*.7,1), '#ff8f7a')
    s.save('wide-dunes')

def wide_glacier():
    r = random.Random(5); S = 180; s = Scene('#12407f', '#2478bb', '#63bce6', '#c9f2fa', '#e4fbfd')
    for i in range(50): s.on(f'stars{i % 2}', (0, 0, 360, 100)); s.disc(round(r.uniform(0,W),1), round(r.uniform(0,58),1), round(r.uniform(.3,.8),2), '#ffffff', round(r.uniform(.35,.9),2))
    def aurora(y, h, c, ph, amp):   # 빛의 커튼: 아랫자락은 또렷하고 위로 갈수록 흩어진다. 주름마다 밝기가 다르다
        f = lambda x: y + amp*math.sin(x/38 + ph) + amp*.45*math.sin(x/15 + ph*2)
        s.on(f'aurora{(40, 58, 82).index(y)}', (-24, int(y - h - amp*1.5), 408, int(h + amp*3 + 3)))
        s.defs.append(f'<linearGradient id="g{len(s.defs)}" x2="0" y2="1"><stop stop-color="{c}" stop-opacity="0"/><stop offset=".8" stop-color="{c}" stop-opacity=".55"/><stop offset="1" stop-color="{c}" stop-opacity=".85"/></linearGradient>'); g = f'url(#g{len(s.defs)-1})'
        x = -26
        while x < W + 26: w = r.uniform(6, 13); L = h*r.uniform(.6, 1); s.body.append(f'<path fill="{g}" shape-rendering="crispEdges" d="M{x:.1f} {f(x):.1f}L{x+w:.1f} {f(x+w):.1f}V{f(x+w)-L:.1f}L{x:.1f} {f(x)-L:.1f}z"/>'); x += w
        s.poly(c, *[(x, f(x)) for x in range(-26, W+27, 4)], *[(x, f(x) + 1) for x in range(W+26, -27, -4)])
    aurora(58, 52, '#7dffd0', .4, 8); aurora(40, 38, '#b8a6ff', 2.1, 7); aurora(82, 34, '#8af4ff', 4, 5)
    halo(s, S, 70, (42, '#ffffff', .1), (29, '#ffffff', .16)); s.disc(S, 70, 16, '#f6ffff')
    for x, y, q in ((174,65,2.6),(185,74,3.4),(183,62,1.5)): s.disc(x, y, q, '#d6f1f8')
    s.on('land')
    for x, w, h in ((40,130,60),(104,90,42),(256,110,54),(330,130,66),(184,80,26)): peak(s, x, 140, w, h, '#e9fbff', '#a6daf2', '#7bb9e2', '#ffffff', side(x, S))
    s.haze(106, 34, '#d6f5fb')
    water(s, 139, 101, '#bdeefa', '#58b3e2', '#2a7cc0', '#174f94')
    def berg(x, y, w, h):
        k = side(x, S); d = h*.42
        s.poly('#4c9fd6', (x-w*.5,y), (x+w*.5,y), (x+w*.22,y+d*.6), (x-k*w*.04,y+d), (x-w*.26,y+d*.55)); s.poly('#9adcf4', (x+k*w*.1,y), (x+k*w*.5,y), (x+k*w*.22,y+d*.6), (x,y+d))
        for n in (.2, .42, .64): s.poly('#62b7e4', (x-w*.52*(1-n*.7),y+d*n), (x+w*.52*(1-n*.7),y+d*n), (x+w*.44*(1-n*.7),y+d*n+.8), (x-w*.44*(1-n*.7),y+d*n+.8))
        peak(s, x - k*w*.2, y, w*.62, h*.7, '#e2f7fd', '#73c2ea', '#3c8ccc', '#ffffff', k); peak(s, x, y, w, h, '#ffffff', '#8ad3f3', '#4596d4', '#ffffff', k); peak(s, x + k*w*.26, y, w*.5, h*.46, '#ffffff', '#a9e2f7', '#5aa9dd', None, k)
        s.poly('#f2fdff', (x-w*.52,y), (x+w*.52,y), (x+w*.48,y+1.2), (x-w*.48,y+1.2))
    for a in ((124,144,34,18),(236,143,28,15),(82,150,60,46),(286,151,70,54),(16,160,90,78),(350,160,84,72)): berg(*a)
    glints(s, r, S, 143, 184, 12, '#f2fdff')
    s.on('floes', (0, 150, 360, 90))
    def floe(x, y, w):   # 여러 각의 윗면 + 해 쪽이 밝은 옆면 + 물속 그림자
        n = 9; rim = [(x + math.cos(i/n*6.283 + .2)*w*.5*(1 if i % 2 else .88), y + math.sin(i/n*6.283 + .2)*w*.13*(1 if i % 3 else .8)) for i in range(n)]; t = w*.085
        front = sorted([p for p in rim if p[1] >= y - w*.03]); s.poly('#1b5ea6', *[(a, b + t*2.1) for a, b in rim])
        for (a, b), (c, d) in zip(front, front[1:]): s.poly('#a8e2f7' if ((a + c)/2 - x)*side(x, S) > 0 else '#5fb0de', (a,b), (c,d), (c,d+t), (a,b+t))
        s.poly('#effcff', *rim); s.poly('#ffffff', *[(x + (a-x)*.72 + side(x,S)*w*.06, y + (b-y)*.66 - .4) for a, b in rim])
    for a in ((136,160,20),(224,161,24),(112,171,34),(252,173,40),(44,184,62),(318,186,70),(180,190,104),(98,210,72),(262,219,80),(30,222,80)): floe(*a)
    s.save('wide-glacier')

def wide_canyon():
    r = random.Random(8); S = 180; s = Scene('#b8456f', '#ee7468', '#ffa972', '#ffdf9f', '#ffe9b6'); sun(s, S, 76, 22, '#fff9e2', '#fff2c0')
    s.on('clouds', (0, 0, 360, 80))
    for x, y, w in ((108,46,56),(258,38,66),(204,24,34),(30,24,60),(338,60,50)): cloud(s, x, y, w, '#ffd9a6', '#e0687a', S, .9)
    s.on('land')
    def tower(x, w, t, y, lit, mid, dark, top):
        k = side(x, S); e = lambda v, q: x + q*w*(.38 + .12*((v-t)/(y-t)))
        s.poly(mid, (e(t,-1),t), (e(t,1),t), (e(y,1),y), (e(y,-1),y)); s.poly(lit, (x+k*w*.12,t), (e(t,k),t), (e(y,k),y), (x+k*w*.18,y)); s.poly(dark, (e(t,-k),t), (x-k*w*.2,t), (x-k*w*.26,y), (e(y,-k),y)); s.poly(top, (e(t,-1),t), (e(t,1),t), (e(t,1)-k*w*.05,t-1.8), (e(t,-1)+w*.08,t-1.8))
        for f in (.18, .45): v = t + (y-t)*f; s.poly(mix(dark, mid, .5), (e(v,-1),v), (e(v,1),v), (e(v+1.4,1),v+1.4), (e(v+1.4,-1),v+1.4))
    for x, w, t in ((112,34,96),(136,18,106),(240,30,92),(262,22,102),(216,14,110),(90,24,88)): tower(x, w, t, 142, '#ffc08a', '#f59072', '#dd6f6c', '#ffe3ae')
    s.haze(104, 38, '#ffd09a')
    base = ground((0,150),(90,146),(180,140),(270,146),(360,150)); hill(s, base, s.grad('#f7a06b','#c9524f','#7a2844'), '#ffd59a', S, 1.2)
    # 강: 멀리서 가늘게 시작해 굽이마다 넓어진다
    s.path(s.grad('#fff0c0','#ffb487','#d8627a'), 'M179 141C166 145 204 148 196 153S140 160 146 169S224 180 214 194S104 214 92 240H262C258 222 286 206 278 190S196 178 200 168S228 156 214 150S186 146 181 141z')
    s.path('#fff3d0', 'M180 142C172 146 212 149 204 154S152 161 160 169S240 181 234 194S190 216 184 240H196C200 218 246 206 246 194S172 178 172 169S216 157 210 151S180 146 180 142z')
    def cliff(k, ledges):   # 층마다 윗면·앞면·해를 받는 옆면. 위층일수록 뒤로 물러난다
        X = lambda u: u if k > 0 else W - u; body, dark, lit, top_c = '#cc4c50', '#7e2748', '#ff9c64', '#ffd592'
        for i, (reach, t, b) in enumerate(ledges):
            back = ledges[i-1][0] if i else 0; f, l = mix(body, dark, i*.1), mix(lit, body, i*.09); jag = [(reach + r.uniform(-1.5, 2.5) + 4*v, t + (b - t)*v) for v in (0, .3, .55, .8, 1)]; ed = [(u - 11 - 2*(n % 2), v + 2.6) for n, (u, v) in enumerate(jag)]
            s.poly(f, (X(-2),t+2.6), *[(X(u),v) for u, v in ed], (X(-2),b+2.6)); s.poly(l, *[(X(u),v) for u, v in jag], *[(X(u),v) for u, v in ed[::-1]])
            for u in range(6, int(reach) - 20, 17):   # 바위기둥: 해를 받는 면과 그늘 면이 번갈아 온다
                u += r.uniform(-3, 3); w = r.uniform(6, 9); top, end = t + 4.2, b + 2.6
                s.poly(mix(lit, f, .74), (X(u),top), (X(u+w*.55),top), (X(u+w*.7),end), (X(u-.6),end)); s.poly(mix(dark, f, .55), (X(u-w*.5),top), (X(u),top), (X(u-.6),end), (X(u-w*.35),end))
            for v in (.3, .62): y = t + (b-t)*v; u = reach + 4*v; s.poly(mix(dark, f, .4), (X(-2),y+2.6), (X(u-12),y+2.6), (X(u-12),y+4.2), (X(-2),y+4.2)); s.poly(mix(l, dark, .28), (X(u-12),y+2.6), (X(u+.4),y), (X(u+.6),y+1.4), (X(u-12),y+4.2))
            a = max(back - 14, -2); s.poly(top_c, (X(-2),t+2.6), (X(ed[0][0]),t+2.6), (X(jag[0][0]),t), (X(back+3),t-2.6) if i else (X(reach-8),t-3), (X(a),t-.4) if i else (X(-2),t-3)); s.poly(mix(dark, f, .2), (X(-2),t+2.6), (X(ed[0][0]),t+2.6), (X(ed[0][0]),t+4.2), (X(-2),t+4.2))
    cliff(1, ((92,52,80),(104,80,112),(116,112,150))); cliff(-1, ((84,40,72),(98,72,108),(114,108,150)))
    # 폭포: 오른쪽 턱에서 떨어져 물보라를 낸다
    fx = W - 86; s.path(s.grad('#fff6dd','#ffd0a8','#fff0dc'), f'M{fx-5} 71C{fx-7} 74 {fx-8} 80 {fx-7} 110L{fx-9} 152H{fx+7}L{fx+6} 110C{fx+7} 82 {fx+6} 74 {fx+5} 70z')
    for q in (-3.5, 0, 3): s.path('#ffffff', f'M{fx+q-.6} 74L{fx+q*1.3-1:.1f} 150h1.6L{fx+q+.6} 74z')
    s.on('mist', (fx-22, 138, 44, 26))
    for x, y, q in ((-12,153,5),(-4,151,6.5),(5,152,6),(12,154,4.4),(0,155,6)): s.disc(fx+x, y, q, '#ffe9d2', .85)
    s.on('land')
    for x, y in ((66,50),(40,49),(286,38),(312,37),(92,78)):   # 턱 위의 나무
        h = 13; s.poly('#5f2440', (x-.8,y), (x+.8,y), (x+.6,y-h*.6), (x-.6,y-h*.6)); k = side(x, S)
        for dx, dy, q in ((-3.6,.62,3.6),(3.6,.62,3.6),(0,.88,4.4)): s.disc(x+dx, round(y-h*dy,1), q, '#8c3a48'); s.disc(round(x+dx+k*1,1), round(y-h*dy-1,1), round(q*.68,1), '#e8785a')
    # 물결: 강을 따라 늘어놓고 세 층으로 나눠 차례로 켠다. 하류로 흘러가 보인다
    P, seq = ((180,142),(172,146),(212,149),(204,154),(196,159),(152,161),(160,169),(168,177),(240,181),(234,194),(228,207),(190,216),(184,240)), 0
    for g in range(4):
        a, b, c, d = P[g*3:g*3+4]; steps = 5 + g*2
        for i in range(steps):
            at = lambda t: tuple(a[n]*(1-t)**3 + 3*b[n]*t*(1-t)**2 + 3*c[n]*t*t*(1-t) + d[n]*t**3 for n in (0, 1)); (x, y), (u, v) = at(i/steps), at((i + .55)/steps)
            s.on(f'flow{seq % 3}', (130, 136, 124, 104)); seq += 1; z = .35 + (y - 142)/98*2.6; L = math.hypot(u-x, v-y) or 1; nx, ny = -(v-y)/L*z, (u-x)/L*z*.6; off = ((seq*7) % 5 - 2)*z*.9
            s.poly('#ffffff', (x+off, y), ((x+u)/2+nx+off, (y+v)/2+ny), (u+off, v), ((x+u)/2-nx+off, (y+v)/2-ny))
    s.on('front')
    lb = ground((0,164),(60,170),(100,190),(130,214),(160,240),(360,240)); rb = ground((0,240),(210,240),(240,212),(270,188),(310,168),(360,160))
    hill(s, lb, s.grad('#c2494e','#7a2746','#5c1b3c'), '#ffab72', S, 2); hill(s, rb, s.grad('#c2494e','#7a2746','#5c1b3c'), '#ffab72', S, 2)
    s.on('grass', (0, 140, 360, 90))
    for f, xs in ((lb, (16,42,70,92,112)), (rb, (262,286,310,338))):
        for x in xs: tuft(s, x, f, r.uniform(9, 16), '#ff9a68', '#93324c', S)
    # 캐릭터가 서는 너럭바위
    s.poly('#5c1b3c', (128,193), (140,187), (222,187), (234,193), (224,206), (190,213), (150,210), (134,203)); s.poly('#a63a4c', (128,193), (180,199), (190,213), (150,210), (134,203)); s.poly('#c2494e', (180,199), (234,193), (224,206), (190,213)); s.poly('#ffb27a', (128,193), (142,186), (176,184), (220,186), (234,193), (180,199)); s.poly('#ffd592', (146,187), (176,185.4), (214,187.400), (180,190))
    s.save('wide-canyon')

def wide_crystal():
    r = random.Random(21); S = 180; s = Scene.__new__(Scene); s.shine = []; s.__init__('#150c4a', '#3a2193', '#7d45cf', '#d58cf0', '#f3b9f4')
    s.path(s.grad('#ff9cf000','#ff9cf055','#8fe4ff00'), 'M-10 70C60 10 130 60 200 26S320 -6 370 20V60C320 40 260 66 200 70S70 60 -10 116z')   # 은하수
    for i in range(120):
        s.on(f'stars{i % 2}', (0, 0, 360, 100)); x, y = r.uniform(0,W), r.uniform(0,96)
        if math.hypot(x - S, y - 66) > 30: s.disc(round(x,1), round(y,1), round(r.uniform(.25,.95),2), r.choice(('#ffffff','#ffffff','#ffd9ff','#bff1ff')), round(r.uniform(.4,1),2))
    for x, y, q in ((112,30,4),(258,22,5),(236,58,3),(22,34,4.6),(338,40,4)): s.path('#ffffff', f'M{x} {y-q}Q{x+q*.12:.1f} {y-q*.12:.1f} {x+q} {y}Q{x+q*.12:.1f} {y+q*.12:.1f} {x} {y+q}Q{x-q*.12:.1f} {y+q*.12:.1f} {x-q} {y}Q{x-q*.12:.1f} {y-q*.12:.1f} {x} {y-q}z')
    halo(s, S, 66, (44, '#ffffff', .07), (33, '#ffffff', .1))
    ring = lambda d, c, w, o: s.body.append(f'<path fill="none" stroke="{c}" stroke-width="{w}" opacity="{o}" d="{d}"/>')
    # 고리 행성: 고리 뒤 → 몸 → 고리 앞
    back_, front_ = 'M138 78A44 9 -16 0 1 222 54', 'M138 78A44 9 -16 0 0 222 54'
    ring(back_, '#c79bf5', 5, .8); ring(back_, '#ffe6ff', 1.4, .9); n = f'p{len(s.defs)}'; s.defs.append(f'<clipPath id="{n}"><circle cx="{S}" cy="66" r="23"/></clipPath>')
    s.body.append(f'<g clip-path="url(#{n})"><path fill="#e9b9f6" d="M150 40h60v52h-60z"/><path fill="#fbe0fb" d="M150 40H214L206 52Q178 64 150 62z"/><path fill="#ffc9e4" d="M150 68Q182 70 210 54V61Q184 77 150 75z"/><path fill="#c98fe8" d="M150 80Q186 82 210 66V92H150z"/><circle cx="170" cy="56" r="28" fill="#fff" opacity=".22"/></g>')
    ring(front_, '#d9b0fa', 5, 1); ring(front_, '#fff2ff', 1.4, 1)
    def shard(x, f, w, h, lean, pal, shade=None):   # 육각 수정: 세 옆면과 위 세 면. 밑변은 땅을 따른다
        a, b, c = pal; k = side(x, S); q = .8; y = f(x)
        def p(u, t): px = x + k*u*w; return (px + lean*t, f(px) + .8 - h*t if not t else y - h*t)
        if shade: s.poly(shade, p(-.5,0), p(.5,0), (x - k*w*.6, f(x - k*w*.6) + w*.45), (x - k*w*2.1, f(x - k*w*2.1) + w*.3))
        s.poly(c, p(-.5,0), p(-.18,0), p(-.18,q-.04), p(-.5,q)); s.poly(b, p(-.18,0), p(.24,0), p(.24,q-.05), p(-.18,q-.04)); s.poly(a, p(.24,0), p(.5,0), p(.5,q), p(.24,q-.05)); s.poly(mix(c,'#ffffff',.18), p(-.5,q*.55), p(-.18,q*.3), p(-.18,q*.42), p(-.5,q*.68))
        tip = p(.05,1); s.poly(mix(c,b,.5), p(-.5,q), p(-.18,q-.04), tip); s.poly(mix(b,'#ffffff',.35), p(-.18,q-.04), p(.24,q-.05), tip); s.poly(mix(a,'#ffffff',.6), p(.24,q-.05), p(.5,q), tip); s.poly('#ffffff', p(-.1,.1), p(-.05,.1), p(-.05,q-.12), p(-.1,q-.2))
        if pal is not far and w > 11: s.shine.append((p(.24,q-.05), p(.5,q), p(.5,q*.55), p(.24,q*.5), tip, p(-.18,q-.04)))
    far, midp, warm = ('#f0c4ff','#c18cf0','#9a68d8'), ('#aef3ff','#a074f4','#5e3cbc'), ('#ffd0ec','#ee7fd0','#9a3fae')
    def island(x, y, w):   # 떠 있는 섬: 윗면 풀밭, 아래로 뾰족한 바위
        k = side(x, S); e = [(-.5,0), (-.34,.24), (-.2,.2), (-.06,.52), (.1,.3), (.24,.36), (.4,.12), (.5,0)]
        s.poly('#5a34a8', *[(x + a*w, y + b*w) for a, b in e]); s.poly('#a56ee6', (x+k*.08*w,y), (x+k*.5*w,y), (x+k*.38*w,y+.13*w), (x+k*.22*w,y+.32*w), (x+k*.1*w,y+.2*w)); s.path('#ecb8ff', f'M{x-w*.5:.1f} {y}Q{x} {y-w*.16:.1f} {x+w*.5:.1f} {y}Q{x} {y+w*.1:.1f} {x-w*.5:.1f} {y}z')
        g = lambda _: y - w*.03
        for u, sw, h, l in ((-.18,.1,.36,-1.5),(.1,.13,.52,1),(.25,.07,.24,2)): shard(x + u*w, g, sw*w, h*w, l, midp)
    s.on('isles', (30, 22, 300, 90)); island(112, 74, 30); island(262, 88, 24); island(58, 58, 36); island(300, 48, 30)
    s.on('land')
    back = ground((0,136),(70,130),(130,137),(180,139),(236,136),(300,129),(360,134)); low = lambda x: back(x) + 3
    for x, w, h, l in ((60,18,58,-6),(84,14,42,5),(104,11,28,-3),(126,8,18,2),(232,9,22,-2),(252,13,38,4),(274,16,56,-5),(296,20,66,6),(20,20,70,4),(340,20,60,-6)): shard(x, low, w, h, l, far)
    s.haze(100, 38, '#dc9cf6'); hill(s, back, s.grad('#b06ae6','#6f3cbc'), '#f0c4ff', S, 1.6)
    s.path(s.grad('#ffd6ff','#9ae9ff','#7b6cf0'), 'M112 158C136 147 226 146 250 156S262 172 214 175S92 170 112 158z'); s.path('#fff2ff', 'M112 158C136 147 226 146 250 156C222 149 142 150 112 158z'); glints(s, r, S, 152, 173, 10, '#ffffff')   # 빛나는 샘
    s.on('land2')
    mid = ground((0,160),(60,162),(112,168),(180,178),(248,168),(304,161),(360,158))
    for x, w, h, l, p in ((92,13,34,5,midp),(76,20,64,-6,midp),(60,12,30,-6,warm),(24,26,96,-8,midp),(44,14,40,6,warm),(110,8,18,3,warm),(262,12,32,-4,midp),(280,21,72,6,midp),(298,12,34,7,warm),(330,26,92,8,midp),(312,13,38,-5,midp),(246,8,17,-3,warm)): shard(x, mid, w, h, l, p, '#6a37b8')
    hill(s, mid, s.grad('#8a4fd4','#48259a','#2d1670'), '#e2a8ff', S, 1.8)
    near = ground((0,186),(80,190),(180,202),(280,190),(360,184))
    for x, w, h, l, p in ((14,20,46,-6,warm),(34,13,30,4,midp),(128,8,16,-2,midp),(226,9,19,3,warm),(326,14,34,-5,midp),(346,21,50,6,warm)): shard(x, near, w, h, l, p, '#3d1f8a')
    hill(s, near, s.grad('#5a30ac','#2c1770','#1f0f58'), '#c08cfa', S, 1.8); 
    for i, (a, b, c, d, tip, e) in enumerate(s.shine): s.on(f'gleam{i % 3}', (0, 40, 360, 150)); s.poly('#ffffffcc', a, b, c, d); s.poly('#ffffffcc', e, a, tip)
    s.save('wide-crystal')
for draw in (wide_meadow, wide_dunes, wide_glacier, wide_canyon, wide_crystal): draw()
