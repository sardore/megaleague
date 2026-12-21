// Cup, rank wings, linked diamonds, crown and crossed swords. Paths use the
// banner palette so active, inactive and high contrast states stay in sync.
const crests = {
  two: 'M29 15H71V34Q71 57 50 65Q29 57 29 34ZM29 23H12Q12 48 34 50M71 23H88Q88 48 66 50M50 65V79M36 83H64M45 27V45M55 27V45',
  regular: 'M50 15L69 35L50 70L31 35ZM29 28L6 21L17 42L33 48M71 28L94 21L83 42L67 48M24 56L50 84L76 56M50 29L55 36L50 46L45 36Z',
  comprehensive: 'M50 8L77 36L50 64L23 36ZM34 32L61 60L34 88L7 60ZM66 32L93 60L66 88L39 60Z',
  mega: 'M12 27L36 45L50 14L64 45L88 27L75 71H25ZM29 83H71M50 42L57 51L50 60L43 51ZM12 14V18M88 14V18',
  duel: 'M32 65L79 14L89 10L86 24L41 72ZM20 58L48 84M18 85L33 71M14 12L28 16L44 34L34 44L16 27ZM66 56L74 65L65 74L56 65M56 83L84 56M73 73L85 85'
};

export function leagueCrest(mode) {
  const path = crests[mode];
  if (!path) return '';
  return `<svg aria-hidden="true" focusable="false" class="league-crest" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
}
