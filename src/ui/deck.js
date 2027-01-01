import { banText, landOf } from "../app/road.js";
import { ownsCard } from "../app/collection.js";
import { leagueCrest } from "./league-crests.js";
// Owned mutable state. Imported by the subsystem and its explicit consumers.
export const state_ui_deck = {
  ONLINE_COMMON_RULES: undefined,
  LeagueFormatOwner: undefined,
  leagueSelection: undefined,
  comprehensiveComposition: undefined,
  irumaForm: undefined,
  bkenoForm: undefined,
  horizonForm: undefined,
  megaWingForm: undefined,
  plusStarSelection: undefined,
  stageBan: [],   // 편성 중인 모험 판에서 못 쓰는 등급. 편성 화면을 떠나면 비운다
  onlineSide: undefined,
  p2p: undefined,
  shownPvpResults: undefined,
  shownEndResults: undefined,
  bgm: undefined,
  BGM_AUDIO_SRC: undefined,
};
import { plusGrade, state_catalog_cards } from "../catalog/cards.js";
import { card, resolvePlusStarChoice, invalidateCardRegistry, state_engine_entities } from "../engine/entities.js";
import { ensureGameSfx, state_presentation_audio } from "../presentation/audio.js";
import { systems } from "../runtime/systems.js";
import { state_ui_battle_state } from "./battle-state.js";
import { renderSetup } from "./setup.js";
export function initializeUiDeck() {
  state_ui_deck.ONLINE_COMMON_RULES = Object.freeze({
    variance: false,
    difficulty: "normal"
  });
  state_ui_deck.LeagueFormatOwner = Object.freeze({
    definitions: Object.freeze({
      two: Object.freeze({
        id: "two",
        size: 4,
        label: "2☆ 컵",
        shortRule: "2☆ 4장",
        accent: "green",
        mark: "II",
        rule: "2☆ 캐릭터만으로 4장 편성",
        slots: Object.freeze(["2☆ ×4"]),
        short: "2☆컵",
        requirements: Object.freeze({
          "2☆": 4
        })
      }),
      regular: Object.freeze({
        id: "regular",
        size: 4,
        label: "정규리그",
        shortRule: "2☆ ×2 · 3☆ ×2",
        accent: "yellow",
        mark: "R",
        rule: "2☆ 두 장 + 3☆ 두 장",
        slots: Object.freeze(["2☆ ×2", "3☆ ×2"]),
        short: "정규",
        requirements: Object.freeze({
          "2☆": 2,
          "3☆": 2
        })
      }),
      comprehensive: Object.freeze({
        id: "comprehensive",
        size: 4,
        label: "종합리그",
        shortRule: "선택한 등급 구성",
        accent: "orange",
        mark: "Σ",
        rule: "두 등급 구성 중 하나를 선택",
        slots: Object.freeze(["A · 2☆ ×2 + 3☆ + 4☆", "B · 2☆ + 3☆ + 3.5☆ ×2"]),
        short: "종합",
        requirements: null
      }),
      mega: Object.freeze({
        id: "mega",
        size: 4,
        label: "메가리그",
        shortRule: "등급 제한 없음",
        accent: "purple",
        mark: "M",
        rule: "전체 등급 자유 편성",
        slots: Object.freeze(["ALL RARITIES"]),
        short: "메가",
        requirements: null
      }),
      duel: Object.freeze({
        id: "duel",
        size: 3,
        label: "싱글 리그",
        shortRule: "등급 무제한 · 3마리",
        accent: "gray",
        mark: "S",
        rule: "등급 무제한, 3마리로 필드 1칸 승부",
        slots: Object.freeze(["ALL ×3"]),
        short: "싱글",
        requirements: null
      })
    }),
    comprehensivePatterns: Object.freeze({
      "2234": Object.freeze({
        id: "2234",
        label: "2☆ ×2 + 3☆ + 4☆",
        requirements: Object.freeze({
          "2☆": 2,
          "3☆": 1,
          "4☆": 1
        })
      }),
      "2335": Object.freeze({
        id: "2335",
        label: "2☆ + 3☆ + 3.5☆ ×2",
        requirements: Object.freeze({
          "2☆": 1,
          "3☆": 1,
          "3.5☆": 2
        })
      })
    }),
    normalizeLeague(mode) {
      return this.definitions[mode] ? mode : "mega";
    },
    /* 리그 목록은 definitions 한 곳에서만 정의한다. 선택 화면·온라인 선택·옵션·약칭 모두 여기서 만든다. */
    ids() {
      return Object.keys(this.definitions);
    },
    /* 등급 제한이 없는 리그(메가·싱글)과 리그별 덱 장수. 싱글은 필드 1 + 후열 2 = 3마리. */
    free(mode) {
      mode = this.normalizeLeague(mode);
      return mode === "mega" || mode === "duel";
    },
    deckSize(mode) {
      return this.definition(mode).size;
    },
    normalizeComposition(value) {
      return this.comprehensivePatterns[value] ? value : "2234";
    },
    definition(mode) {
      return this.definitions[this.normalizeLeague(mode)];
    },
    pattern(mode, composition = state_ui_deck.comprehensiveComposition) {
      mode = this.normalizeLeague(mode);
      if (this.free(mode)) return null;
      if (mode === "comprehensive") return this.comprehensivePatterns[this.normalizeComposition(composition)];
      return Object.freeze({
        id: mode,
        label: this.definitions[mode].shortRule,
        requirements: this.definitions[mode].requirements
      });
    },
    requirements(mode, composition = state_ui_deck.comprehensiveComposition) {
      return this.pattern(mode, composition)?.requirements || null;
    },
    allowedGrades(mode, composition = state_ui_deck.comprehensiveComposition) {
      const req = this.requirements(mode, composition);
      return req ? new Set(Object.keys(req)) : new Set(state_catalog_cards.CARDS.map(c => c.grade));
    },
    /* 종합리그는 편성 중에는 전체 카드를 열어 두고 구성 검증은 마지막(완성·시작)에만 한다.
       그 외 리그는 편성 중에도 등급 제한을 건다. */
    open(mode) {
      return this.normalizeLeague(mode) === "comprehensive";
    },
    gradeAllowed(cardRef, mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition) {
      const c = typeof cardRef === "string" ? state_catalog_cards.CARDS.find(x => x.id === cardRef) : cardRef;
      if (!c) return false;
      if (this.free(mode)) return true;
      const allowed = this.allowedGrades(mode, composition);
      return allowed.has(c.grade) || (state_catalog_cards.PLUS_STAR_ELIGIBLE.has(c.id) && allowed.has(this.plusGrade(c.grade)));
    },
    plusGrade,
    /* 카드 한 장을 덱 끝에 넣을 수 있는지와, 그때 확정되는 플러스스타를 판정하는 유일한 경로.
       기본 등급으로 안 맞아도 플러스스타를 켠 등급으로 맞으면(예: 구성 A의 3.5☆+플러스 = 4☆) 플러스스타를 켠 채 들어간다. */
    admit(ids, id, mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition, plusStarChoice = null, team = "P") {
      const next = [...ids, id];
      if (this.partialValid(next, mode, composition, plusStarChoice, team)) return Object.freeze({
        ok: true,
        plusStar: plusStarChoice || null
      });
      if (!plusStarChoice && state_catalog_cards.PLUS_STAR_ELIGIBLE.has(id)) {
        const choice = resolvePlusStarChoice({
          slotIndex: ids.length,
          cardId: id
        }, next, team);
        if (choice && this.partialValid(next, mode, composition, choice, team)) return Object.freeze({
          ok: true,
          plusStar: choice
        });
      }
      return Object.freeze({
        ok: false,
        plusStar: plusStarChoice || null
      });
    },
    cardAllowed(cardRef, mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition) {
      const c = typeof cardRef === "string" ? state_catalog_cards.CARDS.find(x => x.id === cardRef) : cardRef;
      return !!c && !state_ui_deck.stageBan.includes(c.grade) && (this.open(mode) || this.gradeAllowed(c, mode, composition));
    },
    /* 편성 중인 모험 판이 막은 등급이 들었는지. 상대 덱에는 걸리지 않는다. */
    banned(ids, plusStarChoice = null, team = "P", ban = state_ui_deck.stageBan) {
      return team === "P" && ban.length > 0 && ids.some(id => ban.includes(state_catalog_cards.CARDS.find(c => c.id === id)?.grade) || ban.includes(this.effectiveGrade(id, ids, plusStarChoice, team)));
    },
    identityValid(ids) {
      if (!Array.isArray(ids) || new Set(ids).size !== ids.length) return false;
      const groups = ids.map(id => state_catalog_cards.CARDS.find(c => c.id === id)?.formGroup).filter(Boolean);
      if (new Set(groups).size !== groups.length) return false;
      let invaders = 0;
      for (const id of ids) {
        const c = state_catalog_cards.CARDS.find(x => x.id === id);
        if (!c) return false;
        if (c.tags?.includes("transdimensional-invader") && ++invaders > 1) return false;
      }
      return true;
    },
    effectiveGrade(id, ids = [], plusStarChoice = null, team = "P") {
      const def = state_catalog_cards.CARDS.find(c => c.id === id);
      if (!def) return null;
      const index = Array.isArray(ids) ? ids.indexOf(id) : -1;
      const resolved = index >= 0 ? resolvePlusStarChoice(plusStarChoice, ids, team) : null;
      if (!resolved || resolved.slotIndex !== index || resolved.cardId !== id) return def.grade;
      return this.plusGrade(def.grade);
    },
    counts(ids, plusStarChoice = null, team = "P") {
      const out = Object.create(null);
      const deck = Array.isArray(ids) ? ids : [];
      for (const id of deck) {
        const grade = this.effectiveGrade(id, deck, plusStarChoice, team);
        if (grade) out[grade] = (out[grade] || 0) + 1;
      }
      return out;
    },
    /* 편성 중 허용 여부. 종합리그는 중복·장수만 보고 등급 구성은 보지 않는다. */
    partialValid(ids, mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition, plusStarChoice = null, team = "P") {
      if (!this.identityValid(ids) || ids.length > this.deckSize(mode) || this.banned(ids, plusStarChoice, team)) return false;
      if (this.open(mode)) return true;
      return this.fitsPattern(ids, mode, composition, plusStarChoice, team);
    },
    /* 등급 구성(플러스스타 반영)이 리그 규칙 안에 들어가는지. AI·무작위 덱 생성과 최종 검증이 쓴다. */
    fitsPattern(ids, mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition, plusStarChoice = null, team = "P") {
      if (!this.identityValid(ids) || ids.length > this.deckSize(mode) || this.banned(ids, plusStarChoice, team)) return false;
      mode = this.normalizeLeague(mode);
      if (this.free(mode)) return true;
      const req = this.requirements(mode, composition),
        counts = this.counts(ids, plusStarChoice, team);
      for (const [grade, n] of Object.entries(counts)) if (!(grade in req) || n > req[grade]) return false;
      return true;
    },
    completeValid(ids, mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition, plusStarChoice = null, team = "P") {
      if (!Array.isArray(ids) || ids.length !== this.deckSize(mode) || !this.fitsPattern(ids, mode, composition, plusStarChoice, team)) return false;
      if (this.free(mode)) return true;
      const req = this.requirements(mode, composition),
        counts = this.counts(ids, plusStarChoice, team);
      return Object.entries(req).every(([grade, n]) => (counts[grade] || 0) === n);
    },
    inferLeague(ids) {
      if (this.completeValid(ids, "two", "2234")) return "two";
      if (this.completeValid(ids, "regular", "2234")) return "regular";
      if (this.completeValid(ids, "comprehensive", "2234") || this.completeValid(ids, "comprehensive", "2335")) return "comprehensive";
      return "mega";
    },
    inferComposition(ids, plusStarChoice = null, team = "P") {
      return this.completeValid(ids, "comprehensive", "2335", plusStarChoice, team) ? "2335" : "2234";
    },
    normalizeTeamCompositions(mode, input = null, decks = {}, plusStar = {}) {
      if (this.normalizeLeague(mode) !== "comprehensive") return Object.freeze({
        P: null,
        A: null
      });
      const source = input && typeof input === "object" ? input : {
        P: input,
        A: input
      };
      const resolve = team => {
        const requested = String(source?.[team] || "").trim();
        if (this.comprehensivePatterns[requested]) return requested;
        return this.inferComposition(decks?.[team] || [], plusStar?.[team] || null, team);
      };
      return Object.freeze({
        P: resolve("P"),
        A: resolve("A")
      });
    },
    progressText(ids, mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition, plusStarChoice = null, team = "P") {
      mode = this.normalizeLeague(mode);
      if (this.free(mode)) return `${ids.length}/${this.deckSize(mode)} · 자유 편성`;
      const req = this.requirements(mode, composition),
        counts = this.counts(ids, plusStarChoice, team);
      const extra = Object.keys(counts).filter(grade => !(grade in req));
      return [...Object.entries(req).map(([grade, n]) => `${grade} ${counts[grade] || 0}/${n}`), ...extra.map(grade => `${grade} ${counts[grade]}/0`)].join(" · ");
    },
    eligibleForms(group, deck = state_ui_battle_state.selected, mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition, plusStarChoice = null, team = "P") {
      if (!group) return [];
      const family = state_catalog_cards.FormFamilyOwner.members(group);
      const index = (deck || []).findIndex(id => state_catalog_cards.CARDS.find(c => c.id === id)?.formGroup === group);
      return ownedForms(family.filter(id => {
        if (!this.cardAllowed(id, mode, composition)) return false;
        if (index < 0) return true;
        const next = [...deck];
        next[index] = id;
        return this.partialValid(next, mode, composition, plusStarChoice, team);
      }));
    },
    setupPool(mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition, deck = state_ui_battle_state.selected, plusStarChoice = null, team = "P") {
      const entries = [],
        seenGroups = new Set();
      const pushEntry = (id, orderId = id) => {
        const sourceIndex = state_catalog_cards.CARDS.findIndex(card => card.id === orderId);
        const orderCard = sourceIndex >= 0 ? state_catalog_cards.CARDS[sourceIndex] : state_catalog_cards.CARDS.find(card => card.id === id);
        entries.push({
          id,
          orderGrade: Number.parseFloat(String(orderCard?.grade || "0")),
          sourceIndex: sourceIndex >= 0 ? sourceIndex : Number.MAX_SAFE_INTEGER
        });
      };
      for (const c of state_catalog_cards.CARDS) {
        if (c.tags?.includes("transdimensional-invader")) continue;
        if (c.formGroup) {
          if (seenGroups.has(c.formGroup)) continue;
          seenGroups.add(c.formGroup);
          const legal = this.eligibleForms(c.formGroup, deck, mode, composition, plusStarChoice, team);
          if (!legal.length) continue;
          // 덱에 이미 들어 있는 폼이 있으면 그 폼이 곧 현재 폼이다. 편성 화면의 별도 폼 기억값보다 덱이 항상 우선한다.
          const inDeck = (deck || []).find(id => state_catalog_cards.CARDS.find(card => card.id === id)?.formGroup === c.formGroup),
            current = inDeck || setupFormState(c.formGroup),
            shown = legal.includes(current) ? current : legal[0];
          // A form family owns one composition slot. Its visible form may change rarity,
          // but its placement is ordered by the first form legal in the current format.
          pushEntry(shown, legal[0]);
        } else if (this.cardAllowed(c, mode, composition)) pushEntry(c.id);
      }
      const owned = Object.fromEntries(entries.map(({ id }) => [id, +ownsCard(state_catalog_cards.CARDS.find(card => card.id === id))]));
      return entries.sort((left, right) => owned[right.id] - owned[left.id] || right.orderGrade - left.orderGrade || left.sourceIndex - right.sourceIndex).map(entry => entry.id);
    },
    allPool(mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition) {
      return state_catalog_cards.CARDS.filter(c => this.gradeAllowed(c, mode, composition)).map(c => c.id);
    },
    invaderAllowed(mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition) {
      return state_catalog_cards.CARDS.some(c => c.tags?.includes("transdimensional-invader") && this.cardAllowed(c, mode, composition));
    },
    rulesText(mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition) {
      mode = this.normalizeLeague(mode);
      if (mode === "two") return "2☆ 캐릭터만 4장 선택";
      if (mode === "regular") return "2☆ 2장 + 3☆ 2장";
      if (mode === "comprehensive") return `종합 구성 · ${this.pattern(mode, composition).label}`;
      if (mode === "duel") return "전체 등급 자유 편성 · 3마리 (필드 1 + 후열 2)";
      return "전체 등급 자유 편성";
    }
  });
  state_ui_deck.leagueSelection = "mega";
  renderLeagueChooser();
  state_ui_deck.comprehensiveComposition = "2234";
  state_ui_deck.irumaForm = "iruma";
  state_ui_deck.bkenoForm = "bkeno";
  state_ui_deck.horizonForm = "flameflower";
  state_ui_deck.megaWingForm = "megaWing";
  state_ui_deck.plusStarSelection = null;
  state_ui_deck.onlineSide = "P";
  state_ui_deck.p2p = {
    peer: null,
    conn: null,
    role: null,
    connected: false,
    remoteDeck: null,
    remotePlusStar: null,
    localComposition: null,
    remoteComposition: null,
    roomCode: "",
    rules: null
  };
  state_ui_deck.shownPvpResults = new WeakSet();
  state_ui_deck.shownEndResults = new WeakSet();
  state_ui_deck.bgm = {
    audio: null,
    started: false
  };
  state_ui_deck.BGM_AUDIO_SRC = "assets/media/Korobeiniki.mp3";
  // game-sfx-unlock
  document.addEventListener("pointerdown", () => {
    ensureGameSfx();
    if (bgmBattleActive() && (!state_ui_deck.bgm.audio || state_ui_deck.bgm.audio.paused || state_ui_deck.bgm.needsGesture)) startBgm();
  }, {
    passive: true,
    capture: true
  });
  document.addEventListener("keydown", () => {
    if (bgmBattleActive() && (!state_ui_deck.bgm.audio || state_ui_deck.bgm.audio.paused || state_ui_deck.bgm.needsGesture)) startBgm();
  }, {
    passive: true,
    capture: true
  });
  document.addEventListener("click", event => {
    const button = event.target.closest?.("button");
    if (button && !button.disabled) state_presentation_audio.PresentationAudioOwner.play("ui");
  }, {
    passive: true
  });
}
const adventureMusic = {
  forest: "01-Canopy-Rush",
  sea: "02-Riptide",
  volcano: "03-Caldera",
  desert: "04-Scarab-Throne",
  pyramid: "04-Scarab-Throne"
};
export function ensureBgmAudio() {
  const bgm = state_ui_deck.bgm;
  const game = state_ui_battle_state.game;
  const track = game?.stage && adventureMusic[landOf(game.stage)];
  const src = track ? `assets/media/adventure/${track}.mp3` : state_ui_deck.BGM_AUDIO_SRC;
  try {
    if (!bgm.audio) {
      const audio = new Audio();
      audio.preload = "auto";
      audio.loop = true;
      audio.playsInline = true;
      audio.setAttribute?.("playsinline", "");
      audio.setAttribute?.("webkit-playsinline", "");
      audio.addEventListener("error", () => {
        console.warn("BGM 오디오를 불러오지 못했습니다.");
      });
      bgm.audio = audio;
    }
    if (bgm.src !== src) {
      bgm.audio.src = src;
      bgm.src = src;
    } else if (track && bgm.token !== game.token) {
      // 같은 지역 재도전은 처음부터, 진행 중인 전투 복귀는 듣던 위치부터.
      bgm.audio.currentTime = 0;
    }
    bgm.token = game?.token;
    return true;
  } catch (err) {
    console.warn("BGM 초기화 실패", err);
    return false;
  }
}
export function updateBgmVolume() {
  if (state_ui_deck.bgm.audio) state_ui_deck.bgm.audio.volume = 1;
}
export function bgmBattleActive() {
  const battleScreen = state_ui_battle_state.$("#game");
  return !!(state_ui_battle_state.game && battleScreen?.classList.contains("active") && !state_ui_battle_state.game.paused && !state_ui_battle_state.game.winner);
}
export function startBgm() {
  if (!bgmBattleActive()) {
    if (state_ui_deck.bgm.audio && !state_ui_deck.bgm.audio.paused) state_ui_deck.bgm.audio.pause();
    state_ui_deck.bgm.started = false;
    return Promise.resolve(false);
  }
  if (!ensureBgmAudio()) return Promise.resolve(false);
  updateBgmVolume();
  let playPromise;
  try {
    playPromise = state_ui_deck.bgm.audio.play();
  } catch (_) {
    state_ui_deck.bgm.started = false;
    state_ui_deck.bgm.needsGesture = true;
    return Promise.resolve(false);
  }
  return Promise.resolve(playPromise).then(() => {
    state_ui_deck.bgm.started = true;
    state_ui_deck.bgm.needsGesture = false;
    return true;
  }).catch(() => {
    // 모바일 브라우저가 자동재생을 막은 경우 다음 실제 입력에서 즉시 다시 시도한다.
    state_ui_deck.bgm.started = false;
    state_ui_deck.bgm.needsGesture = true;
    return false;
  });
}
export function stopBgm() {
  if (state_ui_deck.bgm.audio) state_ui_deck.bgm.audio.pause();
  state_ui_deck.bgm.started = false;
}
export function registerCardDefinition(def) {
  if (!def?.id) throw new Error("card definition requires id");
  const existing = state_catalog_cards.CARDS.find(c => c.id === def.id);
  if (!existing) state_catalog_cards.CARDS.push(def);
  invalidateCardRegistry();
  return existing || def;
}
export function setupFormState(group) {
  if (group === "iruma") return state_ui_deck.irumaForm;
  if (group === "brkeno") return state_ui_deck.bkenoForm;
  if (group === "horizon") return state_ui_deck.horizonForm;
  if (group === "megaWing") return state_ui_deck.megaWingForm;
  return null;
}
export function setSetupFormState(group, id) {
  if (group === "iruma") state_ui_deck.irumaForm = id;else if (group === "brkeno") state_ui_deck.bkenoForm = id;else if (group === "horizon") state_ui_deck.horizonForm = id;
  else if (group === "megaWing") state_ui_deck.megaWingForm = id;
}
export function setupCardId(id) {
  const group = state_catalog_cards.CARDS.find(c => c.id === id)?.formGroup;
  return setupFormState(group) || id;
}
/** 고를 수 있는 폼. 연 폼이 하나도 없으면 무엇이 있는지 보이도록 다 남긴다 */
const ownedForms = ids => {
  const owned = ids.filter(id => ownsCard(state_catalog_cards.CARDS.find(c => c.id === id)));
  return owned.length ? owned : ids;
};
export function otherFormId(id) {
  const forms = ownedForms(state_catalog_cards.FormFamilyOwner.members(state_catalog_cards.FormFamilyOwner.group(id)));
  return forms[(forms.indexOf(id) + 1) % forms.length] || null;
}
export function nextLeagueFormId(group, current, deck = state_ui_battle_state.selected, mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition, plusStarChoice = state_ui_deck.plusStarSelection, team = "P") {
  const legal = state_ui_deck.LeagueFormatOwner.eligibleForms(group, deck, mode, composition, plusStarChoice, team);
  if (!legal.length) return null;
  const index = Math.max(0, legal.indexOf(current));
  return legal[(index + 1) % legal.length];
}
export function normalizeSetupFormsForLeague() {
  for (const group of state_catalog_cards.FormFamilyOwner.groups()) {
    const legal = state_ui_deck.LeagueFormatOwner.eligibleForms(group, [], state_ui_deck.leagueSelection, state_ui_deck.comprehensiveComposition);
    if (legal.length && !legal.includes(setupFormState(group))) setSetupFormState(group, legal[0]);
  }
}
export function poolForLeague(mode = state_ui_deck.leagueSelection, composition = state_ui_deck.comprehensiveComposition) {
  return state_ui_deck.LeagueFormatOwner.allPool(mode, composition);
}
export function leagueBannerMarkup(mode, className = "leagueTab") {
  mode = state_ui_deck.LeagueFormatOwner.normalizeLeague(mode);
  const def = state_ui_deck.LeagueFormatOwner.definition(mode),
    active = mode === state_ui_deck.leagueSelection;
  return `<button class="${className} league-banner ${mode}${active ? " active" : ""}" data-league="${mode}" aria-pressed="${active}">${leagueCrest(mode)}<span class="league-banner-top"><span class="league-banner-name">${def.label}</span></span><span class="league-banner-rule">${def.rule}</span><span class="league-banner-slots">${def.slots.map(slot => `<span class="league-slot">${slot}</span>`).join("")}</span></button>`;
}
/* 설정 화면의 리그 배너와 숨김 select 옵션도 같은 정의에서 만든다(HTML에 리그를 따로 적지 않는다). */
export function renderLeagueChooser() {
  const chooser = state_ui_battle_state.$("#leagueChooser"),
    select = state_ui_battle_state.$("#leagueMode");
  if (chooser) chooser.innerHTML = state_ui_deck.LeagueFormatOwner.ids().map(mode => leagueBannerMarkup(mode)).join("");
  if (select) select.innerHTML = state_ui_deck.LeagueFormatOwner.ids().map(mode => `<option value="${mode}">${state_ui_deck.LeagueFormatOwner.definition(mode).label}</option>`).join("");
}
export function onlineLeagueEntryHTML() {
  const def = state_ui_deck.LeagueFormatOwner.definition(state_ui_deck.leagueSelection);
  const pattern = state_ui_deck.leagueSelection === "comprehensive" ? state_ui_deck.LeagueFormatOwner.pattern("comprehensive", state_ui_deck.comprehensiveComposition) : null;
  return `<div class="online-league-panel"><div class="online-league-panel-head"><b>온라인 리그</b><span>${def.label}${pattern ? ` · ${pattern.label}` : ""}</span></div><div class="online-league-chooser">${state_ui_deck.LeagueFormatOwner.ids().map(mode => leagueBannerMarkup(mode, "onlineLeagueTab")).join("")}</div>${state_ui_deck.leagueSelection === "comprehensive" ? `<div class="comprehensive-pattern-picker online-composition-picker">${Object.values(state_ui_deck.LeagueFormatOwner.comprehensivePatterns).map(pattern => `<button class="composition-choice onlineCompositionChoice${pattern.id === state_ui_deck.comprehensiveComposition ? " active" : ""}" data-composition="${pattern.id}" aria-pressed="${pattern.id === state_ui_deck.comprehensiveComposition}"><span><strong>${pattern.id === "2234" ? "구성 A" : "구성 B"} · ${pattern.label}</strong><span>${pattern.id === "2234" ? "2☆ 기반 + 4☆ 핵심" : "3.5☆ 중심 균형 조합"}</span></span></button>`).join("")}</div>` : ""}</div>`;
}
export function bindOnlineLeagueEntryControls(root) {
  if (!root) return false;
  root.querySelectorAll(".onlineLeagueTab").forEach(button => {
    button.onclick = () => {
      const next = state_ui_deck.LeagueFormatOwner.normalizeLeague(button.dataset.league);
      if (next === state_ui_deck.leagueSelection) return;
      systems.OnlineRuntime?.matchmaking?.stop?.("league-change");   // 찾던 것은 고르기 전의 리그다
      setLeague(next, true);
      systems.OnlineRuntime?.ui?.showEntry?.({
        source: "ONLINE_LEAGUE_CHANGED"
      });
    };
  });
  root.querySelectorAll(".onlineCompositionChoice").forEach(button => {
    button.onclick = () => {
      const next = state_ui_deck.LeagueFormatOwner.normalizeComposition(button.dataset.composition);
      if (next === state_ui_deck.comprehensiveComposition) return;
      systems.OnlineRuntime?.matchmaking?.stop?.("composition-change");
      setComprehensiveComposition(next, true);
      systems.OnlineRuntime?.ui?.showEntry?.({
        source: "ONLINE_COMPOSITION_CHANGED"
      });
    };
  });
  return true;
}
export function syncLeagueSelectionSurface() {
  const def = state_ui_deck.LeagueFormatOwner.definition(state_ui_deck.leagueSelection),
    summary = state_ui_battle_state.$("#leagueSelectionSummary"),
    picker = state_ui_battle_state.$("#comprehensivePatternPicker");
  if (picker) picker.hidden = state_ui_deck.leagueSelection !== "comprehensive";
  const runtimeState = String(systems.OnlineRuntime?.debug?.().state || "IDLE"),
    runtimeActive = !["IDLE", "CLOSED", "FAILED"].includes(runtimeState);
  state_ui_battle_state.$$(".leagueTab").forEach(button => {
    const active = button.dataset.league === state_ui_deck.leagueSelection;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
    if (!runtimeActive) button.disabled = false;
  });
  if (!runtimeActive) {
    const leagueMode = state_ui_battle_state.$("#leagueMode");
    if (leagueMode) leagueMode.disabled = false;
    state_ui_battle_state.$$(".composition-choice").forEach(button => button.disabled = false);
  }
  state_ui_battle_state.$$(".composition-choice").forEach(button => {
    const active = button.dataset.composition === state_ui_deck.comprehensiveComposition;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (summary) {
    summary.classList.remove(...state_ui_deck.LeagueFormatOwner.ids());
    summary.classList.add(state_ui_deck.leagueSelection);
    summary.innerHTML = `<div><div class="league-summary-name">${def.label}</div><div class="league-summary-rule">${state_ui_deck.LeagueFormatOwner.rulesText(state_ui_deck.leagueSelection, state_ui_deck.comprehensiveComposition)}</div></div><div class="league-summary-progress">${state_ui_deck.LeagueFormatOwner.progressText(state_ui_battle_state.selected, state_ui_deck.leagueSelection, state_ui_deck.comprehensiveComposition, state_ui_deck.plusStarSelection, "P")}</div>`;
  }
  const deckTitle = state_ui_battle_state.$("#deckTitle"), deckHelp = state_ui_battle_state.$("#deckHelp");
  if (deckTitle) deckTitle.childNodes[0].textContent = `${def.label} 덱 편성 `;
  if (deckHelp) {
    deckHelp.classList.toggle("stage-rule", state_ui_deck.stageBan.length > 0);
    deckHelp.textContent = banText({ ban: state_ui_deck.stageBan }) || state_ui_deck.LeagueFormatOwner.rulesText(state_ui_deck.leagueSelection, state_ui_deck.comprehensiveComposition);
  }
}
export function setComprehensiveComposition(value, reset = true) {
  state_ui_deck.comprehensiveComposition = state_ui_deck.LeagueFormatOwner.normalizeComposition(value);
  if (state_ui_deck.leagueSelection !== "comprehensive") return syncLeagueSelectionSurface();
  normalizeSetupFormsForLeague();
  renderSetup(reset);
}
export function setLeague(mode, reset = true) {
  state_ui_deck.leagueSelection = state_ui_deck.LeagueFormatOwner.normalizeLeague(mode);
  state_ui_battle_state.$("#leagueMode").value = state_ui_deck.leagueSelection;
  normalizeSetupFormsForLeague();
  syncLeagueSelectionSurface();
  renderSetup(reset);
}
