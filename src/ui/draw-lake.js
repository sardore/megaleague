import { sfxNoise, sfxTone } from "../presentation/audio.js";
import { TONES } from "../presentation/actor-art.js";
import { LANDS, createLake } from "../presentation/lake.js";

/* 물수제비. 돌이 물을 차고 나갈 때마다 하루가 흐른다: 낮, 노을, 땅거미, 한밤, 그리고 해돋이.
   돌이 가라앉은 때가 곧 등급이고, 그 물속에서 캐릭터가 솟아오른다. */
const DAYS = [.285, .725, .795, .985, 1.263], NOTES = [523, 659, 784, 988, 1319], SMALL = .14;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, inOut = t => t * t * (3 - 2 * t);

export function createLakeShow(canvas, host) {
  const stage = createLake(canvas), { cam, state } = stage, { tween, wait, to } = host;
  let top = 0, aim = null, pull = null, chase = null, actors = [], idle = 0, resting = [];
  const show = { pace: 1, get water() { return stage.deep; } };
  const kick = v => { state.shake = Math.max(state.shake, v); };
  function frame(dt) {
    state.shake *= Math.exp(-dt * 7);
    for (const s of state.stones) if (s.fly) s.spin -= dt * 17 * show.pace;
    if (host.mode === "ready") rest(dt);
    const goal = chase ? chase() : aim;
    if (goal) { const f = 1 - Math.exp(-dt * goal.rate); for (const q of ["x", "y", "z", "hy", "cx", "wide"]) cam[q] += ((goal[q] ?? cam[q]) - cam[q]) * f; }
    stage.draw(dt);
  }

  /* ── 던지기 전 ────────────────────────────────── */
  const home = () => { const { W, H } = stage.size; return W > H ? { x: .55, y: 1.32, z: -1.35, hy: .4, cx: .5, wide: 1, rate: 4 } : { x: 0, y: 1.5, z: -1.15, hy: .4, cx: .5, wide: 1, rate: 4 }; };
  function lay(n) {   // 돌은 너럭바위 위에 포개 놓여 있다
    const pile = n === 1 ? [[0, 1.72, 0, .17]] : [[-.42, 1.72, 0], [-.14, 1.78, 0], [.15, 1.7, 0], [.43, 1.77, 0], [-.29, 1.75, 1], [0, 1.74, 1], [.29, 1.73, 1], [-.14, 1.75, 2], [.15, 1.74, 2], [0, 1.75, 3]];
    resting = pile.map(([x, z, h, r], i) => ({ seed: n === 1 ? 10 : i, x, z, y: .335 + h * .068, r: r || SMALL + .02, spin: x * 9 + h, tone: TONES[0], glow: 0, dry: true, lean: .13 }));
    state.stones = resting.map(s => ({ ...s }));
  }
  function rest(dt) {
    idle += dt; const p = idle % 3.2, up = !host.able || host.calm() || pull ? 0 : p < .7 ? Math.sin(p / .7 * Math.PI) : 0;
    state.stones.forEach((s, i) => {
      const r = resting[i], dx = pull ? pull.x : 0, dy = pull ? pull.y : up * .1, f = 1 - Math.exp(-dt * 18);
      s.x += (r.x + dx - s.x) * f; s.y += (r.y + dy - s.y) * f; s.lean = .13 - dx * .5 - dy * .25; s.glow += ((pull ? .5 : up * .35) - s.glow) * f;
    });
  }

  /* ── 물소리 ───────────────────────────────────── */
  const plip = i => { sfxTone(NOTES[i], .2, { type: "sine", endFreq: NOTES[i] * 1.6, volume: .17 }); sfxNoise(.12, { filterType: "bandpass", frequency: 2100, q: .8, volume: .15 }); navigator.vibrate?.(9); };
  const plunge = i => { sfxTone(NOTES[i] / 2, .34, { type: "sine", endFreq: 80, volume: .24 }); sfxNoise(.32, { frequency: 760, volume: .16 }); };
  const wind = d => sfxNoise(d, { filterType: "bandpass", frequency: 620, q: .5, volume: .055 });
  function splash(x, z, tone, power) {
    for (let i = 0; i < 5; i++) state.rings.push({ x, z, t: -i * .11, life: 1.1 + power * .5, r: .7 + power * 1.5, tone });
    for (let i = 0, n = Math.round(12 + power * 26); i < n; i++) { const a = Math.random() * Math.PI * 2, v = (.5 + Math.random()) * (.7 + power * .9); state.bits.push({ x: x + Math.cos(a) * .1, y: .02, z: z + Math.sin(a) * .1, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (1.6 + Math.random() * 2.4) * (.7 + power * .75), t: 0, life: 1.3, size: .016 + Math.random() * .026 * (1 + power * .4), tone: i % 3 ? "#ffffff" : tone }); }
  }
  /** 돌 하나를 다음 닿을 자리로. 물에 닿기 직전에는 시간이 느려진다(show.pace) */
  function skim(s, x, z, d, high, glow, curve) {
    const x0 = s.x, y0 = s.y, z0 = s.z, g0 = s.glow; s.fly = true; s.dry = false;
    return tween(d, t => { s.x = lerp(x0, x, t) + Math.sin(t * Math.PI) * curve; s.z = lerp(z0, z, t); s.y = lerp(y0, .02, t) + high * 4 * t * (1 - t); s.lean = (t - .5) * -.35; s.glow = lerp(g0, glow, t); });
  }
  const lanes = (n, wide) => n === 1 ? [0] : Array.from({ length: n }, (_, j) => (j / (n - 1) * 2 - 1) * wide);
  /** 가라앉은 캐릭터가 설 자리 [x, z]. 카메라가 지나갈 길 양옆에 두 줄로 늘어선다 */
  const seats = n => Array.from({ length: n }, (_, j) => [(j % 2 ? 1 : -1) * (.92 + Math.floor(j / 2) * .2), 1 + Math.floor(j / 2) * 1.7 + j % 2 * .5]);
  const wideOf = n => n < 2 ? 0 : Math.min(2.3, .42 * (n - 1) + .3);
  /** 마지막에 함께 솟는 캐릭터들의 자리 [x, z]. 첫째가 앞줄 가운데에 서고, 다섯부터는 뒷줄이 앞줄 사이로 보인다 */
  const front = n => n > 4 ? Math.ceil(n / 2) : n, leadWide = n => (front(n) - 1) * 1.08;
  const team = n => { const f = front(n), slot = (j, m) => (j % 2 ? 1 : -1) * Math.ceil(j / 2) + (m % 2 ? 0 : -.5); return Array.from({ length: n }, (_, j) => j < f ? [slot(j, f) * 1.08, 0] : [(slot(j - f, n - f) + ((n - f - f) % 2 ? 0 : .5)) * 1.2, 3]); };

  function rise(a, quick) {   // 연잎이 떠오르고 캐릭터가 물 위로 솟아 그 위에 선다
    a.hidden = false; a.white = quick ? .8 : 1; a.pad = { x: a.x, z: a.z, r: a.size * .52, turn: -1.1, p: a.x * 3, grow: 0 };
    splash(a.x, a.z, a.tone, quick ? .7 : 1.7);
    tween(.3, t => { a.white = (quick ? .8 : 1) * (1 - t); });
    const high = quick ? .75 : 1.5, d = quick ? .52 : .86;
    return tween(d, t => { const m = t; a.y = lerp(-a.size * .9, .03, Math.min(1, m * 1.8)) + high * 4 * m * (1 - m); a.pad.grow = clamp((m - .35) / .5); a.squash = m < .5 ? -.5 : lerp(-.5, 0, m * 2 - 1); })
      .then(() => { a.y = .03; state.rings.push({ x: a.x, z: a.z, t: 0, life: 1.3, r: 2, tone: "#ffffff" }); return tween(.34, t => { a.squash = Math.cos(t * 9) * (1 - t) ** 1.5; }); });
  }
  const eye = (z, back) => ({ x: 0, y: 1.02, z: z - back, hy: .42, cx: .5, wide: .94 });

  /* ── 날아가기 ─────────────────────────────────── */
  function start(list, best) {
    top = best; actors = list; pull = null;
    const size = host.solo ? 1.5 : 1.2; list.forEach(a => Object.assign(a, { size, x: 0, y: -2, z: 0, hidden: true }));
    state.actors = list; state.stones.forEach((s, i) => { s.a = list[i % list.length]; s.r = host.solo ? .17 : SMALL; });
    if (state.stones.length !== list.length) { lay(list.length); state.stones.forEach((s, i) => { s.a = list[i]; }); }
    if (!host.calm()) fly();
  }
  async function fly() {
    sfxNoise(.22, { filterType: "bandpass", frequency: 1300, volume: .16 }); wind(.9);
    for (let i = 0, held = 0; i <= top; i++) {
      const going = state.stones.filter(s => s.a.k >= i), stay = going.filter(s => s.a.k === i), last = i === top, n = going.length;
      const free = lanes(n, wideOf(n)), ends = last ? team(n) : seats(stay.length), order = [...going].sort((a, b) => a.x - b.x);
      const lead = going.at(-1).a.k === i ? going[0] : going.find(s => s.a.k > i) || going[0], d = (i ? .78 + i * .04 : .68) + (held ? .4 : 0), dark = i === 3;
      const from = state.t, linger = held ? .5 : i ? .26 : 0;   // 튀는 물과 방금 솟은 캐릭터를 잠깐 지켜보고 뒤쫓는다
      chase = () => { const hurry = linger ? inOut(clamp((state.t - from) / linger - .55)) : 1; return { ...eye(lead.z, 0), z: lead.z - (host.solo ? 1.75 : 2.5), x: lead.x * (host.solo ? .55 : .2), y: .78 + [0, 0, -.08, -.2, .5][i] + lead.y * .34, wide: .9, rate: (host.solo ? 13 : 9) * Math.max(.12, hurry) }; };
      if (i) {   // 튀어 오른 순간 하늘이 다음 때로 넘어간다
        to(state, { day: DAYS[i] }, d * .92, inOut); wind(d * 1.1);
        if (i === 4) for (const [j, m] of [1, 1.25, 1.5, 2].entries()) sfxTone(494 * m, 1.1, { type: "triangle", volume: .1, delay: d * .35 + j * .1 });
      }
      let landing = order.map((s, j) => { s.tone = TONES[i]; const side = i % 2 ? 1 : -1, [x, dz] = stay.includes(s) ? ends[stay.indexOf(s)] : [free[j] + (host.solo ? side * .26 : 0), 0]; return skim(s, x, LANDS[i] + dz, d + (host.solo ? 0 : j % 3 * .03), i ? 1.05 + i * .1 : .55, .3 + i * .17, side * (host.solo ? .34 : .16)); });
      await wait(d * .8); show.pace = [.8, .6, .45, .24, .5][i];   // 가라앉을까, 튈까
      if (dark) sfxTone(62, .5, { type: "sine", endFreq: 46, volume: .24 });
      await Promise.race([Promise.all(landing), wait(d * .2 + .07)]); show.pace = 1;
      const jump = going.filter(s => s.a.k > i);
      for (const s of jump) { splash(s.x, s.z, TONES[i + 1], .34); s.tone = TONES[i + 1]; } if (jump.length) { plip(i); kick(.12 + i * .05); }
      if (stay.length) { plunge(i); for (const s of stay) { s.gone = true; splash(s.x, s.z, TONES[i], .3); } }
      if (last) return finale(stay);
      stay.forEach((s, j) => wait(.05 + j * .045).then(() => { Object.assign(s.a, { x: s.x, z: s.z }); rise(s.a, true); sfxTone(NOTES[i] * 1.5, .1, { type: "triangle", volume: .06 }); }));
      held = stay.length;
    }
  }
  async function finale(stones) {
    const big = top >= 3, tone = TONES[top]; state.tone = top;
    chase = null; aim = { ...eye(LANDS[top], 5 + leadWide(stones.length) * .9), ...(stones.length > 4 ? { y: 2.5, hy: .34 } : {}), rate: 3.2 };
    const deeps = stones.map(s => { Object.assign(s.a, { x: s.x, z: s.z }); return { x: s.x, z: s.z, r: .3, a: 0, tone }; }); state.deeps = deeps;
    if (big) sfxTone(48, 1.1, { type: "sine", endFreq: 88, volume: .3 });
    const hold = .42 + top * .16; deeps.forEach(d => to(d, { a: 1, r: 1.5 + top * .16 }, hold, inOut)); kick(big ? .35 : .1);
    for (let i = 0; i < 3; i++) stones.forEach(s => state.rings.push({ x: s.x, z: s.z, t: -hold * i / 3, life: .9, r: 1.2, tone }));
    await wait(hold);
    burst(stones.map(s => s.a), deeps); await wait(big ? 1.05 : .72); host.reveal();
  }
  function burst(list, deeps, quick) {
    const big = top >= 3; state.actors = list;   // 앞서 솟은 캐릭터는 카메라가 물러설 때 걸리지 않게 거둔다
    deeps.forEach(d => to(d, { a: .7 }, .12).then(() => to(d, { a: .3 }, 1.2)));
    to(state, { tint: [.2, .45, .6, .8, .9][top] }, .1).then(() => to(state, { tint: .1 }, .9));
    if (!host.calm()) { const f = [.1, .18, .3, .8, 1][top]; tween(big ? .6 : .35, t => { state.flash = f * (1 - t) ** 2; }); kick([.25, .4, .6, 1.2, 1.5][top]); }
    for (const a of list) {
      if (quick) { a.hidden = false; a.y = .03; a.white = a.squash = 0; a.pad = { x: a.x, z: a.z, r: a.size * .52, turn: -1.1, p: a.x * 3, grow: 1 }; } else rise(a);
      to(a, { halo: 1 }, .3).then(() => to(a, { halo: .3 }, 1));
      if (big && !quick) for (let i = 0; i < 70; i++) { const q = Math.random() * 6.283, v = .5 + Math.random() * 1.5; state.bits.push({ x: a.x, y: 0, z: a.z + .2, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: 5 + Math.random() * 5, t: -Math.random() * .16, life: 2, size: .02 + Math.random() * .045, tone: i % 3 ? "#ffffff" : TONES[top] }); }
    }
    plunge(top); sfxNoise(big ? .7 : .4, { filterType: "bandpass", frequency: 1500, q: .4, volume: big ? .3 : .18 });
    [1, 1.25, 1.5, 2].slice(0, 2 + Math.min(2, top)).forEach((m, i) => sfxTone(NOTES[top] * m / 2, big ? 1.1 : .5, { type: "triangle", volume: .13, delay: i * .06 }));
    if (big) { sfxTone(66, .8, { type: "sine", endFreq: 32, volume: .36 }); navigator.vibrate?.([30, 40, 60]); }
  }
  function finish() {
    show.pace = 1; chase = null; state.stones = []; state.rings = []; state.bits = []; state.day = DAYS[top]; state.tone = top;
    const lead = actors.filter(a => a.k === top), seat = team(lead.length), deeps = lead.map((a, i) => { a.x = seat[i][0]; a.z = LANDS[top] + seat[i][1]; return { x: a.x, z: a.z, r: 1.8, a: .4, tone: TONES[top] }; });
    state.deeps = deeps; Object.assign(cam, eye(LANDS[top], 5.6)); burst(lead, deeps, true); host.reveal();
  }
  function settle(best) {
    const { W, H, F } = stage.size, solo = host.solo, side = W > H && !solo, free = side ? 1 : 1 - host.sheetHeight / H, n = actors.filter(a => a.k === top).length, size = solo ? 1.5 : 1.2;
    const s = Math.min(W * (side ? .44 : .92) / (leadWide(n) + size * 1.5), H * free * (solo ? .29 : .36) / size, solo ? W * .44 / size : 1e9), feet = side ? .74 : free * .82, hy = (side ? .42 : free * .5) * (n > 4 ? .66 : 1);   // 뒷줄이 있으면 더 높은 곳에서 내려다본다
    aim = { x: 0, z: LANDS[top] - F / s, y: (feet - hy) * H / s, hy, cx: side ? .23 : .5, wide: 1, rate: host.calm() ? 60 : 3 };
    const a = actors.find(a => a.p === best), w = a.size * s;
    return { left: aim.cx * W + a.x * s - w / 2, top: feet * H - w, width: w, height: w };
  }
  function ready() {
    Object.assign(state, { day: DAYS[0], actors: [], rings: [], bits: [], deeps: [], flash: 0, tint: 0, shake: 0, ledge: true });
    show.pace = 1; actors = []; chase = pull = null; idle = 0; lay(host.count); aim = home(); Object.assign(cam, aim, host.calm() ? {} : { z: aim.z - .5 });
  }

  /* ── 조작 ─────────────────────────────────────── */
  const go = () => { if (!host.commit()) { pull = null; kick(.2); } };
  return Object.assign(show, {
    frame, ready, start, finish, settle, go,
    count(n) { idle = 0; lay(n); },
    resize() { stage.resize(); if (host.mode === "ready") { aim = home(); Object.assign(cam, aim); } },
    down(e) { pull = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: 0, y: 0, far: 0, trace: [[performance.now(), e.clientY]] }; },
    move(e) {
      if (!pull || e.pointerId !== pull.id) return;
      const s = stage.project(0, .34, 1.72)[2], dx = (e.clientX - pull.sx) / s, dy = (pull.sy - e.clientY) / s;
      pull.x = Math.tanh(dx * 1.1) * .8; pull.y = dy > 0 ? Math.tanh(dy) * .75 : Math.tanh(dy * 3) * .05;
      pull.far = Math.max(pull.far, Math.hypot(e.clientX - pull.sx, e.clientY - pull.sy)); pull.trace.push([performance.now(), e.clientY]); if (pull.trace.length > 5) pull.trace.shift();
    },
    up(e) {   // 위로 튕기거나 톡 누르면 던진다. 도로 내려놓을 수도 있다
      if (!pull || !e || e.pointerId !== pull.id) { pull = null; return; }
      const [at, y] = pull.trace[0], speed = (y - e.clientY) / Math.max(16, performance.now() - at), { far } = pull, raised = pull.y > .3;
      pull = null; if (far < 8 || speed > .25 || raised) go();
    }
  });
}
