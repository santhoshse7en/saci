// /industries: search, filter and sort industry cards. Grouped by region unless a non-region sort is chosen.
(() => {
  const $ = id => document.getElementById(id), q = $('ix-q'); if (!q) return;
  const sec = $('c-india'), flat = sec.querySelector('.ix-flat'), regs = [...sec.querySelectorAll('[data-reg]')], none = sec.querySelector('.ix-none');
  const cards = [...sec.querySelectorAll('.ixc')], home = new Map(cards.map(c => [c, c.parentNode]));
  const sorts = { films: (a, b) => b.dataset.films - a.dataset.films, people: (a, b) => b.dataset.people - a.dataset.people, az: (a, b) => a.dataset.name.localeCompare(b.dataset.name) };
  const run = () => {
    const t = q.value.trim().toLowerCase(), co = $('ix-country').value, cv = $('ix-cov').value, s = $('ix-sort').value;
    let k = 0;
    for (const c of cards) { const ok = (!t || c.dataset.name.includes(t)) && (co === 'all' || c.dataset.country === co) && (cv === 'all' || c.dataset.cov === cv); c.hidden = !ok; k += ok; }
    if (sorts[s]) { flat.hidden = false; regs.forEach(r => r.hidden = true); [...cards].sort(sorts[s]).forEach(c => flat.appendChild(c)); }
    else { flat.hidden = true; cards.forEach(c => home.get(c).appendChild(c)); regs.forEach(r => r.hidden = !r.querySelector('.ixc:not([hidden])')); }
    none.hidden = k > 0; $('ix-count').textContent = `${k} ${k === 1 ? 'industry' : 'industries'}`;
  };
  ['ix-q', 'ix-country', 'ix-cov', 'ix-sort'].forEach(id => $(id).addEventListener(id === 'ix-q' ? 'input' : 'change', run));
  $('ix-reset').addEventListener('click', () => { q.value = ''; ['ix-country', 'ix-cov'].forEach(id => $(id).value = 'all'); $('ix-sort').value = 'region'; run(); });
})();
