import { sfxNoise, sfxTone } from "../presentation/audio.js";
import { TONES } from "../presentation/actor-art.js";
import { FLOORS, createEntrance, spotZ } from "../presentation/entrance.js";

/* 선수 입장. 셔터를 끌어올리면 뽑힌 캐릭터가 역광 속에서 계단을 내려오고, 내려온 칸 수가 곧 등급이다. */
const NOTES = [392, 494, 587, 740, 988], SLATS = 16, HOPS = .44;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const out = t => 1 - (1 - t) ** 3, inOut = t => t * t * (3 - 2 * t);
/** z 자리의 바닥 높이. 층 사이에는 작은 계단 두 칸이 있다 */
function groundAt(z) {
  for (let i = 0; i < 5; i++) {
    if (z <= FLOORS[i].front) return z >= FLOORS[i].back || !i ? FLOORS[i].y : FLOORS[i - 1].y - .55 * clamp(Math.ceil((z - FLOORS[i - 1].front) / .42) / 3);
  }
  return FLOORS[4].y;
}


export function createStadiumShow(canvas, host) {
  const stage = createEntrance(canvas), { cam, state } = stage, { tween, wait, to } = host;
  let top = 0, aim = null, pull = null, want = 0, notch = 0, idle = 0, lifting = false;
  const edge = (i, v, d = .1) => { const from = state.edge[i]; tween(d, t => { state.edge[i] = lerp(from, v, t); }); };
  const kick = v => { state.shake = Math.max(state.shake, v); };
  function frame(dt) {
    state.shake *= Math.exp(-dt * 7);
    if (host.mode === "ready") breathe(dt);
    if (lifting) hoist(dt);
    if (aim) { const f = 1 - Math.exp(-dt * aim.rate); for (const k of ["x", "y", "z", "hy", "cx"]) cam[k] += (aim[k] - cam[k]) * f; }
    stage.draw(dt);
  }

  /* ── 카메라 ───────────────────────────────────── */
  /** i 층의 폭 width(m) 가 화면에 들어오고 발끝이 화면 세로 feet 자리에 오는 카메라 */
  function shot(i, width, tall, { feet = .66, hy = .36, x = 0, cx = .5, room = .92, high = .3, rate = 5 } = {}) {
    const { W, H, F } = stage.size, s = Math.min(W * room / width, H * high / tall);
    return { x, z: spotZ(i) + F / s, y: FLOORS[i].y + (feet - hy) * H / s, hy, cx, rate };
  }
  function home() {
    const { W, H, F } = stage.size, wide = W > H;
    if (!W) return { ...cam, rate: 4 };   // 아직 화면에 놓이지 않았다
    const s = wide ? H * .4 / 4 : Math.min(W * .64 / 5, H * .062), feet = wide ? .62 : .555, hy = wide ? .3 : .345;
    return { x: 0, z: F / s, y: FLOORS[0].y + (feet - hy) * H / s, hy, cx: wide ? .42 : .5, rate: 4 };
  }

  /* ── 문 ───────────────────────────────────────── */
  function breathe(dt) {   // 가끔 셔터가 덜컹이며 밑으로 빛이 샌다
    idle += dt;
    const p = idle % 3.4, up = !host.able || host.calm() ? 0 : p < .5 ? Math.sin(p / .5 * Math.PI) : 0;
    state.lift += (up * .045 - state.lift) * Math.min(1, dt * 16); state.rattle = up * .7;
  }
  const clunk = v => { sfxNoise(.05, { filterType: "bandpass", frequency: 1500, q: 1.2, volume: .1 * v }); sfxTone(118 + notch * 5, .07, { type: "square", endFreq: 70, volume: .05 * v }); };
  function hoist(dt) {   // 무거운 셔터가 손을 뒤따른다. 그림을 다 받기 전에는 조금만 열린다
    state.lift += (Math.min(want, host.loaded ? 1 : .1) - state.lift) * (1 - Math.exp(-dt * (pull ? 13 : 7)));
    const n = Math.floor(state.lift * SLATS); state.rattle = clamp(Math.abs(want - state.lift) * 4) * .8;
    if (n > notch) { notch = n; clunk(1); if (n % 3 === 0) navigator.vibrate?.(6); }
    if (state.lift > .965) opened();
  }
  function start(actors, best) {
    top = best; notch = 0; want = .06; lifting = true; state.cheer = .3;
    state.actors = actors.map((a, i) => {   // 좋은 등급일수록 가운데에 선다. 문 안에서는 두 줄
      const back = i >= 5, j = i % 5, side = (j % 2 ? 1 : -1) * Math.ceil(j / 2);
      return Object.assign(a, { x: host.solo ? 0 : side * (back ? .98 : .9), z: host.solo ? -1.7 : back ? -3 : -1.2, y: FLOORS[0].y + (back ? .95 : 0), size: host.solo ? 1.9 : 1.32 });
    });
  }
  function opened() {
    lifting = false; pull = null; state.rattle = 0; state.lift = 1;
    sfxTone(92, .4, { type: "triangle", endFreq: 44, volume: .24 }); sfxNoise(.25, { frequency: 420, volume: .2 }); cheer(.5);
    kick(.8); navigator.vibrate?.(18);
    enter();
  }

  /* ── 입장 ─────────────────────────────────────── */
  const cheer = v => { sfxNoise(1.1, { filterType: "bandpass", frequency: 760, q: .5, volume: .07 * v }); sfxNoise(1.7, { filterType: "bandpass", frequency: 1250, q: .6, volume: .05 * v, delay: .12 }); };
  function hopTo(a, x, z, d = HOPS, loud = true) {
    const x0 = a.x, z0 = a.z, y0 = a.y, y1 = groundAt(z);
    return tween(d, t => {
      const m = t < .14 ? 0 : (t - .14) / .86, h = lerp(y0, y1, m) + .62 * 4 * m * (1 - m);
      a.x = lerp(x0, x, m); a.z = lerp(z0, z, m); a.y = groundAt(a.z); a.hop = Math.max(0, h - a.y);
      a.squash = t < .14 ? t / .14 * .7 : t < .5 ? -.5 : lerp(-.5, 0, (t - .5) * 2);
    }).then(() => { a.hop = 0; if (loud) dust(a); return tween(.26, t => { a.squash = Math.cos(t * 9) * (1 - t) ** 1.5; }); });
  }
  function dust(a) { for (let i = 0; i < 7; i++) { const e = i / 6 * 2 - 1; state.bits.push({ spark: true, x: a.x + e * .3, y: a.y + .05, z: a.z + .05, vx: e * 2.6, vy: 1.3 - Math.abs(e) * .7, vz: 0, t: 0, life: .34, fall: 6, drag: 2, size: .035, tone: "#ffe2ae" }); } }
  const thud = i => { sfxTone(105 - i * 5, .2, { type: "sine", endFreq: 40, volume: .34 }); sfxNoise(.08, { frequency: 480, volume: .2 }); navigator.vibrate?.(10); };
  const snap = i => { sfxNoise(.05, { filterType: "highpass", frequency: 3200, volume: .15 }); sfxTone(NOTES[i], .42, { type: "triangle", volume: .11, delay: .01 }); };
  const spots = (n, wide = 6.3) => { const gap = n > 1 ? Math.min(1.62, (wide - 1.3) / (n - 1)) : 0; return Array.from({ length: n }, (_, j) => (j % 2 ? 1 : -1) * Math.ceil(j / 2) * gap - (n % 2 ? 0 : gap / 2)); };
  /** 멈춘 층에서 설 자리. 앞에 설 캐릭터에게 가리지 않도록 적은 줄일수록 바깥으로 벌린다 */
  const seats = (i, n) => { const half = n === 2 ? 1.75 : Math.min(2.75, .72 * (n - 1) + .45); return n === 1 ? [i % 2 ? 1.75 : -1.75] : Array.from({ length: n }, (_, j) => (j / (n - 1) * 2 - 1) * half); };
  const spread = n => n === 1 && host.solo ? 1.9 : Math.min(6.6, (n - 1) * 1.62 + 1.6);
  function light(a) {
    a.white = 1; a.lit = 1; a.halo = .5; a.rim = .3; a.squash = -.6;
    tween(.32, t => { a.white = 1 - t; }, out); tween(.4, t => { a.squash = -.6 * Math.cos(t * 10) * (1 - t); });
  }
  function follow(i, d = .4) { state.spotFloor = i; to(state, { spotX: 0, spotY: FLOORS[i].y, spotZ: spotZ(i), spot: .75 }, d); }
  async function enter() {
    const solo = host.solo;
    to(state, { glow: 1, lit: .2, cheer: .4 }, .3);
    await wait(.34);
    for (let i = 0; i <= top; i++) {
      const walkers = state.actors.filter(a => a.k >= i), n = walkers.length, xs = spots(n), dark = i === 4;
      if (!dark) { aim = shot(i, spread(n), solo ? 1.9 : 1.5, { feet: .64, hy: .37, high: solo ? .22 + i * .015 : .19, rate: 5.5 }); follow(i); }
      else aim = shot(i, spread(n), 1.6, { feet: .66, hy: .42, high: .25, rate: 3.5 });
      await Promise.race([Promise.all(walkers.map(async (a, j) => { if (j) await wait(j * .028); return hopTo(a, xs[j], spotZ(i) + (n > 5 ? (j % 2 ? .5 : -.62) : 0), dark ? .56 : HOPS, !dark); })), wait((dark ? .56 : HOPS) + n * .028)]);
      thud(i); kick(.3 + i * .12);
      if (!dark) { edge(i, 1, .07); to(state, { lamps: i + 1, lit: .2 + i * .05, cheer: .4 + i * .1 }, .09); snap(i); }
      if (i === 3) { await wait(.24); await blackout(); }
      const stay = walkers.filter(a => a.k === i), go = walkers.filter(a => a.k > i);
      if (!go.length || i >= 3) { if (i === 4 || !go.length) { await wait(i >= 3 ? .5 : .3 + i * .1); return finale(); } continue; }
      if (stay.length) {
        await wait(.16);
        for (const a of stay) { light(a); sfxTone(NOTES[i] * 2, .1, { type: "triangle", volume: .06 }); await wait(.055); }
        const order = seats(i, stay.length), row = [...stay].sort((a, b) => a.x - b.x);
        await wait(.12 + i * .07);
        row.forEach((a, j) => to(a, { x: order[j], z: FLOORS[i].back + .5 + (stay.length > 5 ? (j % 2) * .5 : 0), halo: .16 }, .4, inOut));
      } else await wait(.32 + i * .1);
    }
  }
  /** 4☆부터는 경기장 전체가 꺼진다 */
  function blackout() {
    sfxTone(210, .5, { type: "sawtooth", endFreq: 38, volume: .1 }); sfxNoise(.12, { frequency: 900, volume: .22 });
    for (let i = 0; i < 5; i++) edge(i, 0, .05);
    to(state, { lamps: 0, lit: 0, glow: .07, spot: 0, cheer: 0 }, .06);
    for (const a of state.actors) to(a, { halo: 0, rim: a.k >= 3 ? .5 : .1, lit: a.lit * .22 }, .08);
    for (const d of [.36, .62]) sfxTone(58, .16, { type: "sine", endFreq: 40, volume: .26, delay: d });
    return wait(.9);
  }
  function burst(n, tone) {
    const colors = [tone, "#ffffff", tone, "#ffe08a"], z = spotZ(top);
    for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, a = Math.random(); state.bits.push({ x: side * (2.6 + a), y: FLOORS[top].y + .3, z: z - 1.6 + Math.random() * 2.6, vx: -side * (1 + Math.random() * 4.2), vy: 7 + Math.random() * 6.5, vz: Math.random() - .3, t: -Math.random() * .22, life: 2.6 + Math.random() * 1.8, fall: 7.5, drag: 1.25, size: .1 + Math.random() * .09, tone: colors[i % 4], spin: 3 + Math.random() * 6, p: Math.random() * 6 }); }
  }
  function fountain(tone) {   // 계단 양옆에서 솟는 불꽃
    tween(1.5, () => { for (const side of [-1, 1]) for (const i of [top, top - 1]) for (let n = 0; n < 2; n++) state.bits.push({ spark: true, x: side * 3.1, y: FLOORS[i].y + .1, z: FLOORS[i].front - .3, vx: (Math.random() - .5) * 2.4, vy: 6.5 + Math.random() * 4.5, vz: 0, t: 0, life: .55 + Math.random() * .35, fall: 9, drag: .6, size: .05, tone }); });
  }
  function finale(quick = false) {
    const lead = state.actors.filter(a => a.k === top), big = top >= 3;
    if (big) for (const a of state.actors) if (a.k === 3 || a.k === top) light(a);
    lead.forEach(light);
    for (const a of state.actors) { a.lit = 1; to(a, { halo: a.k === top ? 1 : .16, rim: .25 }, .2); }
    Object.assign(state, { tone: top, spotFloor: top, spotX: 0, spotY: FLOORS[top].y, spotZ: spotZ(top) });
    for (let i = 0; i <= top; i++) edge(i, 1, .05);
    const bright = [.42, .56, .7, 1, 1][top];
    to(state, { lamps: top + 1, lit: bright, glow: 1, tint: [.25, .55, .75, 1, 1][top], spot: 1, cheer: [.3, .5, .7, 1, 1][top] }, .08);
    if (!host.calm()) { const f = [.16, .26, .4, .95, 1][top]; tween(big ? .7 : .4, t => { state.flash = f * (1 - t) ** 2; }); kick([.3, .5, .8, 1.5, 1.9][top]); burst([0, 14, 46, 120, 190][top], TONES[top]); if (big) fountain(TONES[top]); }
    [1, 1.25, 1.5, 2].slice(0, 2 + Math.min(2, top)).forEach((m, i) => sfxTone(NOTES[top] * m, big ? 1.1 : .5, { type: "triangle", volume: .13, delay: i * .05 }));
    if (big) { sfxTone(70, .8, { type: "sine", endFreq: 32, volume: .4 }); sfxNoise(.5, { frequency: 700, volume: .3 }); navigator.vibrate?.([30, 40, 60]); }
    cheer([.6, 1, 1.5, 3, 3.6][top]);
    if (quick) return host.reveal();
    wait(big ? .75 : .42).then(host.reveal);
  }
  /** 남은 연출을 건너뛰고 끝자리로 옮긴다 */
  function finish() {
    lifting = false; pull = null;
    Object.assign(state, { lift: 1, rattle: 0, shake: 0, bits: [], glow: 1, flash: 0 });
    for (let i = 0; i <= top; i++) { const group = state.actors.filter(a => a.k === i).sort((a, b) => a.x - b.x), xs = i === top ? spots(group.length).sort((a, b) => a - b) : seats(i, group.length); group.forEach((a, j) => Object.assign(a, { x: xs[j], z: i === top ? spotZ(i) : FLOORS[i].back + .5 + (group.length > 5 ? (j % 2) * .5 : 0), y: FLOORS[i].y, hop: 0, squash: 0, lit: 1, white: 0 })); }
    finale(true);
  }
  function settle(best) {
    const { W, H, F } = stage.size, solo = host.solo, side = W > H && !solo, free = side ? 1 : 1 - host.sheetHeight / H, n = state.actors.filter(a => a.k === top).length;
    aim = shot(top, side ? Math.max(3, spread(n)) : Math.max(solo ? 4.3 : 3.6, spread(n)), solo ? 1.9 : 1.32, { feet: side ? .8 : free * (solo ? .84 : .9), hy: side ? .42 : free * (solo ? .47 : .5), cx: side ? .23 : .5, room: side ? .44 : .94, high: side ? .36 : free * (solo ? .3 : .34), rate: host.calm() ? 60 : 3.2 });
    const a = state.actors.find(a => a.p === best), s = F / (aim.z - a.z), w = a.size * s;
    return { left: aim.cx * W + a.x * s - w / 2, top: aim.hy * H + (aim.y - a.y) * s - w, width: w, height: w };
  }
  function ready() {
    Object.assign(state, { lift: 0, lamps: 0, tint: 0, flash: 0, spot: 0, cheer: .12, glow: 1, lit: .26, rattle: 0, shake: 0, tone: 0, edge: [0, 0, 0, 0, 0], actors: [], bits: [] });
    want = idle = 0; lifting = false; pull = null; aim = home();
    Object.assign(cam, aim, host.calm() ? {} : { z: aim.z + 1.2 });
  }

  /* ── 조작 ─────────────────────────────────────── */
  const go = () => { if (lifting || host.commit()) { want = 1; pull = null; } else kick(.25); };
  return {
    frame, ready, start, finish, settle, go,
    get held() { return lifting; },
    count() { idle = 0; },
    resize() { stage.resize(); if (host.mode === "ready") { aim = home(); Object.assign(cam, aim); } },
    down(e) { pull = { id: e.pointerId, y: e.clientY, from: lifting ? want : 0, at: performance.now(), far: 0 }; },
    move(e) {
      if (!pull || e.pointerId !== pull.id) return;
      const up = pull.y - e.clientY, tall = 4 * stage.size.F / cam.z;
      pull.far = Math.max(pull.far, Math.abs(up));
      if (!lifting && up > 8 && !host.commit()) { pull = null; kick(.25); return; }
      if (lifting) want = clamp(Math.max(want, pull.from + up / (tall * 1.05)));   // 톱니가 물려 내려오지는 않는다
    },
    up(e) {
      if (!pull || !e || e.pointerId !== pull.id) { pull = null; return; }
      const { far, y, at } = pull, speed = (y - e.clientY) / Math.max(16, performance.now() - at);
      pull = null;
      if (far < 8 || speed > .7 || lifting && want > .5) go();
    }
  };
}
