import { sfxNoise, sfxTone } from "../presentation/audio.js";
import { createVista } from "../presentation/vista.js";

/* 시작 화면. 들어온 시각의 하늘에서 시작해 하루가 천천히 흐른다.
   누르면 시간이 다음 해돋이까지 감기며 다가가고, 떠오른 빛 속에서 홈이 열린다. */
const CYCLE = 96, RUSH = 1.15, DAWN = .266;
const near = (day, at) => Math.exp(-(((day - at) / .05) ** 2)), ease = t => t * t * (3 - 2 * t), clamp01 = t => Math.max(0, Math.min(1, t));

/** 폰은 옛 화면을 기억했다가 그대로 띄우기도 한다. 새 버전이 나와 있으면 시작 화면에서 바꾼다(버전마다 한 번만) */
async function refreshIfOld() {
  const version = html => html.match(/app\.js\?v=(\w+)/)?.[1], now = version(document.querySelector("script[src*='app.js']")?.src || "");
  if (!now) return;
  const next = version(await (await fetch(location.pathname, { cache: "reload" })).text());
  if (!next || next === now || sessionStorage.getItem("megaleague.version") === next || !document.getElementById("title")) return;
  sessionStorage.setItem("megaleague.version", next);
  location.reload();
}

export function initializeTitle() {
  const root = document.getElementById("title");
  if (!root) return;
  refreshIfOld().catch(() => {});   // 인터넷이 없으면 가진 것으로 시작한다
  const canvas = root.querySelector("canvas"), light = root.querySelector("i"), vista = createVista(canvas), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, now = new Date();
  let day = (now.getHours() + now.getMinutes() / 60) / 24, clock = 0, last = 0, frame = 0, quality = 1, slow = 0, rush = null;
  const resize = () => vista.resize(quality);
  const close = () => { cancelAnimationFrame(frame); removeEventListener("resize", resize); removeEventListener("keydown", key); root.remove(); };
  function open() {   // 빛이 화면을 다 덮은 순간 뒤를 홈으로 바꾼다
    cancelAnimationFrame(frame);
    root.classList.add("open");
    light.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 460, easing: "ease-out", fill: "forwards" }).onfinish = close;
  }
  function tick(at) {
    const dt = Math.min(.05, (at - last) / 1000 || 0); last = at; clock += dt;
    slow = dt > .026 ? slow + 1 : Math.max(0, slow - .5);
    if (slow > 45 && quality > .5 && !rush) { quality *= .78; slow = 0; resize(); }   // 버거운 기기에서는 해상도를 낮춘다
    if (rush) {
      const t = clamp01((performance.now() - rush.at) / 1000 / RUSH);
      vista.draw((rush.from + (rush.to - rush.from) * ease(t)) % 1, clock, 1 + .5 * t ** 2.6);
      if (t >= 1) return open();
    } else {
      day = (day + dt / CYCLE * (1.5 - near(day, .25) - near(day, .755))) % 1;   // 해돋이와 해넘이는 오래 머문다
      vista.draw(day, clock);
    }
    frame = requestAnimationFrame(tick);
  }
  function press() {
    if (rush) return;
    rush = { at: performance.now(), from: day, to: day < DAWN - .02 ? DAWN : 1 + DAWN };
    root.classList.add("pressed");
    if (calm) return open();
    light.animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], { duration: RUSH * 1000, easing: "ease-in", fill: "forwards" });
    [392, 523, 659, 784].forEach((f, i) => sfxTone(f, .9, { type: "sine", volume: .085, delay: i * .16 }));
    sfxNoise(1.1, { filterType: "bandpass", frequency: 520, q: .4, volume: .07 });
  }
  function key(event) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.key === "Tab") return;
    event.preventDefault();
    press();
  }
  root.addEventListener("click", press);
  addEventListener("keydown", key);
  addEventListener("resize", resize);
  resize();
  vista.draw(day, 0);
  root.classList.add("ready");
  if (!calm) frame = requestAnimationFrame(at => { last = at; tick(at); });
}
