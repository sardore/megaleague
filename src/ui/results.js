import { screenMotion } from "./motion.js";
// Owned mutable state. Imported by the subsystem and its explicit consumers.
import { enterScreen, rewardHTML } from "./home.js";
import { road, stageOf } from "../app/road.js";
import { startStage } from "./stage-start.js";
export const state_ui_results = {
  ResultContributionViewModelOwner: undefined,
  ResultContributionPresentationOwner: undefined,
  NavigationApplication: undefined
};
import { state_catalog_cards } from "../catalog/cards.js";
import { other } from "../engine/actions.js";
import { card } from "../engine/entities.js";
import { paintResultStage } from "../presentation/stage-scene.js";
import { mvpResultHTML } from "../online/connection.js";
import { showZombieCaveResult } from "../features/boss-raid.js";
import { isZombieCave } from "../features/zombie-cave.js";
import { systems } from "../runtime/systems.js";
import { startBattle } from "./action-choices.js";
import { combatInt, state_ui_battle_state } from "./battle-state.js";
import { hideCardTooltip } from "./cards.js";
import { figureHTML } from "./character-figures.js";
import { poolForLeague, stopBgm, state_ui_deck } from "./deck.js";
import { render, syncGrandFieldBackground } from "./payment.js";
import { arrangeAIDeck, localTeamFor } from "./setup.js";
export function initializeUiResults() {
  state_ui_results.ResultContributionViewModelOwner = Object.freeze({
    metrics: Object.freeze([Object.freeze({
      id: "damageDealt",
      label: "가한 피해량",
      aliases: ["damageDealt"]
    }), Object.freeze({
      id: "healingDealt",
      label: "가한 회복량",
      aliases: ["healingDealt", "healingDone", "healingProvided"]
    }), Object.freeze({
      id: "damageTaken",
      label: "받은 피해량",
      aliases: ["damageTaken"]
    }), Object.freeze({
      id: "healingTaken",
      label: "받은 회복량",
      aliases: ["healingTaken", "healingReceived", "receivedHealing"]
    })]),
    raw(unit, metric, g = null) {
      const def = this.metrics.find(item => item.id === metric);
      if (!def) return 0;
      if (g && systems.GenericBattleStatisticsOwner) return systems.GenericBattleStatisticsOwner.projectedMetric(g, unit, def.id);
      for (const key of def.aliases) if (Number.isFinite(Number(unit?.[key]))) return Number(unit[key]);
      return 0;
    },
    percentages(units, metric, g = null) {
      const rows = units.map((unit, index) => ({
        unit,
        index,
        raw: this.raw(unit, metric, g)
      }));
      const corrupt = rows.filter(row => row.raw < 0);
      if (corrupt.length) return Object.freeze({
        metric,
        total: NaN,
        corrupt: true,
        rows: Object.freeze(rows.map(row => Object.freeze({
          ...row,
          percent: 0
        })))
      });
      const total = rows.reduce((sum, row) => sum + row.raw, 0);
      if (total <= 0) return Object.freeze({
        metric,
        total: 0,
        corrupt: false,
        rows: Object.freeze(rows.map(row => Object.freeze({
          ...row,
          percent: 0
        })))
      });
      const shares = rows.map(row => {
        const exact = row.raw / total * 100,
          floor = Math.floor(exact);
        return {
          ...row,
          exact,
          floor,
          remainder: exact - floor,
          percent: floor
        };
      });
      let remain = 100 - shares.reduce((sum, row) => sum + row.percent, 0);
      shares.slice().sort((a, b) => b.remainder - a.remainder || a.index - b.index || String(a.unit.uid).localeCompare(String(b.unit.uid))).slice(0, remain).forEach(row => row.percent++);
      return Object.freeze({
        metric,
        total,
        corrupt: false,
        rows: Object.freeze(shares.map(row => Object.freeze(row)))
      });
    },
    canonicalLocalTeam(g) {
      const team = localTeamFor(g);
      return team === "A" ? "A" : "P";
    },
    units(g, teamId) {
      const seen = new Map(),
        team = g?.teams?.[teamId];
      for (const unit of [...(team?.field || []), ...(team?.bench || []), ...(team?.graveyard || [])]) if (unit && !seen.has(unit.uid)) seen.set(unit.uid, unit);
      return [...seen.values()];
    },
    section(g, teamId, metric, label, kind) {
      const contribution = this.percentages(this.units(g, teamId), metric, g);
      return Object.freeze({
        teamId,
        label,
        kind,
        ...contribution
      });
    },
    view(g, metric = "damageDealt") {
      const localTeam = this.canonicalLocalTeam(g),
        opponentTeam = localTeam === "P" ? "A" : "P";
      return Object.freeze({
        metric,
        localTeam,
        opponentTeam,
        sections: Object.freeze([this.section(g, localTeam, metric, "내 진영", "local"), this.section(g, opponentTeam, metric, "상대 진영", "opponent")])
      });
    }
  });
  state_ui_results.ResultContributionPresentationOwner = Object.freeze({
    teamHTML(section) {
      const rows = section.rows.map(row => `<div class="result-contribution-row" data-result-uid="${row.unit.uid}" data-result-team="${section.teamId}"><span class="result-character">${figureHTML(row.unit.card)} ${state_catalog_cards.EffectiveCardPresentationOwner.resolve(card(row.unit), row.unit, {
        surface: "result",
        sourceRevision: state_ui_battle_state.game?.networkRevision || 0
      }).displayName}</span><span class="result-raw">${combatInt(row.raw)}</span><span class="result-percent">${row.percent}%</span><span class="result-bar" aria-hidden="true"><i style="width:${row.percent}%"></i></span></div>`).join("");
      const total = Number(section.total || 0);
      return `<section class="result-team-section ${section.kind}" data-result-team-section="${section.teamId}" data-result-team-kind="${section.kind}" aria-label="${section.label}"><h4 class="result-team-title"><span>${section.label}</span><small>${section.rows.length}명</small></h4><div class="result-contribution-rows">${rows}</div><div class="result-contribution-total">합계 ${combatInt(total)}</div>${section.corrupt ? '<div class="error">RESULT_STATISTICS_CORRUPTION</div>' : ''}</section>`;
    },
    html(g, metric = "damageDealt") {
      const view = state_ui_results.ResultContributionViewModelOwner.view(g, metric),
        defs = state_ui_results.ResultContributionViewModelOwner.metrics;
      return `<section class="result-contribution" data-result-contribution data-metric="${metric}" data-local-result-team="${view.localTeam}"><div class="result-metric-tabs" role="tablist" aria-label="캐릭터 기여도 지표">${defs.map(def => `<button type="button" role="tab" data-result-metric="${def.id}" aria-selected="${def.id === metric}" class="${def.id === metric ? "active" : ""}">${def.label}</button>`).join("")}</div><div class="result-team-sections">${view.sections.map(section => state_ui_results.ResultContributionPresentationOwner.teamHTML(section)).join("")}</div></section>`;
    },
    bind(root, g) {
      const host = root?.querySelector?.("[data-result-contribution]");
      if (!host || host.dataset.resultContributionBound === "1") return;
      host.dataset.resultContributionBound = "1";
      host.addEventListener("click", event => {
        const button = event.target.closest?.("[data-result-metric]");
        if (!button || !host.contains(button)) return;
        const metric = button.dataset.resultMetric;
        const holder = document.createElement("div");
        holder.innerHTML = state_ui_results.ResultContributionPresentationOwner.html(g, metric);
        const replacement = holder.firstElementChild;
        if (!replacement) return;
        host.replaceWith(replacement);
        state_ui_results.ResultContributionPresentationOwner.bind(root, g);
      });
    }
  });
  state_ui_results.NavigationApplication = (() => {
    const project = id => {
      hideCardTooltip();
      const from = document.querySelector(".screen.active")?.id;
      state_ui_battle_state.$$(".screen").forEach(x => x.classList.toggle("active", x.id === id));
      if (id !== "game") stopBgm();
      if (id !== "game") {
        document.querySelectorAll(".battle-emote").forEach(node => node.remove());
        (document.scrollingElement || document.documentElement)?.scrollTo({
          top: 0,
          left: 0,
          behavior: "auto"
        });
        syncGrandFieldBackground(null);
      }
      systems.__megaSyncOnlineChatUI?.();
      Promise.resolve(enterScreen(id)).then(() => screenMotion(from, id));
      return true;
    };
    const request = (id, reason = "navigation") => {
      if (id !== "game" && state_ui_battle_state.game) state_ui_battle_state.game.paused = true;
      const committed = project(id);
      return Object.freeze({
        committed,
        id,
        reason,
        paused: !!state_ui_battle_state.game?.paused
      });
    };
    /* 결과 화면의 '메인 메뉴': 온라인 세션이 살아 있으면 세션을 닫고 설정 잠금까지 풀어 돌아가고(returnToSetup), 아니면 화면만 옮긴다. */
    const leaveToSetup = (reason = "result-to-setup") => {
      const runtimeState = String(systems.OnlineRuntime?.debug?.().state || "IDLE");
      if (!["IDLE", "CLOSED", "FAILED"].includes(runtimeState)) return systems.OnlineRuntime.returnToSetup(reason);
      return request(state_ui_battle_state.game?.stage ? "road" : "home", reason);
    };
    const resumeBattle = (reason = "battle-resume", options = {}) => {
      if (state_ui_battle_state.game && !state_ui_battle_state.game.winner) state_ui_battle_state.game.paused = false;
      if (options.render === true && state_ui_battle_state.game) render();
      return Object.freeze({
        committed: true,
        reason,
        paused: !!state_ui_battle_state.game?.paused
      });
    };
    return Object.freeze({
      request,
      leaveToSetup,
      resumeBattle
    });
  })();
}
export function showVictoryResult() {
  if (isZombieCave(state_ui_battle_state.game)) return showZombieCaveResult(state_ui_battle_state.game);
  const mine = pvpTeamStats(state_ui_battle_state.game, "P");
  const enemy = pvpTeamStats(state_ui_battle_state.game, "A");
  const won = state_ui_battle_state.game.winner === "P", stage = stageOf(state_ui_battle_state.game.stage);
  if (stage && won) road().win(stage.id);
  state_ui_battle_state.$("#modalContent").innerHTML = `
          <div class="victory-window ${won ? "" : "defeat"}">
            <div class="victory-title">${won ? "승리" : "패배"}</div>${rewardHTML(state_ui_battle_state.game, won)}
            ${mvpResultHTML(state_ui_battle_state.game, "P")}
            ${state_ui_results.ResultContributionPresentationOwner.html(state_ui_battle_state.game)}
            <div class="victory-stats">
              <span><b>총 행동</b><br>${state_ui_battle_state.game.stats.turns}</span>
              <span><b>아군 생존</b><br>${mine.alive}/${state_ui_deck.LeagueFormatOwner.deckSize(state_ui_battle_state.game.league)}</span>
              <span><b>가한 피해</b><br>${Math.round(mine.dealt)}</span>
              <span><b>받은 피해</b><br>${Math.round(mine.taken)}</span>
              <span><b>기술 사용</b><br>${mine.skills}회</span>
              <span><b>적 생존</b><br>${enemy.alive}/${state_ui_deck.LeagueFormatOwner.deckSize(state_ui_battle_state.game.league)}</span>
            </div>
            <div class="choice-list" style="justify-content:center">
              <button id="victoryField">전장 결과 보기</button>
${stage && won ? '<button id="victoryMenu" class="primary">길로 돌아가기</button>' : `
              <button id="victoryRematch" class="primary">${stage ? "다시 도전" : "같은 덱으로 재대결"}</button>
              <button id="victoryMenu">${stage ? "길로 돌아가기" : "메인 메뉴"}</button>`}
            </div>
          </div>`;
  state_ui_battle_state.$("#modal").classList.add("open");
  paintResultStage(state_ui_battle_state.$("#modalContent"));
  state_ui_results.ResultContributionPresentationOwner.bind(state_ui_battle_state.$("#modalContent"), state_ui_battle_state.game);
  state_ui_battle_state.$("#victoryField").onclick = () => state_ui_battle_state.$("#modal").classList.remove("open");
  state_ui_battle_state.$("#victoryMenu").onclick = () => {
    state_ui_battle_state.$("#modal").classList.remove("open");
    state_ui_results.NavigationApplication.leaveToSetup("victory-menu");
  };
  const rematch = state_ui_battle_state.$("#victoryRematch");
  if (rematch) rematch.onclick = () => {
    state_ui_battle_state.$("#modal").classList.remove("open");
    const cfg = state_ui_battle_state.lastBattleConfig;
    if (stage) return startStage(stage, cfg.pDeck);
    startBattle(String(Date.now()), {
      pDeck: [...cfg.pDeck],
      aDeck: [...cfg.aDeck],
      mode: state_ui_battle_state.game.mode,
      rules: state_ui_deck.p2p.rules,
      leagueCompositions: cfg.leagueCompositions || null
    });
  };
}
export function pvpTeamStats(g, t) {
  let map = new Map();
  for (const u of [...g.teams[t].field, ...g.teams[t].bench, ...g.teams[t].graveyard]) if (u) map.set(u.uid, u);
  let units = [...map.values()],
    sum = key => units.reduce((n, u) => n + (systems.GenericBattleStatisticsOwner ? systems.GenericBattleStatisticsOwner.projectedMetric(g, u, key) : u[key] || 0), 0);
  return {
    units,
    alive: units.filter(u => !u.dead).length,
    dealt: sum("damageDealt"),
    taken: sum("damageTaken"),
    skills: sum("skillUses"),
    status: sum("statusScore"),
    reflect: sum("reflectDealt"),
    shield: sum("shieldAbsorbed"),
    disrupt: sum("energyDisrupt"),
    switches: g.teams[t].switchUses || sum("switches")
  };
}
export function pvpHistoryRecord(win) {
  let history = [];
  try {
    history = JSON.parse(localStorage.getItem("megaPvpHistory") || "[]");
  } catch (error) {
    systems.__megaRecordRecoveredError(error, "inline-1:L8888");
  }
  if (!history.some(x => x.matchId === state_ui_battle_state.game.matchId)) history.push({
    matchId: state_ui_battle_state.game.matchId,
    at: Date.now(),
    win,
    turns: state_ui_battle_state.game.stats.turns,
    seed: state_ui_battle_state.game.seed
  });
  history = history.slice(-100);
  try {
    localStorage.setItem("megaPvpHistory", JSON.stringify(history));
  } catch (error) {
    systems.__megaRecordRecoveredError(error, "inline-1:L8892");
  }
  try {
    const row = history.find(x => x.matchId === state_ui_battle_state.game?.matchId);
    if (row) {
      row.resultType = state_ui_battle_state.game?.resultType || "normal";
      row.finishedAt = state_ui_battle_state.game?.finishedAt || Date.now();
      localStorage.setItem("megaPvpHistory", JSON.stringify(history));
    }
  } catch (error) {
    systems.__megaRecordRecoveredError(error, "pvpHistoryRecord.enrich");
  }
  return {
    matches: history.length,
    wins: history.filter(x => x.win).length,
    losses: history.filter(x => !x.win).length
  };
}
export function showPvpResult() {
  let local = state_ui_deck.onlineSide,
    enemy = other(local),
    mine = pvpTeamStats(state_ui_battle_state.game, local),
    theirs = pvpTeamStats(state_ui_battle_state.game, enemy),
    won = state_ui_battle_state.game.winner === local,
    history = pvpHistoryRecord(won);
  state_ui_battle_state.$("#modalContent").innerHTML = `<div class="victory-window ${won ? "" : "defeat"}"><div class="victory-title">${won ? "승리" : "패배"}</div>${rewardHTML(state_ui_battle_state.game, won)}${mvpResultHTML(state_ui_battle_state.game, local)}${state_ui_results.ResultContributionPresentationOwner.html(state_ui_battle_state.game)}</div><p>총 ${state_ui_battle_state.game.stats.turns}행동 · 공용 판정: 피해 난수 OFF</p><div class="stats"><span>내 생존 ${mine.alive}/${state_ui_deck.LeagueFormatOwner.deckSize(state_ui_battle_state.game.league)}</span><span>가한 피해 ${Math.round(mine.dealt)}</span><span>받은 피해 ${Math.round(mine.taken)}</span><span>기술 ${mine.skills}회</span><span>상태 기여 ${Math.round(mine.status)}</span><span>실드 흡수 ${Math.round(mine.shield)}</span><span>에너지 방해 ${Math.round(mine.disrupt)}</span><span>교체 ${mine.switches}</span></div><h3>상대 요약</h3><p>생존 ${theirs.alive}/${state_ui_deck.LeagueFormatOwner.deckSize(state_ui_battle_state.game.league)} · 가한 피해 ${Math.round(theirs.dealt)} · 받은 피해 ${Math.round(theirs.taken)} · 기술 ${theirs.skills}회 · 교체 ${theirs.switches}</p><h3>이 기기 PvP 누적</h3><p>${history.matches}전 ${history.wins}승 ${history.losses}패 · 승률 ${history.matches ? Math.round(history.wins / history.matches * 100) : 0}%</p><div class="choice-list"><button id="pvpResultClose">전장 결과 보기</button><button id="pvpResultMenu">메인 메뉴</button></div>`;
  state_ui_battle_state.$("#modal").classList.add("open");
  paintResultStage(state_ui_battle_state.$("#modalContent"));
  state_ui_results.ResultContributionPresentationOwner.bind(state_ui_battle_state.$("#modalContent"), state_ui_battle_state.game);
  state_ui_battle_state.$("#pvpResultClose").onclick = () => state_ui_battle_state.$("#modal").classList.remove("open");
  state_ui_battle_state.$("#pvpResultMenu").onclick = () => state_ui_results.NavigationApplication.leaveToSetup("pvp-result-menu");
}
export function openChoice(html, items) {
  state_ui_battle_state.$("#modalContent").innerHTML = html + '<div class="choice-list"></div>';
  let list = state_ui_battle_state.$("#modalContent .choice-list");
  items.forEach(x => {
    let b = document.createElement("button");
    b.textContent = x.label;
    b.onclick = () => {
      state_ui_battle_state.$("#modal").classList.remove("open");
      x.fn();
    };
    list.appendChild(b);
  });
  state_ui_battle_state.$("#modal").classList.add("open");
}
export function severeDeckConflict(ids) {
  return ids.includes("flameflower") && (ids.includes("kingprawn") || ids.includes("iceknight"));
}
export function randomBattleDeck(r, league = "mega", composition = state_ui_deck.comprehensiveComposition, allow = null) {
  league = state_ui_deck.LeagueFormatOwner.normalizeLeague(league);
  composition = state_ui_deck.LeagueFormatOwner.normalizeComposition(composition);
  let pool = poolForLeague(league, composition).filter(allow || (() => true)),
    d = [];
  while (d.length < state_ui_deck.LeagueFormatOwner.deckSize(league)) {
    const valid = pool.filter(id => state_ui_deck.LeagueFormatOwner.fitsPattern([...d, id], league, composition)),
      compatible = state_ui_deck.LeagueFormatOwner.free(league) ? valid.filter(id => !severeDeckConflict([...d, id])) : valid,
      choices = compatible.length ? compatible : valid;
    if (!choices.length && allow) return d;   // 가진 카드로 다 못 채우면 채운 데까지만
    if (!choices.length) throw new Error(`random deck composition exhausted: ${league}/${composition}/${d.join(",")}`);
    const id = r.pick(choices);
    d.push(id);
    pool = pool.filter(x => x !== id);
  }
  return league === "mega" ? arrangeAIDeck(d) : d;
}
