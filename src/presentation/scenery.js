// 정보 화면의 살아 있는 풍경. 층마다 그림 한 장이고, CSS 가 층을 옮기기만 해서 다시 그리지 않는다.
const LOADERS = {
  meadow: () => import("../scenery/meadow.js"),
  dunes: () => import("../scenery/dunes.js"),
  glacier: () => import("../scenery/glacier.js"),
  canyon: () => import("../scenery/canyon.js"),
  crystal: () => import("../scenery/crystal.js")
};
export const SCENERY_BY_GRADE = { "grade-t30": "dunes", "grade-t35": "glacier", "grade-t40": "canyon", "grade-t45": "crystal" };
const WIDTH = 360, HEIGHT = 240, ready = {};
const BIRDS = '<svg class="birds" viewBox="0 0 60 24">' + [[30, 14, 7], [17, 8, 5], [43, 7, 4.4]].map(([x, y, w], i) =>
  `<g style="--i:${i};transform-origin:${x}px ${y}px"><path d="M${x - w} ${y - w * .3}Q${x - w * .45} ${y - w * .8} ${x} ${y}Q${x + w * .45} ${y - w * .8} ${x + w} ${y - w * .3}Q${x + w * .45} ${y - w * .4} ${x} ${y + w * .28}Q${x - w * .45} ${y - w * .4} ${x - w} ${y - w * .3}z"/></g>`).join("") + "</svg>";
// 층 뒤에 끼우는 것: 햇살, 새, 구름 그림자, 폭포 물줄기
const EXTRAS = { halo: '<i class="rays"></i>', clouds: BIRDS, front: '<i class="shade"></i>', mist: '<i class="fall"><b></b></i>' };

export function preloadScenery(name) {
  return ready[name] ??= LOADERS[name]().then(module => Object.entries(module.default).map(([layer, [x, y, w, h, svg]]) => ({
    layer, place: `left:${x / WIDTH * 100}%;top:${y / HEIGHT * 100}%;width:${w / WIDTH * 100}%;height:${h / HEIGHT * 100}%`,
    src: "data:image/svg+xml," + encodeURIComponent(svg)
  }))).catch(error => { delete ready[name]; throw error; });
}
export async function mountScenery(view) {
  const name = view?.dataset.scenery;
  if (!name) return;
  try {
    const layers = await preloadScenery(name), stage = document.createElement("div");
    stage.className = `scenery ${name}`;
    stage.innerHTML = layers.map(({ layer, place, src }) => {
      const kind = layer.replace(/\d$/, ""), image = `<img class="l-${kind}" style="--n:${layer.match(/\d$/)?.[0] || 0};${place}" src="${src}" alt="" draggable="false">`;
      return (layer === "clouds" ? image + image.replace('class="', 'class="next ') : image) + (EXTRAS[layer] || "");
    }).join("");
    await Promise.all([...stage.querySelectorAll("img")].map(image => image.decode().catch(() => {})));
    if (view.isConnected) view.replaceChildren(stage);
  } catch { /* 풍경을 못 받아도 정보는 바탕색 위에 그대로 보인다 */ }
}
