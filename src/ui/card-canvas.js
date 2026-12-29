// 큰 카드 한 장을 통째로 그림판 한 장에 그린다: 테두리·풍경·피규어·글자·뒷면·그림자.
// 겹을 나눠 DOM 으로 기울이면 매 장면 다시 칠하느라 버벅이고, 겹의 앞뒤가 뒤바뀌며 깜빡인다.
import { figureSrc } from "./character-figures.js";
import { CHARACTER_ART, CHARACTER_ART_VERSION } from "./character-art.js";
import { CHARACTER_SPRITES } from "./character-sprites.js";
const EXT = [.75, .95], TAU = Math.PI * 2;
const VERT = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `#version 300 es
precision highp float;in vec2 q;out vec4 O;
uniform sampler2D art,map,scene,text,back;uniform mat3 inv,lit;uniform vec2 tilt,fig;uniform float t,tier,relief,zoom;uniform vec3 tint;
const float TAU=6.28318;const vec2 HALF=vec2(.5,.69841),WIN=vec2(.474,.67241);
vec3 o,d;float face;
vec2 hit(float z){return (o+d*((z-o.z)/d.z)).xy;}
float box(vec2 p,vec2 b,float r){vec2 a=abs(p)-b+r;return length(max(a,0.))+min(max(a.x,a.y),0.)-r;}
float cover(float s){return clamp(.5-s/max(fwidth(s),1e-5),0.,1.);}
float wrap(float x){x=clamp((x+.16)/1.16,0.,1.);return x*sqrt(x);}
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
vec3 hue(float x){return .5+.5*cos(6.2832*(x+vec3(0.,.33,.67)));}
void over(inout vec4 c,vec4 s){c=s+c*(1.-s.a);}
vec4 layer(float z,float grow,float i){vec2 u=hit(z)/(WIN*2.*grow);u=vec2(u.x+.5,.5-u.y);u=clamp(u,vec2(.003),vec2(.997));return texture(scene,vec2((u.x+i)/3.,u.y));}
vec3 metal(vec2 p){float a=dot(p,normalize(vec2(.62,-.78)))*1.1+tilt.x*.6-tilt.y*.4;float s=.5+.5*sin(a*5.2+.4),w=pow(.5+.5*sin(a*5.2+.9),9.);
  vec3 lo,hi;if(tier<1.)lo=vec3(.74,.78,.86),hi=vec3(.98,.985,1.);else if(tier<2.)lo=vec3(.70,.47,.17),hi=vec3(.99,.87,.58);else if(tier<3.)lo=vec3(.36,.62,.82),hi=vec3(.90,.97,1.);
  else if(tier<4.)lo=vec3(.74,.30,.25),hi=vec3(1.,.82,.66);else lo=mix(vec3(.66,.60,.96),hue(a*.6),.5),hi=mix(vec3(1.),hue(a*.6+.2),.16);
  return mix(lo,hi,s)+w*.30;}
// 등급마다 배경에 새긴 포일 무늬. 새긴 골(n)은 그대로 있고, 기울이면 빛(b)이 그 위를 지나간다
float groove(float x,float px){return mix(.5,.5+.5*cos(x*TAU),clamp(1.4-px*2.6,0.,1.));}
vec3 foil(vec2 p){float px=length(vec2(dFdx(p.x),dFdy(p.y)));vec2 c=p-vec2(0.,.03);float r=length(c),an=atan(c.y,c.x),in0=smoothstep(.10,.34,r);vec2 k=tilt+vec2(sin(t*.45),cos(t*.37))*.10;
  if(tier<2.){float n=groove(an*84./TAU,px/max(r,.02)*84./TAU),b=pow(.5+.5*cos(an*4.-k.x*4.+1.1),5.)+.8*pow(.5+.5*cos(an*3.+k.y*4.-.7),6.);return vec3(1.,.80,.42)*(.07+b*.52)*(.35+.65*n)*in0;}
  if(tier<3.){vec2 g=mat2(1.,0.,.57735,1.1547)*(p+vec2(.02,.1))*5.4,i=floor(g),q=fract(g);float u=step(1.,q.x+q.y),h=hash(i+u*17.3);
    float b=pow(.5+.5*cos(TAU*h+k.x*5.+k.y*4.),3.),a=.8+.4*(q.x-q.y)*(1.-2.*u);return mix(vec3(.50,.84,1.),vec3(.90,.94,1.),h)*(.03+b*.60*a)*(.35+.65*in0);}
  if(tier<4.){float w=r*34.+1.15*sin(an*12.)*smoothstep(.06,.5,r),w2=r*34.-1.15*sin(an*12.)*smoothstep(.06,.5,r),n=max(groove(w,px*40.),groove(w2,px*40.)),b=pow(.5+.5*cos(an*2.-k.x*3.4+.9),3.)+.7*pow(.5+.5*cos(an*2.+k.y*3.6+r*5.+3.),4.);
    return mix(vec3(1.,.50,.30),vec3(1.,.84,.50),clamp(b,0.,1.))*(.08+b*.74)*(.18+.82*n*n)*in0;}
  float n=groove(r*52.,px*52.),b=pow(.5+.5*cos(an*3.-k.x*4.2+.6),2.5)+.75*pow(.5+.5*cos(an*4.+k.y*4.6-1.4),4.);
  return hue(r*1.5-an/TAU*2.+k.x*.7-k.y*.5+.15)*(.16+b*.66)*(.55+.45*n)*(.25+.75*in0);}
vec4 figureAt(out vec2 u){vec2 b=hit(.12)/fig.x,gx=dFdx(b)*.55,gy=dFdy(b)*.55;float z=.20;if(relief<.5){vec2 p=hit(.13);u=vec2(p.x/fig.x+.5,1.-(p.y-fig.y)/(fig.x*(1.+.012*sin(t*1.65))));if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0.);return textureGrad(art,u,gx,gy);}for(int i=0;i<6;i++){vec2 p=hit(z);u=vec2(p.x/fig.x+.5,1.-(p.y-fig.y)/(fig.x*(1.+.012*sin(t*1.65))));
    vec2 c=clamp(u,.002,.998);float h=texture(map,vec2(c.x*.5,c.y)).b;z=mix(z,mix(.03,.055+.30*h,face),.7);}
  if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0.);return textureGrad(art,u,gx,gy);}
void main(){
  vec2 px=q*vec2(${EXT[0]},${EXT[1]})/zoom;o=inv*vec3(0.,0.,4.2);d=inv*vec3(px,-4.2);face=smoothstep(.45,.86,inv[2].z);
  vec4 c=vec4(0.);
  {vec2 p=hit(-.22);float s=box(p+vec2(0.,.045),HALF,.08);float a=.44*smoothstep(.13,-.13,s)*smoothstep(.05,.5,abs(inv[2].z));c=vec4(tint*a,a);}
  vec2 p=hit(0.);float s=box(p,HALF,.05),k=cover(s)*step(length(p),1.);
  if(o.z<0.){vec3 b=texture(back,vec2(.5-p.x,.5-p.y/1.39682)).rgb;b+=.22*pow(max(0.,1.-abs(p.x+p.y*.4+tilt.x*.8)*2.),3.);over(c,vec4(b*k,k));O=c;return;}
  float w=box(p,WIN,.032),wk=cover(w);
  vec2 cn=abs(p)-HALF+.05,nr=(cn.x>0.&&cn.y>0.?normalize(cn):cn.x>cn.y?vec2(1.,0.):vec2(0.,1.))*sign(p);float bv=dot(nr,normalize(vec2(-.5+tilt.x*.5,.86-tilt.y*.4)));
  vec3 f=metal(p);f*=1.+bv*.16*smoothstep(-.012,-.006,s)-bv*.20*smoothstep(-.019,-.022,s);f=mix(f,vec3(1.),smoothstep(-.0055,-.002,s)*(.40+.35*bv));
  if(w<.01){
    vec3 v=layer(-.26,1.12,0.).rgb;vec4 a=layer(-.12,1.055,1.);v=a.rgb+v*(1.-a.a);a=layer(-.045,1.02,2.);v=a.rgb+v*(1.-a.a);
    float g=dot(p,normalize(vec2(.90,.42)))*5.5+tilt.x*1.5+tilt.y*.8;
    if(tier>.5){vec3 fo=foil(hit(-.03));v=1.-(1.-v*mix(1.,.86,step(2.5,tier)))*(1.-fo*.82);}
    vec2 sh=hit(-.05)-vec2(.045-tilt.x*.05,-.05-tilt.y*.03);sh=vec2(sh.x/fig.x+.5,1.-(sh.y-fig.y)/fig.x);float da=all(lessThan(abs(sh-.5),vec2(.56)))?textureLod(art,clamp(sh,0.,1.),4.3).a:0.;
    vec2 gr=(hit(-.045)-vec2(0.,fig.y+.012))/vec2(fig.x*.40,.055);da=max(da*.40,.55*exp(-dot(gr,gr)*1.4));v*=1.-da*vec3(.95,.88,.72);
    float dk=smoothstep(-.20,-.56,p.y);v=mix(v,vec3(.043,.082,.212),dk*.88);
    float gl=dot(p,normalize(vec2(.92,.38)))+tilt.x*.55;v+=.11*exp(-pow((gl-.12)*6.,2.))+.10*exp(-3.5*dot(p-vec2(-tilt.x*.4,.22+tilt.y*.5),p-vec2(-tilt.x*.4,.22+tilt.y*.5)));
    v*=1.-.35*smoothstep(-.012,0.,w);if(tier>.5)v=mix(v,metal(p)*1.04,cover(abs(w+.0205)-.0016)*.92);f=mix(f,v,wk);
  }
  over(c,vec4(clamp(f,0.,1.)*k,k));
  vec2 u;vec4 a=figureAt(u);
  if(a.a>.003){
    vec3 col=a.rgb/a.a,n;float rough=.32,me=0.,em=0.;
    if(relief>.5){vec2 xy=texture(map,vec2(clamp(u.x,.002,.998)*.5,u.y)).rg*2.-1.;n=normalize(vec3(xy,sqrt(max(.02,1.-dot(xy,xy)))));vec3 m=texture(map,vec2(.5+clamp(u.x,.002,.998)*.5,u.y)).rgb;rough=m.r;me=m.g;em=m.b;}
    else{vec2 e=vec2(.02,0.);n=normalize(vec3(textureLod(art,u-e,4.5).a-textureLod(art,u+e,4.5).a,textureLod(art,u+e.yx,4.5).a-textureLod(art,u-e.yx,4.5).a,.55));}
    vec3 L0=normalize(vec3(-.5,.6,.62)),L=lit*L0,V=lit*vec3(0.,0.,1.);float keep=1.-em*.85;
    col*=mix(1.,clamp((.30+wrap(dot(n,L)))/(.30+wrap(dot(n,L0)))*1.05,.80,1.6),keep*(relief>.5?1.:0.));
    float g=sqrt(rough),sp=pow(max(dot(n,normalize(L+V)),0.),mix(150.,7.,g));vec3 tone=mix(vec3(1.),col*1.6,me);col+=tone*sp*mix(.60,.05,g)*keep*(relief>.5?1.:0.);
    col+=tone*vec3(.72,.88,1.15)*pow(max(dot(n,normalize(lit*vec3(.75,.12,.55))),0.),26.)*(1.-rough)*.30*keep*relief;
    col+=vec3(.55,.78,1.2)*pow(1.-clamp(n.z,0.,1.),2.4)*smoothstep(-.1,.8,dot(n,lit*normalize(vec3(.8,.35,0.))))*.45*keep*relief;
    col*=1.+em*(.10+.16*sin(t*2.1));
    if(tier>2.5){float b=u.x*.8+u.y*.55-tilt.x*.7-tilt.y*.45-.1;if(relief>.5)col+=hue(b*2.2+n.x*.5)*exp(-pow(fract(b)*2.4-1.2,2.)*9.)*(tier>3.5?.42:.24)*(.25+.75*col);}
    over(c,vec4(clamp(col,0.,1.)*a.a,a.a));
  }
  {vec2 r=hit(.05);float in1=step(.5,tier);vec2 e=vec2(r.x/mix(.948,.905,in1)+.5,(-.6524+.017*in1-r.y)/-mix(.1667,.1591,in1));e.y=1.-e.y;if(all(greaterThan(e,vec2(0.)))&&all(lessThan(e,vec2(1.))))over(c,texture(text,e));}
  O=c;
}`;
const NAMES = ["art", "map", "scene", "text", "back"], cache = new Map();
let gl = null, canvas = null, at = {}, owner = 0, size = 1, /* 돌리는 동안 / 멈춰 있을 때의 촘촘함 */ pace = [{ size: 1, limit: 21, floor: .45, step: .72, wait: 350 }, { size: 1, limit: 45, floor: .7, step: .86, wait: 1500 }], spin = null, backReady = false;
const grab = src => {
  if (!cache.has(src)) {
    if (cache.size > 24) cache.delete(cache.keys().next().value);
    cache.set(src, (async () => { const i = new Image(); i.src = src; await i.decode(); if (!src.includes(".svg")) return i;
      const c = document.createElement("canvas"); c.width = c.height = 1024; c.getContext("2d").drawImage(i, 0, 0, 1024, 1024); return c; })().catch(e => { cache.delete(src); throw e; }));
  }
  return cache.get(src);
};
const partsOf = (id, land) => {
  const sprite = CHARACTER_SPRITES[id]?.src;
  return [sprite || figureSrc(id), null, `./assets/media/figures/card/${land}.webp?v=${CHARACTER_ART_VERSION}`];
};
/** 누르기 전에 미리 받아 둔다. 처음 펼칠 때 멈칫하지 않는다. */
export function preloadCard(id, land = "meadow") {
  if (!gl) boot();
  for (const src of partsOf(id, land)) if (src) grab(src).catch(() => {});
}
function put(i, image) {
  gl.activeTexture(gl.TEXTURE0 + i); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i !== 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); if (i === 0) gl.generateMipmap(gl.TEXTURE_2D);
}
function boot() {
  if (boot.failed) return false;
  const c = document.createElement("canvas"); c.className = "lc-canvas"; c.setAttribute("aria-hidden", "true");
  const g = c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!g) { boot.failed = true; return false; }
  const pr = g.createProgram();
  for (const [type, text] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(type); g.shaderSource(s, text); g.compileShader(s); g.attachShader(pr, s); }
  g.bindAttribLocation(pr, 0, "p"); g.linkProgram(pr);
  if (!g.getProgramParameter(pr, g.LINK_STATUS)) { console.warn("카드 그림판", g.getProgramInfoLog(pr), g.getShaderInfoLog(g.getAttachedShaders(pr)[1])); boot.failed = true; return false; }
  gl = g; canvas = c; gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  for (const k of [...NAMES, "inv", "lit", "tilt", "fig", "t", "tier", "relief", "zoom", "tint"]) at[k] = gl.getUniformLocation(pr, k);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  NAMES.forEach((k, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(at[k], i);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i === 0 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  });
  const url = getComputedStyle(document.documentElement).getPropertyValue("--back").match(/url\("?(.*?)"?\)\s*$/s)?.[1];
  if (url) grab(url.replaceAll('\\"', '"')).then(i => { const b = document.createElement("canvas"); b.width = 504; b.height = 704; const x = b.getContext("2d"); x.fillStyle = "#f4f6fb"; x.fillRect(0, 0, 504, 704); x.drawImage(i, 0, 0, 504, 704); put(4, b); backReady = true; }).catch(() => {});
  canvas.addEventListener("webglcontextlost", () => { canvas.closest(".painted")?.classList.remove("painted"); canvas.remove(); gl = canvas = null; owner++; });
  return true;
}
function plate(name, stars) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 180;
  const x = c.getContext("2d"), font = getComputedStyle(document.body).fontFamily;
  x.textBaseline = "alphabetic"; x.shadowColor = "#0b1536b3"; x.shadowBlur = 9; x.shadowOffsetY = 4;
  const S = 58, full = Math.floor(stars), n = Math.ceil(stars), left = 1024 - 46 - n * S;
  let f = 100; do { x.font = `900 ${f}px ${font}`; x.letterSpacing = `${-f * .05}px`; f -= 4; } while (x.measureText(name).width > left - 80 && f > 44);
  x.fillStyle = "#fff"; x.fillText(name, 50, 128);
  const star = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * .46 : r; x.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); } x.closePath(); x.fill(); };
  for (let i = 0; i < n; i++) {
    const cx = left + S * (i + .5), g = x.createLinearGradient(0, 70, 0, 124); g.addColorStop(0, "#fff0a8"); g.addColorStop(1, "#ffb92e");
    if (i < full) { x.fillStyle = g; star(cx, 100, 29); } else { x.fillStyle = "#ffffff4d"; star(cx, 100, 29); x.save(); x.beginPath(); x.rect(cx - 30, 60, 30, 80); x.clip(); x.fillStyle = g; star(cx, 100, 29); x.restore(); }
  }
  return c;
}
const turn = (ay, ax) => { const c = Math.cos(ay), s = Math.sin(ay), C = Math.cos(ax), S = Math.sin(ax); return [c, s * S, s * C, 0, C, -S, -s, c * S, c * C]; };   // 회전의 역(열 우선 = 전치)
/** 카드를 한 바퀴 돌리며 나타나게 한다 */
export const spinCard = (ms = 640) => { spin = { ms, at: 0, from: 0 }; };
/** host 에 카드를 그린다. 돌려준 함수를 매 장면 부른다: (기울기 x, 기울기 y, 초, 확대) */
export function paintCard(host, { id, land, tier, name, stars }) {
  spin = null;
  if (!gl && !boot()) return null;
  const mine = ++owner, sprite = CHARACTER_SPRITES[id], seat = host.parentNode; let ready = false, last = 0, px = 0, py = 0, busy = 0;
  const [art, map, scene] = partsOf(id, land), big = tier >= 3 ? .94 : .86, fs = sprite ? big * 1.12 : big;
  const fit = () => { const w = Math.round(seat.clientWidth * EXT[0] * 2 * Math.min(devicePixelRatio || 1, 3) * size); if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w * EXT[1] / EXT[0]); gl.viewport(0, 0, canvas.width, canvas.height); } };
  Promise.all([grab(art), map ? grab(map).catch(() => null) : null, grab(scene)]).then(([a, m, s]) => {
    if (mine !== owner || !gl) return;
    put(0, a); if (m) put(1, m); put(2, s); put(3, plate(name, stars));
    gl.uniform1f(at.relief, m ? 1 : 0); gl.uniform1f(at.tier, tier); gl.uniform2f(at.fig, fs, -.69841 + (tier >= 3 ? .212 : .232));
    gl.uniform3fv(at.tint, [[.18, .24, .46], [.42, .28, .10], [.08, .26, .44], [.44, .16, .18], [.26, .16, .48]][tier]);
    ready = true;
  }).catch(() => {});
  return (x, y, t, zoom) => {
    if (mine !== owner || !gl) return false;
    const now = performance.now();
    if (!ready && !(spin && backReady)) return true;
    // 돌리는 동안 폰이 힘들어하면 덜 촘촘하게 그리고, 멈추면 다시 선명하게 그린다. 낮춰도 빨라지지 않으면(절전 모드 등) 되돌리고 그만둔다.
    const gap = last ? Math.min(80, now - last) : 0;
    if (gap && (spin || Math.hypot(x - px, y - py) / gap > .0008)) busy = now + 300;
    const was = size, m = pace[now < busy ? 0 : 1];
    if (gap && ready && !spin && m.size === size) {
      m.from ||= now; m.slow = m.slow ? m.slow * .88 + gap * .12 : gap;
      if (now - m.from > m.wait && !m.done) {
        if (m.old && m.slow > m.old * .92) { m.size = m.back; m.done = true; }
        else if (m.slow > m.limit && m.size > m.floor) { m.old = m.slow; m.back = m.size; m.size = Math.max(m.floor, m.size * m.step); m.slow = 0; m.from = now; }
        else m.old = 0;
      }
    } else { m.slow = 0; m.from = now; }
    size = m.size; last = now; px = x; py = y; fit();
    let a = 0;
    if (spin) {
      if (!spin.at) { spin.from = ready ? -TAU : -Math.PI; if (ready) spin.at = now; }
      const k = spin.at ? Math.min(1, (now - spin.at) / spin.ms) : 0; a = spin.from * Math.pow(1 - k, 3); if (k >= 1) spin = null;
    }
    const ay = x * .30, ax = y * .245;
    gl.uniformMatrix3fv(at.inv, false, turn(ay + a, ax)); gl.uniformMatrix3fv(at.lit, false, turn(ay * 2.2 + a, ax * 2.2));
    gl.uniform2f(at.tilt, x, y); gl.uniform1f(at.t, t); gl.uniform1f(at.zoom, zoom); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (canvas.parentNode !== host) { canvas.closest(".painted")?.classList.remove("painted"); host.append(canvas); host.classList.add("painted"); }
    return true;
  };
}
