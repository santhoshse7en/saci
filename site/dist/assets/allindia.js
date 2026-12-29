// All India hub (/industries/allindia): box-office list switch, the releases row, and the explanation popovers.
(() => {
  const root = document.querySelector('.ai'); if (!root) return;
  const $ = (s, el = root) => el.querySelector(s), $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- box office ----
  const panels = $$('.ai-panel'), tabs = $$('.ai-tools [data-list]');
  const show = k => { panels.forEach(p => { p.hidden = p.dataset.list !== k; }); tabs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.list === k))); };
  if (tabs.length) { tabs.forEach(b => b.addEventListener('click', () => show(b.dataset.list))); show(panels[0].dataset.list); }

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
