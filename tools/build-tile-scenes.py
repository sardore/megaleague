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
def pine(s, x, y, h, dark, lit):
    s.path(mix(dark, '#201238', .3), f'M{x-.7:.1f} {y}h1.4v-4h-1.4z')
    for i in range(3):
        b, w = y - 2.5 - h*.25*i, h*(.3 - .065*i); t = b - h*.42
        s.poly(dark, (x - w, b), (x + w, b), (x, t)); s.poly(lit, (x + w*.15, b), (x + w, b), (x, t))

def meadow():
    r = random.Random(4); s = Scene('#7f8fd6', '#aebbe8', '#e5dff2'); s.disc(152, 34, 17, '#ffffff', .18); s.disc(152, 34, 10, '#fff6df', .95)
    for x, w, h in ((14,70,34),(62,64,26),(196,76,38),(236,60,30),(128,80,20)): peak(s, x, 64, w, h, '#dcd6f0', '#b3b4de', '#959bd0', '#f7f5ff')
    s.haze(44, 20, '#d9d8f2')
    for x, w, h in ((34,70,22),(92,50,12),(214,80,24),(166,54,13)): peak(s, x, 70, w, h, '#a9b4e0', '#7f8cc6', '#6571b0')
    s.haze(56, 14, '#b9c1ea')
    s.path(s.grad('#8ea5d8','#6b80be'), 'M0 66C40 58 78 64 118 68S196 60 240 64V100H0z'); s.path('#c3d2f0', 'M118 68C160 72 196 60 240 64V65C196 61.4 160 73.4 118 69z')
    for x, y, h in ((60,66,13),(67,67.5,10),(74,67,14),(54,66,9),(166,68,12),(173,67.5,15),(181,67,11),(12,67,14),(22,65,10),(214,66,14),(228,66,11)): pine(s, x, y, h, '#4c5c9e', '#7186c4')
    s.path(s.grad('#7288c6','#4b5c9f'), 'M0 82C46 70 88 76 130 80S204 72 240 78V100H0z'); s.path('#a5b9e8', 'M0 82C46 70 88 76 130 80C88 77.4 46 71.6 0 83.4z')
    s.path(s.grad('#52639f','#38457f'), 'M0 92C60 86 96 95 140 93S212 86 240 91V100H0z')
    for _ in range(26):
        x = r.uniform(0,240); y = 91 + r.uniform(0,3); s.poly('#6c80bf', (x-.7,y+3), (x+.7,y+3), (x+r.uniform(-1.5,1.5), y-r.uniform(1,3.4)))
    s.save('meadow')
def dunes():
    s = Scene('#f6b94e', '#ffd77f', '#fff0c0'); s.disc(146, 36, 30, '#ffffff', .16); s.disc(146, 36, 22, '#ffffff', .2); s.disc(146, 36, 14, '#fffbe4')
    for x, w, t in ((8,50,40),(204,44,36),(240,40,46)):   # 메사: 층마다 밝은 면과 그늘 면
        s.poly('#e8b25c', (x-w/2,66), (x-w*.36,t), (x+w*.36,t), (x+w/2,66)); s.poly('#d1924a', (x-w/2,66), (x-w*.36,t), (x-w*.1,t), (x-w*.16,66)); s.poly('#fff0bd', (x-w*.36,t), (x+w*.36,t), (x+w*.34,t+1.6), (x-w*.35,t+1.6))
        s.poly('#f7cd7c', (x+w*.1,t+5), (x+w*.385,t+5), (x+w*.41,t+8), (x+w*.1,t+8))
    s.haze(48, 18, '#ffe7ab')
    def dune(d_lit, d_dark, lit, dark, rim, rimd): s.path(lit, d_lit); s.path(dark, d_dark); s.path(rim, rimd)
    dune('M0 66C40 56 70 54 92 58C130 66 180 66 240 60V100H0z','M92 58C84 64 98 70 74 78C50 86 20 84 0 86V66C40 56 70 54 92 58z',s.grad('#ffd98a','#f2b252'),s.grad('#dc9a45','#e8ac50'),'#fff6d2','M0 66C40 56 70 54 92 58C70 55.4 40 57.4 0 67z')
    dune('M60 84C110 72 150 66 184 68C206 72 224 74 240 74V100H40z','M184 68C172 76 190 80 164 88C140 95 100 92 40 100L60 84C110 72 150 66 184 68z',s.grad('#ffcf74','#eda543'),s.grad('#cd8538','#dd9a42'),'#fff1c4','M60 84C110 72 150 66 184 68C150 67.4 110 73.6 60 85.4z')
    s.path(s.grad('#b8702f','#9a5727'), 'M0 92C36 82 70 88 108 95S200 96 240 88V100H0z'); s.path('#f4bd62', 'M0 92C36 82 70 88 108 95C70 89.6 36 83.6 0 93.4z')
    for x, y, h in ((66,69,9),(222,72,13),(20,66,10)):   # 선인장
        s.path('#8a7a3a', f'M{x-1.3} {y}v-{h}a1.3 1.3 0 0 1 2.6 0v{h}zM{x-4} {y-h*.75}h1.5v2.6h2v1.6h-3.5zM{x+4} {y-h*.9}h-1.5v3h-2v1.6h3.5z'); s.path('#c9b25c', f'M{x+.4} {y}v-{h+.8}q.9.2.9 1v{h-.2}z')
    s.save('dunes')
def glacier():
    s = Scene('#2f86cf', '#6cc3ee', '#d3f5fb'); 
    s.path(s.grad('#a5ffe0cc','#a5ffe000'), 'M0 14C40 2 74 26 116 14S196 4 240 18V40C196 26 160 36 116 34S40 26 0 38z'); s.path(s.grad('#d6c6ff88','#d6c6ff00'), 'M20 10C70 -4 96 20 140 8S210 6 240 8V26C200 18 170 28 140 24S70 14 20 28z')
    for x, w, h in ((40,80,40),(118,74,26),(206,90,42)): peak(s, x, 66, w, h, '#e8fbff', '#a9dcf3', '#7fbfe6', '#ffffff')
    s.haze(48, 18, '#cdf1fb')
    for x, w, h in ((10,60,44),(76,40,20),(164,42,22),(228,64,48)): peak(s, x, 72, w, h, '#ffffff', '#7ccbf0', '#3f92d2', '#ffffff', 1 if x < 120 else -1)
    s.rect(71, 29, s.grad('#8fdcf5', '#3d9ad8', '#2470b8'))
    for x, w, h in ((10,60,20),(76,40,10),(164,42,10),(228,64,20)): s.poly('#3a8bcb', (x-w*.5,71.5), (x+w*.5,71.5), (x+w*.1,71.5+h)); s.poly('#c8f2fd', (x-w*.1,71.5), (x+w*.3,71.5), (x+w*.06,71.5+h*.6))
    for x, y, w in ((64,82,26),(150,78,20),(178,88,34),(104,93,36),(24,90,24)):   # 유빙: 윗면과 두께
        s.poly('#2f86c8', (x-w/2,y), (x+w/2,y), (x+w*.42,y+3), (x-w*.4,y+3)); s.poly('#f2fdff', (x-w/2,y), (x-w*.25,y-2.6), (x+w*.3,y-2.2), (x+w/2,y), (x+w*.1,y+1.2))
    s.save('glacier')
def canyon():
    s = Scene('#e2607a', '#ff9d70', '#ffe0a0'); s.disc(120, 42, 34, '#fff2c0', .16); s.disc(120, 42, 25, '#fff2c0', .22); s.disc(120, 42, 16, '#fff6d6')
    for x, w, t in ((60,30,44),(92,16,52),(152,18,50),(186,34,42)): s.poly('#f58d6c', (x-w/2,68), (x-w*.4,t), (x+w*.4,t), (x+w/2,68)); k = 1 if x < 120 else -1; s.poly('#ffbd85', (x+k*w*.1,t), (x+k*w*.4,t), (x+k*w/2,68), (x+k*w*.14,68))
    s.haze(46, 22, '#ffc78c')
    def cliff(edge, k, body, dark, lit, strata):   # 층층이 튀어나온 절벽: 칸마다 윗면, 해 쪽 면, 앞면
        x0 = 0 if k > 0 else 240; y = edge[0][1]
        for i, (reach, top, bot) in enumerate(edge):
            X = x0 + k*reach; s.poly(mix(body, dark, i*.12), (x0,top), (X-k*7,top), (X-k*4,bot), (x0,bot)); s.poly(mix(lit, body, i*.13), (X-k*7,top), (X,top+2), (X+k*2,bot), (X-k*4,bot)); s.poly(strata, (x0,top), (X-k*7,top), (X,top+2), (X-k*5,top+2.4), (x0,top+1.8))
            for j in range(2): fx = X - k*(16+j*15); s.poly(mix(dark, body, .25), (fx,top+2), (fx-k*4,top+2), (fx-k*3,bot), (fx-k*1,bot))
    cliff(((52,26,42),(60,42,58),(72,58,78)), 1, '#c9484f', '#8c2b48', '#ff9a64', '#ffd08c'); cliff(((46,20,38),(58,38,56),(74,56,78)), -1, '#c9484f', '#8c2b48', '#ff9a64', '#ffd08c')
    s.path(s.grad('#f28a5e','#b9434f'), 'M0 78L64 74C92 70 150 70 172 74L240 78V100H0z')
    s.path(s.grad('#fff0b8','#ff9f78'), 'M117 71C112 74 132 76 124 80S88 88 104 100H152C140 92 150 86 141 81S128 74 123 71z'); s.path('#ffffffaa', 'M120 72C118 75 134 77 128 81S104 90 114 100H118C110 90 136 86 132 81S122 75 122 72z')
    s.path(s.grad('#8c2b48','#5f1c3e'), 'M0 88L20 85L34 90L62 93L84 100H0z'); s.poly('#e8685a', (0,88), (20,85), (34,90), (22,88.5), (0,90)); s.path(s.grad('#8c2b48','#5f1c3e'), 'M240 86L216 84L200 91L176 94L160 100H240z'); s.poly('#e8685a', (240,86), (216,84), (200,91), (214,87.5), (240,88.4))
    s.save('canyon')
def crystal():
    r = random.Random(9); s = Scene('#2a1a78', '#6c3ec4', '#d58cf0')
    for _ in range(46): x, y = r.uniform(0,240), r.uniform(0,46); s.disc(round(x,1), round(y,1), round(r.uniform(.25,.8),2), '#ffffff', round(r.uniform(.4,1),2))
    s.disc(94, 26, 17, '#ffffff', .1); s.disc(94, 26, 12, '#ffe9ff'); s.disc(98, 23.5, 10.4, '#5a35b2', .28)
    def shard(x, y, w, h, lean, pal):   # 육각 수정: 세 옆면과 위 세 면
        a, b, c = pal; T = y - h; L = lean; n = h*.2
        p = lambda u, t: (x + u*w + L*t, y - h*t); q = 1 - n/h
        s.poly(c, p(-.5,0), p(-.18,0), p(-.18,q-.04), p(-.5,q)); s.poly(b, p(-.18,0), p(.24,0), p(.24,q-.05), p(-.18,q-.04)); s.poly(a, p(.24,0), p(.5,0), p(.5,q), p(.24,q-.05))
        tip = p(.05,1); s.poly(mix(c,b,.5), p(-.5,q), p(-.18,q-.04), tip); s.poly(mix(b,'#ffffff',.35), p(-.18,q-.04), p(.24,q-.05), tip); s.poly(mix(a,'#ffffff',.6), p(.24,q-.05), p(.5,q), tip); s.poly('#ffffff', p(-.1,.1), p(-.05,.1), p(-.05,q-.12), p(-.1,q-.2))
    far, midp, near = ('#e8b4ff','#b880ea','#9462d2'), ('#a9f0ff','#9a6cf0','#5e3cbc'), ('#8fe6ff','#7a4be0','#3f2596')
    for x, w, h, l in ((30,11,34,-4),(46,9,24,4),(70,8,18,-3),(172,9,22,3),(196,12,36,4),(214,9,26,-3),(120,7,12,2)): shard(x, 68, w, h, l, far)
    s.haze(46, 22, '#c98af0')
    s.path(s.grad('#a562e0','#6a38b8'), 'M0 68L38 64L80 69L124 66L176 69L212 64L240 67V100H0z'); s.poly('#e6b2ff', (0,68), (38,64), (80,69), (38,65.4), (0,69.6)); s.poly('#e6b2ff', (176,69), (212,64), (240,67), (212,65.4))
    for x, y, w, h, l in ((8,84,17,50,-6),(24,86,12,30,6),(64,82,9,22,-4),(72,83,7,14,3),(170,82,8,17,-3),(178,83,10,26,4),(218,86,13,34,-5),(234,85,17,54,5)): s.path('#3a2088', f'M{x-w} {y}h{2*w}l-{w*1.2:.1f} 4h-{w}z'); shard(x, y+.5, w, h, l, midp)
    s.path(s.grad('#5a30ac','#2c1770'), 'M0 88L50 84L96 91L150 90L196 85L240 88V100H0z'); s.poly('#b684f4', (0,88), (50,84), (96,91), (50,85.6), (0,89.8)); s.poly('#b684f4', (150,90), (196,85), (240,88), (240,89.4), (196,86.6))
    s.save('crystal')
OUT.mkdir(exist_ok=True)
for draw in (meadow, dunes, glacier, canyon, crystal): draw()
