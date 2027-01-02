/* 답을 기다리는 시간을 정한다. 연결은 보낸 차례대로 빠짐없이 닿으므로, 늦는 것은 대개 길이 밀린 탓이다.
   정해진 간격으로 다시 보내면 밀린 길이 더 밀려 판이 아예 안 넘어간다. 그래서 실제로 걸린 시간을 재어 그보다 넉넉히 기다리고,
   다시 보낼 때마다 두 배씩 더 기다린다. */
export class Pace {
  constructor({ least = 1500, most = 12000, clock = Date.now } = {}) {
    this.least = least; this.most = most; this.clock = clock;
    this.usual = 0;   // 평소 걸리는 시간
    this.clear();
  }
  clear() { this.key = null; this.line = null; this.sentAt = 0; this.tries = 0; this.settled = true; }
  /** key: 무엇을 보냈나, line: 어느 연결로 보냈나 */
  sent(key, line = null) {
    this.tries = key === this.key && line === this.line && !this.settled ? this.tries + 1 : 1;
    this.key = key; this.line = line; this.sentAt = this.clock(); this.settled = false;
  }
  answered() {
    if (this.settled || !this.sentAt) return;
    if (this.tries === 1) { const took = this.clock() - this.sentAt; this.usual = this.usual ? this.usual * .6 + took * .4 : took; }
    this.settled = true;
  }
  get patience() { return Math.min(this.most, Math.max(this.least, this.usual * 2.5) * 2 ** Math.max(0, this.tries - 1)); }
  /** 보낸 것이 아직 가는 중이라 기다려 볼 만한가. 연결이 바뀌었으면 그 전에 보낸 것은 잃은 셈 친다 */
  waiting(line = null) { return !this.settled && this.sentAt > 0 && line === this.line && this.clock() - this.sentAt < this.patience; }
}
/** 지금 쓰는 연결과, 아직 폰을 떠나지 못한 양 */
export const lineOf = session => session?.transport?.activeBinding?.id || null;
export const backlog = session => Number(session?.transport?.activeBinding?.socket?.bufferedAmount || 0);
