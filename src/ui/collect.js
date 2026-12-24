import { GRADES, ODDS, collection, priceOf } from "../app/collection.js";
import { state_catalog_cards } from "../catalog/cards.js";
import { sfxTone } from "../presentation/audio.js";
import { pictogramHTML, showCardTooltip } from "./cards.js";
import { syncWallet } from "./home.js";
import { characterTileClass, characterTileInner } from "./tiles.js";

const cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id);
export const tileHTML = (unit, extra = "", corner = "") => {
  const c = cardOf(unit.card);
  return `<div class="card ${characterTileClass(c, null)} ${extra}" data-info-card="collect" data-card-id="${c.id}" data-unit="${unit.id}" role="button" tabindex="0" aria-label="${c.name}">${characterTileInner(c, null, { toggles: corner })}</div>`;
};
const starsHTML = g => `<span class="grade-stars" aria-label="${g}성">${"★".repeat(Math.floor(g))}${g % 1 ? '<i class="half">★</i>' : ""}</span>`;

export function open(root) {
  const box = collection();
  const wanted = sessionStorage.getItem("megaleague.wanted");
  sessionStorage.removeItem("megaleague.wanted");
  root.innerHTML = `<div class="collect-page"><header class="collect-head"><h1>모음</h1><span id="collectCount"></span></header>${[...GRADES].reverse().map(g => {
    const units = box.units.filter(u => u.grade === g);
    return `<section class="collect-grade" data-grade="${g}"><h2>${starsHTML(g)}<span class="grade-count"></span><span class="grade-odds">뽑기 ${+(ODDS[g] * 100).toFixed(1)}%</span></h2><div class="collect-grid deck-grid">${units.map(u => tileHTML(u)).join("")}</div></section>`;
  }).join("")}</div><div class="trade" hidden></div>`;
  const bar = root.querySelector(".trade");
  const count = () => {
    root.querySelector("#collectCount").textContent = `${box.size} / ${box.units.length}`;
    for (const section of root.querySelectorAll(".collect-grade")) {
      const tiles = section.querySelectorAll(".char-tile");
      section.querySelector(".grade-count").textContent = `${[...tiles].filter(t => !t.classList.contains("unowned")).length} / ${tiles.length}`;
    }
  };
  const pick = tile => {
    root.querySelector(".char-tile.picked")?.classList.remove("picked");
    const unit = tile && box.units.find(u => u.id === tile.dataset.unit);
    bar.hidden = !unit;
    root.classList.toggle("trading", !!unit);
    if (!unit) return;
    tile.classList.add("picked");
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
    const tile = event.target.closest(".char-tile");
    if (!tile) return;
    if (!tile.classList.contains("unowned")) { pick(null); showCardTooltip(tile, true); }
    else pick(tile.classList.contains("picked") ? null : tile);
  };
  root.onclick = act;
  root.onkeydown = event => { if ((event.key === "Enter" || event.key === " ") && event.target.matches(".char-tile")) { event.preventDefault(); act(event); } };
  count();
  root.scrollTop = 0;
  const tile = wanted && box.units.find(u => u.card === wanted || u.id === cardOf(wanted)?.formGroup);
  if (tile) {
    const el = root.querySelector(`[data-unit="${tile.id}"]`);
    pick(el);
    el.scrollIntoView({ block: "center" });
  }
}
