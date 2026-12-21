import { pictogramHTML } from './cards.js';

// The visible pool is a projection. Filters never remove cards from the draft.
export function filterPool() {
  const search = document.getElementById('findCard');
  const grade = document.getElementById('filterGrade').value;
  const term = search.value.trim().toLowerCase();
  let count = 0;
  for (const node of document.getElementById('deckCards').children) {
    const name = node.querySelector('.tile-name')?.textContent || node.textContent;
    const stars = node.querySelector('.tile-stars')?.getAttribute('aria-label');
    const visible = (!grade || stars === grade) && name.toLowerCase().includes(term);
    node.toggleAttribute('data-filtered', !visible);
    if (visible) count++;
  }
  document.getElementById('noCards').hidden = count > 0;
}

export function renderRoster({cards, selected, capacity, mode, remove}) {
  const search = document.getElementById('findCard');
  const picker = document.getElementById('filterGrade');
  if (picker.dataset.mode !== mode) {
    picker.dataset.mode = mode;
    picker.value = search.value = '';
  }
  const grades = new Set(Array.from(document.querySelectorAll('#deckCards .tile-stars[aria-label]'),
    n=>n.getAttribute('aria-label')));
  const previous = picker.value;
  picker.length = 1;
  for (const grade of [...grades].sort()) picker.add(new Option(grade,grade));
  if (grades.has(previous)) picker.value = previous;
  picker.onchange = search.oninput = filterPool;
  filterPool();

  const row = document.getElementById('lineup');
  row.style.setProperty('--capacity',capacity);
  document.getElementById('rosterCount').textContent = selected.length + ' / ' + capacity;
  row.replaceChildren();
  for (let i=0;i<capacity;i++) {
    const card = cards.find(c=>c.id===selected[i]);
    const slot = document.createElement(card ? 'button' : 'span');
    if (card) {
      slot.setAttribute('aria-label',card.name+' 제외');
      slot.title = card.name+' 제외';
      slot.innerHTML = pictogramHTML('small',card.id);
      const label = document.createElement('b');
      label.textContent = card.name;
      slot.append(label);
      slot.onclick = ()=>remove(card.id);
    } else {
      slot.textContent = '+';
      slot.setAttribute('aria-hidden','true');
    }
    row.append(slot);
  }
}
