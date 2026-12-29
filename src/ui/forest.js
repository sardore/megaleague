/* 모험의 배경인 깊은 숲. 스테이지 길과 홈의 모험 그림이 같은 숲을 쓴다. 그림은 tools/build-road-scene.mjs 가 그린다. */
/** 배경 겹과, 길이 1만큼 움직일 때 따라 움직이는 몫 */
export const LAYERS = [["glow", .06], ["far", .16], ["rays", .1], ["mid", .36]];
/* 반딧불 자리: 서로 떨어져 흩어진 곳만 고른다 */
const FLIES = [];
for (let seed = 77, tries = 0; FLIES.length < 16 && tries < 900; tries++) {
  const next = () => (seed = seed * 16807 % 2147483647) / 2147483647, x = 4 + next() * 92, y = 8 + next() * 84;
  if (FLIES.every(([a, b]) => Math.hypot(a - x, (b - y) * 1.7) > 19)) FLIES.push([x, y, next()]);
}
export const firefliesHTML = (n = FLIES.length) => FLIES.slice(0, n).map(([x, y, t], i) => `<b style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--t:${(5 + t * 5).toFixed(2)}s;--d:${(-t * 9 - i * .7).toFixed(2)}s;--k:${(.7 + t * .6).toFixed(2)}"></b>`).join("");
