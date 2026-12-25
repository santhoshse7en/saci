// All India hub (/industries/allindia): box-office list switch and filters, the releases row, and the explanation popovers.
(() => {
  const root = document.querySelector('.ai'); if (!root) return;
  const $ = (s, el = root) => el.querySelector(s), $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- box office ----
  const ind = $('#ai-ind'), year = $('#ai-year'), all = $('#ai-all'), none = $('#ai-none'), clear = $('#ai-clear');
  const panels = $$('.ai-panel').map(el => ({ el, k: el.dataset.list, name: $('h3', el).textContent, rows: $$('.ai-films>li', el) }));
  let list = panels[0]?.k, open = false;
  const FIRST = 10;
  function draw() {
    const p = panels.find(x => x.k === list), y = year.value, i = ind.value, on = !!(i || y);
    const hit = p.rows.filter(r => (!i || r.dataset.ind === i) && (!y || (y.endsWith('s') ? r.dataset.year && Math.floor(r.dataset.year / 10) * 10 === parseInt(y, 10) : r.dataset.year === y)));
    const show = new Set(on || open ? hit : hit.slice(0, FIRST));
    panels.forEach(x => { x.el.hidden = x !== p || !hit.length; });
    p.rows.forEach(r => { r.hidden = !show.has(r); r.classList.remove('ai-x'); });
    $$('.ai-tools [data-list]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.list === list)));
    $('#ai-count').textContent = `${on ? `${hit.length} of ${p.rows.length} films` : open ? `All ${p.rows.length} films` : `Top ${show.size} of ${p.rows.length} films`} · ${p.name.toLowerCase().replace('india', 'India')}`;
    const pick = s => s.options[s.selectedIndex].textContent;
    none.hidden = hit.length > 0; clear.hidden = !on || !hit.length;
    if (!hit.length) $('p', none).textContent = `No ${i ? `${pick(ind)} ` : ''}film${y ? ` from ${y.endsWith('s') ? 'the ' : ''}${y}` : ''} is in this top ${p.rows.length}. SACI may still hold it elsewhere in the catalogue.`;
    all.hidden = on || p.rows.length <= FIRST; all.textContent = open ? `Show the first ${FIRST}` : `Show all ${p.rows.length}`; all.setAttribute('aria-expanded', String(open));
  }
  if (panels.length) {
    const reset = () => { ind.value = ''; year.value = ''; draw(); ind.focus({ preventScroll: true }); };
    [ind, year].forEach(s => s.addEventListener('change', draw));
    $$('.ai-tools [data-list]').forEach(b => b.addEventListener('click', () => { list = b.dataset.list; draw(); }));
    all.addEventListener('click', () => { open = !open; draw(); if (!open) $('#top-grossers').scrollIntoView(); });
    clear.addEventListener('click', reset); $('[data-clear]').addEventListener('click', reset);
    draw(); // also restores a filter the browser kept on Back
    addEventListener('pageshow', draw);
  }

  // ---- latest releases: the row scrolls by touch or trackpad; the buttons move it by most of a screen ----
  const reel = $('#ai-reel');
  if (reel) {
    const btns = $$('[data-reel]');
    const ends = () => { const max = reel.scrollWidth - reel.clientWidth; btns.forEach(b => { b.disabled = b.dataset.reel < 0 ? reel.scrollLeft < 4 : reel.scrollLeft > max - 4; }); btns[0].parentElement.hidden = max < 4; };
    btns.forEach(b => b.addEventListener('click', () => reel.scrollBy({ left: b.dataset.reel * reel.clientWidth * .85, behavior: calm() ? 'auto' : 'smooth' })));
    reel.addEventListener('scroll', ends, { passive: true }); addEventListener('resize', ends); ends();
  }

  // ---- popovers: native, so Escape and a click outside close them and focus returns; placed next to their button ----
  const place = (pop, at) => {
    if (innerWidth <= 600) { pop.style.cssText = ''; return; } // the stylesheet docks it to the bottom edge
    const b = at.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, gap = 8;
    const top = b.bottom + gap + h <= innerHeight - gap ? b.bottom + gap : Math.max(gap, b.top - gap - h);
    pop.style.cssText = `top:${top}px;left:${Math.min(Math.max(gap, b.left), innerWidth - w - gap)}px`;
  };
  let from = null;
  $$('.ai-pop').forEach(p => p.addEventListener('toggle', e => {
    if (e.newState === 'open') { place(p, from ?? $(`[popovertarget="${p.id}"]`)); return; }
    p.style.cssText = ''; $$('.ai-c.on').forEach(b => b.classList.remove('on'));
  }));
  addEventListener('scroll', () => { if (innerWidth > 600) $$('.ai-pop:popover-open').forEach(p => p.hidePopover()); }, { passive: true });
  const cell = $('#ai-cell');
  if (cell?.showPopover) $$('.ai-c').forEach(b => b.addEventListener('click', () => {
    const st = $('.ai-st', b).cloneNode(true), n = $('small', b);
    $('h3', cell).textContent = b.dataset.title;
    $('.ai-st', cell).replaceChildren(...st.childNodes, ...(n ? [` · ${n.textContent}`] : []));
    $('.ai-cd', cell).textContent = b.dataset.detail;
    const a = $('.ai-go a', cell), go = b.dataset.href;
    a.href = go ?? $('.ai-h .more', $('#coverage')).href; a.textContent = `${go ? b.dataset.go : 'How coverage works'} →`;
    from = b; cell.showPopover({ source: b }); from = null; place(cell, b); b.classList.add('on');
  }));
})();
