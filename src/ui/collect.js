import { GRADES, ODDS, collection, priceOf } from "../app/collection.js";
import { state_catalog_cards } from "../catalog/cards.js";
import { sfxTone } from "../presentation/audio.js";
import { SCENERY_BY_GRADE } from "../presentation/scenery.js";
import { gradeTierClass, pictogramHTML, showCardTooltip } from "./cards.js";
import { preloadCard } from "./card-canvas.js";
import { setLand, syncWallet } from "./home.js";
import { characterTileClass, characterTileInner } from "./tiles.js";

const cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id);
export const tileHTML = (unit, extra = "", corner = "") => {
  const c = cardOf(unit.card);
  return `<div class="card ${characterTileClass(c, null)} ${extra}" data-info-card="collect" data-card-id="${c.id}" data-unit="${unit.id}" role="button" tabindex="0" aria-label="${c.name}">${characterTileInner(c, null, { toggles: corner })}</div>`;
};
const starsHTML = g => `<span class="grade-stars" aria-label="${g}성">${"★".repeat(Math.floor(g))}${g % 1 ? '<i class="half">★</i>' : ""}</span>`;

/** 땅 위에 선 캐릭터. 아직 없으면 그 땅의 그림자로 보인다. */
const dwellerHTML = (unit, box, i) => {
  const c = cardOf(unit.card);
  return `<div class="dweller ${box.owns(unit.id) ? "" : "unowned"}" style="--i:${i}" data-info-card="collect" data-card-id="${c.id}" data-unit="${unit.id}" role="button" tabindex="0" aria-label="${c.name}"><span class="stand">${pictogramHTML("default", c.id, true)}</span><b>${c.name}</b></div>`;
};

/* 등급마다 땅이 하나다. 높은 등급일수록 위에 떠 있고, 내려가며 다음 땅의 하늘이 열린다. */
export function open(root) {
  const box = collection();
  const wanted = sessionStorage.getItem("megaleague.wanted");
  sessionStorage.removeItem("megaleague.wanted");
  root.innerHTML = `<header class="collect-head"><h1>모음</h1><span id="collectCount"></span></header>${[...GRADES].reverse().map(g => {
    const units = box.units.filter(u => u.grade === g);
    return `<section class="land" data-land="${SCENERY_BY_GRADE[gradeTierClass(cardOf(units[0].card))] || "meadow"}"><div class="land-sky"></div><h2>${starsHTML(g)}<span class="grade-count"></span><span class="grade-odds">· 뽑기 ${+(ODDS[g] * 100).toFixed(1)}%</span></h2><div class="land-folk">${units.map((u, i) => dwellerHTML(u, box, i)).join("")}</div></section>`;
  }).join("")}<div class="trade" hidden></div>`;
  const bar = root.querySelector(".trade");
  const count = () => {
    root.querySelector("#collectCount").textContent = `${box.size} / ${box.units.length}`;
    for (const section of root.querySelectorAll(".land")) {
      const tiles = section.querySelectorAll(".dweller");
      section.querySelector(".grade-count").textContent = `${[...tiles].filter(t => !t.classList.contains("unowned")).length} / ${tiles.length}`;
    }
  };
  const pick = tile => {
    root.querySelector(".dweller.picked")?.classList.remove("picked");
    const unit = tile && box.units.find(u => u.id === tile.dataset.unit);
    bar.hidden = !unit;
    root.classList.toggle("trading", !!unit);
    if (!unit) return;
    tile.classList.add("picked");
    bar.dataset.land = tile.closest(".land").dataset.land;
    preloadCard(unit.card, bar.dataset.land);
    const c = cardOf(unit.card), price = priceOf(unit.grade), short = box.shards < price;
    bar.innerHTML = `<div class="trade-art">${pictogramHTML("portrait", c.id)}</div><div class="trade-text"><b>${c.name}</b>${starsHTML(unit.grade)}</div><button class="trade-info">정보</button><button class="trade-buy" ${short ? "disabled" : ""}><span class="shard"><i></i><b>${short ? `${box.shards} / ${price}` : price}</b></span>데려오기</button>`;
    bar.querySelector(".trade-info").onclick = () => showCardTooltip(tile, true);
    bar.querySelector(".trade-buy").onclick = () => {
      if (!box.buy(unit.id)) return;
      tile.classList.remove("unowned");
      tile.classList.add("joined");
      [523, 659, 784, 1047].forEach((f, i) => sfxTone(f, .22, { delay: i * .07, type: "triangle", volume: .16 }));
      syncWallet();
      count();
      pick(null);
    };
  };
  const act = event => {
    const tile = event.target.closest(".dweller");
    if (!tile) return;
    if (!tile.classList.contains("unowned")) { pick(null); showCardTooltip(tile, true); }
    else pick(tile.classList.contains("picked") ? null : tile);
  };
  root.onclick = act;
  root.onkeydown = event => { if ((event.key === "Enter" || event.key === " ") && event.target.matches(".dweller")) { event.preventDefault(); act(event); } };
  count();
  root.scrollTop = 0;
  const tile = wanted && box.units.find(u => u.card === wanted || u.id === cardOf(wanted)?.formGroup);
  if (tile) {
    const el = root.querySelector(`[data-unit="${tile.id}"]`);
    pick(el);
    el.scrollIntoView({ block: "center" });
  }
  /* 탭과 지갑은 지금 화면 밑에 닿은 땅을 따른다 */
  const lands = [...root.querySelectorAll(".land")];
  const ground = () => { const floor = root.getBoundingClientRect().bottom - 1; setLand((lands.find(l => l.getBoundingClientRect().bottom > floor) || lands.at(-1)).dataset.land); };
  const watch = new IntersectionObserver(ground, { root, rootMargin: "-99% 0px 0px 0px" });
  lands.forEach(land => watch.observe(land));
  ground();
  return () => watch.disconnect();
}
