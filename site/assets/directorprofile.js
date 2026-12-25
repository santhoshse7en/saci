// Director profile: collaborator role tabs. Every row is server-rendered and shows without JS; the default tab shows the
// most frequent partners (data-top). The filmography explorer is person.js.
(() => {
  const root = document.getElementById('collaborations'), tabs = root?.querySelector('.dp-roles'); if (!tabs) return;
  const rows = [...root.querySelectorAll('.dp-net>li')], btns = [...tabs.querySelectorAll('button')];
  const show = role => {
    rows.forEach(li => { li.hidden = role ? li.dataset.role !== role : !('top' in li.dataset); });
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.role === role)));
  };
  tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.role); });
  show('');
})();
