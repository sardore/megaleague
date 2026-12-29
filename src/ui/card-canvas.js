// 큰 카드 한 장을 통째로 그림판 한 장에 그린다: 테두리·풍경·피규어·글자·뒷면·그림자.
// 겹을 나눠 DOM 으로 기울이면 매 장면 다시 칠하느라 버벅이고, 겹의 앞뒤가 뒤바뀌며 깜빡인다.
import { figureSrc } from "./character-figures.js";
import { onReturn } from "../presentation/redraw.js";
import { CHARACTER_SPRITES } from "./character-sprites.js";
const EXT = [.75, .95], TAU = Math.PI * 2;
const VERT = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `#version 300 es
precision highp float;in vec2 q;out vec4 O;
uniform sampler2D art,scene,text,back;uniform mat3 inv;uniform vec2 tilt,fig;uniform float tier,zoom;uniform vec3 tint;
const float TAU=6.28318;const vec2 HALF=vec2(.5,.69841),WIN=vec2(.474,.67241),SUN=vec2(0.,.2301);
vec3 o,d;
vec2 hit(float z){return (o+d*((z-o.z)/d.z)).xy;}
float box(vec2 p,vec2 b,float r){vec2 a=abs(p)-b+r;return length(max(a,0.))+min(max(a.x,a.y),0.)-r;}
float cover(float s){return clamp(.5-s/max(fwidth(s),1e-5),0.,1.);}
vec3 hue(float x){return .5+.5*cos(6.2832*(x+vec3(0.,.33,.67)));}
void over(inout vec4 c,vec4 s){c=s+c*(1.-s.a);}
vec4 layer(float z,float grow,float i){vec2 u=hit(z)/(WIN*2.*grow);u=vec2(u.x+.5,.5-u.y);u=clamp(u,vec2(.003),vec2(.997));return texture(scene,vec2((u.x+i)/4.,u.y));}
vec3 metal(vec2 p){float a=dot(p,normalize(vec2(.62,-.78)))*1.1+tilt.x*.6-tilt.y*.4;float s=.5+.5*sin(a*5.2+.4),w=pow(.5+.5*sin(a*5.2+.9),9.);
  vec3 lo,hi;if(tier<1.)lo=vec3(.74,.78,.86),hi=vec3(.98,.985,1.);else if(tier<2.)lo=vec3(.70,.47,.17),hi=vec3(.99,.87,.58);else if(tier<3.)lo=vec3(.36,.62,.82),hi=vec3(.90,.97,1.);
  else if(tier<4.)lo=vec3(.74,.30,.25),hi=vec3(1.,.82,.66);else lo=mix(vec3(.66,.60,.96),hue(a*.6),.5),hi=mix(vec3(1.),hue(a*.6+.2),.16);
  return mix(lo,hi,s)+w*.30;}
void main(){
  vec2 px=q*vec2(${EXT[0]},${EXT[1]})/zoom;o=inv*vec3(0.,0.,4.2);d=inv*vec3(px,-4.2);
  vec4 c=vec4(0.);
  {vec2 p=hit(-.22);float s=box(p+vec2(0.,.045),HALF,.08);float a=.44*smoothstep(.13,-.13,s)*smoothstep(.05,.5,abs(inv[2].z));c=vec4(tint*a,a);}
  vec2 p=hit(0.);float s=box(p,HALF,.05),k=cover(s)*step(length(p),1.);
  if(o.z<0.){vec3 b=texture(back,vec2(.5-p.x,.5-p.y/1.39682)).rgb;b+=.22*pow(max(0.,1.-abs(p.x+p.y*.4+tilt.x*.8)*2.),3.);over(c,vec4(b*k,k));O=c;return;}
  float w=box(p,WIN,.032),wk=cover(w);
  vec2 cn=abs(p)-HALF+.05,nr=(cn.x>0.&&cn.y>0.?normalize(cn):cn.x>cn.y?vec2(1.,0.):vec2(0.,1.))*sign(p);float bv=dot(nr,normalize(vec2(-.5+tilt.x*.5,.86-tilt.y*.4)));
  vec3 f=metal(p);f*=1.+bv*.16*smoothstep(-.012,-.006,s)-bv*.20*smoothstep(-.019,-.022,s);f=mix(f,vec3(1.),smoothstep(-.0055,-.002,s)*(.40+.35*bv));
  if(w<.01){
    // 그림에 있는 빛살 그대로. 기울인 만큼만 그 위로 빛이 돌아간다
    vec3 v=layer(-.26,1.12,0.).rgb;vec4 a=layer(-.20,1.09,1.);vec2 r=hit(-.20)-SUN;float an=atan(r.y,r.x),lean=smoothstep(0.,.5,length(tilt)),gl=pow(.5+.5*cos(an*3.-tilt.x*4.+tilt.y*3.),4.);
    v=v*(1.-a.a)+a.rgb;v=1.-(1.-v)*(1.-a.rgb*gl*lean*1.1);a=layer(-.12,1.055,2.);v=a.rgb+v*(1.-a.a);a=layer(-.045,1.02,3.);v=a.rgb+v*(1.-a.a);
    vec2 sh=hit(-.05)-vec2(.045-tilt.x*.05,-.05-tilt.y*.03);sh=vec2(sh.x/fig.x+.5,1.-(sh.y-fig.y)/fig.x);float da=all(lessThan(abs(sh-.5),vec2(.56)))?textureLod(art,clamp(sh,0.,1.),4.3).a:0.;
    vec2 gr=(hit(-.045)-vec2(0.,fig.y+.012))/vec2(fig.x*.40,.055);da=max(da*.40,.55*exp(-dot(gr,gr)*1.4));v*=1.-da*vec3(.95,.88,.72);
    v=mix(v,vec3(.043,.082,.212),smoothstep(-.20,-.56,p.y)*.88);
    v+=.11*exp(-pow((dot(p,normalize(vec2(.92,.38)))+tilt.x*.55-.12)*6.,2.));
    v*=1.-.35*smoothstep(-.012,0.,w);if(tier>.5)v=mix(v,metal(p)*1.04,cover(abs(w+.0205)-.0016)*.92);f=mix(f,v,wk);
  }
  over(c,vec4(clamp(f,0.,1.)*k,k));
  {vec2 b=hit(.12)/fig.x,h=hit(.13),u=vec2(h.x/fig.x+.5,1.-(h.y-fig.y)/fig.x);if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.))))over(c,textureGrad(art,u,dFdx(b)*.55,dFdy(b)*.55));}
  {vec2 r=hit(.05);float in1=step(.5,tier);vec2 e=vec2(r.x/mix(.948,.905,in1)+.5,(-.6524+.017*in1-r.y)/-mix(.1667,.1591,in1));e.y=1.-e.y;if(all(greaterThan(e,vec2(0.)))&&all(lessThan(e,vec2(1.))))over(c,texture(text,e));}
  O=c;
}`;
const NAMES = ["art", "scene", "text", "back"], cache = new Map();
let gl = null, canvas = null, at = {}, owner = 0, size = 1, /* 돌리는 동안의 촘촘함. 멈추면 늘 1 */ pace = { size: 1 }, spin = null, backReady = false;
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
  return [sprite || figureSrc(id), `./assets/media/cards/${land}-layers.webp`];
};
/** 누르기 전에 미리 받아 둔다. 처음 펼칠 때 멈칫하지 않는다. */
export function preloadCard(id, land = "meadow") {
  if (!gl) boot();
  for (const src of partsOf(id, land)) grab(src).catch(() => {});
}
function put(i, image) {
  gl.activeTexture(gl.TEXTURE0 + i); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); if (i === 0) gl.generateMipmap(gl.TEXTURE_2D);
}
let lost = false, load = null;   // load: 지금 보이는 카드의 그림을 올린다
function boot() {
  if (boot.failed) return false;
  canvas = document.createElement("canvas"); canvas.className = "lc-canvas"; canvas.setAttribute("aria-hidden", "true");
  gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl || !setup()) { boot.failed = true; gl = canvas = null; return false; }
  // 앱을 가렸다 돌아오면 그림 메모리가 비어 있을 수 있다. 되찾을 때까지는 멈춘 그림(lc-flat)이 보인다
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; canvas.parentNode?.classList.remove("painted"); });
  canvas.addEventListener("webglcontextrestored", () => { cache.clear(); if (!setup()) return; lost = false; load?.(); });
  return true;
}
onReturn(() => { if (lost) setTimeout(() => { if (!lost) return; lost = false; canvas.remove(); cache.clear(); if (boot()) load?.(); else owner++; }, 700); });   // 되찾지 못하면 새 그림판으로 바꾼다
function setup() {
  const pr = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(pr, s); }
  gl.bindAttribLocation(pr, 0, "p"); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn("카드 그림판", gl.getProgramInfoLog(pr), gl.getShaderInfoLog(gl.getAttachedShaders(pr)[1])); return false; }
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  for (const k of [...NAMES, "inv", "tilt", "fig", "tier", "zoom", "tint"]) at[k] = gl.getUniformLocation(pr, k);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  NAMES.forEach((k, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(at[k], i);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i === 0 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  });
  gl.viewport(0, 0, canvas.width, canvas.height); backReady = false;
  const url = getComputedStyle(document.documentElement).getPropertyValue("--back").match(/url\("?(.*?)"?\)\s*$/s)?.[1];
  if (url) grab(url.replaceAll('\\"', '"')).then(i => { const b = document.createElement("canvas"); b.width = 504; b.height = 704; const x = b.getContext("2d"); x.fillStyle = "#f4f6fb"; x.fillRect(0, 0, 504, 704); x.drawImage(i, 0, 0, 504, 704); put(3, b); backReady = true; }).catch(() => {});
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
/** host 에 카드를 그린다. 돌려준 함수를 매 장면 부른다: (기울기 x, 기울기 y, 확대). 달라진 것이 없으면 다시 그리지 않는다. */
export function paintCard(host, { id, land, tier, name, stars }) {
  spin = null;
  if (!gl && !boot()) return null;
  const mine = ++owner, sprite = CHARACTER_SPRITES[id], seat = host.parentNode; let ready = false, last = 0, px = 0, py = 0, busy = 0, drawn = "";
  const [art, scene] = partsOf(id, land), big = tier >= 3 ? .94 : .86, fs = sprite ? big * 1.12 : big;
  load = () => Promise.all([grab(art), grab(scene)]).then(([a, s]) => {
    if (mine !== owner || lost) return;
    put(0, a); put(1, s); put(2, plate(name, stars));
    gl.uniform1f(at.tier, tier); gl.uniform2f(at.fig, fs, -.69841 + (tier >= 3 ? .212 : .232));
    gl.uniform3fv(at.tint, [[.18, .24, .46], [.42, .28, .10], [.08, .26, .44], [.44, .16, .18], [.26, .16, .48]][tier]);
    ready = true; drawn = "";
  }).catch(() => {});
  load();
  return (x, y, zoom) => {
    if (mine !== owner) return false;
    if (lost) return true;
    const now = performance.now(), gap = last ? Math.min(80, now - last) : 0;
    if (!ready && !(spin && backReady)) return true;
    // 돌리는 동안 폰이 힘들어하면 덜 촘촘하게 그리고, 멈추면 다시 선명하게 그린다. 낮춰도 빨라지지 않으면(절전 모드 등) 되돌리고 그만둔다.
    if (gap && (spin || Math.hypot(x - px, y - py) / gap > .0008)) busy = now + 300;
    last = now; px = x; py = y;
    if (now < busy && gap && !spin && size === pace.size) {
      pace.from ||= now; pace.slow = pace.slow ? pace.slow * .88 + gap * .12 : gap;
      if (now - pace.from > 350 && !pace.done) {
        if (pace.old && pace.slow > pace.old * .92) { pace.size = pace.back; pace.done = true; }
        else if (pace.slow > 21 && pace.size > .45) { pace.old = pace.slow; pace.back = pace.size; pace.size = Math.max(.45, pace.size * .72); pace.slow = 0; pace.from = now; }
        else pace.old = 0;
      }
    } else { pace.slow = 0; pace.from = now; }
    size = now < busy ? pace.size : 1;
    const w = Math.round(seat.clientWidth * EXT[0] * 2 * Math.min(devicePixelRatio || 1, 3) * size), key = [ready, x, y, zoom, w].join();
    if (!spin && key === drawn) return true;
    drawn = key;
    if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w * EXT[1] / EXT[0]); gl.viewport(0, 0, canvas.width, canvas.height); }
    let a = 0;
    if (spin) {
      if (!spin.at) { spin.from = ready ? -TAU : -Math.PI; if (ready) spin.at = now; }
      const k = spin.at ? Math.min(1, (now - spin.at) / spin.ms) : 0; a = spin.from * Math.pow(1 - k, 3); if (k >= 1) spin = null;
    }
    gl.uniformMatrix3fv(at.inv, false, turn(x * .30 + a, y * .245));
    gl.uniform2f(at.tilt, x, y); gl.uniform1f(at.zoom, zoom); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (canvas.parentNode !== host) { canvas.closest(".painted")?.classList.remove("painted"); host.append(canvas); }
    host.classList.add("painted");
    return true;
  };
}
