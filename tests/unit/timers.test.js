import test from 'node:test';
import assert from 'node:assert/strict';

const frames = new Map(); let frameId = 0;
globalThis.requestAnimationFrame = run => { frames.set(++frameId, run); return frameId; };
globalThis.cancelAnimationFrame = id => frames.delete(id);
const timeouts = new Map(), real = [globalThis.setTimeout, globalThis.clearTimeout]; let timeoutId = 0;
globalThis.setTimeout = run => { timeouts.set(++timeoutId, run); return timeoutId; };
globalThis.clearTimeout = id => timeouts.delete(id);
const { TimerManager } = await import('../../src/runtime/timers.js');
[globalThis.setTimeout, globalThis.clearTimeout] = real;

test('타이머를 지워도 번호가 같은 그리기 예약은 남는다', () => {
  const timer = TimerManager.setTimeout(() => {}, 500);
  while (frameId < timer) requestAnimationFrame(() => {});   // 이펙트 캔버스처럼 직접 예약한 것
  assert.ok(frames.has(timer));
  TimerManager.clear(timer);
  assert.ok(frames.has(timer)); assert.ok(!timeouts.has(timer));
  TimerManager.clear(timer);   // 이미 끝난 번호를 또 지워도 마찬가지
  assert.ok(frames.has(timer));
});

test('그리기 예약은 제 번호로 지운다', () => {
  let ran = 0;
  const id = TimerManager.requestAnimationFrame(() => ran++), timer = TimerManager.setTimeout(() => ran++, 1);
  assert.notEqual(id, timer);
  TimerManager.clear(id);
  assert.ok(!frames.has(-id)); assert.ok(timeouts.has(timer));
});
