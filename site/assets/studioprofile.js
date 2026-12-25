// Studio profile: the Production / Distribution switch (one choice for the whole page), the timeline's role filter and the
// collaborator role tabs inside each role. Everything is server-rendered; the filmography explorer is person.js.
(() => {
  const press = (btns, on) => btns.forEach(b => b.setAttribute('aria-pressed', String(on(b))));

  // Collaborators: each role panel (or the section itself) has its own tabs; the default tab shows the most frequent partners.
  document.querySelectorAll('#collaborations .dp-roles').forEach(tabs => {
    const root = tabs.closest('.sp-panel') || tabs.closest('section'), rows = [...root.querySelectorAll('.dp-net>li')], btns = [...tabs.querySelectorAll('button')];
    const show = role => { rows.forEach(li => { li.hidden = role ? li.dataset.role !== role : !('top' in li.dataset); }); press(btns, b => b.dataset.role === role); };
    tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.role); });
    show('');
  });

  const sw = [...document.querySelectorAll('.sp-sw')], panels = [...document.querySelectorAll('.sp-panel')];
  const pick = role => {
    panels.forEach(p => { p.hidden = p.dataset.role !== role; });
    sw.forEach(s => press([...s.children], b => b.dataset.role === role));
  };
  sw.forEach(s => s.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const top = s.getBoundingClientRect().top; pick(b.dataset.role); dispatchEvent(new Event('resize')); scrollBy({ top: s.getBoundingClientRect().top - top, behavior: 'instant' }); // sections above change height too
  }));
  if (sw.length) pick(sw[0].querySelector('[aria-pressed=true]').dataset.role);

  // Timeline: show one role's films only; the year buttons then open the filmography on that role.
  const tl = document.querySelector('.sp-tl'), chart = document.querySelector('.sp-yrs');
  tl?.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const role = b.dataset.show; press([...tl.children], x => x === b); chart.dataset.show = role;
    chart.querySelectorAll('.sp-yr').forEach(y => { const n = Number(y.dataset[role || 'all']); y.dataset.c = role; y.disabled = !n; y.querySelector('em').textContent = n || ''; });
  });
  // A long record opens on its latest years.
  const box = document.querySelector('.sp-scroll'); if (box) box.scrollLeft = box.scrollWidth;
})();
