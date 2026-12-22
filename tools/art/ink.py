"""셀 채색 도구: 외곽선 안쪽으로만 명암이 들어가는 도형"""
n=[0]
def path(pts,closed=True,t=.5):
    """점 목록 → 부드러운 곡선. (x,y,1)은 뾰족한 모서리"""
    P=[(p[0],p[1]) for p in pts];C=[len(p)>2 and p[2] for p in pts];N=len(P);d=f"M{P[0][0]:.1f} {P[0][1]:.1f}"
    def tan(i):
        if C[i]: return (0,0)
        if not closed and i in(0,N-1): return (0,0)
        a,b=P[(i-1)%N],P[(i+1)%N];return ((b[0]-a[0])*t,(b[1]-a[1])*t)
    for i in range(N if closed else N-1):
        j=(i+1)%N;a,b=P[i],P[j];ta,tb=tan(i),tan(j)
        L=((b[0]-a[0])**2+(b[1]-a[1])**2)**.5
        def lim(v):
            l=(v[0]**2+v[1]**2)**.5; k=min(1,L*1.05/l) if l else 0; return v[0]*k,v[1]*k
        ta,tb=lim(ta),lim(tb)
        d+=f"C{a[0]+ta[0]/3:.1f} {a[1]+ta[1]/3:.1f} {b[0]-tb[0]/3:.1f} {b[1]-tb[1]/3:.1f} {b[0]:.1f} {b[1]:.1f}"
    return d+("Z" if closed else "")
def D(s): return s if isinstance(s,str) else path(s)
def shape(s,fill,inner=(),ink="#2b1420",lw=9):
    n[0]+=1;d=D(s);i=f"c{n[0]}"
    o=f'<clipPath id="{i}"><path d="{d}"/></clipPath><path d="{d}" fill="{fill}"/><g clip-path="url(#{i})">'
    for x in inner: o+= x if isinstance(x,str) and x.startswith('<') else f'<path d="{D(x[0])}" fill="{x[1]}"'+(f' opacity="{x[2]}"' if len(x)>2 else '')+'/>'
    return o+f'</g>'+(f'<path d="{d}" fill="none" stroke="{ink}" stroke-width="{lw}" stroke-linejoin="round"/>' if lw else '')
def ell(x,y,rx,ry,rot=0):
    from math import cos,sin,radians,pi
    a=radians(rot);return path([(x+rx*cos(q)*cos(a)-ry*sin(q)*sin(a),y+rx*cos(q)*sin(a)+ry*sin(q)*cos(a)) for q in [k*pi/6 for k in range(12)]],t=.41)
def fill(s,c,op=1): return f'<path d="{D(s)}" fill="{c}" opacity="{op}"/>'
def brush(pts,w,c):
    """가운데가 굵고 끝이 가는 붓선"""
    from math import hypot
    L=[];R=[];N=len(pts)
    for i,(x,y) in enumerate(pts):
        a=pts[max(0,i-1)];b=pts[min(N-1,i+1)];l=hypot(b[0]-a[0],b[1]-a[1]) or 1
        q=i/(N-1);k=w/2*(1-(2*q-1)**2)**.6 if 0<q<1 else 0
        L.append((x-(b[1]-a[1])/l*k,y+(b[0]-a[0])/l*k));R.append((x+(b[1]-a[1])/l*k,y-(b[0]-a[0])/l*k))
    A=[(*L[0],1)]+L[1:-1]+[(*L[-1],1)]+R[1:-1][::-1]
    return fill(A,c)
def line(pts,w,c,cap='round'): return f'<path d="{path(pts,False)}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="{cap}" stroke-linejoin="round"/>'
def grad(id,stops,x1=0,y1=0,x2=0,y2=1): return f'<linearGradient id="{id}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">'+''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in stops)+'</linearGradient>'
def rgrad(id,stops,cx=.5,cy=.5,r=.6): return f'<radialGradient id="{id}" cx="{cx}" cy="{cy}" r="{r}">'+''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in stops)+'</radialGradient>'
def turn(s,a,x,y): return f'<g transform="rotate({a} {x} {y})">{s}</g>'
def move(s,x,y,k=1,kx=None): return f'<g transform="translate({x} {y}) scale({kx if kx is not None else k} {k})">{s}</g>'
def svg(body,defs=''): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><defs>{defs}</defs>{body}</svg>'
def eye(x,y,w,h,iris,ink,rot=0,look=(0,0),lid=.0,angry=0,flip=1):
    """큰 눈: 흰자, 2단 홍채, 동공, 반사광, 굵은 윗눈꺼풀. flip=-1이면 좌우 반대"""
    i0,i1,i2=iris; g=f'<g transform="translate({x} {y}) scale({flip} 1) rotate({rot})">'
    white=[(-w,h*.15),(-w*.72,-h*(.72-angry*.5)),(0,-h*(.98-angry*.22)),(w*.8,-h*(.62+angry*.25)),(w*1.02,h*.1),(w*.62,h*.8),(-w*.1,h),(-w*.72,h*.72)]
    lx,ly=look[0]*flip,look[1]
    g+=shape(white,'#fff',[ (ell(lx,ly+h*.06,w*.68,h*.86),i0),(ell(lx,ly+h*.32,w*.52,h*.54),i1),(ell(lx,ly+h*.56,w*.34,h*.24),i2),(ell(lx,ly,w*.27,h*.42),ink),([(-w*1.3,-h*1.4),(w*1.3,-h*1.4),(w*1.2,-h*.42),(0,-h*(.62-angry*.2)),(-w*1.2,-h*.36)],ink,.22) ],ink,0)
    g+=fill(ell(lx-w*.24*flip,ly-h*.36,w*.21,h*.21),'#fff')+fill(ell(lx+w*.26*flip,ly+h*.38,w*.1,h*.1),'#fff',.95)
    top=[(-w*1.12,h*.12,1),(-w*.82,-h*(.76-angry*.5)),(0,-h*(1.1-angry*.22)),(w*.86,-h*(.74+angry*.25)),(w*1.34,-h*(.34+angry*.3),1),(w*.98,-h*.12),(w*.72,-h*(.5+angry*.2)),(0,-h*(.84-angry*.22)),(-w*.7,-h*(.52-angry*.45))]
    return g+fill(top,ink)+line([(-w*.5,h*.94),(0,h*1.04),(w*.52,h*.9)],4,ink)+'</g>'
