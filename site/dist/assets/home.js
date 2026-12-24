// Home: the year chart's readout and the industry explorer. Every bar is a link and every industry has its own page, so
// nothing here is the only way to reach a figure; without JavaScript all industry panels are shown.
(() => {
  const chart = document.querySelector('.hm-yc');
  if (chart) {
    const read = chart.querySelector('.hm-read'), box = chart.querySelector('.hm-scroll');
    const show = a => { read.firstElementChild.textContent = a.dataset.y; read.lastElementChild.textContent = a.dataset.t;
      chart.querySelector('li.on')?.classList.remove('on'); a.parentElement.classList.add('on'); };
    for (const ev of ['pointerover', 'focusin']) chart.addEventListener(ev, e => { const a = e.target.closest('a[data-y]'); if (a) show(a); });
    // On touch the first tap on a bar reads it, a second tap on the same bar opens the film.
    let touch = false, held = null;
    chart.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; held = touch ? chart.querySelector('li.on a') : null; }, true);
    chart.addEventListener('click', e => { const a = e.target.closest('a[data-y]'); if (a && touch && a !== held) { e.preventDefault(); show(a); } });
    // One tab stop for the whole chart: arrow keys, Home and End move between years. Without JS every bar is a tab stop.
    const bars = [...chart.querySelectorAll('a[data-y]')], stop = a => bars.forEach(b => { b.tabIndex = b === a ? 0 : -1; });
    stop(bars.at(-1));
    chart.addEventListener('focusin', e => { const a = e.target.closest('a[data-y]'); if (a) stop(a); });
    chart.addEventListener('keydown', e => { const i = bars.indexOf(e.target), j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: bars.length - 1 }[e.key]; if (i < 0 || j === undefined) return; e.preventDefault(); bars[Math.max(0, Math.min(bars.length - 1, j))].focus(); });
    box.scrollLeft = box.scrollWidth; // narrow screens start at the latest years
  }
  const tabs = [...document.querySelectorAll('.hm-tabs [role=tab]')]; if (!tabs.length) return;
  const pick = (t, focus) => { for (const x of tabs) { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).classList.toggle('on', on); }
    const row = t.parentElement; if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (focus) t.focus({ preventScroll: true }); };
  tabs.forEach((t, i) => { t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => { const n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); pick(tabs[(n + tabs.length) % tabs.length], true); }); });
})();
