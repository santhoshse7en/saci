// Actors page opening (markup: actorsHero in pipeline/lib/actorspage.mjs, styles: actorsfilm.css). One line-up per industry.
// Bringing an actor forward moves the line (data-d = places behind the front), swaps the billing and fades in that actor's film.
// It follows a swipe, the buttons or the arrow keys only; nothing plays by itself. A press on any portrait opens that actor's page.
(() => {
  const big = matchMedia('(min-width:1281px)');
  document.querySelectorAll('.af-reel').forEach(reel => {
    const line = reel.querySelector('.af-line'); if (!line) return;
    const items = [...line.children], bills = [...reel.querySelectorAll('.af-bill')], go = [...reel.querySelectorAll('.af-go')], pic = reel.querySelector('.dr-bd');
    const at = reel.querySelector('[data-at]'), who = reel.querySelector('[data-who]'), btn = i => items[i].firstElementChild;
    const src = i => items[i] && (big.matches && items[i].dataset.bl || items[i].dataset.bd);
    let p = 0, warmed = false;
    const warm = i => { const u = src(i); if (u) new Image().src = u; };
    // The new picture fades in only once it has loaded, and only if its actor is still at the front.
    const show = i => { const u = src(i); if (!pic) return; const im = new Image();
      const put = ok => { if (p !== i) return; const old = [...pic.children], n = document.createElement('i'); if (ok) n.style.backgroundImage = `url('${u}')`; else n.style.background = '#0f0c0b'; n.className = 'af-new'; pic.append(n); setTimeout(() => old.forEach(x => x.remove()), 950); };
      if (!u) return put(false); im.onload = () => put(true); im.onerror = () => put(false); im.src = u; };
    const to = n => {
      n = Math.max(0, Math.min(items.length - 1, n)); if (n === p) return;
      const had = items.some(li => li.contains(document.activeElement)); p = n;
      items.forEach((li, i) => { const d = i - n; li.dataset.d = d < 0 ? -1 : Math.min(d, 5); if (btn(i).href) btn(i).tabIndex = d < 0 || d > 3 ? -1 : 0; const img = li.querySelector('img'); if (img && d < 6) img.loading = 'eager'; });
      bills.forEach((b, i) => b.classList.toggle('on', i === n));
      if (go.length) { go[0].disabled = !n; go[1].disabled = n === items.length - 1; at.textContent = n + 1; who.textContent = `: ${bills[n].querySelector('.af-nm').textContent}`; }
      if (had) btn(n).focus({ preventScroll: true });
      show(n); warm(n + 1);
    };
    go.forEach(b => b.addEventListener('click', () => to(p + Number(b.dataset.go))));
    line.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); to(p + d); } });
    // A finger can swipe anywhere on the opening, a mouse drags the line. The line leans with the pointer; past 40px one actor moves on.
    let x0 = null, y0 = 0, swiped = false;
    const rest = () => { x0 = null; reel.classList.remove('af-drag'); line.style.translate = ''; };
    reel.addEventListener('pointerdown', e => { swiped = false; if (e.button || !e.isPrimary || e.target.closest('.af-ctl') || (e.pointerType === 'mouse' && !line.contains(e.target))) return;
      x0 = e.clientX; y0 = e.clientY; if (!warmed) { warmed = true; warm(p + 1); } });
    addEventListener('pointermove', e => { if (x0 === null || !e.isPrimary) return; const dx = e.clientX - x0; if (!swiped && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - y0))) return;
      swiped = true; reel.classList.add('af-drag'); const end = dx > 0 ? !p : p === items.length - 1; line.style.translate = `${Math.max(-90, Math.min(90, dx * (end ? .12 : .4))).toFixed(1)}px 0`; });
    addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0; rest(); if (swiped && Math.abs(dx) > 40) to(p + (dx < 0 ? 1 : -1)); });
    addEventListener('pointercancel', rest);
    // The end of a swipe is not a press on the portrait or name under it.
    reel.addEventListener('click', e => { if (swiped && e.detail) { swiped = false; e.preventDefault(); } }, true);
    line.addEventListener('dragstart', e => e.preventDefault());
    // A portrait that cannot load falls back to the actor's initials.
    const bad = img => { const b = img.closest('.af-ph'), s = document.createElement('span'); s.className = 'af-in'; s.setAttribute('aria-hidden', 'true'); s.textContent = b.dataset.i; img.replaceWith(s); };
    line.addEventListener('error', e => { if (e.target.matches?.('img')) bad(e.target); }, true);
    line.querySelectorAll('img').forEach(i => { if (i.complete && i.currentSrc && !i.naturalWidth) bad(i); });
  });
})();
