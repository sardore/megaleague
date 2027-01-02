import test from "node:test";
import assert from "node:assert/strict";
import { Pace } from "../../src/online/pace.js";

const at = options => { const time = { now: 1000 }; return { time, pace: new Pace({ least: 1500, most: 12000, clock: () => time.now, ...options }) }; };

test("보낸 것이 가는 중이면 다시 보내지 않고, 안 올 때마다 두 배씩 더 기다린다", () => {
  const { time, pace } = at();
  assert.equal(pace.waiting("a"), false);
  pace.sent(1, "a");
  time.now += 1400; assert.equal(pace.waiting("a"), true);
  time.now += 200; assert.equal(pace.waiting("a"), false);
  pace.sent(1, "a");
  time.now += 2900; assert.equal(pace.waiting("a"), true);
  time.now += 200; assert.equal(pace.waiting("a"), false);
  for (let i = 0; i < 9; i++) pace.sent(1, "a");
  assert.equal(pace.patience, 12000);
});
test("느린 길에서는 실제로 걸린 시간보다 넉넉히 기다린다", () => {
  const { time, pace } = at();
  pace.sent(1, "a"); time.now += 3000; pace.answered();
  assert.equal(pace.waiting("a"), false);
  pace.sent(2, "a");
  time.now += 7000; assert.equal(pace.waiting("a"), true);
  time.now += 1000; assert.equal(pace.waiting("a"), false);
});
test("연결이 바뀌면 그 전에 보낸 것은 기다리지 않는다", () => {
  const { pace } = at();
  pace.sent(1, "a");
  assert.equal(pace.waiting("b"), false);
  pace.sent(1, "b");
  assert.equal(pace.tries, 1);
  pace.clear();
  assert.equal(pace.waiting("b"), false);
});
