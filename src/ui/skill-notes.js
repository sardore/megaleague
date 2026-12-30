// 기술·특성의 긴 글을 그림 메모로 보여 준다: 조건은 갈림길, 확률은 원, 순서는 세로줄, 개수에 따른 값은 표.
// 메모는 원문의 지문으로 찾는다. 원문이 바뀌었거나 메모가 없으면 원문을 그대로 쓴다.
import { SKILL_NOTES } from "../catalog/skill-notes.js";
import { normalizeGameNumberText } from "../presentation/audio.js";
const print = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) for (const b of [s.charCodeAt(i) & 255, s.charCodeAt(i) >> 8]) h = Math.imul(h ^ b, 16777619) >>> 0; return h.toString(16).padStart(8, "0"); };
const P = {
  sword: '<path d="M20.6 2.6 13 4.4 7.3 12l4.7 4.7 7.6-5.700z"/><path d="m5 11.6 7.4 7.4-1.7 1.7-2.7-1.3-3.2 3.200a1.7 1.7 0 0 1-2.4-2.400l3.2-3.2-2.3-3.700z"/>',
  heart: '<path d="M12 21C5.5 16.5 2.5 13 2.5 8.800A5.2 5.2 0 0 1 12 6a5.2 5.2 0 0 1 9.5 2.800C21.5 13 18.5 16.5 12 21z"/>',
  shield: '<path d="M12 2.2 20.5 5v6.500c0 5-3.6 8.5-8.5 10.3-4.9-1.8-8.5-5.3-8.5-10.300V5z"/>',
  bubble: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2.800a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.400z"/><path d="M12 17.300c-3.2-2.2-4.7-3.9-4.7-6A2.6 2.6 0 0 1 12 10a2.6 2.6 0 0 1 4.7 1.300c0 2.1-1.5 3.8-4.7 6z"/>',
  burn: '<path d="M12.5 1.800c.6 4 5.9 6.1 5.9 12A6.5 6.5 0 0 1 12 22a6.5 6.5 0 0 1-6.5-7c0-3 1.7-4.8 2.7-6.8.8 1.2 1.3 1.9 1.5 3 2-2.4 3-5.2 2.8-9.400z"/>',
  poison: '<path fill-rule="evenodd" d="M12 1.800c3.7 4.6 7 8.3 7 12.700a7 7 0 0 1-14 0c0-4.4 3.3-8.1 7-12.700zM9.6 12.400a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm4.8 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM10 17.300v1.500h4v-1.500z"/>',
  freeze: '<path fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" d="M12 2.500v19M3.8 7.200l16.4 9.600M20.2 7.2 3.8 16.800M9.3 4.3 12 6.600l2.7-2.300M9.3 19.700l2.7-2.3 2.7 2.300M4 11l3.3-1.400L6.7 6M20 13l-3.3 1.4.6 3.600M20 11l-3.3-1.4.6-3.600M4 13l3.3 1.400L6.7 18"/>',
  slow: '<path d="M5 2h14v2.600l-5.3 7.4 5.3 7.400V22H5v-2.600l5.3-7.400L5 4.600z"/>',
  para: '<path d="M14.5 1.5 4.5 13.500h6L8.8 22.500l10.7-13h-6.300z"/>',
  lock: '<path fill-rule="evenodd" d="M7 10V7.500a5 5 0 0 1 10 0V10h1.500a1.5 1.5 0 0 1 1.5 1.500v9a1.5 1.5 0 0 1-1.5 1.500h-13A1.5 1.5 0 0 1 4 20.500v-9A1.5 1.5 0 0 1 5.5 10zm2.6 0h4.800V7.500a2.4 2.4 0 0 0-4.8 0z"/>',
  star: '<path d="m12 1.8 3 6.6 7.2.8-5.4 4.8 1.5 7.100L12 17.500l-6.3 3.6 1.5-7.100L1.8 9.2 9 8.400z"/>',
  crit: '<path d="m12 .8 2.3 6 5.5-3.3-2.2 6 6 2.5-6 2.5 2.2 6-5.5-3.3-2.3 6-2.3-6-5.5 3.3 2.2-6-6-2.5 6-2.5-2.2-6 5.5 3.300z"/>',
  ok: '<path fill-rule="evenodd" d="M12 2.2 20.5 5v6.500c0 5-3.6 8.5-8.5 10.3-4.9-1.8-8.5-5.3-8.5-10.300V5zM7.5 11.5 6 13l4.7 4.5 7.3-8-1.6-1.5-5.8 6.400z"/>',
  clock: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1.3 4v7l5 3 1.3-2.1-3.7-2.200V6z"/>',
};
const icon = k => `<svg class="n-i" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${P[k]}</svg>`;
const turns = v => v && /^\d+$/.test(v) ? `${v}턴` : v || "";
const plus = v => /^\d/.test(v) ? `+${v}` : v;
const KIND = {
  D: v => ["dmg big", "sword", "", v], H: v => ["heal big", "heart", "", plus(v)], S: v => ["guard", "shield", "실드", v], B: v => ["bar", "bubble", "보호막", v],
  burn: v => ["burn", "burn", "화상", turns(v)], poison: v => ["poison", "poison", "독", turns(v)], freeze: v => ["freeze", "freeze", "냉동", turns(v)], slow: v => ["slow", "slow", "감속", turns(v)], para: v => ["para", "para", "마비", turns(v)],
  tseal: v => ["seal", "lock", "특성봉인", turns(v)], sseal: v => ["seal", "lock", "기술봉인", turns(v)], hseal: v => ["seal", "lock", "회복봉인", turns(v)],
  atk: v => ["atk", "sword", "공격", v], def: v => ["guard", "shield", "방어", v], cut: v => ["guard", "shield", "받는 피해", /^\d|절반/.test(v) ? `${v} 감소` : v],
  inv: v => ["inv", "star", "무적", v], crit: v => ["dmg", "crit", "크리티컬", v], imm: v => ["ok", "ok", `<b>${v}</b> 면역`, ""], clock: v => ["clock", "clock", "", v],
};
/* 누르면 뜨는 한 줄 설명. 모두가 쓰는 규칙은 기술마다 적지 않고 여기에만 둔다. */
export const TERMS = {
  burn: ["화상", "기술을 안 쓴 차례 끝에 30 피해"], poison: ["독", "기술 코스트 1개 추가"], freeze: ["냉동", "기술·교체 불가. 예약한 공격도 취소"], slow: ["감속", "에너지를 ½개씩 모음"], para: ["마비", "에너지 모으기 불가"],
  tseal: ["특성봉인", "특성이 꺼짐"], sseal: ["기술봉인", "봉인된 기술 사용 불가"], hseal: ["회복봉인", "HP 회복 불가"],
  inv: ["무적", "모든 피해를 안 받음"], crit: ["크리티컬", "피해 1.5배. 내 공격 감소와 상대 방어 무시"], S: ["실드", "HP 대신 깎임. 넘친 피해는 사라짐"], barrier: ["보호막", "HP보다 먼저 깎임. 넘친 피해는 HP로"],
};
const TERM_KEY = Object.fromEntries(Object.entries(TERMS).map(([k, [word]]) => [word, k]));
const TERM_RE = new RegExp(`(?<![가-힣])(${Object.keys(TERM_KEY).join("|")})(?![가-힣])|(?<![가-힣])(${Object.keys(TERM_KEY).join("|")})(?=[이가은는을를에의과와로]|면역)`, "g");
let explain = true;   // 전투 단추에서는 누르면 기술이 나가므로 설명 표시를 달지 않는다
const terms = s => explain ? s.replace(TERM_RE, w => `<u class="n-k" data-k="${TERM_KEY[w]}">${w}</u>`) : s;
const gem = (c, v) => `<span class="n-gem"><i class="pip ${c}"></i>${v ? `<b>${v}</b>` : ""}</span>`;
function token(k, v) {
  if (/^[RWB]$/.test(k)) return gem(k, v);
  if (k === "any" || k === "E") return gem("any", v);
  if (k === "x") return `<b class="n-x">×${v}</b>`;
  if (k === "%") return `<span class="n-pct"><i style="--p:${v}"></i>${v}%</span>`;
  // B 는 에너지 색이 먼저다. 값이 있는 {B:120} 만 보호막으로 읽는다.
  const [cls, i, word, value] = KIND[k](v || "");
  if (explain && TERMS[k]) return `<span class="n-t ${cls} n-k" data-k="${k}">${icon(i)}<u>${word}</u>${value ? `<b>${value}</b>` : ""}</span>`;
  return `<span class="n-t ${cls}">${icon(i)}${k === "imm" ? terms(word) : word}${value ? `<b>${value}</b>` : ""}</span>`;
}
const WHO = s => /적|상대|대상|공격자/.test(s) ? "foe" : /아군|우리/.test(s) ? "ally" : /자신|이루마/.test(s) ? "me" : "any";
// 글 한 토막은 한 덩이로 묶는다(풀어 두면 낱말과 조사 사이가 벌어진다).
const plain = s => s.replace(/\{[^}]*\}|\[[^\]]*\]|→|[^{[→]+/g, run => { if (/^[{[→]/.test(run)) return run; const made = terms(run); return made === run ? run : `<span>${made}</span>`; });
const inline = s => plain(s).replace(/\{([^:}]+)(?::([^}]*))?\}/g, (_, k, v) => k === "B" && v && !/^\+/.test(v) ? token("barrier", v) : token(k, v)).replace(/\[([^\]]+)\]/g, (_, w) => `<span class="n-who ${WHO(w)}">${w}</span>`).replace(/→/g, '<i class="n-to"></i>');
KIND.barrier = KIND.B;
const cut = (s, mark) => { const i = ` ${s} `.indexOf(` ${mark} `); return i < 0 ? null : [s.slice(0, Math.max(0, i - 1)).trim(), s.slice(i + 1).trim().replace(new RegExp(`^\\${mark}\\s*`), "")]; };
const each = s => /(개|턴|명)$/.test(s) ? `${s}마다` : `${s} 1개마다`;
export function draw(note) {
  let html = "", open = "", limit = "";
  const group = kind => { if (open === kind) return; if (open) html += "</div>"; if (kind) html += `<div class="n-${kind}">`; open = kind; };
  for (const line of note.split("\n")) {
    if (limit && !/^! | \? /.test(line)) { group(""); html += `<p class="n-line">${limit}${inline(line)}</p>`; limit = ""; continue; }
    if (limit) { group(""); html += `<p class="n-line">${limit}</p>`; limit = ""; }
    const rest = line.slice(2); let p;
    if (line[0] === "=") { group(""); html += `<p class="n-name">${rest}</p>`; }
    else if (line[0] === "!") limit = `<span class="n-limit">${rest}</span>`;
    else if (line[0] === "-" && line[1] === " ") { group(""); html += `<p class="n-fine">${inline(rest)}</p>`; }
    else if (line[0] === "|") { group(""); const [head, ...cells] = rest.split("|").map(x => x.trim()); html += `<div class="n-table"><span class="n-head">${inline(head)}</span><div>${cells.map(c => { const i = c.indexOf("="); return `<span><em>${c.slice(0, i).replace(/^\d+$/, "$&개")}</em>${inline(c.slice(i + 1))}</span>`; }).join("")}</div></div>`; }
    else if ((p = cut(line, "?"))) { group("fork"); html += `<p><span class="n-q">${inline(p[0])}</span><span class="n-a">${inline(p[1])}</span></p>`; }
    else if ((p = cut(line, "*"))) { group("fork"); html += `<p class="per"><span class="n-q">${inline(each(p[0]))}</span><span class="n-a">${inline(p[1])}</span></p>`; }
    else if ((p = cut(line, ">"))) { group("time"); html += `<p><span class="n-when">${inline(p[0])}</span><span class="n-a">${inline(p[1])}</span></p>`; }
    else { group(""); html += `<p class="n-line">${inline(line)}</p>`; }
  }
  group("");
  return html;
}
const made = new Map();
const find = text => SKILL_NOTES[print(text.replace(/\s*·\s*/g, "·"))];   // 열쇠는 가운뎃점을 붙여 쓴 글로 만들었다
export const hasNote = text => !!find(normalizeGameNumberText(text));
/** 설명 한 덩이. mini: 전투 중에 쓰는 짧은 줄(작은 글은 카드 설명에서 본다). tile: 위력을 이미 크게 적은 전투 단추에서는 맨 앞 피해 숫자를 되풀이하지 않는다. */
export function noteHTML(raw, { tile = false, mini = tile } = {}) {
  const text = normalizeGameNumberText(raw), short = tile ? text.replace(/^\d+D\.\s*/, "") : text, lines = mini ? short : short.replace(/\. (?=[가-힣]+(?: [가-힣]+)?: )/g, ".<br>"), key = `${tile ? 1 : 0}${mini ? 1 : 0}${text}`;
  if (made.has(key)) return made.get(key);
  explain = !tile && !mini;
  let note = find(text), html = terms(lines);
  if (note !== undefined) {
    if (short !== text) note = note.replace(/^\{D:\d+\}\s*(→\s*)?\n?/, "");
    html = note ? `<span class="note${mini ? " mini" : ""}" role="img" aria-label="${text.replace(/"/g, "&quot;")}">${draw(note).replace(/<(\/?)(?:p|div)\b/g, "<$1span")}</span><span class="note-raw">${html}</span>` : html;
  }
  explain = true;
  made.set(key, html);
  return html;
}
/** 그림 ↔ 글. 고른 쪽을 기억한다. */
const root = globalThis.document?.documentElement;
const paint = on => { root.classList.toggle("notes-raw", on); };
if (root) try { paint(localStorage.getItem("megaleague.notes") === "raw"); } catch {}
export const noteSwapHTML = '<button type="button" class="note-swap" aria-label="설명을 그림이나 글로 바꾸기"><i>그림</i><i>글</i></button>';
globalThis.document?.addEventListener("click", e => {
  if (!e.target.closest?.(".note-swap")) return;
  e.stopPropagation(); e.preventDefault();
  const on = !root.classList.contains("notes-raw"); paint(on);
  try { localStorage.setItem("megaleague.notes", on ? "raw" : "note"); } catch {}
}, true);

/** 낱말을 누르면 그 위에 한 줄 설명을 띄운다. 다시 누르거나 다른 곳을 누르거나 화면을 밀면 닫힌다. */
let tip = null, from = null;
function closeTerm() {
  if (!tip) return;
  const old = tip; tip = null; from?.classList.remove("on"); from = null;
  old.classList.add("out"); setTimeout(() => old.remove(), 140);
}
function openTerm(el) {
  const k = el.dataset.k, [word, line] = TERMS[k], [cls, i] = KIND[k]("");
  tip = document.createElement("div"); tip.className = "term-tip"; tip.setAttribute("role", "status");
  tip.innerHTML = `<span class="n-t ${cls}">${icon(i)}<b>${word}</b></span><span>${line}</span>`;
  document.body.append(tip); from = el; el.classList.add("on");
  const a = el.getClientRects()[0], w = tip.offsetWidth, h = tip.offsetHeight, mid = a.left + a.width / 2;
  const left = Math.max(10, Math.min(innerWidth - w - 10, mid - w / 2)), under = a.top - h - 12 < 8;
  tip.classList.toggle("under", under);
  tip.style.cssText = `left:${left}px;top:${under ? a.bottom + 11 : a.top - h - 11}px;--x:${Math.max(16, Math.min(w - 16, mid - left))}px`;
}
/* 카드를 눌러 설명이 열릴 때 그 손가락 자리에 놓인 낱말까지 눌리지 않게, 손을 댄 곳도 같은 낱말일 때만 띄운다 */
let down = null;
globalThis.document?.addEventListener("pointerdown", e => { down = { at: e.timeStamp, term: e.target.closest?.(".n-k[data-k]") }; }, true);
globalThis.document?.addEventListener("click", e => {
  const el = e.target.closest?.(".n-k[data-k]"), same = el && el === from;
  closeTerm();
  if (!el || down && e.timeStamp - down.at < 900 && down.term !== el) return;
  e.stopPropagation(); e.preventDefault();
  if (!same) openTerm(el);
}, true);
globalThis.document?.addEventListener("scroll", closeTerm, true);
globalThis.document?.addEventListener("keydown", e => { if (e.key === "Escape") closeTerm(); });
globalThis.addEventListener?.("resize", closeTerm);
