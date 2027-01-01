import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { STAGES } from '../../src/app/road.js';
import { state_ui_battle_state as battle } from '../../src/ui/battle-state.js';
import { ensureBgmAudio, state_ui_deck as deck } from '../../src/ui/deck.js';

test('adventure music covers every stage and reuses the battle player', () => {
  const audio = { currentTime: 0 };
  deck.bgm = { audio };
  deck.BGM_AUDIO_SRC = 'default.mp3';
  const sources = new Set();
  for (const [token, stage] of STAGES.entries()) {
    battle.game = { stage: stage.id, token };
    assert.ok(ensureBgmAudio());
    assert.match(audio.src, new RegExp('/0' + stage.id.split('-')[0] + '-'));
    assert.ok(existsSync(audio.src));
    sources.add(audio.src);
  }
  assert.equal(sources.size, 4);
  audio.currentTime = 30;
  ensureBgmAudio();
  assert.equal(audio.currentTime, 30);
  battle.game.token++;
  ensureBgmAudio();
  assert.equal(audio.currentTime, 0);
  battle.game = {};
  ensureBgmAudio();
  assert.equal(audio.src, deck.BGM_AUDIO_SRC);
});
