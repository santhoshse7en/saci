// Home: the poster shelf and the year chart's readout. Every film on both is a link, so nothing here is the only way to
// reach a figure; without JavaScript the shelf is a plain row of posters.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shelf = document.querySelector('.hm-shelf');
  if (shelf) {
    const stage = shelf.firstElementChild, tapes = [...stage.children], N = tapes.length, img = tapes.map(t => t.querySelector('img'));
    const hero = shelf.closest('.hm-hero'), cap = hero.querySelector('.hm-now a'), say = hero.querySelector('.sr[aria-live]'), fact = hero.querySelector('.hm-fact'), glow = hero.querySelector('.hm-glow');
    const prev = hero.querySelector('.hm-prev'), next = hero.querySelector('.hm-next-y');
    const start = Math.max(0, tapes.findIndex(t => 'open' in t.dataset)), lift = tapes.map(() => 0);
    let H, big, ws, d, gap, W, T = start, s = still ? start : Math.max(0, start - 4), active = -1, hover = -1, tx = 0, ty = 0, mx = null, my = 0, raf = 0, prevT = 0, drag = null, moved = false;
    const clamp = v => Math.max(0, Math.min(N - 1, v)), ease = x => x * x * (3 - 2 * x);
    // Spine width, cover width and gap all follow the shelf height; a spine never gets too thin to read or tap.
    const size = () => { H = tapes[0].firstElementChild.offsetHeight; ws = Math.max(H * .17, 52); d = H * 2 / 3; gap = Math.max(H * .02, 5); W = shelf.clientWidth; big = +getComputedStyle(hero).getPropertyValue('--big') || 1;
      stage.style.setProperty('--ws', `${ws}px`); stage.style.setProperty('--d', `${d}px`); draw(); };
    const caption = (i, dir) => { const { y, t, i: ind, v } = tapes[i].dataset, card = document.createElement('span');
      for (const [tag, text] of [['small', `${y} · ${ind}`], ['b', t], ['strong', v]]) card.append(Object.assign(document.createElement(tag), { textContent: text }));
      fact.textContent = tapes[i].dataset.f ?? ''; if (!still && fact.animate) fact.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, easing: 'ease-out' });
      const old = [...cap.children]; cap.href = tapes[i].href;
      if (still || !card.animate) cap.replaceChildren(card);
      else { cap.append(card); const o = { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }; card.animate([{ transform: `translateY(${dir * 105}%)` }, { transform: 'none' }], o);
        for (const e of old) { e.setAttribute('aria-hidden', 'true'); e.animate([{ transform: 'none' }, { transform: `translateY(${-dir * 105}%)` }], o).onfinish = () => e.remove(); } }
      for (let k = i - 3; k <= i + 3; k++) if (img[k]) img[k].loading = 'eager'; // the next covers are ready before they turn
      glow.style.backgroundImage = img[i] ? `url("${img[i].currentSrc || img[i].src}")` : 'none';
      tapes.forEach((t2, k) => { t2.tabIndex = k === i ? 0 : -1; }); prev.disabled = i === 0; next.disabled = i === N - 1; };
    function draw() {
      tapes.forEach((t, i) => { const r = i - s, a = Math.abs(r), turn = a < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) * .5, x = r * (ws + gap) + (d * big - ws + 4 * gap) * turn, o = ease(Math.max(0, 1 - a)), k = 1 + (big - 1) * o;
        if (Math.abs(x) > W / 2 + d * big) { t.style.visibility = 'hidden'; return; }
        t.style.visibility = ''; t.style.zIndex = Math.round(100 - a * 3);
        t.style.transform = `translate3d(${x}px,${-o * (.01 + (big - 1) / 2) * H - lift[i] * .04 * H}px,${o * .1 * H}px) rotateZ(${-2 * o}deg) rotateX(${tx * o}deg) rotateY(${(ty - 90) * o}deg) scale3d(${k},${k},${k})`;
        t.firstElementChild.style.setProperty('--sh', Math.max(o * .55, Math.min(.72, a / 14))); // spines fall into shadow away from the one facing out
         const cv = t.lastElementChild; cv.style.setProperty('--sh', (1 - o) * .5); cv.style.visibility = o < .004 ? 'hidden' : ''; });
      const near = clamp(Math.round(s)); if (near !== active) { const dir = near > active ? 1 : -1; active = near; caption(near, dir); } }
    const tick = now => { const dt = Math.min(.05, (now - prevT) / 1000 || .016); prevT = now; const e = k => still ? 1 : 1 - Math.exp(-k * dt); let busy = false;
      s += (T - s) * e(drag ? 18 : 5.2); if (Math.abs(T - s) < 5e-4) s = T; else busy = true;
      let gx = 0, gy = 0;
      if (mx !== null && !still) { const r = shelf.getBoundingClientRect(), dx = mx - r.left - W / 2, dy = my - r.top - r.height / 2; if (Math.abs(dx) < .45 * d * big && Math.abs(dy) < H * big / 2) { gy = dx / (.45 * d) * 8; gx = -dy / (H / 2) * 4; } }
      tx += (gx - tx) * e(7); ty += (gy - ty) * e(7); if (Math.abs(gx - tx) + Math.abs(gy - ty) > .02) busy = true;
      for (let i = 0; i < N; i++) { const g = hover === i && Math.abs(i - s) > .5 ? 1 : 0; lift[i] += (g - lift[i]) * e(12); if (Math.abs(g - lift[i]) > .005) busy = true; }
      draw(); raf = busy || drag ? requestAnimationFrame(tick) : 0; };
    const go = () => { if (!raf) { prevT = performance.now(); raf = requestAnimationFrame(tick); } };
    const to = (i, focus) => { T = clamp(i); go(); if (focus) { tapes.forEach((t, k) => { t.tabIndex = k === T ? 0 : -1; }); tapes[T].style.visibility = ''; tapes[T].focus({ preventScroll: true }); } };
    const step = by => { to(Math.round(T) + by); const { y, t, v, f } = tapes[T].dataset; say.textContent = `${y}: ${t}, ${v}${f ? `. ${f}` : ''}`; };
    prev.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
    shelf.addEventListener('keydown', e => { const j = { ArrowLeft: Math.round(T) - 1, ArrowRight: Math.round(T) + 1, Home: 0, End: N - 1 }[e.key]; if (j === undefined) return; e.preventDefault(); to(j, true); });
    // The film facing out opens its page; any other film turns to face first.
    tapes.forEach((t, i) => { t.addEventListener('click', e => { if (moved || i !== Math.round(T)) { e.preventDefault(); if (!moved) to(i); } });
      t.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = i; go(); } }); t.addEventListener('pointerleave', () => { if (hover === i) hover = -1; go(); }); });
    shelf.addEventListener('pointerdown', e => { if (e.button) return; moved = false; drag = { x: e.clientX, T }; });
    addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) { moved = true; shelf.classList.add('drag'); } if (moved) { T = clamp(drag.T - dx / (ws + gap)); go(); } });
    const drop = () => { if (!drag) return; drag = null; shelf.classList.remove('drag'); T = clamp(Math.round(T)); go(); };
    addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    shelf.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX; my = e.clientY; go(); } }); shelf.addEventListener('pointerleave', () => { mx = null; go(); });
    let settle; shelf.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); T = clamp(T + e.deltaX / (ws + gap) * .5); go(); clearTimeout(settle); settle = setTimeout(() => { T = Math.round(T); go(); }, 160); }, { passive: false });
    addEventListener('resize', size); hero.classList.add('live'); size(); go();
  }

  const chart = document.querySelector('.hm-yc'); if (!chart) return;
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
  // Narrow screens start at the latest years, on a whole bar: a bar cut in half behind the axis reads as a broken chart.
  const lis = [...chart.querySelectorAll('li')], edge = li => li.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft;
  const max = box.scrollWidth - box.clientWidth; if (max > 0) { const xs = lis.map(edge), x = xs.find(v => v >= max - 1); box.scrollLeft = max; if (x > max) { chart.style.paddingRight = `${parseFloat(getComputedStyle(chart).paddingRight) + x - max}px`; box.scrollLeft = x; } }
})();
