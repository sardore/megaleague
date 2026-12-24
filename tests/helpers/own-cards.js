/** 시험에서 고를 캐릭터를 모음에 넣어 두고 시작한다. 페이지를 열기 전에 부른다. */
export const ownCards = (target, ids) => target.addInitScript(owned => {
  try { localStorage.setItem('megaleague.collection', JSON.stringify({ owned, tickets: 0, shards: 0, misses: 0, claimed: [] })); } catch { /* about:blank */ }
}, ids);
