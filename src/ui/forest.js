/* 모험의 배경. 스테이지 길과 홈의 모험 그림이 같은 땅을 쓴다. 그림은 tools/build-road-scene.mjs, build-sea-scene.mjs, build-volcano-scene.mjs, build-desert-scene.mjs, build-pyramid-scene.mjs 가 그린다. */
/** 배경 겹과, 길이 1만큼 움직일 때 따라 움직이는 몫. 음수는 위에 붙은 겹이다: 바다는 내려갈수록 수면이 멀어진다 */
export const LAYERS = { forest: [["glow", .06], ["far", .16], ["rays", .1], ["mid", .36]], sea: [["sea-glow", -.6], ["sea-far", .18], ["sea-rays", -.75], ["sea-mid", .4]], volcano: [["volcano-glow", .06], ["volcano-far", .16], ["volcano-mid", .36]], pyramid: [["pyramid-glow", .06], ["pyramid-far", .16], ["pyramid-mid", .36]], desert: [["desert-glow", .06], ["desert-far", .16], ["desert-mid", .36]] };
/* 반딧불(바다에서는 물방울) 자리: 서로 떨어져 흩어진 곳만 고른다 */
const FLIES = [];
for (let seed = 77, tries = 0; FLIES.length < 16 && tries < 900; tries++) {
  const next = () => (seed = seed * 16807 % 2147483647) / 2147483647, x = 4 + next() * 92, y = 8 + next() * 84;
  if (FLIES.every(([a, b]) => Math.hypot(a - x, (b - y) * 1.7) > 19)) FLIES.push([x, y, next()]);
}
export const firefliesHTML = (n = FLIES.length) => FLIES.slice(0, n).map(([x, y, t], i) => `<b style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--t:${(5 + t * 5).toFixed(2)}s;--d:${(-t * 9 - i * .7).toFixed(2)}s;--k:${(.7 + t * .6).toFixed(2)}"></b>`).join("");
/** 배경을 가로질러 헤엄치는 물고기 떼 */
export const schoolsHTML = () => [[24, 34, 0, 150], [56, 46, -19, 104], [78, 39, -30, 128]].map(([y, t, d, w]) => `<em style="top:${y}%;width:${w}px;--t:${t}s;--d:${d}s"></em>`).join("");
