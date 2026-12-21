import { visualNode, positionFx } from './coordinates.js';
import { contactTime } from './visual-plan.js';

const colors = {
  heal: '#5affb7', shield: '#72e4ff', status: '#c987ff', energy: '#ffe36c',
  slash: '#ff567d', projectile: '#54dfff', impact: '#ff9b45', magic: '#df8bff'
};
const support = new Set(['heal', 'shield', 'status', 'energy']);

// All coordinates come from a single snapshot. CSS handles the phases without
// a frame loop or extra battle timers, and visualNode owns cleanup.
export function playSkill(arena, event, snapshot) {
  const from = snapshot?.source;
  if (!arena || !from) return;
  const to = snapshot.targets?.[event.targetUid] || from;
  const kind = Object.hasOwn(colors,event.kind) ? event.kind : 'magic';
  const contact = contactTime(event);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fx = (name, point, text = '') => {
    const el = visualNode(arena, name + ' ml-fx', text, contact + 760);
    positionFx(el, point);
    el.dataset.kind = kind;
    el.setAttribute('aria-hidden','true');
    el.style.setProperty('--tone', colors[kind]);
    el.style.setProperty('--contact', contact + 'ms');
    return el;
  };
  if (event.skillName) fx('skill-fx-label ml-caption', from, event.skillName);
  const burst = fx((support.has(kind) ? 'skill-fx-ring' : 'skill-fx-impact') + ' ml-burst', to);
  if (support.has(kind)) {
    fx('skill-fx-status ml-sigil', to);
  }
  if (reduced) return;
  fx('skill-fx-cast ml-focus', from);
  const dx = to.x-from.x, dy = to.y-from.y;
  if (contact > 200 && Math.hypot(dx,dy)>1) {
    const bolt = fx('skill-fx-projectile ml-bolt', from);
    bolt.style.setProperty('--angle', Math.atan2(dy,dx)+'rad');
    bolt.style.setProperty('--dx', dx+'px');
    bolt.style.setProperty('--dy', dy+'px');
  }
  if (kind === 'slash') fx('skill-fx-slash ml-cut',to);
  // Deterministic variation avoids consuming any combat randomness.
  for (let i=0; i<10; i++) {
    const spark = document.createElement('i');
    spark.style.setProperty('--angle', (36*i+11*(i%2))+'deg');
    spark.style.setProperty('--reach', (42+(i*17)%44)+'px');
    burst.appendChild(spark);
  }
}
