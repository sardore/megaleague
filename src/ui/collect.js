import { GRADES, ODDS, collection, priceOf, unitIdOf } from "../app/collection.js";
import { state_catalog_cards } from "../catalog/cards.js";
import { sfxTone } from "../presentation/audio.js";
import { SCENERY_BY_GRADE } from "../presentation/scenery.js";
import { gradeTierClass, pictogramHTML, showCardTooltip } from "./cards.js";
import { preloadCard } from "./card-canvas.js";
import { syncWallet } from "./home.js";
import { characterTileClass, characterTileInner } from "./tiles.js";

const cardOf = id => state_catalog_cards.CARDS.find(c => c.id === id);
export const tileHTML = (unit, extra = "", corner = "") => {
  const c = cardOf(unit.card);
  return `<div class="card ${characterTileClass(c, null)} ${extra}" data-info-card="collect" data-card-id="${c.id}" data-unit="${unit.id}" role="button" tabindex="0" aria-label="${c.name}">${characterTileInner(c, null, { toggles: corner })}</div>`;
};
/** 폼을 여는 재료의 그림 이름 */
export const itemArt = unit => `item_${unit.card}`;
/** 재료 한 칸. 등급은 그 재료로 여는 폼을 따른다 */
export const itemTileHTML = (unit, extra = "") => {
  const c = cardOf(unit.card), view = { rarity: c.grade, displayName: unit.item, effectiveCharacterId: itemArt(unit) };
  return `<div class="card ${characterTileClass(c, view).replace(" unowned", "")} item ${extra}" data-info-card="collect" data-card-id="${c.id}" data-unit="${unit.id}" role="button" tabindex="0" aria-label="${unit.item}">${characterTileInner(c, view)}</div>`;
};
/** 재료가 하는 일: 누구를 누구로 바꾸는가 */
const baseOf = unit => cardOf(collection().units.find(u => u.id === unit.base).card);
export const itemUseHTML = unit => `<span class="item-use">${baseOf(unit).name}<i></i>${cardOf(unit.card).name}</span>`;
const starsHTML = g => `<span class="grade-stars" aria-label="${g}성">${"★".repeat(Math.floor(g))}${g % 1 ? '<i class="half">★</i>' : ""}</span>`;
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const columns = () => matchMedia("(min-aspect-ratio:1/1)").matches ? innerWidth > 1000 ? 8 : 6 : 4;

/** 단의 카드를 한 줄씩 선반에 나눠 세운다 */
function arrange(tier, n) {
  const tiles = [...tier.querySelectorAll(".spot")], rows = [];
  for (let i = 0; i < tiles.length; i += n) {
    const row = Object.assign(document.createElement("div"), { className: "shelf" });
    row.append(...tiles.slice(i, i + n));
    rows.push(row);
  }
  tier.querySelector(".tier-rows").replaceChildren(...rows);
}

/* 등급마다 한 단인 수납장. 가진 카드는 선반에 서 있고, 없는 카드는 자리만 비어 있다. */
export function open(root) {
  const box = collection(), fresh = new Set(box.arrivals);
  const wanted = sessionStorage.getItem("megaleague.wanted");
  sessionStorage.removeItem("megaleague.wanted");
  root.innerHTML = `<header class="cab-head"><h1>모음</h1><span id="collectCount"></span></header><div class="cab">${[...GRADES].reverse().map(g => {
    const units = box.units.filter(u => u.grade === g);
    return `<section class="tier" data-land="${SCENERY_BY_GRADE[gradeTierClass(cardOf(units[0].card))] || "meadow"}"><h2>${starsHTML(g)}<b class="grade-count"></b><small>뽑기 ${+(ODDS[g] * 100).toFixed(1)}%</small></h2><div class="tier-rows">${units.map(u => box.holds(u.id) ? itemTileHTML(u, "spot") : tileHTML(u, `spot${fresh.has(u.id) ? " unowned coming" : ""}`)).join("")}</div></section>`;
  }).join("")}</div><div class="cab-floor" aria-hidden="true"></div><div class="trade" hidden></div>`;
  const bar = root.querySelector(".trade"), tiers = [...root.querySelectorAll(".tier")];
  let n = columns();
  tiers.forEach(tier => arrange(tier, n));
  const refit = () => { if (columns() !== n) { n = columns(); tiers.forEach(tier => arrange(tier, n)); } };
  addEventListener("resize", refit);
  const count = () => {
    root.querySelector("#collectCount").textContent = `${box.size} / ${box.units.length}`;
    for (const tier of tiers) {
      const tiles = [...tier.querySelectorAll(".spot")];
      tier.querySelector(".grade-count").textContent = `${tiles.filter(t => box.owns(t.dataset.unit)).length} / ${tiles.length}`;
    }
  };
  /** 카드가 위에서 내려와 제자리에 꽂힌다 */
  const drop = (tile, delay = 0) => {
    tile.classList.remove("coming");
    const land = () => { tile.classList.remove("unowned"); box.shelve(tile.dataset.unit); syncWallet(); };
    if (calm()) return land();
    setTimeout(() => {
      land();
      tile.animate([{ transform: "translateY(-46vh) rotate(-9deg) scale(1.5)", opacity: 0, zIndex: 9 }, { opacity: 1, offset: .25 }, { transform: "translateY(0) rotate(0) scale(1)", offset: .62, easing: "ease-out" }, { transform: "translateY(-7px) rotate(1.500deg)", offset: .78, easing: "ease-in" }, { transform: "none", zIndex: 9 }], { duration: 760, easing: "cubic-bezier(.5,0,.9,.6)" });
      setTimeout(() => { sfxTone(174, .09, { type: "triangle", volume: .2 }); sfxTone(118, .12, { type: "sine", volume: .2 }); tile.closest(".shelf").animate([{ transform: "none" }, { transform: "translateY(2px)" }, { transform: "none" }], 160); }, 470);
    }, delay);
  };
  const spotOf = id => root.querySelector(`[data-unit="${id}"]`);
  const swap = (tile, html, frames = [{ scale: ".7", opacity: 0 }, { scale: "1.08", opacity: 1, offset: .6 }, { scale: "1" }], duration = 380) => {
    tile.insertAdjacentHTML("afterend", html);
    const next = tile.nextElementSibling;
    tile.remove();
    if (!calm()) next.animate(frames, { duration, easing: "cubic-bezier(.2,.7,.3,1)" });
    return next;
  };
  /** 재료가 하얗게 타오르며 그 자리에서 폼이 피어난다 */
  const bloom = async (tile, unit) => {
    if (!calm()) await tile.animate([{ scale: "1", filter: "brightness(1)" }, { scale: ".9", filter: "brightness(1.15)", offset: .35 }, { scale: "1.16", filter: "brightness(3) saturate(.2)" }], { duration: 620, easing: "cubic-bezier(.5,0,.8,.5)" }).finished;
    swap(tile, tileHTML(unit, "spot"), [{ scale: "1.16", filter: "brightness(3) saturate(.2)" }, { scale: "1", filter: "brightness(1)" }], 640);
    box.shelve(unit.id);
    syncWallet();
  };
  const pick = tile => {
    root.querySelector(".spot.picked")?.classList.remove("picked");
    const unit = tile && box.units.find(u => u.id === tile.dataset.unit);
    bar.hidden = !unit;
    root.classList.toggle("trading", !!unit);
    if (!unit) return;
    tile.classList.add("picked");
    bar.dataset.land = tile.closest(".tier").dataset.land;
    preloadCard(unit.card, bar.dataset.land);
    const c = cardOf(unit.card), price = priceOf(unit.grade), short = box.shards < price, held = box.holds(unit.id), lack = held && !box.owns(unit.base) && baseOf(unit);
    bar.innerHTML = `<div class="trade-art">${pictogramHTML("portrait", unit.item ? itemArt(unit) : c.id)}</div><div class="trade-text"><b>${unit.item || c.name}</b>${unit.item ? itemUseHTML(unit) : starsHTML(unit.grade)}</div><button class="trade-info">정보</button>${held
      ? lack ? `<button class="trade-lack">${lack.name}<br>필요</button>` : '<button class="trade-buy">쓰기</button>'
      : unit.rewardStage ? `<button class="trade-buy" disabled>${unit.rewardStage}<br>클리어</button>`
      : `<button class="trade-buy" ${short ? "disabled" : ""}><span class="shard"><i></i><b>${short ? `${box.shards} / ${price}` : price}</b></span>${unit.item ? "얻기" : "데려오기"}</button>`}`;
    bar.querySelector(".trade-info").onclick = () => showCardTooltip(tile, true);
    if (unit.rewardStage && !held) return;
    if (lack) return void (bar.querySelector(".trade-lack").onclick = () => {   // 모자란 본래 캐릭터의 자리로 데려간다
      const to = spotOf(unit.base);
      pick(to);
      to.scrollIntoView({ block: "center", behavior: calm() ? "instant" : "smooth" });
    });
    bar.querySelector(".trade-buy").onclick = () => {
      if (!(held ? box.use(unit.id) : box.buy(unit.id))) return;
      [523, 659, 784, 1047].forEach((f, i) => sfxTone(f, .22, { delay: i * .07, type: "triangle", volume: .16 }));
      pick(null);
      syncWallet();
      count();
      if (held) bloom(tile, unit);
      else if (unit.item) pick(swap(tile, itemTileHTML(unit, "spot")));
      else drop(tile);
    };
  };
  const act = event => {
    const tile = event.target.closest(".spot");
    if (!tile) return;
    if (!tile.classList.contains("unowned") && !tile.classList.contains("item")) { pick(null); showCardTooltip(tile, true); }
    else pick(tile.classList.contains("picked") ? null : tile);
  };
  root.onclick = act;
  root.onkeydown = event => { if ((event.key === "Enter" || event.key === " ") && event.target.matches(".spot")) { event.preventDefault(); act(event); } };
  count();
  root.scrollTop = 0;
  const tile = wanted && box.units.find(u => u.id === unitIdOf(cardOf(wanted)));
  const watch = new IntersectionObserver(entries => entries.filter(e => e.isIntersecting).forEach((e, i) => { watch.unobserve(e.target); drop(e.target, 260 + i * 210); }), { root, rootMargin: "-90px 0px -40px" });
  if (tile) {
    const el = spotOf(tile.id);
    pick(el);
    el.scrollIntoView({ block: "center" });
  } else if (fresh.size) {
    const coming = [...root.querySelectorAll(".coming")];
    coming[0]?.scrollIntoView({ block: "center" });
    coming.forEach(el => watch.observe(el));
  }
  return () => { watch.disconnect(); removeEventListener("resize", refit); };
}
