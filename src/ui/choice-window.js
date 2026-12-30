// 전투 중에 뜨는 선택 창은 모두 이 모양이다: 제목, 고를 것, 그 결과, 큰 단추 하나.
// 에너지는 전투 화면과 같은 보석으로만 보인다. 색 글자(R·W·B)와 E·D 같은 약자는 쓰지 않는다.
import { combatInt, energyAmountText, state_ui_battle_state } from "./battle-state.js";
import { pictogramHTML } from "./cards.js";
import { draw } from "./skill-notes.js";

const COLOR = { R: "빨강", W: "하양", B: "검정", random: "무작위 색" };
const isHalf = e => Math.abs(Number(e.a) - .5) < .001;
const spoken = e => `${COLOR[e.c]} 에너지${isHalf(e) ? " 반 개" : ""}`;
export const totalOf = list => list.reduce((n, e) => n + Number(e.a || 0), 0);
export const countsOf = list => list.reduce((n, e) => (n[e.c] += Number(e.a || 0), n), { R: 0, W: 0, B: 0 });

const gemHTML = e => `<i class="gem ${e.c}${isHalf(e) ? " half" : ""}"></i>`;
export const gemsHTML = list => `<span class="gems" role="img" aria-label="${list.map(spoken).join(", ")}">${list.map(gemHTML).join("")}</span>`;
export const faceHTML = u => `<span class="pick-face">${pictogramHTML("small", u.card)}</span>`;
export const hpText = u => `HP ${combatInt(u.hp)}/${combatInt(u.maxHp)}`;
/** 결과 한 줄. 기술 설명과 같은 그림말을 쓴다: {D:50} 피해, {H:30} 회복 */
export const resultHTML = text => `<span class="note">${draw(text)}</span>`;
/** 고른 만큼에 따라 달라지는 결과. 지금 고른 것에 불이 켜진다. */
export const outcomesHTML = list => list.map(([when, result, on]) => `<span class="pick-out${on ? " on" : ""}">${resultHTML(`${when} ${result}`)}</span>`).join("");

export const closeSheet = () => state_ui_battle_state.$("#modal").classList.remove("open");
/** must: 닫으면 얻을 것을 잃는 창이라 닫기 단추를 두지 않는다 */
let sheets = 0;
export function openSheet({ title, face = "", lead = "", body = "", confirm = "", confirmId = "pickConfirm", must = false }) {
  const root = state_ui_battle_state.$("#modalContent"), modal = state_ui_battle_state.$("#modal"),
    follows = modal.classList.contains("open") && !!root.querySelector(".pick"), opened = performance.now();
  root.innerHTML = `<div class="pick${must ? " must" : ""}" data-sheet="${++sheets}"><header>${face}<div><h2>${title}</h2>${lead ? `<p>${lead}</p>` : ""}</div></header>${body}${confirm ? `<button type="button" id="${confirmId}" class="primary pick-go">${confirm}</button>` : ""}</div>`;
  root.parentElement.scrollTop = 0;
  // 단추가 늘 같은 자리라, 빠르게 두 번 누른 손가락이 이어서 열린 창까지 넘기지 않게 한다
  if (follows) root.firstElementChild.addEventListener("click", e => {
    if (performance.now() - opened < 200) e.stopPropagation();
  }, true);
  modal.classList.add("open");
  return root.firstElementChild;
}

/** 모자라거나 넘치는 만큼을 단추에 그대로 적는다 */
export function needLabel(total, needs) {
  const next = Math.min(...needs.filter(n => n > total - .001));
  if (!Number.isFinite(next)) return `${energyAmountText(total - Math.max(...needs))}개 빼기`;
  return next > total + .001 ? `${energyAmountText(next - total)}개 더 고르기` : "색이 맞지 않음";
}

/**
 * 에너지 고르기.
 * entries: { c, a, group?, off? }  start: 미리 골라 둘 칸  limit: 고를 수 있는 개수
 * check(고른 에너지): { ok, label, result, ... } — 그대로 onConfirm(판정, 고른 칸 번호, 고른 에너지) 로 넘어간다
 */
export function pickEnergy({ entries, start = [], limit = Infinity, drop = false, empty = "가진 에너지가 없음", boxClass = "", check, onConfirm, ...sheet }) {
  const picked = new Set(start),
    root = openSheet({ ...sheet, confirm: "사용", body: `<div class="pick-energy ${boxClass}${drop ? " drop" : ""}"></div><div class="pick-result" aria-live="polite"></div>` }),
    box = root.querySelector(".pick-energy"),
    result = root.querySelector(".pick-result"),
    go = root.querySelector(".pick-go"),
    rows = new Map(),
    buttons = entries.map((e, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pick-gem";
      b.innerHTML = gemHTML(e);
      b.disabled = !!e.off;
      b.setAttribute("aria-label", `${e.group ? `${e.group}, ` : ""}${spoken(e)}`);
      b.onclick = () => {
        if (picked.has(i)) picked.delete(i);
        else {
          if (picked.size >= limit) picked.clear();
          picked.add(i);
        }
        refresh();
      };
      const key = e.group || "";
      if (!rows.has(key)) {
        const row = document.createElement("div");
        row.innerHTML = key ? `<h3>${key}</h3>` : "";
        rows.set(key, box.appendChild(row));
      }
      rows.get(key).append(b);
      return b;
    });
  if (!entries.length) box.innerHTML = `<p>${empty}</p>`;
  const chosen = () => [...picked].sort((a, b) => a - b);
  function refresh() {
    const verdict = check(chosen().map(i => entries[i]));
    buttons.forEach((b, i) => {
      b.classList.toggle("chosen", picked.has(i));
      b.setAttribute("aria-pressed", String(picked.has(i)));
    });
    result.innerHTML = verdict.result || "";
    go.textContent = verdict.label;
    go.disabled = !verdict.ok;
    return verdict;
  }
  go.onclick = () => {
    const verdict = refresh(), indices = chosen();
    if (verdict.ok) onConfirm(verdict, indices, indices.map(i => entries[i]));
  };
  refresh();
  return root;
}

/** 에너지가 넘칠 때 버릴 것을 고른다. once: 하나만 버릴 수 있다 */
export function pickDiscard({ owned, incoming, max, once = false, start = {}, onConfirm, onDropNew, ...sheet }) {
  const size = owned.length, total = totalOf(owned) + totalOf(incoming), over = total - max,
    small = e => once && Number(e.a) + .001 < over;
  return pickEnergy({
    lead: `버릴 에너지 고르기 · 최대 ${energyAmountText(max)}개`,
    ...sheet,
    drop: true,
    limit: once ? 1 : Infinity,
    entries: [...owned.map(e => ({ ...e, group: "가진 에너지", off: small(e) })), ...incoming.map(e => ({ ...e, group: "새 에너지", isNew: true }))],
    start: [...(start.owned || []), ...(start.incoming || []).map(i => size + i)],
    check(list) {
      const left = totalOf(list), fresh = list.filter(e => e.isNew).length;
      if (left + .001 < over && !(once && fresh)) return { ok: false, label: `${energyAmountText(over - left)}개 더 버리기` };
      if (fresh === incoming.length && fresh < list.length) return { ok: false, label: "너무 많이 버림" };
      return { ok: true, label: "버리기" };
    },
    onConfirm(_, indices) {
      const gone = indices.filter(i => i >= size).map(i => i - size);
      if (gone.length === incoming.length) return onDropNew();
      onConfirm({
        keepIncomingIndices: incoming.map((_, i) => i).filter(i => !gone.includes(i)),
        discardCurrentIndices: indices.filter(i => i < size)
      });
    }
  });
}

/** 여럿 중 하나 고르기. items: { label, face?, note?, value?, id?, off?, tone?, fn }  across: 나란히 */
export function openChoice({ items, across = false, ...sheet }) {
  const root = openSheet({ ...sheet, body: `<div class="pick-list${across ? " across" : ""}"></div>` }), list = root.querySelector(".pick-list");
  for (const x of items) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `pick-row${x.tone ? ` ${x.tone}` : ""}`;
    if (x.id) b.id = x.id;
    b.disabled = !!x.off;
    b.innerHTML = `${x.face || ""}<span class="pick-name"><b>${x.label}</b>${x.note ? `<small>${x.note}</small>` : ""}</span>${x.value ? `<span class="pick-value">${x.value}</span>` : ""}`;
    b.onclick = () => {
      closeSheet();
      x.fn();
    };
    list.append(b);
  }
  return root;
}

/** 두 아군에게 회복 나누기. 막대를 밀면 두 숫자가 함께 바뀐다. */
export const splitHTML = ([a, b], pool, step = 1) => `<div class="pick-split"><div class="split-ends">${[a, b].map(u => `<div>${faceHTML(u)}<span><b>${u.name}</b><small>${hpText(u)}</small></span><strong></strong></div>`).join("")}</div><input type="range" min="0" max="${pool}" step="${step}" value="${Math.round(pool / 2 / step) * step}" aria-label="회복 나누기"></div>`;
export function bindSplit(root, pool) {
  const range = root.querySelector(".pick-split input"), [left, right] = root.querySelectorAll(".split-ends strong"),
    show = () => {
      const n = Number(range.value);
      range.style.setProperty("--p", `${pool ? n / pool * 100 : 50}%`);
      left.textContent = `+${n}`;
      right.textContent = `+${pool - n}`;
    };
  range.oninput = show;
  show();
  return () => Number(range.value);
}
export function pickSplit({ units, pool, step, onConfirm, ...sheet }) {
  const root = openSheet({ lead: "회복 나누기", ...sheet, body: splitHTML(units, pool, step), confirm: "회복" }), value = bindSplit(root, pool);
  root.querySelector(".pick-go").onclick = () => onConfirm(value());
  return root;
}
