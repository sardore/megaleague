import './combat-online-probe.js';
import * as energy from '../../src/engine/energy.js';
import * as summons from '../../src/features/summons.js';
import { dmLocalTurn } from '../../src/features/dragon-memory.js';
import * as zc from '../../src/features/zombie-cave.js';
import * as execution from '../../src/engine/execution.js';
import * as combat from '../../src/engine/combat.js';
import * as actions from '../../src/engine/actions.js';
import { state_catalog_cards } from '../../src/catalog/cards.js';
import { scheduleRaidTurn } from '../../src/features/boss-raid.js';
Object.assign(window.probe,{catalog:state_catalog_cards,energy,summons,dmLocalTurn,zc,execution,combatRules:combat,actions,scheduleRaidTurn});
window.zombieFixture=(seed='zc-test',deck=['hermit','mole','boar','mantis'])=>{
  const g=window.__redTimeoraBossRaid.createGame(deck,null,false,{host:null},'zombie');
  g.seed=seed;
  return g;
};
